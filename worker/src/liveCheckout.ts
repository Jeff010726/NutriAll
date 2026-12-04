import { requireAdmin, adminJson } from "./admin";
import { getDb } from "./db";
import { isLive, paymentKey } from "./commerceDb";
import { checkRateLimit } from "./rateLimit";
import { shippingSettings } from "./shippingSettings";
import type { Env } from "./types";

type RequestRow = {id:string; brand:string; offer:string; quantity:number; subtotal:number; fee:number; zone:string;
  rate_revision:number; recipient:string; email:string; phone:string; street:string; city:string; state:string; zip:string;
  status:string; units:number|null; approved_at:number|null; checkout_url:string|null; existing_patient:number; acknowledged:number};
const json=(value:unknown,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"no-store"}});
const clean=(s:unknown,max:number)=>typeof s==="string" && s.trim().length<=max?s.trim():"";
const prices=new Map([["starter",6900],["extended",12900],["education",17900]]);
export function liveReady(env:Env) {
  return isLive(env) && /^(rk|sk)_live_/.test(env.STRIPE_LIVE_SECRET_KEY||"") && /^whsec_/.test(env.STRIPE_LIVE_WEBHOOK_SECRET||"");
}
async function rate(env:Env,brand:string,state:string,zip:string,subtotal:number) {
  const q=new URLSearchParams({brand,country:"US",state,zip,subtotal:String(subtotal)});
  const response=await shippingSettings(new Request("https://internal/api/shipping/quote?"+q),env,false);
  return await response.json() as {available?:boolean; revision:number; zone:string;fee:number};
}

export async function liveRequest(req:Request,env:Env) {
  if(!liveReady(env))return json({error:"Checkout setup is incomplete."},503);
  if(req.method!=="POST" || req.headers.get("Origin")!==env.APP_ORIGIN || !req.headers.get("Content-Type")?.startsWith("application/json"))return json({},403);
  const limited=checkRateLimit(req,env,"store-request",12,60);
  if(limited)return limited;
  const data=await req.json().catch(()=>null) as Record<string,unknown>|null;
  if(!data)return json({},400);
  const brand=String(data.brand),offer=String(data.offer);
  const quantity=Number(data.qty);
  const dest=data.destination as Record<string,unknown>|null;
  if(!["lingo","stelo"].includes(brand)||(!prices.has(offer)&&offer!=="only")||!Number.isSafeInteger(quantity)||quantity<1||quantity>999||(!dest)||
    (offer!=="only" && quantity!==1))return json({error:"Invalid selection"},400);
  const subtotal=prices.get(offer)??(quantity===1?4490:4290)*quantity;
  const state=clean(dest.state,2),zip=clean(dest.zip,10);
  if(dest.country!=="US")return json({error:"Unsupported country"},400);
  const quote=await rate(env,brand,state,zip,subtotal);
  if(new URL(req.url).pathname.endsWith("/quote"))return json({...quote,total:subtotal+(quote.fee||0)});
  if(!quote.available || quote.fee!==data.fee || quote.revision!==data.revision)return json({error:"Refresh your shipping quote."},409);
  const name=clean(dest.name,150),street=clean(dest.street,180),city=clean(dest.city,120);
  const email=clean(dest.email,254).toLowerCase(),phone=clean(dest.phone,32);
  const key=clean(data.attempt,36);
  if(!name||!city||!street||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||!/^[+\d(). -]+$/.test(phone)||phone.replace(/\D/g,"").length<10||
    !/^[a-f\d-]{36}$/i.test(key)||data.ack!==true||(offer==="only"&&data.existing!==true))return json({error:"Check the contact details and usage acknowledgment."},400);
  const db=getDb(env);
  const id=crypto.randomUUID();
  await db.prepare(`INSERT INTO store_requests(id,request_key,brand,offer,quantity,subtotal,fee,zone,rate_revision,recipient,email,phone,street,city,state,zip,acknowledged,existing_patient)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?) ON CONFLICT(request_key) DO NOTHING`)
    .bind(id,key,brand,offer,quantity,subtotal,quote.fee,quote.zone,quote.revision,name,email,phone,street,city,state,zip,Number(data.existing===true)).run();
  const row=await db.prepare("SELECT id FROM store_requests WHERE request_key=? AND email=? AND brand=? AND offer=? AND quantity=? AND fee=? AND recipient=? AND street=? AND city=? AND state=? AND zip=? AND phone=?").bind(key,email,brand,offer,quantity,quote.fee,name,street,city,state,zip,phone).first<{id:string}>();
  if(!row)return json({error:"Request key already used for a different quote."},409);
  return json({reference:row!.id},201);
}
async function postStripe<T>(env:Env,resource:string,form:URLSearchParams,idem:string) {
  const r=await fetch("https://api.stripe.com/v1/"+resource,{method:"POST",redirect:"manual",signal:AbortSignal.timeout(18000),
    headers:{Authorization:"Bearer "+paymentKey(env),"Idempotency-Key":idem},body:form});
  if(!r.ok)throw new Error("Stripe HTTP "+r.status);
  return r.json() as Promise<T>;
}
export async function reviewRequest(req:Request,env:Env) {
  const denied=await requireAdmin(req,env);if(denied)return denied;
  const db=getDb(env);
  if(req.method==="GET") {
    const rows=await db.prepare("SELECT * FROM store_requests ORDER BY created_at DESC LIMIT 200").all();
    return adminJson(req,env,{ready:liveReady(env),requests:rows.results});
  }
  if(req.method!=="POST"||req.headers.get("Origin")!==new URL(req.url).origin)return json({},403);
  const data=await req.json().catch(()=>null) as {id:string;approve:boolean;units:number}|null;
  if(!data || typeof data.approve!=="boolean" || !/^[a-f0-9-]{36}$/i.test(data.id))return json({error:"Invalid review request."},400);
  const o=await db.prepare("SELECT * FROM store_requests WHERE id=?").bind(data.id).first<RequestRow>();
  if(!o)return json({},404);
  if(!data.approve) {
    const r=await db.prepare("UPDATE store_requests SET status='declined' WHERE id=? AND status='pending'").bind(o.id).run();
    return json({ok:!!r.meta.changes},r.meta.changes?200:409);
  }
  if(!liveReady(env))return json({error:"Configure live Stripe secrets first."},503);
  if(o.status==="approved")return json({url:o.checkout_url});
  if(!["pending","issuing"].includes(o.status))return json({error:"Request is closed."},409);
  const units=o.units??(o.offer==="education"?data.units:o.offer==="extended"?2:o.quantity);
  if(!Number.isInteger(units)||units<1||units>999)return json({error:"Confirm the sensor count."},400);
  if(o.status==="pending"){
    const quote=await rate(env,o.brand,o.state,o.zip,o.subtotal);
    if(!quote.available||quote.fee!==o.fee)return json({error:"Shipping changed. Ask the customer to request a new quote."},409);
    const claim=await db.prepare("UPDATE store_requests SET status='issuing',units=?,approved_at=unixepoch() WHERE id=? AND status='pending'").bind(units,o.id).run();
    if(!claim.meta.changes)return json({error:"Refresh this request."},409);
  } else if(Date.now()/1000-(o.approved_at||0)>23*3600)return json({error:"Verify the original Checkout Session in Stripe before reissuing."},409);
  const customerForm=new URLSearchParams({email:o.email,name:o.recipient,phone:o.phone,"shipping[name]":o.recipient,"shipping[phone]":o.phone});
  const addressFields={line1:o.street,city:o.city,state:o.state,postal_code:o.zip,country:"US"};
  for(const [key,value] of Object.entries(addressFields)){ customerForm.set("shipping[address]["+key+"]",value); customerForm.set("address["+key+"]",value); }
  try {
    const customer=await postStripe<{id:string;livemode:boolean}>(env,"customers",customerForm,"cgm-customer-"+o.id);
    if(customer.livemode!==true)throw new Error("Wrong Stripe mode");
    const brandName=o.brand==="lingo"?"Abbott Lingo":"Dexcom Stelo";
    const description=o.offer==="only"?brandName+" · only · single sensor":
      brandName+" · "+o.offer+" · "+units+" sensor(s)";
    const inclusive=o.brand==="lingo"?"inclusive":"exclusive";
    const form=new URLSearchParams({mode:"payment",customer:customer.id,"payment_method_types[0]":"card",
      "metadata[integration]":"nutriall_cgm_live","metadata[order_id]":o.id,"metadata[shipping_zone]":o.zone,"metadata[shipping_fee]":String(o.fee),
      "line_items[0][price_data][product_data][name]":description,"line_items[0][quantity]":String(o.quantity),
      "line_items[0][price_data][currency]":"usd","line_items[0][price_data][unit_amount]":String(o.subtotal/o.quantity),
      "line_items[0][price_data][tax_behavior]":inclusive,"automatic_tax[enabled]":"true",
      "shipping_options[0][shipping_rate_data][type]":"fixed_amount","shipping_options[0][shipping_rate_data][display_name]":"Standard shipping",
      "shipping_options[0][shipping_rate_data][tax_behavior]":inclusive,"shipping_options[0][shipping_rate_data][fixed_amount][amount]":String(o.fee),
      "shipping_options[0][shipping_rate_data][fixed_amount][currency]":"usd",
      success_url:env.APP_ORIGIN+"/payment-result#session={CHECKOUT_SESSION_ID}",cancel_url:env.APP_ORIGIN+"/cgm",
    });
    customerForm.forEach((value,key)=>{if(key.startsWith("shipping["))form.set("payment_intent_data[shipping]"+key.slice(8),value);});
    const session=await postStripe<{id:string;url:string;livemode:boolean}>(env,"checkout/sessions",form,"cgm-session-"+o.id);
    if(session.livemode!==true||!session.id.startsWith("cs_live_")||new URL(session.url).origin!=="https://checkout.stripe.com")throw new Error("Invalid session");
    await db.prepare("UPDATE store_requests SET session_id=?,checkout_url=?,status='approved' WHERE id=? AND status='issuing'").bind(session.id,session.url,o.id).run();
    return json({url:session.url});
  } catch {return json({error:"Stripe could not issue this link. Check live permissions and Stripe Tax settings, then retry the same request."},502);}
}
