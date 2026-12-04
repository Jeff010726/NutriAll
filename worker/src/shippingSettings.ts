import { adminJson, requireAdmin } from "./admin";
import { getDb } from "./db";
import type { Env } from "./types";

const states = "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" ");
type Zone = {name:string; enabled:boolean; brand:string; states:string[]; zips:string[]; fee:number; freeAt:number|null};
type Settings = {revision:number; rules:string};

function validZone(z:Zone) {
  const money = (v:number) => Number.isSafeInteger(v) && v >= 0 && v <= 10000000;
  return z && typeof z.name === "string" && z.name.trim().length > 0 && z.name.length <= 60 &&
    typeof z.enabled === "boolean" && ["lingo","stelo","both"].includes(z.brand) &&
    Array.isArray(z.states) && z.states.length > 0 && z.states.length <= states.length && z.states.every(s=>states.includes(s)) &&
    Array.isArray(z.zips) && z.zips.length <= 100 && z.zips.every(p=>typeof p==="string" && /^(?:\d{5}|\d{1,4}\*)$/.test(p)) &&
    money(z.fee) && (z.freeAt===null || money(z.freeAt)) && (z.brand!=="lingo" || z.fee===0);
}

export async function shippingSettings(req:Request,env:Env,admin:boolean) {
  const response=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
  if(admin){
    const denied=await requireAdmin(req,env);
    if(denied)return denied;
  }
  const db=getDb(env);
  if(admin && req.method==="PUT"){
    if(req.headers.get("Origin")!==new URL(req.url).origin)return response({error:"Forbidden"},403);
    const data=await req.json().catch(()=>null) as {zones:Zone[];revision:number}|null;
    if(!data || !Number.isSafeInteger(data.revision) || !Array.isArray(data.zones) || data.zones.length>80 || !data.zones.every(validZone)){
      return response({error:"Check zone names, US state codes, ZIP filters and nonnegative USD amounts. Lingo shipping must be free."},400);
    }
    const result=await db.prepare("UPDATE shipping_settings SET rules=?,revision=revision+1 WHERE id=1 AND revision=?")
      .bind(JSON.stringify(data.zones),data.revision).run();
    if(!result.meta.changes)return response({error:"Settings changed in another window. Reload before saving."},409);
    return response({revision:data.revision+1});
  }
  if(req.method!=="GET")return response({error:"Method not allowed"},405);
  const row=await db.prepare("SELECT revision,rules FROM shipping_settings WHERE id=1").first<Settings>();
  if(!row)return response({error:"Shipping settings unavailable"},503);
  const zones:Zone[]=JSON.parse(row.rules);
  if(admin)return adminJson(req,env,{zones,revision:row.revision,states});
  const q=new URL(req.url).searchParams;
  const state=q.get("state")||"", zip=q.get("zip")||"", brand=q.get("brand")||"", subtotal=Number(q.get("subtotal"));
  if(q.get("country")!=="US" || !states.includes(state) || !/^\d{5}(?:-\d{4})?$/.test(zip) || !["lingo","stelo"].includes(brand) ||
    !Number.isSafeInteger(subtotal) || subtotal<=0)return response({error:"Invalid destination or subtotal"},400);
  const zone=zones.find(z=>z.enabled && (z.brand==="both" || z.brand===brand) && z.states.includes(state) &&
    (!z.zips.length || z.zips.some(p=>p.endsWith("*")?zip.startsWith(p.slice(0,-1)):zip.slice(0,5)===p)));
  if(!zone)return response({available:false,revision:row.revision});
  const fee=brand==="lingo" || (zone.freeAt!==null && subtotal>=zone.freeAt)?0:zone.fee;
  return response({available:true,revision:row.revision,zone:zone.name,fee});
}
