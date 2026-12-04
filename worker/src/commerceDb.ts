import { getDb } from "./db";
import type { Env } from "./types";

export const isLive = (env:Env) => env.COMMERCE_MODE === "live";
export function paymentKey(env:Env) {
  const key=isLive(env)?env.STRIPE_LIVE_SECRET_KEY:env.STRIPE_SECRET_KEY;
  const pattern=isLive(env)?/^(sk|rk)_live_/:/^(sk|rk)_test_/;
  if(!key || !pattern.test(key)) throw new Error("Payment credentials unavailable");
  return key;
}
// Share order operations while keeping both ledgers, their events and their refunds physically distinct.
const liveTables:Record<string,string>={stripe_test_orders:"store_orders",order_history:"store_order_history",order_refunds:"store_order_refunds"};
export function commerceDb(env:Env) {
  const db=getDb(env);
  return {
    prepare(sql:string){return db.prepare(isLive(env)?sql.replace(/\b(stripe_test_orders|order_history|order_refunds)\b/g,t=>liveTables[t]):sql);},
    batch:(queries:D1PreparedStatement[])=>db.batch(queries),
  };
}
