export interface Env {
  COMMERCE_MODE?: string;
  STRIPE_LIVE_SECRET_KEY?: string;
  STRIPE_LIVE_WEBHOOK_SECRET?: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_TEST_WEBHOOK_SECRET?: string;
  APP_ENV: string;
  APP_ORIGIN?: string;
  ALLOWED_ORIGINS?: string;
  BRAND_NAME?: string;
  ADMIN_HOST?: string;
  ADMIN_URL?: string;
  GOOGLE_SHEETS_SPREADSHEET_ID?: string;
  GOOGLE_SHEETS_CLIENT_EMAIL?: string;
  GOOGLE_SHEETS_PRIVATE_KEY?: string;
  GOOGLE_SHEETS_TAB_NAME?: string;
  ADMIN_EMAIL?: string;
  ADMIN_PASSWORD?: string;
  ADMIN_PASSWORD_HASH?: string;
  SMTP_HOST?: string;
  SMTP_PORT?: string;
  SMTP_USER?: string;
  SMTP_PASSWORD?: string;
  SMTP_FROM?: string;
  SMTP_EHLO_DOMAIN?: string;
  BOOKING_NOTIFY_TO?: string;
  RESEND_API_KEY?: string;
  RESEND_DOMAIN_ID?: string;
  NEWSLETTER_FROM?: string;
  NEWSLETTER_REPLY_TO?: string;
  DB?: D1Database;
  ASSETS?: Fetcher;
  INSURANCE_CARDS?: R2Bucket;
  RECIPE_IMAGES?: R2Bucket;
}

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
