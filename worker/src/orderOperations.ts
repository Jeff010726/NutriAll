import { adminJson, requireAdmin } from "./admin";
import { commerceDb as getDb, isLive } from "./commerceDb";
import { stripe } from "./stripeTestOrders";
import type { Env } from "./types";

type Order = {session_id:string; amount_cents:number; intent:string|null; payment_state:string; cancelled:number; delivery:string; service:string; course:string; revision:number; email:string};
type Refund = {request_id:string; session_id:string; amount:number; reason:string; state:string; provider_id:string|null; created:number};
type StripeRefund = {id:string; payment_intent:string; amount:number; currency:string; status:string; metadata?:{order_request?:string}};
const used = "COALESCE((SELECT sum(amount) FROM order_refunds WHERE session_id=o.session_id AND state NOT IN ('failed','canceled')),0)";
const pending = "EXISTS(SELECT 1 FROM order_refunds WHERE session_id=o.session_id AND state NOT IN ('succeeded','failed','canceled'))";
const clean = (v:unknown,max:number) => typeof v === "string" ? v.trim().slice(0,max) : "";
class Conflict extends Error {}

async function recordRefund(env:Env, order:string, intent:string, r:StripeRefund) {
  if (r.payment_intent !== intent || r.currency !== "usd" || !Number.isInteger(r.amount) || r.amount<=0) throw new Error("Invalid refund from Stripe");
  const ref = r.metadata?.order_request || r.id;
  await getDb(env).prepare(`INSERT INTO order_refunds(request_id,session_id,amount,reason,state,provider_id)
    VALUES(?,?,?,'Stripe Dashboard',?,?) ON CONFLICT(request_id) DO UPDATE SET state=excluded.state,provider_id=excluded.provider_id
    WHERE order_refunds.session_id=excluded.session_id AND order_refunds.amount=excluded.amount
    AND (order_refunds.provider_id IS NULL OR order_refunds.provider_id=excluded.provider_id)
    AND (order_refunds.state NOT IN ('succeeded','failed','canceled') OR (order_refunds.state='succeeded' AND excluded.state='failed'))`).bind(ref,order,r.amount,r.status,r.id).run();
}

export async function syncRefunds(env:Env,id:string,intent:string) {
  const query = new URLSearchParams({ payment_intent:intent,limit:"100" });
  for (;;) {
    const result = await stripe<{data:StripeRefund[];has_more:boolean}>(env,"/refunds?"+query);
    for (const r of result.data) await recordRefund(env,id,intent,r);
    if (!result.has_more) break;
    query.set("starting_after",result.data[result.data.length-1].id);
  }
}

async function issueRefund(env:Env, o:Order, amount:number, reason:string, token:string, revision:number, cancel:boolean) {
  if (o.payment_state!=="paid" || !o.intent || !Number.isSafeInteger(amount) || amount<1 || !reason || !/^[a-zA-Z0-9-]{16,80}$/.test(token)) throw new Conflict("Enter a valid refund amount and reason.");
  const db=getDb(env);
  await syncRefunds(env,o.session_id,o.intent);
  let row=await db.prepare("SELECT * FROM order_refunds WHERE request_id=?").bind(token).first<Refund>();
  if (!row) {
    // Claim the balance and invalidate other open copies of the order atomically.
    const result=await db.batch([
      db.prepare(`INSERT OR IGNORE INTO order_refunds(request_id,session_id,amount,reason,state,cancels_order)
        SELECT ?,session_id,?,?,'submitting',? FROM stripe_test_orders o
        WHERE session_id=? AND revision=? AND NOT ${pending} AND amount_cents-${used}>=?
        AND (?=0 OR (amount_cents-${used}=? AND delivery IN ('pending','returned')))`)
        .bind(token,amount,reason,Number(cancel),o.session_id,revision,amount,Number(cancel),amount),
      db.prepare("UPDATE stripe_test_orders SET revision=revision+1,cancelled=MAX(cancelled,?) WHERE session_id=? AND changes()=1").bind(cancel?2:0,o.session_id),
    ]);
    if (!result[0].meta.changes) throw new Conflict("Insufficient balance, another refund is pending, or the order has changed.");
    row=await db.prepare("SELECT * FROM order_refunds WHERE request_id=?").bind(token).first<Refund>();
  }
  if (!row || row.session_id!==o.session_id || row.amount!==amount || row.reason!==reason) throw new Conflict("Refund request does not match the original.");
  if (row.state!=="submitting") return;
  if (Date.now()/1000-row.created>23*3600) throw new Conflict("Reconcile this pending request with Stripe before retrying.");
  const body=new URLSearchParams({payment_intent:o.intent,amount:String(amount),reason:"requested_by_customer","metadata[order_request]":token});
  let refund:StripeRefund;
  try { refund=await stripe<StripeRefund>(env,"/refunds",body,token); }
  catch(error) {
    if (error instanceof Error && error.message.endsWith("HTTP 400")) {
      await db.prepare("UPDATE order_refunds SET state='failed' WHERE request_id=? AND state='submitting'").bind(token).run();
    }
    throw error;
  }
  await recordRefund(env,o.session_id,o.intent,refund);
}

async function modify(env:Env,o:Order,revision:number,set:string,args:(string|number)[],action:string,detail:string,notify:boolean,guard="1") {
  const db=getDb(env);
  const where="session_id=? AND revision=? AND ("+guard+")";
  const result=await db.batch([
    db.prepare("INSERT INTO order_history(session_id,action,detail,notice) SELECT session_id,?,?,? FROM stripe_test_orders o WHERE "+where)
      .bind(action,detail,notify?"queued":"none",o.session_id,revision),
    db.prepare("UPDATE stripe_test_orders AS o SET "+set+",revision=revision+1 WHERE "+where).bind(...args,o.session_id,revision),
  ]);
  if(!result[1].meta.changes) throw new Conflict("Refresh the order. Its current status does not allow this action.");
}

async function sendNotice(env:Env,o:Pick<Order,"session_id">,id:number) {
  const db=getDb(env);
  const row=await db.prepare("SELECT * FROM order_history WHERE session_id=? AND id=? AND notice<>'none'").bind(o.session_id,id)
    .first<{action:string;detail:string;notice:string;created:number;audience:string}>();
  if (!row) throw new Conflict("Notification not found.");
  if(row.notice==="accepted") return;
  if (!env.RESEND_API_KEY || !env.NEWSLETTER_FROM) throw new Conflict("The order email service is not configured.");
  const claim=await db.prepare("UPDATE order_history SET notice='sending',attempts=attempts+1,retry_at=unixepoch()+90 WHERE id=? AND (notice IN ('queued','failed') OR (notice='sending' AND retry_at<=unixepoch()))").bind(id).run();
  if(!claim.meta.changes) return;
  const live=isLive(env);
  const destination=live?await db.prepare("SELECT email FROM stripe_test_orders WHERE session_id=?").bind(o.session_id).first<{email:string}>():null;
  const recipient=live?(row.audience==="operations"?env.BOOKING_NOTIFY_TO:destination?.email):"delivered@resend.dev";
  if(!recipient)throw new Conflict("Missing order notification recipient.");
  const subject=(live?"NutriAll order · ":"NutriAll test order · ")+row.action;
  const response=await fetch("https://api.resend.com/emails",{
    method:"POST",redirect:"manual",signal:AbortSignal.timeout(12000),
    headers:{Authorization:"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":"sandbox-order-"+o.session_id+"-"+id},
    body:JSON.stringify({from:env.NEWSLETTER_FROM,to:[recipient],subject,text:subject+"\n"+(["Shipment dispatched","Provider delivery","Refund succeeded","Payment status"].includes(row.action)?row.detail+"\n":"")+"Order reference: "+o.session_id.slice(-12)}),
  });
  if(!response.ok){
    await db.prepare("UPDATE order_history SET notice='failed',notice_error=? WHERE id=? AND notice<>'accepted'").bind("Provider HTTP "+response.status,id).run();
    throw new Error("Email provider rejected request");
  }
  const data=await response.json() as {id:string};
  await db.prepare("UPDATE order_history SET notice='accepted',provider_message=?,notice_error=NULL WHERE id=?").bind(data.id,id).run();
}

export async function flushOrderMail(env:Env) {
  if(!env.RESEND_API_KEY || !env.NEWSLETTER_FROM || !(isLive(env)?env.STRIPE_LIVE_SECRET_KEY:env.STRIPE_SECRET_KEY)) return;
  const rows=await getDb(env).prepare("SELECT id,session_id FROM order_history WHERE notice IN ('queued','failed','sending') AND retry_at<=unixepoch() AND attempts<5 ORDER BY id LIMIT 8").all<{id:number;session_id:string}>();
  for(const row of rows.results) {
    try { await sendNotice(env,row,row.id); } catch { /* Durable queue remains available for retry. */ }
  }
}

export async function orderDetail(req:Request,env:Env,id:string) {
  const denied=await requireAdmin(req,env);
  if(denied) return denied;
  const db=getDb(env);
  const reply=(data:unknown,status=200)=>adminJson(req,env,data,{status});
  const o=await db.prepare("SELECT * FROM stripe_test_orders WHERE session_id=?").bind(id).first<Order>();
  if(!o) return reply({error:"Order not found."},404);
  if(req.method==="GET") {
    const [refunds,history]=await Promise.all([
      db.prepare("SELECT * FROM order_refunds WHERE session_id=? ORDER BY created DESC").bind(id).all(),
      db.prepare("SELECT * FROM order_history WHERE session_id=? ORDER BY id DESC").bind(id).all(),
    ]);
    return reply({order:o,refunds:refunds.results,history:history.results});
  }
  if(req.method!=="POST" || req.headers.get("Origin")!==new URL(req.url).origin) return reply({error:"Forbidden"},403);
  const data=await req.json().catch(()=>null) as Record<string,unknown>|null;
  if(!data) return reply({error:"Missing action details."},400);
  const revision=Number(data.revision), action=String(data.action), note=clean(data.note,1500);
  const payable="payment_state='paid' AND cancelled=0 AND NOT "+pending+" AND amount_cents>"+used;
  try {
    if(action==="refund" || (action==="cancel" && o.payment_state==="paid")) {
      await issueRefund(env,o,Number(data.amount),note,String(data.token),revision,action==="cancel");
    } else if(action==="cancel") {
      if (!note || o.payment_state!=="unpaid" || o.revision!==revision) throw new Conflict("Only an unpaid order can be cancelled here.");
      const session=await stripe<{status:string;payment_status:string}>(env,"/checkout/sessions/"+id);
      if(session.payment_status==="paid") throw new Conflict("Payment has been received. Sync the order before refunding.");
      if(session.status!=="expired") await stripe(env,"/checkout/sessions/"+id+"/expire",new URLSearchParams(),"cancel-"+id);
      await modify(env,o,revision,"payment_state='expired',cancelled=1",[],"Order cancelled",note,false,"payment_state<>'paid'");
    } else if(action==="ship" || action==="redeem"){
      const carrier=clean(data.carrier,100),tracking=clean(data.tracking,160);
      if(!carrier||!tracking) throw new Conflict("Enter the carrier or supplier and the tracking or delivery reference.");
      await modify(env,o,revision,"delivery=?,carrier=?,tracking=?",[action==="ship"?"shipped":"delivered",carrier,tracking],
        action==="ship"?"Shipment dispatched":"Provider delivery",carrier+" · "+tracking,true,payable+" AND delivery IN ('pending','returned')");
    } else if(action==="delivered" || action==="return") {
      const returning=action==="return";
      if(returning && !note) throw new Conflict("Enter a reason for the return.");
      await modify(env,o,revision,"delivery=?",[returning?"returned":"delivered"],returning?"Return received":"Delivery confirmed",note,true,
        returning?"delivery IN ('shipped','delivered')":"delivery='shipped'");
    } else if(action==="service" || action==="course") {
      const next=data.value;
      if(!["booked","completed","cancelled"].includes(String(next)) || !note) throw new Conflict("Enter the service arrangements or completion details.");
      const previous=next==="booked"?"('pending')":next==="completed"?"('booked')":"('pending','booked')";
      await modify(env,o,revision,action+"=?",[String(next)],action+" "+next,note,true,
        (next==="cancelled"?"1":payable)+" AND "+action+" IN "+previous);
    } else if(action==="edit"){
      await modify(env,o,revision,"owner=?,address=?",[clean(data.owner,120),clean(data.address,500)],"Order details updated",note||"Assignment / shipping details",false);
    } else if(action==="note" && note) {
      await modify(env,o,revision,"owner=owner",[],"Internal note",note,false);
    } else if(action==="email") {
      await sendNotice(env,o,Number(data.noticeId));
    } else if(action==="reconcile" && o.intent) {
      await syncRefunds(env,id,o.intent);
    } else return reply({error:"Invalid action."},400);
    return reply({ok:true});
  }catch(error){
    return error instanceof Conflict ? reply({error:error.message},409) : reply({error:"Refresh and sync to check the result. Retry any pending refund using its original request."},502);
  }
}
