import assert from 'node:assert/strict';
import { test, after } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { createRequire } from 'node:module';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { build } = require(require.resolve('esbuild', { paths: [path.dirname(require.resolve('wrangler/package.json'))] }));
const root = path.resolve(import.meta.dirname, '../..'), temporary = await mkdtemp(path.join(tmpdir(), 'nutriall-orders-test-'));
await build({ stdin: { contents: 'export * from "./worker/src/orderOperations.ts";export * from "./worker/src/liveCheckout.ts";export {stripeTestWebhook} from "./worker/src/stripeTestOrders.ts";export { adminLogin } from "./worker/src/admin.ts";', resolveDir: root }, bundle: true, platform: 'node', format: 'esm', outfile: path.join(temporary, 'newsletter.mjs'), plugins: [{ name: 'sockets', setup(builder) { builder.onResolve({ filter: /^cloudflare:sockets$/ }, () => ({ path: 'sockets', namespace: 'mock' })); builder.onLoad({ filter: /.*/, namespace: 'mock' }, () => ({ contents: 'export function connect(){throw new Error("Email must not send during newsletter data tests");}' })); } }] });
const { orderDetail, flushOrderMail, adminLogin, liveRequest,reviewRequest,stripeTestWebhook } = await import(pathToFileURL(path.join(temporary, 'newsletter.mjs')));
after(() => rm(temporary, { recursive: true }));
async function context() {
  const sqlite = new DatabaseSync(':memory:');
  for (const file of (await readdir(path.join(root, 'worker/migrations'))).filter((name) => name.endsWith('.sql')).sort()) sqlite.exec(await readFile(path.join(root, 'worker/migrations', file), 'utf8'));
  const DB = { prepare(sql) { const statement = sqlite.prepare(sql); let values = []; return { bind(...params) { values = params; return this; }, async first() { return statement.get(...values) || null; }, async all() { return { results: statement.all(...values) }; }, async run() { return { meta: statement.run(...values) }; } }; }, async batch(statements) { sqlite.exec('BEGIN'); try { const results = []; for (const statement of statements) results.push(await statement.run()); sqlite.exec('COMMIT'); return results; } catch (error) { sqlite.exec('ROLLBACK'); throw error; } } };
  const env = { DB, APP_ENV: 'test', ADMIN_EMAIL: 'owner@example.com', ADMIN_PASSWORD: 'test-password' };
  const response = await adminLogin(new Request('https://newsletter.nutriallwellness.org/api/newsletter-manage/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': crypto.randomUUID() }, body: JSON.stringify({ email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD }) }), env);
  const cookie = response.headers.get('Set-Cookie').split(';')[0];
  const request = (method, data, headers = {}) => new Request('https://newsletter.nutriallwellness.org/api/newsletter-manage/contacts', { method, headers: { Cookie: cookie, Origin: 'https://newsletter.nutriallwellness.org', ...headers }, ...(data ? { body: JSON.stringify(data) } : {}) });
  const id = 'cs_test_order123';
  sqlite.prepare("INSERT INTO stripe_test_orders(session_id,description,quantity,amount_cents,currency,created_at,intent,course) VALUES(?,?,1,17900,'usd',1,'pi_test','pending')").run(id,'Education');
  Object.assign(env,{ STRIPE_SECRET_KEY:'sk_test_fixture', RESEND_API_KEY:'fixture', NEWSLETTER_FROM:'test@example.com' });
  const call = (data, headers) => orderDetail(request('POST',data,headers), env,id);
  return {sqlite,env,call,id,cookie};
}

test('refund timeout, retry, duplicate and external failure reconcile against the same balance', async t => {
  const {sqlite,call}=await context();t.after(()=>sqlite.close());
  const records=[];
  let submissions=0;
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    if(options.method==='GET')return Response.json({data:records,has_more:false});
    const token=options.headers['Idempotency-Key'];submissions++;
    if(submissions===1)throw Error('Timeout');
    const refund={id:'re_1',payment_intent:'pi_test',amount:1250,currency:'usd',status:'pending',metadata:{order_request:token}};
    records.push(refund);
    return Response.json(refund);
  });
  const data={action:'refund',amount:1250,note:'test',revision:1,token:crypto.randomUUID()};
  assert.equal((await call(data)).status,502);
  assert.equal(sqlite.prepare('SELECT state FROM order_refunds').get().state,'submitting');
  assert.equal((await call({...data,token:crypto.randomUUID(),revision:2})).status,409);
  assert.equal((await call(data)).status,200);
  assert.equal((await call(data)).status,200);
  assert.equal(submissions,2);
  records[0].status='failed';
  records.push({id:'re_external',payment_intent:'pi_test',amount:500,currency:'usd',status:'succeeded'});
  assert.equal((await call({action:'reconcile'})).status,200);
  assert.equal(sqlite.prepare("SELECT sum(amount) AS n FROM order_refunds WHERE state='succeeded'").get().n,500);
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM order_history WHERE action='Refund succeeded'").get().n,1);
});

test('failed cancellation releases the order and prevents fulfillment while refund is ambiguous', async t=>{
  const {sqlite,call}=await context();t.after(()=>sqlite.close());
  t.mock.method(globalThis,'fetch',async (_url,opts)=>opts.method==='GET'?Response.json({data:[],has_more:false}):new Response(null,{status:400}));
  const r=await call({action:'cancel',amount:17900,note:'test',revision:1,token:crypto.randomUUID()});
  assert.equal(r.status,502);
  assert.equal(sqlite.prepare('SELECT cancelled FROM stripe_test_orders').get().cancelled,0);
  assert.equal(sqlite.prepare('SELECT state FROM order_refunds').get().state,'failed');
});

test('operations check revision, service transitions, authentication and origin',async t=>{
  const {sqlite,call}=await context();t.after(()=>sqlite.close());
  assert.equal((await call({action:'note',revision:1,note:'test'},{Cookie:''})).status,401);
  assert.equal((await call({action:'note',revision:1,note:'test'},{Origin:'https://unrelated.example'})).status,403);
  assert.equal((await call({action:'redeem',revision:1,tracking:'test-code',carrier:'supplier'})).status,200);
  assert.equal((await call({action:'note',revision:1,note:'stale'})).status,409);
  assert.equal((await call({action:'course',value:'completed',revision:2,note:'too early'})).status,409);
  assert.equal((await call({action:'course',value:'booked',revision:2,note:'appointment'})).status,200);
  assert.equal((await call({action:'course',value:'completed',revision:3,note:'attended'})).status,200);
  assert.equal((await call({action:'service',value:'cancelled',revision:4,note:'customer request'})).status,200);
});

test('notification failure and retry reuse the same provider idempotency key',async t=>{
  const {sqlite,call,env}=await context();t.after(()=>sqlite.close());
  const id=sqlite.prepare("SELECT id FROM order_history WHERE audience='customer'").get().id;
  const requests=[];
  t.mock.method(globalThis,'fetch',async(_url,options)=>{
    requests.push(options);
    return requests.length===1?new Response(null,{status:503}):Response.json({id:'email_123'});
  });
  assert.equal((await call({action:'email',noticeId:id})).status,502);
  assert.equal(sqlite.prepare('SELECT notice FROM order_history WHERE id=?').get(id).notice,'failed');
  assert.equal((await call({action:'email',noticeId:id})).status,200);
  assert.equal((await call({action:'email',noticeId:id})).status,200);
  assert.equal(requests.length,2);
  assert.equal(requests[0].headers['Idempotency-Key'],requests[1].headers['Idempotency-Key']);
  await flushOrderMail(env);
  assert.equal(sqlite.prepare("SELECT notice FROM order_history WHERE audience='operations'").get().notice,'accepted');
});

test('live review: server quote, single approved link and signed payment into live ledger only',async t=>{
  const {sqlite,env,cookie}=await context();t.after(()=>sqlite.close());
  const origin='https://nutriallwellness.org';
  Object.assign(env,{COMMERCE_MODE:'live',STRIPE_LIVE_SECRET_KEY:'rk_live_fixture',STRIPE_LIVE_WEBHOOK_SECRET:'whsec_fixture',APP_ORIGIN:origin});
  sqlite.prepare('UPDATE shipping_settings SET rules=?').run(JSON.stringify([{name:'Test zone',enabled:true,brand:'both',states:['NY'],zips:[],fee:595,freeAt:null}]));
  const req=(path,body,admin=false)=>new Request(origin+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...(admin?{Cookie:cookie}:{})},body:JSON.stringify(body)});
  const data={brand:'stelo',offer:'starter',qty:1,existing:false,ack:true,destination:{name:'Test Recipient',phone:'2025550147',email:'test@example.com',street:'Example St',city:'New York',state:'NY',zip:'10001',country:'US'},attempt:crypto.randomUUID(),fee:595,revision:1};
  assert.equal((await liveRequest(req('/api/store/request',{...data,fee:0}),env)).status,409);
  const {reference}=await(await liveRequest(req('/api/store/request',data),env)).json();assert.ok(reference);
  assert.equal((await(await liveRequest(req('/api/store/request',data),env)).json()).reference,reference);
  assert.equal((await reviewRequest(req('/admin/api/payment-requests',{id:reference,approve:true}),env)).status,401);
  let sessions=0;
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    if(url.endsWith('/v1/customers')) return Response.json({id:'cus_fixture',livemode:true});
    if(url.endsWith('/v1/checkout/sessions')){
      sessions++;assert.equal(opts.body.get('automatic_tax[enabled]'),'true');
      assert.equal(opts.body.get('line_items[0][price_data][tax_behavior]'),'exclusive');
      assert.equal(opts.body.get('payment_intent_data[shipping][address][postal_code]'),'10001');
      assert.equal(opts.body.get('metadata[order_id]'),reference);
      return Response.json({id:'cs_live_fixture',livemode:true,url:'https://checkout.stripe.com/example'});
    }
    if(url.includes('/line_items'))return Response.json({has_more:false,data:[{description:'Dexcom Stelo · starter',quantity:1,currency:'usd',amount_subtotal:6900,amount_total:7400}]});
    if(url.includes('/refunds?'))return Response.json({has_more:false,data:[]});
    throw Error('Unexpected call');
  });
  for(let i=0;i<2;i++)assert.equal((await reviewRequest(req('/admin/api/payment-requests',{id:reference,approve:true},true),env)).status,200);
  assert.equal(sessions,1);
  const payload=JSON.stringify({type:'checkout.session.completed',livemode:true,data:{object:{id:'cs_live_fixture',livemode:true,status:'complete',payment_status:'paid',currency:'usd',amount_total:7995,shipping_cost:{amount_subtotal:595,amount_total:595},total_details:{amount_shipping:595,amount_tax:500},payment_intent:'pi_fixture',created:1000,metadata:{order_id:reference,integration:'nutriall_cgm_live',shipping_zone:'Test zone'}}}});
  const {createHmac}=await import('node:crypto'),ts=Math.floor(Date.now()/1000);
  const sig=createHmac('sha256','whsec_fixture').update(ts+'.'+payload).digest('hex');
  const webhook=(v)=>stripeTestWebhook(new Request(origin+'/api/stripe/webhook',{method:'POST',headers:{'Stripe-Signature':'t='+ts+',v1='+v},body:payload}),env);
  assert.equal((await webhook('0'.repeat(64))).status,400);
  for(let i=0;i<2;i++)assert.equal((await webhook(sig)).status,204);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM store_orders').get().n,1);
  assert.equal(sqlite.prepare('SELECT shipping_postal_code FROM store_orders').get().shipping_postal_code,'10001');
  assert.equal(sqlite.prepare('SELECT tax FROM store_requests').get().tax,500);
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM stripe_test_orders WHERE session_id LIKE 'cs_live_%'").get().n,0);
});
