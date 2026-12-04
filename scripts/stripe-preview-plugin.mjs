import { readFile } from "node:fs/promises";
import { parseEnv } from "node:util";

const prefix = "/api/local-stripe/";
const bundles = new Map([["starter", 6900], ["extended", 12900], ["education", 17900]]);

function reply(res, status, value) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(value));
}

async function stripeRequest(path, key, options = {}) {
  const response = await fetch("https://api.stripe.com/v1/checkout/sessions" + path, {
    ...options, redirect: "error", signal: AbortSignal.timeout(20000),
    headers: { Authorization: "Bearer " + key, ...options.headers },
  });
  if (!response.ok) throw new Error("Stripe request failed");
  return response.json();
}

export function stripePreview() {
  return {
    name: "local-stripe-checkout",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith(prefix)) return next();
        const host = req.headers.host || "";
        if (!/^(localhost|127\.0\.0\.1):\d+$/.test(host)) return reply(res, 403, {});
        const origin = "http://" + host;
        if (req.method !== "POST" || req.headers.origin !== origin ||
            !req.headers["content-type"]?.startsWith("application/json")) return reply(res, 403, {});
        try {
          const { STRIPE_SECRET_KEY: key } = parseEnv(await readFile(".dev.vars", "utf8"));
          if (!/^(sk|rk)_test_/.test(key || "")) return reply(res, 503, {});
          let input = "";
          for await (const part of req) {
            input += part;
            if (input.length > 4096) return reply(res, 413, {});
          }
          let data;
          try { data = JSON.parse(input); } catch { return reply(res, 400, {}); }
          if (!data || typeof data !== "object") return reply(res, 400, {});
          if (req.url === prefix + "result") {
            if (!/^cs_test_[a-zA-Z0-9]+$/.test(data.id)) return reply(res, 400, {});
            const session = await stripeRequest("/" + data.id, key);
            if (session.livemode !== false || session.metadata?.integration !== "cgm_local_preview") return reply(res, 404, {});
            return reply(res, 200, { paid: session.payment_status === "paid", amount: session.amount_total });
          }
          const quoteOnly = req.url === prefix + "quote";
          if (!quoteOnly && req.url !== prefix + "checkout") return reply(res, 404, {});
          const { brand, offer, qty, existing, attempt } = data;
          if (!["stelo", "lingo"].includes(brand) || (!bundles.has(offer) && offer !== "only") ||
              !Number.isInteger(qty) || qty < 1 || qty > 999999 ||
              (!quoteOnly && ((offer === "only" && existing !== true) || !/^[\da-f-]{36}$/i.test(attempt)))) return reply(res, 400, {});
          const quantity = offer === "only" ? qty : 1;
          const unit = bundles.get(offer) ?? (quantity === 1 ? 4490 : 4290);
          const name = brand === "lingo" ? "Abbott Lingo" : "Dexcom Stelo";
          const dest = data.destination;
          if (!dest || dest.country !== "US" || !/^[A-Z]{2}$/.test(dest.state) || !/^\d{5}(-\d{4})?$/.test(dest.zip)) return reply(res,400,{});
          const query = new URLSearchParams({country:"US", state:dest.state, zip:dest.zip, brand, subtotal:String(quantity*unit)});
          const rates = await fetch("http://127.0.0.1:8794/api/shipping/quote?" + query, {signal:AbortSignal.timeout(5000)});
          if (!rates.ok) return reply(res,503,{});
          const quote = await rates.json();
          if (quoteOnly) return reply(res,200,quote.available ? {...quote,total:quantity*unit+quote.fee} : quote);
          if (!quote.available || data.revision !== quote.revision || data.fee !== quote.fee) return reply(res,409,{});
          if (![dest.name,dest.street,dest.city].every(v=>typeof v==="string" && v.trim() && v.length<=180)) return reply(res,400,{});
          const form = new URLSearchParams({
            "phone_number_collection[enabled]":"true",
            "payment_intent_data[shipping][name]":dest.name.trim(),
            "payment_intent_data[shipping][address][line1]":dest.street.trim(),
            "payment_intent_data[shipping][address][city]":dest.city.trim(),
            "payment_intent_data[shipping][address][country]":"US",
            "payment_intent_data[shipping][address][state]":dest.state,
            "payment_intent_data[shipping][address][postal_code]":dest.zip,
            "metadata[shipping_zone]":quote.zone, "metadata[shipping_fee]":String(quote.fee),
            "shipping_options[0][shipping_rate_data][type]":"fixed_amount",
            "shipping_options[0][shipping_rate_data][display_name]":"Standard shipping",
            "shipping_options[0][shipping_rate_data][fixed_amount][amount]":String(quote.fee),
            "shipping_options[0][shipping_rate_data][fixed_amount][currency]":"usd",
            mode: "payment", "payment_method_types[0]": "card", "metadata[integration]": "cgm_local_preview",
            "line_items[0][quantity]": String(quantity), "line_items[0][price_data][unit_amount]": String(unit),
            "line_items[0][price_data][currency]": "usd",
            "line_items[0][price_data][product_data][name]": name + " · " + offer + " (Sandbox)",
            success_url: origin + "/stripe-preview-result#session={CHECKOUT_SESSION_ID}",
            cancel_url: origin + "/stripe-preview-result#cancelled",
          });
          const session = await stripeRequest("", key, { method: "POST", body: form, headers: { "Idempotency-Key": attempt } });
          if (session.livemode !== false || session.amount_total !== quantity * unit + quote.fee ||
              session.currency !== "usd" || new URL(session.url).origin !== "https://checkout.stripe.com") throw new Error("Unexpected checkout");
          return reply(res, 200, { url: session.url });
        } catch { return reply(res, 502, { error: "Sandbox unavailable" }); }
      });
    },
  };
}
