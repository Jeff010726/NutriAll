import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";

async function sandbox(action, data, live=false) {
  const response = await fetch((live?"/api/store/":"/api/local-stripe/") + action, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
  });
  if (!response.ok) throw new Error("Checkout unavailable");
  return response.json();
}

export function SandboxCheckout({ brand, offer, qty, existing, say, live=false }) {
  const [destination,setDestination] = useState({country:"US",name:"",street:"",city:"",state:"",zip:""});
  const [enabled,setEnabled] = useState(!live);
  const [ack,setAck] = useState(false);
  const [reference,setReference] = useState("");
  useEffect(()=>{
    if (!live) return;
    let active=true;
    fetch("/api/store/status").then(r=>r.json()).then(s=>{if(active)setEnabled(s.enabled===true);}).catch(()=>{});
    return ()=>{ active=false; };
  },[live]);
  const [estimate,setEstimate] = useState(null);
  const selection = { brand, offer, qty: offer === "only" ? qty : 1, existing, destination };
  const quoteKey = JSON.stringify([brand,offer,selection.qty,destination.state,destination.zip]);
  const quote = estimate?.key === quoteKey ? estimate : null;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const request = useRef(null);
  const submitting = useRef(false);
  async function checkout() {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError(false);
    try {
      if (!quote?.available) throw new Error("Shipping quote required");
      const fingerprint = JSON.stringify([selection,quote.revision,quote.fee]);
      if (request.current?.fingerprint !== fingerprint) {
        request.current = { fingerprint, attempt: crypto.randomUUID() };
      }
      const response = await sandbox(live?"request":"checkout", { ...selection, ack, revision:quote.revision, fee:quote.fee, attempt: request.current.attempt },live);
      if(live){setReference(response.reference);setBusy(false);}else window.location.assign(response.url);
    } catch {
      setEstimate(null);
      setError(true);
      setBusy(false);
      submitting.current = false;
    }
  }
  async function estimateShipping() {
    setBusy(true); setError(false);
    try {
      const result = await sandbox("quote", {...selection,destination:{country:"US",state:destination.state,zip:destination.zip}},live);
      setEstimate({...result,key:quoteKey});
    } catch { setEstimate(null); setError(true); }
    finally {setBusy(false);}
  }
  if(!enabled)return null;
  if(reference)return <p role="status">{say("Request received. NutriAll will review your details and contact you with the payment link.", "申请已收到。NutriAll 核实资料后会联系你并提供付款链接。")} #{reference.slice(0,8)}</p>;
  return <form className="cgm-sandbox-checkout" onSubmit={event=>{event.preventDefault();checkout();}}>
    <h4>{say("US shipping address","美国收货地址")}</h4>
    {[
      ...(live?[["email",say("Contact email","联系邮箱"),"email"],["phone",say("Delivery phone","收货联系电话"),"tel"]]:[]),
      ["name",say("Recipient name","收件人姓名"),"shipping name"],["street",say("Street address and apartment","街道地址及公寓号"),"shipping address-line1"],
      ["city",say("City","城市"),"shipping address-level2"],["state",say("State (e.g. NY)","州代码（如 NY）"),"shipping address-level1"],
      ["zip",say("ZIP code","邮编"),"shipping postal-code"],
    ].map(([field,label,autocomplete])=><label key={field}>{label}<input required type={field==="email"?"email":field==="phone"?"tel":"text"} autoComplete={autocomplete}
      maxLength={field==="state"?2:field==="zip"?10:180} value={destination[field]||""}
      onChange={e=>setDestination({...destination,[field]:field==="state"?e.target.value.toUpperCase():e.target.value})}/></label>)}
    <button type="button" disabled={busy || destination.state.length!==2 || !/^\d{5}(-\d{4})?$/.test(destination.zip)} onClick={estimateShipping}>{say("Check shipping","查询配送与运费")}</button>
    <div aria-live="polite">{quote && (quote.available ? <>
      <div>{say("Shipping: ","运费：")}USD {(quote.fee/100).toFixed(2)}</div>
      <strong>{(live?say("Quoted amount: ","报价："):say("Test checkout total: ","测试结账合计："))}USD {(quote.total/100).toFixed(2)}</strong>
    </> : say("Shipping is unavailable for this destination and product.","该地址暂不支持配送所选产品。"))}</div>
    {live && <label><input type="checkbox" required checked={ack} onChange={e=>setAck(e.target.checked)}/>{brand==="stelo"
      ? say("I understand Stelo is not for people under 18, using insulin, on dialysis, or with problematic hypoglycemia.","我已了解 Stelo 不适用于未满 18 岁、使用胰岛素、接受透析或存在问题性低血糖的人群。")
      : say("I understand Lingo is for adults 18 or older not using insulin.","我已了解 Lingo 适用于年满 18 岁且未使用胰岛素的人群。")}</label>}
    <button type="submit" disabled={busy || !quote?.available || (offer === "only" && !existing)}>
      {busy ? say("Please wait…","请稍候…") : live?say("Request review and payment link","提交申请并索取付款链接"):say("Test payment with Stripe", "测试付款（Stripe）")}
    </button>
    {live ? <small>{say("Payment is collected after review. Stripe shows the final total including applicable taxes.","审核通过后付款。Stripe 付款页将显示含适用税费的最终金额。")}</small> : <small>{say("Sandbox · use a test card. No money will move.", "沙盒测试，请使用测试卡，不会实际扣款。")}
      {brand === "stelo" && say(" Shipping is included in the test charge. Tax is not calculated in this sandbox.", "本次模拟付款计入运费，沙盒暂未计税。")}</small>}
    {error && <p role="alert">{say("Could not open Stripe. Please try again.", "暂时无法打开 Stripe，请重试。")}</p>}
  </form>;
}

export function SandboxResult({live=false}) {
  const { i18n } = useTranslation();
  const zh = i18n.resolvedLanguage?.startsWith("zh");
  const say = (en, cn) => zh ? cn : en;
  const { hash } = useLocation();
  const cancelled = hash === "#cancelled";
  const id = new URLSearchParams(hash.slice(1)).get("session");
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (cancelled || !id) return;
    let active = true;
    let timer;
    async function verify(remaining) {
      try {
        const data=await sandbox("result", {id},live);
        if(!active)return;
        setResult(data);
        if(live && !data.paid && remaining>0)timer=setTimeout(()=>verify(remaining-1),2000);
      } catch { if(active)setResult({error:true}); }
    }
    verify(8);
    return () => { active=false; clearTimeout(timer); };
  }, [cancelled, id, live]);
  let status = say("Checking Stripe…", "正在向 Stripe 核对付款状态…");
  if (cancelled) status = say("You left the test checkout.", "已退出测试付款。");
  else if (!id || result?.error) status = say("Unable to verify payment. Please try again shortly.", "暂时无法核对付款，请稍后刷新。");
  else if (result) status = result.paid
    ? (live?say("Payment received","已收到付款"):say("Test payment successful", "测试付款成功")) + " · USD " + (result.amount / 100).toFixed(2)
    : say("Stripe has not confirmed payment.", "Stripe 尚未确认付款。");
  return <main className="cgm-page"><section className="cgm-introduction">
    <div><h1>{live?say("Payment status","付款状态"):"Stripe Sandbox"}</h1><p role="status">{status}</p><Link to="/cgm">{say("Return to CGM", "返回 CGM 选购页")}</Link></div>
  </section></main>;
}
