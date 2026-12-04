import { commerceDb as getDb, isLive, paymentKey } from "./commerceDb";
import { adminJson, requireAdmin } from "./admin";
import { syncRefunds } from "./orderOperations";
import type { Env } from "./types";

interface ShippingDetails {
  name?: string;
  phone?: string;
  address?: {line1?: string; line2?: string; city?: string; state?: string; postal_code?: string; country?: string};
}
interface Session {
  id: string;
  livemode: boolean;
  payment_status: string;
  currency: string;
  amount_total: number;
  shipping_cost?: {amount_subtotal:number;amount_total:number};
  total_details?: {amount_shipping?:number;amount_tax?:number};
  created: number;
  status: string;
  payment_intent: string | null;
  customer_details?: {email?: string; phone?: string};
  collected_information?: {shipping_details?: ShippingDetails};
  shipping_details?: ShippingDetails;
  metadata?: { integration?: string; shipping_zone?:string; shipping_fee?:string; order_id?:string };
}
function ours(env:Env, s: Session) {
  return s.livemode === isLive(env) && s.metadata?.integration === (isLive(env)?"nutriall_cgm_live":"cgm_local_preview") &&
    (isLive(env)?/^cs_live_[a-zA-Z0-9]+$/:/^cs_test_[a-zA-Z0-9]+$/).test(s.id);
}
export async function stripe<T>(env: Env, path: string, body?: URLSearchParams, key?: string): Promise<T> {

  const r = await fetch("https://api.stripe.com/v1" + path, {
    method: body ? "POST" : "GET", body, headers: { Authorization: "Bearer " + paymentKey(env), ...(key ? {"Idempotency-Key":key} : {}) },
    signal: AbortSignal.timeout(12000), redirect: "manual",
  });
  if (!r.ok) throw new Error("Stripe HTTP " + r.status);
  return r.json();
}
async function saveSession(env: Env, s: Session) {
  if (!ours(env,s)) return;
  const items = await stripe<{data: {description: string; quantity: number; amount_subtotal:number; amount_total: number; currency: string}[]; has_more: boolean}>(env, "/checkout/sessions/" + s.id + "/line_items?limit=2");
  const item = items.data[0];
  if (s.currency !== "usd" || items.has_more || items.data.length !== 1 ||
      item.currency !== "usd" || item.amount_total + (s.shipping_cost?.amount_total ?? s.total_details?.amount_shipping ?? 0) !== s.amount_total || item.quantity < 1) throw new Error("Order does not reconcile");
  const state = s.payment_status === "paid" ? "paid" : s.status === "expired" ? "expired" : "unpaid";
  const db = getDb(env);
  const approved=isLive(env)?await db.prepare("SELECT * FROM store_requests WHERE id=?").bind(s.metadata?.order_id||"").first<{subtotal:number;fee:number;brand:string;status:string;session_id:string|null;phone:string;email:string;street:string;city:string;state:string;zip:string;recipient:string}>():null;
  if(isLive(env) && (!approved || !["issuing","approved","paid","expired"].includes(approved.status) || (approved.session_id && approved.session_id!==s.id) || approved.fee!==(s.shipping_cost?.amount_subtotal??s.total_details?.amount_shipping??0) || (approved.brand==="lingo" ? s.amount_total!==approved.subtotal+approved.fee : item.amount_subtotal!==approved.subtotal)))throw new Error("Approved quote mismatch");
  let ship = s.collected_information?.shipping_details || s.shipping_details;
  if (!approved && s.metadata?.shipping_zone && s.payment_intent && !ship) {
    const payment = await fetch("https://api.stripe.com/v1/payment_intents/"+encodeURIComponent(s.payment_intent), {
      headers:{Authorization:"Bearer "+paymentKey(env)}, redirect:"manual", signal:AbortSignal.timeout(12000)
    });
    if(!payment.ok) throw new Error("Cannot retrieve shipping address");
    ship = (await payment.json() as {shipping?:ShippingDetails}).shipping;
  }
  const address = ship?.address;
  await db.prepare(`INSERT INTO stripe_test_orders(session_id,description,quantity,amount_cents,currency,created_at,payment_state,intent,email,service,course,
    recipient_name,contact_phone,shipping_line1,shipping_line2,shipping_city,shipping_region,shipping_postal_code,shipping_country)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(session_id) DO UPDATE SET
    payment_state=CASE WHEN stripe_test_orders.payment_state='paid' THEN 'paid'
      WHEN excluded.payment_state='unpaid' AND stripe_test_orders.payment_state='expired' THEN 'expired' ELSE excluded.payment_state END,
    email=CASE WHEN excluded.email<>'' THEN excluded.email ELSE stripe_test_orders.email END,
    intent=coalesce(excluded.intent,stripe_test_orders.intent),
    recipient_name=coalesce(nullif(excluded.recipient_name,''),stripe_test_orders.recipient_name),
    contact_phone=coalesce(nullif(excluded.contact_phone,''),stripe_test_orders.contact_phone),
    shipping_line1=coalesce(nullif(excluded.shipping_line1,''),stripe_test_orders.shipping_line1),
    shipping_line2=CASE WHEN excluded.shipping_line1<>'' THEN excluded.shipping_line2 ELSE stripe_test_orders.shipping_line2 END,
    shipping_city=coalesce(nullif(excluded.shipping_city,''),stripe_test_orders.shipping_city),
    shipping_region=coalesce(nullif(excluded.shipping_region,''),stripe_test_orders.shipping_region),
    shipping_postal_code=coalesce(nullif(excluded.shipping_postal_code,''),stripe_test_orders.shipping_postal_code),
    shipping_country=coalesce(nullif(excluded.shipping_country,''),stripe_test_orders.shipping_country)`)
    .bind(s.id,item.description,item.quantity,s.amount_total,s.currency,s.created,state,s.payment_intent || null,approved?.email || s.customer_details?.email || "",
      item.description.includes(" · only ") ? "none" : "pending", item.description.includes(" · education ") ? "pending" : "none",
      approved?.recipient || ship?.name || "", approved?.phone || ship?.phone || s.customer_details?.phone || "", approved?.street || address?.line1 || "", address?.line2 || "",
      approved?.city || address?.city || "", approved?.state || address?.state || "", approved?.zip || address?.postal_code || "", approved?"US":address?.country || "").run();
  if(approved && state==="paid") await db.prepare("UPDATE store_requests SET status='paid',session_id=?,tax=? WHERE id=?").bind(s.id,s.total_details?.amount_tax||0,s.metadata?.order_id).run();
  if(approved && state==="expired") await db.prepare("UPDATE store_requests SET status='expired',checkout_url=NULL WHERE id=? AND status='approved'").bind(s.metadata?.order_id).run();
  if (s.payment_intent && state === "paid") await syncRefunds(env,s.id,s.payment_intent);
  if(s.metadata?.shipping_zone) await db.prepare("UPDATE stripe_test_orders SET shipping_fee_cents=?,shipping_zone=? WHERE session_id=?")
    .bind(s.total_details?.amount_shipping || 0,s.metadata.shipping_zone,s.id).run();
}

// Administrative recovery for payments made before registering the event destination.
export async function adminTestOrders(request: Request, env: Env) {
  const denied = await requireAdmin(request, env);
  if (denied) return denied;
  if (request.method === "POST") {
    if (request.headers.get("Origin") !== new URL(request.url).origin) return adminJson(request, env, {}, {status:403});
    try {
      const args = new URLSearchParams({ limit: "100", "created[gte]": String(Math.floor(Date.now()/1000) - 7*86400) });
      let more;
      do {
        const page = await stripe<{data: Session[]; has_more: boolean}>(env, "/checkout/sessions?" + args);
        for (const session of page.data.filter(s=>ours(env,s))) await saveSession(env, session);
        more = page.has_more;
        if (more) args.set("starting_after", page.data[page.data.length - 1].id);
      } while (more);
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      console.warn("Stripe test order sync:", message.replace(/(?:[sr]k_test_|cs_test_)[\w-]+/g, "[redacted]").slice(0,160));
      return adminJson(request, env, {error:"Stripe reconciliation failed. Retry to resume."}, {status:502});
    }
  }
  const rows = await getDb(env).prepare("SELECT o.session_id,o.description,o.quantity,o.created_at,o.amount_cents,o.payment_state,o.email,o.cancelled,o.delivery,o.owner,o.tracking, COALESCE((SELECT SUM(amount) FROM order_refunds WHERE session_id=o.session_id AND state='succeeded'),0) AS refunded FROM stripe_test_orders o ORDER BY created_at DESC LIMIT 500").all();
  return adminJson(request, env, { orders: rows.results });
}

export async function stripeTestWebhook(req: Request, env: Env) {
  const signingSecret=isLive(env)?env.STRIPE_LIVE_WEBHOOK_SECRET:env.STRIPE_TEST_WEBHOOK_SECRET;
  if (!signingSecret) return new Response(null,{status:503});
  const payload = await req.text();
  const parts = (req.headers.get("Stripe-Signature") || "").split(",");
  const ts = parts.find(p=>p.startsWith("t="))?.slice(2);
  if (!ts || !/^\d+$/.test(ts) || Math.abs(Date.now()/1000-Number(ts)) > 300) return new Response(null,{status:400});
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(signingSecret), {name:"HMAC",hash:"SHA-256"}, false, ["verify"]);
  let verified = false;
  for (const signature of parts.filter(p=>/^v1=[a-f\d]{64}$/i.test(p))) {
    const bytes = Uint8Array.from(signature.slice(3).match(/../g)!, h=>parseInt(h,16));
    if (await crypto.subtle.verify("HMAC",key,bytes,enc.encode(ts+"."+payload))) { verified=true; break; }
  }
  if (!verified) return new Response(null,{status:400});
  let parsed;try{parsed=JSON.parse(payload);}catch{return new Response(null,{status:400});}
  const event = parsed as {type:string;livemode:boolean;data:{object:Session}};
  if (event.livemode === isLive(env) && ["checkout.session.completed","checkout.session.async_payment_succeeded","checkout.session.expired"].includes(event.type)) {
    await saveSession(env,event.data.object);
  }
  if (event.livemode === isLive(env) && ["refund.created","refund.updated","refund.failed","charge.refunded"].includes(event.type)) {
    const intent=event.data.object.payment_intent;
    if(intent) {
      const order=await getDb(env).prepare("SELECT session_id FROM stripe_test_orders WHERE intent=?").bind(intent).first<{session_id:string}>();
      if(order) await syncRefunds(env,order.session_id,intent);
    }
  }
  return new Response(null,{status:204});
}
