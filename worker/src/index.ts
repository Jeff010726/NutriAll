import { adminAdsAnalytics, adminAnalyticsDashboard, collectAnalytics } from "./analytics";
import {
  adminBookings,
  adminBookingSheetStatus,
  adminBookingSheetSync,
  adminClassSignups,
  adminCommunityInquiries,
  adminContactLeads,
  adminDeleteBooking,
  adminDeleteClassSignup,
  adminDownloadClassSignupFile,
  adminLogin,
  adminKalixClicks,
  adminLogout,
  adminMe,
  adminMembers,
  adminPage,
  adminSmtpStatus,
  adminSmtpTest,
  adminStats,
  adminUpdateBooking,
  adminUpdateCommunityInquiry,
  adminWhatsappClicks,
} from "./admin";
import { submitContact } from "./contact";
import { submitCommunityInquiry } from "./communityInquiry";
import { manageRecipes, publicRecipes, recipeMedia, recipeSitemap } from "./recipes";
import { manageNewsletter } from "./newsletter";
import { orderDetail, flushOrderMail } from "./orderOperations";
import { salesOverview } from "./salesOverview";
import { liveRequest, reviewRequest, liveReady } from "./liveCheckout";
import { isLive } from "./commerceDb";
import { shippingSettings } from "./shippingSettings";
import { publicBookingActivity } from "./bookingActivity";
import { adminTestOrders, stripeTestWebhook } from "./stripeTestOrders";
import { responseHeaders, json, serverError } from "./http";
import {
  manageSurveyArchive,
  manageSurveyCreate,
  manageSurveyDuplicate,
  manageSurveyExport,
  manageSurveyGet,
  manageSurveyList,
  manageSurveyPublish,
  manageSurveyResults,
  manageSurveyUpdate,
  publicSurveyGet,
  publicSurveySave,
  publicSurveyStart,
} from "./surveys";
import type { Env } from "./types";

function adminResponse(request: Request, env: Env) {
  const url = new URL(request.url);
  const headers = responseHeaders(request, env);

  if (url.pathname === "/robots.txt") {
    return new Response("User-agent: *\nDisallow: /\n", {
      status: 200,
      headers: {
        ...headers,
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    });
  }

  if (url.pathname === "/admin/api/login" && request.method === "POST") return adminLogin(request, env);
  if (url.pathname === "/admin/api/logout" && request.method === "POST") return adminLogout(request, env);
  if (url.pathname === "/admin/api/me" && request.method === "GET") return adminMe(request, env);
  if (url.pathname === "/admin/api/stats" && request.method === "GET") return adminStats(request, env);
  if (url.pathname === "/admin/api/analytics/dashboard" && request.method === "GET") return adminAnalyticsDashboard(request, env);
  if (url.pathname === "/admin/api/analytics/ads" && request.method === "GET") return adminAdsAnalytics(request, env);
  if (url.pathname === "/admin/api/bookings" && request.method === "GET") return adminBookings(request, env);
  if(url.pathname==="/admin/api/payment-requests" && isLive(env))return reviewRequest(request,env);
  const orderMatch = url.pathname.match(/^\/admin\/api\/orders\/(cs_(?:test|live)_[A-Za-z0-9]+)$/);
  if(url.pathname==="/admin/api/shipping-settings")return shippingSettings(request,env,true);
  if (url.pathname === "/admin/api/sales-overview" && request.method === "GET") return salesOverview(request,env);
  if (orderMatch && orderMatch[1].startsWith(isLive(env)?"cs_live_":"cs_test_")) return orderDetail(request,env,orderMatch[1]);
  if (url.pathname === (isLive(env)?"/admin/api/orders":"/admin/api/test-orders") && ["GET","POST"].includes(request.method)) return adminTestOrders(request, env);
  if (url.pathname === "/admin/api/bookings/sheet-status" && request.method === "GET") return adminBookingSheetStatus(request, env);
  if (url.pathname === "/admin/api/bookings/sheet-sync" && request.method === "POST") return adminBookingSheetSync(request, env);
  if (url.pathname === "/admin/api/bookings/update" && request.method === "POST") return adminUpdateBooking(request, env);
  if (url.pathname === "/admin/api/class-signups" && request.method === "GET") return adminClassSignups(request, env);
  if (url.pathname === "/admin/api/community-inquiries" && request.method === "GET") return adminCommunityInquiries(request, env);
  if (url.pathname === "/admin/api/community-inquiries/update" && request.method === "POST") return adminUpdateCommunityInquiry(request, env);
  if (url.pathname === "/admin/api/bookings/delete" && request.method === "POST") return adminDeleteBooking(request, env);
  if (url.pathname === "/admin/api/class-signups/delete" && request.method === "POST") return adminDeleteClassSignup(request, env);
  const classSignupFileMatch = url.pathname.match(/^\/admin\/api\/class-signups\/([^/]+)\/files\/([^/]+)\/download$/);
  if (classSignupFileMatch && request.method === "GET") {
    return adminDownloadClassSignupFile(request, env, decodeURIComponent(classSignupFileMatch[1]), decodeURIComponent(classSignupFileMatch[2]));
  }
  if (url.pathname === "/admin/api/smtp-status" && request.method === "GET") return adminSmtpStatus(request, env);
  if (url.pathname === "/admin/api/smtp-test" && request.method === "POST") return adminSmtpTest(request, env);
  if (url.pathname === "/admin/api/contact-leads" && request.method === "GET") return adminContactLeads(request, env);
  if (url.pathname === "/admin/api/whatsapp-clicks" && request.method === "GET") return adminWhatsappClicks(request, env);
  if (url.pathname === "/admin/api/kalix-clicks" && request.method === "GET") return adminKalixClicks(request, env);
  if (url.pathname === "/admin/api/members" && request.method === "GET") return adminMembers(request, env);
  if (request.method === "GET" && ["/", "/index.html", "/admin", "/admin/", "/admin/index.html"].includes(url.pathname)) return adminPage(request, env);

  return json(request, env, { error: "Not found" }, { status: 404 });
}

async function surveyPage(request: Request, env: Env) {
  if (!env.ASSETS) return json(request, env, { error: "Survey application is unavailable" }, { status: 503 });
  const assetUrl = new URL(request.url);
  assetUrl.pathname = "/survey";
  assetUrl.search = "";
  return env.ASSETS.fetch(new Request(assetUrl.toString(), request));
}

async function surveyResponse(request: Request, env: Env, pathname?: string) {
  const url = new URL(request.url);
  const path = pathname || url.pathname;

  if (path === "/robots.txt") {
    return new Response("User-agent: *\nDisallow: /manage\n", {
      headers: { ...responseHeaders(request, env), "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  if (path === "/api/auth/login" && request.method === "POST") return adminLogin(request, env);
  if (path === "/api/auth/logout" && request.method === "POST") return adminLogout(request, env);
  if (path === "/api/auth/me" && request.method === "GET") return adminMe(request, env);
  if (path === "/api/manage/surveys" && request.method === "GET") return manageSurveyList(request, env);
  if (path === "/api/manage/surveys" && request.method === "POST") return manageSurveyCreate(request, env);

  const manageMatch = path.match(/^\/api\/manage\/surveys\/([^/]+)(?:\/(publish|duplicate|results|export\.csv))?$/);
  if (manageMatch) {
    const id = decodeURIComponent(manageMatch[1]);
    const action = manageMatch[2];
    if (!action && request.method === "GET") return manageSurveyGet(request, env, id);
    if (!action && request.method === "PUT") return manageSurveyUpdate(request, env, id);
    if (!action && request.method === "DELETE") return manageSurveyArchive(request, env, id);
    if (action === "publish" && request.method === "POST") return manageSurveyPublish(request, env, id);
    if (action === "duplicate" && request.method === "POST") return manageSurveyDuplicate(request, env, id);
    if (action === "results" && request.method === "GET") return manageSurveyResults(request, env, id);
    if (action === "export.csv" && request.method === "GET") return manageSurveyExport(request, env, id);
  }

  const publicSurveyMatch = path.match(/^\/api\/public\/surveys\/([^/]+)(?:\/(start))?$/);
  if (publicSurveyMatch) {
    const slug = decodeURIComponent(publicSurveyMatch[1]);
    if (!publicSurveyMatch[2] && request.method === "GET") return publicSurveyGet(request, env, slug);
    if (publicSurveyMatch[2] === "start" && request.method === "POST") return publicSurveyStart(request, env, slug);
  }

  const publicResponseMatch = path.match(/^\/api\/public\/responses\/([^/]+)(?:\/(submit))?$/);
  if (publicResponseMatch) {
    const id = decodeURIComponent(publicResponseMatch[1]);
    if (!publicResponseMatch[2] && request.method === "PUT") return publicSurveySave(request, env, id, false);
    if (publicResponseMatch[2] === "submit" && request.method === "POST") return publicSurveySave(request, env, id, true);
  }

  if (path.startsWith("/api/")) return json(request, env, { error: "Not found" }, { status: 404 });
  if (/\.[a-z0-9]+$/i.test(path) && env.ASSETS) return env.ASSETS.fetch(request);
  return surveyPage(request, env);
}

async function route(request: Request, env: Env, ctx: ExecutionContext) {
  const url = new URL(request.url);
  if(url.pathname==="/api/store/status")return Response.json({enabled:liveReady(env)},{headers:{"Cache-Control":"no-store"}});
  if(["/api/store/quote","/api/store/request"].includes(url.pathname))return liveRequest(request,env);
  if(url.pathname==="/api/store/result" && request.method==="POST"){
    const data=await request.json().catch(()=>null) as {id?:string}|null;
    if(!isLive(env)||!/^cs_live_[a-zA-Z0-9]+$/.test(data?.id||""))return new Response(null,{status:400});
    const row=await env.DB?.prepare("SELECT payment_state,amount_cents FROM store_orders WHERE session_id=?").bind(data?.id).first<{payment_state:string;amount_cents:number}>();
    return Response.json({paid:row?.payment_state==="paid",amount:row?.amount_cents},{headers:{"Cache-Control":"no-store"}});
  }
  if (url.pathname === (isLive(env)?"/api/stripe/webhook":"/api/stripe/test-webhook") && request.method === "POST") return stripeTestWebhook(request, env);
  if (url.pathname === "/api/shipping/quote") return shippingSettings(request,env,false);

  const legacySiteHosts = new Set(["nutriallwellness.com", "www.nutriallwellness.com"]);
  const legacyAdminHost = "admin.nutriallwellness.com";

  if (url.hostname === "www.nutriallwellness.org" || (legacySiteHosts.has(url.hostname) && ["GET", "HEAD"].includes(request.method))) {
    const destination = new URL(request.url);
    destination.hostname = "nutriallwellness.org";
    return Response.redirect(destination.toString(), 301);
  }

  if (url.hostname === legacyAdminHost && ["GET", "HEAD"].includes(request.method) && !url.pathname.startsWith("/api/")) {
    const destination = new URL(request.url);
    destination.hostname = env.ADMIN_HOST || "admin.nutriallwellness.org";
    return Response.redirect(destination.toString(), 301);
  }

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: responseHeaders(request, env) });
  }

  const newsletterHost = url.hostname === "newsletter.nutriallwellness.org";
  const newsletterApi = "/api/newsletter-manage";
  if (url.pathname === newsletterApi + "/auth/login" && request.method === "POST") return adminLogin(request, env);
  if (url.pathname === newsletterApi + "/auth/logout" && request.method === "POST") return adminLogout(request, env);
  if (url.pathname === newsletterApi + "/auth/me" && request.method === "GET") return adminMe(request, env);
  if (url.pathname.startsWith(newsletterApi + "/")) return manageNewsletter(request, env, url.pathname.slice(newsletterApi.length));
  if (newsletterHost && url.pathname === "/") return Response.redirect(`${url.origin}/manage`, 302);
  if (url.pathname === "/newsletter-admin" || url.pathname.startsWith("/newsletter-admin/") || (newsletterHost && (url.pathname === "/manage" || url.pathname.startsWith("/manage/")))) {
    if (!env.ASSETS) return json(request, env, { error: "Newsletter manager is unavailable" }, { status: 503 });
    const target = new URL(request.url); target.pathname = "/newsletter-admin"; target.search = "";
    const asset = await env.ASSETS.fetch(new Request(target.toString(), request));
    const response = new Response(asset.body, asset);
    response.headers.set("Cache-Control", "no-store"); response.headers.set("X-Robots-Tag", "noindex,nofollow");
    return response;
  }
  if (newsletterHost && url.pathname === "/robots.txt") return new Response("User-agent: *\nDisallow: /\n", { headers: { "Content-Type": "text/plain" } });
  if (newsletterHost && !/\.[a-z0-9]+$/i.test(url.pathname)) return new Response("Not found", { status: 404 });

  const recipeHost = url.hostname === "recipes.nutriallwellness.org";
  const recipeManagerPath = url.pathname === "/recipe-admin" || url.pathname.startsWith("/recipe-admin/");
  const recipeManageApi = url.pathname.match(/^\/api\/recipe-manage\/recipes(?:\/([^/]+)(?:\/(publish|unpublish))?)?$/);
  if (url.pathname === "/api/recipe-manage/auth/login" && request.method === "POST") return adminLogin(request, env);
  if (url.pathname === "/api/recipe-manage/auth/logout" && request.method === "POST") return adminLogout(request, env);
  if (url.pathname === "/api/recipe-manage/auth/me" && request.method === "GET") return adminMe(request, env);
  if (recipeManageApi) return manageRecipes(request, env, recipeManageApi[1], recipeManageApi[2]);
  if (url.pathname === "/api/recipe-manage/images") return recipeMedia(request, env);
  const mediaMatch = url.pathname.match(/^\/api\/recipes\/media\/(rim_[a-f0-9]{32})$/);
  if (mediaMatch) return recipeMedia(request, env, mediaMatch[1]);
  if (url.pathname === "/api/recipes" && request.method === "GET") return publicRecipes(request, env);
  const recipeMatch = url.pathname.match(/^\/api\/recipes\/([a-z0-9-]+)$/);
  if (recipeMatch && request.method === "GET") return publicRecipes(request, env, recipeMatch[1]);
  if (recipeHost && url.pathname === "/") return Response.redirect(`${url.origin}/manage`, 302);
  if (recipeManagerPath || (recipeHost && (url.pathname === "/manage" || url.pathname.startsWith("/manage/")))) {
    if (!env.ASSETS) return json(request, env, { error: "Recipe manager is unavailable" }, { status: 503 });
    const target = new URL(request.url); target.pathname = "/recipes-admin"; target.search = "";
    const assetResponse = await env.ASSETS.fetch(new Request(target.toString(), request));
    const response = new Response(assetResponse.body, assetResponse);
    response.headers.set("Cache-Control", "no-store"); response.headers.set("X-Robots-Tag", "noindex,nofollow");
    return response;
  }
  if (recipeHost && url.pathname === "/robots.txt") return new Response("User-agent: *\nDisallow: /\n", { headers: { "Content-Type": "text/plain" } });
  if (recipeHost && !/\.[a-z0-9]+$/i.test(url.pathname) && !url.pathname.startsWith("/api/")) return new Response("Not found", { status: 404 });

  if (env.APP_ENV !== "production" && url.pathname.startsWith("/survey-api/")) {
    return surveyResponse(request, env, url.pathname.slice("/survey-api".length));
  }

  if (url.hostname === "survey.nutriallwellness.org") return surveyResponse(request, env);

  const isAdminHostPage =
    (url.hostname === env.ADMIN_HOST || url.hostname === legacyAdminHost) && !url.pathname.startsWith("/api/");
  if (url.pathname === "/admin" || url.pathname.startsWith("/admin/") || isAdminHostPage) {
    return adminResponse(request, env);
  }

  if (url.pathname === "/api/health" && request.method === "GET") {
    return json(request, env, {
      ok: true,
      service: "nutriall-api",
      environment: env.APP_ENV,
      d1Configured: Boolean(env.DB),
      googleSheetsConfigured: Boolean(
        env.GOOGLE_SHEETS_SPREADSHEET_ID && env.GOOGLE_SHEETS_CLIENT_EMAIL && env.GOOGLE_SHEETS_PRIVATE_KEY,
      ),
    });
  }

  if (url.pathname === "/api/analytics/collect" && request.method === "POST") return collectAnalytics(request, env);
  if (url.pathname === "/api/community-inquiry" && request.method === "POST") return submitCommunityInquiry(request, env, ctx);
  if (url.pathname === "/api/booking-activity" && request.method === "GET") return publicBookingActivity(request, env);
  if (url.pathname === "/api/contact" && request.method === "POST") return submitContact(request, env, ctx);
  if (url.pathname.startsWith("/api/")) return json(request, env, { error: "Not found" }, { status: 404 });
  if (url.pathname === "/sitemap.xml" && request.method === "GET") return recipeSitemap(request, env);
  if (env.ASSETS) return env.ASSETS.fetch(request);
  return json(request, env, { error: "Not found" }, { status: 404 });
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    try {
      const response = await route(request, env, ctx);
      const path = new URL(request.url).pathname;
      if (response.ok && request.method === "POST" && (path.startsWith("/admin/api/orders/") || path === "/admin/api/test-orders" || path === "/api/stripe/test-webhook" || path === "/api/stripe/webhook" || path === "/admin/api/orders")) {
        ctx.waitUntil(flushOrderMail(env));
      }
      return response;
    } catch (error) {
      return serverError(request, env, error instanceof Error ? error.message : undefined);
    }
  },
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(flushOrderMail(env));
  },
};
