import { adminJson, requireAdmin } from "./admin";
import { commerceDb as getDb } from "./commerceDb";
import type { Env } from "./types";

export async function salesOverview(request: Request, env: Env) {
  const denied = await requireAdmin(request, env);
  if (denied) return denied;
  const query = new URL(request.url).searchParams;
  const day = 86400;
  const endDay = Math.floor(Date.now() / (day * 1000));
  function dayNumber(key: string, fallback: number) {
    const value = query.get(key);
    if (!value) return fallback;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
    return Date.parse(value + "T00:00:00Z") / (day * 1000);
  }
  const last = dayNumber("end", endDay);
  const first = dayNumber("start", last - 29);
  if (!Number.isFinite(first + last) || last < first) {
    return adminJson(request, env, {error:"Select a valid start and end date."}, {status:400});
  }
  const range = [first * day, (last + 1) * day];
  const db = getDb(env);
  // Aggregate each ledger before combining: one order may have multiple refunds.
  const [payments, refunds, products] = await Promise.all([
    db.prepare(`SELECT date(created_at,'unixepoch') AS date, count(*) AS orders,
      sum(amount_cents) AS gross FROM stripe_test_orders
      WHERE payment_state='paid' AND created_at>=? AND created_at<? GROUP BY 1 ORDER BY 1`)
      .bind(...range).all<{date:string;orders:number;gross:number}>(),
    db.prepare(`SELECT date(created,'unixepoch') AS date, sum(amount) AS refunds FROM order_refunds
      WHERE state='succeeded' AND created>=? AND created<? GROUP BY 1 ORDER BY 1`)
      .bind(...range).all<{date:string;refunds:number}>(),
    db.prepare(`SELECT description, count(*) AS orders, sum(amount_cents) AS gross
      FROM stripe_test_orders WHERE payment_state='paid' AND created_at>=? AND created_at<?
      GROUP BY description ORDER BY gross DESC,description LIMIT 5`).bind(...range).all(),
  ]);
  const totals = payments.results.reduce((sum, row) => ({
    orders: sum.orders + row.orders, gross: sum.gross + row.gross,
  }), {orders:0, gross:0});
  const returned = refunds.results.reduce((sum,row) => sum + row.refunds, 0);
  return adminJson(request, env, { ...totals, refunds:returned, net:totals.gross-returned,
    average:totals.orders ? Math.round(totals.gross/totals.orders) : null,
    payments:payments.results, refundDays:refunds.results, products:products.results, first, last });
}
