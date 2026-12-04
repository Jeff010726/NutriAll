// Local smoke test: node --env-file=.dev.vars scripts/stripe-sandbox-checkout.mjs
import { sandboxShippingFields } from "./stripe-shipping-fields.mjs";
const key = process.env.STRIPE_SECRET_KEY?.trim();
if (!key || !/^(sk|rk)_test_/.test(key)) {
  console.error("Set a Stripe test secret or restricted test key in .dev.vars.");
  process.exit(1);
}

// A synthetic existing-patient order for two Lingo sensors at $42.90 each.
const form = new URLSearchParams({
  ...sandboxShippingFields,
  mode: "payment",
  "payment_method_types[0]": "card",
  "line_items[0][quantity]": "2",
  "line_items[0][price_data][currency]": "usd",
  "line_items[0][price_data][unit_amount]": "4290",
  "line_items[0][price_data][product_data][name]": "NutriAll sandbox · Lingo sensor",
  success_url: "http://127.0.0.1:5194/cgm",
  cancel_url: "http://127.0.0.1:5194/cgm",
});

const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
  method: "POST",
  redirect: "error",
  signal: AbortSignal.timeout(20000),
  headers: { Authorization: "Bearer " + key },
  body: form,
});
if (!response.ok) {
  throw new Error("Stripe rejected the sandbox request (HTTP " + response.status + "). Check the test account and Checkout permissions.");
}
const session = await response.json();
if (session.livemode !== false || session.amount_total !== 8580 || session.currency !== "usd" || !session.url) {
  throw new Error("Unexpected Checkout Session. Check the sandbox configuration.");
}
console.log("Test Checkout · USD 85.80\n" + session.url);
