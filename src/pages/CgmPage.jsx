import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { ArrowRight, Minus, Plane, Plus } from "lucide-react";
import { Layout } from "../components/Layout";
import { SiteLink } from "../components/SiteLink";
import { asset } from "../lib";
import "./cgm.css";
import { SandboxCheckout } from "./SandboxCheckout";

const products = {
  lingo: {
    name: "Lingo", maker: "Abbott", chineseMaker: "雅培", days: 14,
    site: "https://www.hellolingo.com/",
    zh: "了解身体对饮食与生活方式的反应。Lingo 是雅培推出的非处方连续葡萄糖监测系统，通过佩戴于上臂后侧的小型传感器监测组织间液葡萄糖变化，并通过手机 App 展示趋势，帮助用户了解饮食、运动和生活习惯与葡萄糖波动之间的关系。",
    en: "Lingo by Abbott is an over-the-counter continuous glucose monitoring system designed to help eligible adults understand how food, physical activity and everyday habits relate to glucose patterns. The wearable biosensor provides glucose insights for up to 14 days through the Lingo app. Selected NutriAll packages include professional glucose data interpretation and nutrition guidance from a registered dietitian.",
  },
  stelo: {
    name: "Stelo", maker: "Dexcom", chineseMaker: "德康", days: 15,
    site: "https://www.stelo.com/",
    zh: "看见葡萄糖变化，做出更有依据的健康选择。Stelo 是 Dexcom 推出的非处方连续葡萄糖监测系统，通过可穿戴传感器及手机 App 展示葡萄糖趋势，帮助用户了解饮食、运动和日常活动与葡萄糖水平的关系。",
    en: "Stelo by Dexcom is an over-the-counter continuous glucose monitoring system for eligible adults who are not using insulin. Each wearable biosensor provides glucose monitoring for up to 15 days. Selected NutriAll packages include professional glucose data interpretation and personalized nutrition education from a registered dietitian.",
  },
};
const offers = [
  { id: "only", name: ["CGM Only", "单买传感器"], note: ["Existing patients only. $44.90 for one, $42.90 each for two or more.", "现有患者专享。1 个 $44.90，买 2 个及以上，每个 $42.90。"] },
  { id: "starter", price: 69, name: ["Starter", "基础解读套餐"], note: ["1 sensor + 15-min Dietitian Report", "1 个传感器 + 15 分钟营养师数据解读"] },
  { id: "extended", price: 129, name: ["Extended", "延伸解读套餐"], note: ["2 sensors + 30-min Dietitian Report", "2 个传感器 + 30 分钟营养师数据解读"] },
  { id: "education", price: 179, name: ["Education", "解读与课程套餐"], note: ["CGM + 30-min Dietitian Report + Diabetes Self-Management Education Class Access", "CGM + 30 分钟营养师数据解读 + 糖尿病自我管理教育课程参与资格"] },
];
const money = cents => (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
const photo = name => asset("cgm/" + name + ".webp");

const galleries = {
  lingo: [
    ["lingo-box", "Sensor and packaging", "传感器与包装"],
    ["lingo-apply", "Applying the sensor", "安装传感器"],
    ["lingo-wear", "Sensor on the arm", "上臂佩戴"],
    ["lingo-readings", "Viewing a reading", "查看读数"],
    ["lingo-app", "Lingo app", "Lingo 应用界面"],
  ],
  stelo: [
    ["stelo-sensor", "Sensor close-up", "传感器正面"],
    ["stelo-angles", "Sensor side view", "传感器侧面"],
    ["stelo-system", "Sensor and app", "传感器与应用"],
    ["stelo-on-arm", "Sensor on the arm", "上臂佩戴"],
    ["stelo-closeup", "Adhesive patch detail", "佩戴贴片细节"],
  ],
};

function SensorGallery({ brand, say }) {
  const [index, setIndex] = useState(0);
  const images = galleries[brand];
  const [file, en, cn] = images[index];
  return <div className="cgm-gallery">
    <figure className="cgm-gallery-stage">
      <img key={file} src={photo(file)} alt={products[brand].name + " · " + say(en, cn)} />
      <figcaption><span>{say(en, cn)}</span><span>{index + 1} / {images.length}</span></figcaption>
    </figure>
    <div className="cgm-thumbs" role="group" aria-label={say("Product photos", "产品图片")}>
      {images.map(([src, english, chinese], i) =>
        <button type="button" key={src} aria-label={say(english, chinese)} aria-pressed={index === i} onClick={() => setIndex(i)}>
          <img src={photo(src)} alt="" />
        </button>)}
    </div>
  </div>;
}

export function CgmPage() {
  const { i18n } = useTranslation();
  const zh = i18n.resolvedLanguage?.startsWith("zh");
  const say = (en, cn) => zh ? cn : en;
  const [params] = useSearchParams();
  const [selected, setSelected] = useState(params.get("brand") === "stelo" ? "stelo" : "lingo");
  const [offer, setOffer] = useState(offers[1]);
  const [qty, setQty] = useState(1);
  const [existing, setExisting] = useState(false);
  const product = products[selected];
  const title = say("CGM & Metabolic Health", "连续葡萄糖监测与代谢健康管理");
  const intro = say("Compare two wearable glucose sensors and choose the support you want from a NutriAll registered dietitian.", "比较两款戴在上臂的葡萄糖传感器，按需要选择营养师数据解读和教育课程。");
  const shipping = brand => brand === "lingo" ? say("Shipping and tax included", "已含运费和税费") : say("Shipping and tax are additional", "运费和适用税费另计");
  const duration = days => say("Up to " + days + " days", "最长 " + days + " 天");
  const only = offer.id === "only";
  const unit = qty === 1 ? 4490 : 4290;
  const price = only ? qty * unit : offer.price * 100;
  const lingoGuidance = [
    say("Lingo is for adults aged 18 or older who do not use insulin.", "Lingo 适用于年满 18 岁且未使用胰岛素的成年人。"),
    say("Lingo cannot be used to diagnose diabetes or other diseases.", "Lingo 不能用于诊断糖尿病或其他疾病。"),
    say("Consult a healthcare professional before taking any medical action based on Lingo readings, including changing medication.", "如果想根据 Lingo 读数调整药物或采取其他医疗措施，请先咨询医疗专业人员。"),
  ];
  const steloGuidance = [
    say("You use insulin.", "正在使用胰岛素。"),
    say("You are receiving dialysis.", "正在接受透析治疗。"),
    say("You experience problematic hypoglycemia.", "存在问题性低血糖（problematic hypoglycemia）。"),
    say("You are under 18.", "未满 18 岁。"),
  ];
  const specs = [
    [say("Manufacturer", "制造商"), "Abbott", "Dexcom"],
    [say("One sensor", "单个传感器"), duration(14), duration(15)],
    [say("Two in sequence", "两个依次佩戴"), duration(28), duration(30)],
    [say("Phone app", "手机应用"), "Lingo App", "Stelo App"],
    [say("Data sharing", "专业数据共享"), say("Data export", "数据导出"), "Dexcom Clarity"],
    [say("Shipping and tax", "运费和税费"), shipping("lingo"), shipping("stelo")],
  ];
  const call = <SiteLink className="button button-primary" to="/book">{say("Book a free 15-minute call", "预约 15 分钟免费电话")} <ArrowRight size={18} /></SiteLink>;
  return <Layout title={title + " | NutriAll"} description={intro}>
    <main className="cgm-page">
      <div className="cgm-wrap">
        <header className="cgm-introduction">
          <h1>{say("Continuous glucose monitors", "连续葡萄糖监测仪")}</h1>
          <p>{intro}</p>
        </header>
        <section id="cgm-packages"><div className="cgm-shop-heading">
          <h2>{say("Choose your CGM", "选择适合你的 CGM")}</h2>
          <fieldset className="cgm-brand-choice"><legend>{say("Sensor brand", "传感器品牌")}</legend>
            {Object.entries(products).map(([id,item]) => <button type="button" key={id} aria-pressed={selected === id} onClick={() => setSelected(id)}>{item.maker} {item.name}</button>)}
          </fieldset></div>
            <div className="cgm-checkout">
              <SensorGallery key={selected} brand={selected} say={say}/>
              <div className="cgm-purchase">
                <small className="cgm-maker">{product.maker}</small>
                <h3>{product.name}</h3>
                <p>{duration(product.days)} / {say("sensor", "个传感器")}</p>
                <fieldset className="cgm-options"><legend>{say("Select a package", "选择套餐")}</legend>
              {offers.map(item => <label key={item.id} className="cgm-option">
                <input type="radio" name="package" checked={offer.id === item.id} onChange={() => setOffer(item)}/>
                <span><b>{say(...item.name)}</b><small>{say(...item.note)}</small></span>
                <strong>{item.price ? "$" + item.price : money(only ? unit : 4490)}</strong>
              </label>)}
            </fieldset><aside className="cgm-summary">
              <p>{product.name} · {say(...offer.name)}</p>
              {only && <><label className="cgm-patient"><input type="checkbox" checked={existing} onChange={e => { setExisting(e.target.checked); if (!e.target.checked) setQty(1); }}/>{say("I am an existing NutriAll patient", "我是 NutriAll 的现有患者")}</label>
                <div className="cgm-quantity"><span>{say("Sensors", "传感器数量")}</span><button aria-label={say("Decrease quantity", "减少数量")} disabled={!existing || qty <= 1} onClick={() => setQty(q => q - 1)}><Minus size={16}/></button><output>{qty}</output><button aria-label={say("Increase quantity", "增加数量")} disabled={!existing} onClick={() => setQty(q => q + 1)}><Plus size={16}/></button></div></>}
              <div aria-live="polite"><small>{only ? qty + " × " + money(unit) : say(...offer.note)}</small><div className="cgm-total"><span>{selected === "lingo" ? say("Total", "合计") : say("Subtotal", "小计")}</span><strong>{money(price)} USD</strong></div><small>{shipping(selected)}</small></div>
              <SandboxCheckout key={selected} live={!import.meta.env.DEV} brand={selected} offer={offer.id} qty={qty} existing={existing} say={say} />
              <p>{say("We review suitability before arranging delivery. If you choose a service package, we will arrange the dietitian review or class after monitoring.", "我们会先确认产品是否适合你，再安排交付。选择服务套餐后，监测结束时会按套餐安排营养师解读或课程。")}</p>
              <nav className="policy-links" aria-label={say("Store policies", "商店政策")}>
                <SiteLink to="/policies/payment">{say("Payment", "付款与定价")}</SiteLink>
                <SiteLink to="/policies/shipping">{say("Shipping", "配送")}</SiteLink>
                <SiteLink to="/policies/returns-refunds">{say("Returns & refunds", "退货与退款")}</SiteLink>
              </nav>
              {call}
            </aside></div></div>
        <div id="cgm-specs" className="cgm-comparison">
          <div><h2>{say("Compare the sensors", "两款传感器怎么选？")}</h2>
            <p>{say("Both are over-the-counter CGMs worn on the back of the upper arm. They connect by Bluetooth and support trends and lifestyle logging. Check the manufacturer’s compatible phone list and app features. Actual wear time may be shorter.", "两款都是无需处方的连续葡萄糖监测仪，戴在上臂后侧，通过蓝牙连接手机，可查看趋势、记录生活习惯。手机兼容性与具体功能请以各品牌说明为准，实际佩戴时间可能短于标注的最长周期。")}</p>
          </div>
          <table><thead><tr><th scope="col">{say("Specification", "规格")}</th>{Object.values(products).map(item =>
            <th scope="col" key={item.name}>{item.name}</th>
          )}</tr></thead>
            <tbody>{specs.map(([label, lingo, stelo]) => <tr key={label}><th scope="row">{label}</th><td>{lingo}</td><td>{stelo}</td></tr>)}</tbody>
          </table>
        </div>

        </section>
        <div id="cgm-brands">
          {Object.entries(products).map(([id, item]) => <section key={id} id={id} className="cgm-profile">
            <img className="cgm-profile-life" src={photo(id + "-life")} alt={item.name + say(" worn on the upper arm", " 上臂佩戴效果")}/>
            <div className="cgm-profile-copy">
              <p className="cgm-maker">{zh ? item.chineseMaker : item.maker}</p>
              <h2>{item.name}</h2>
              <p>{item[zh ? "zh" : "en"]}</p>
              <p className="cgm-wear">{duration(item.days)} / {say("sensor", "个传感器")}</p>
              <a href={item.site} target="_blank" rel="noreferrer">{say("Visit", "查看")} {item.name} {say("website", "官网")} ↗</a>
            </div>
          </section>)}
        </div>
        <section id="cgm-eligibility" className="cgm-safety" aria-labelledby="cgm-safety-title">
          <header className="cgm-safety-intro">
            <h2 id="cgm-safety-title">{say("Before you use a sensor", "使用传感器前")}</h2>
            <p>{say("If readings differ from how you feel, follow the manufacturer’s instructions and seek professional guidance. Consult a healthcare professional before adjusting medication.", "如果读数与你的症状不一致，请遵循品牌说明并寻求专业指导。调整药物前请先咨询医疗专业人员。")}</p>
          </header>
          <div className="cgm-safety-brands">
            <section aria-labelledby="lingo-limits">
              <h3 id="lingo-limits">Lingo <span>{say("Usage guidance", "适用条件")}</span></h3>
              <ul>{lingoGuidance.map(line => <li key={line}>{line}</li>)}</ul>
            </section>
            <section aria-labelledby="stelo-limits">
              <h3 id="stelo-limits">Stelo <span>{say("Who should not use it", "不适用人群")}</span></h3>
              <ul>{steloGuidance.map(line => <li key={line}>{line}</li>)}</ul>
              <label className="cgm-safety-confirm">
                <input type="checkbox" />
                {say("I understand these restrictions before receiving Stelo.", "领取 Stelo 前，我确认已了解以上使用限制。")}
              </label>
            </section>
          </div>
          <aside className="cgm-travel" aria-labelledby="lingo-travel">
            <div>
              <Plane aria-hidden="true" size={26}/>
              <h3 id="lingo-travel">{say("Traveling to China with Lingo", "带 Lingo 从美国前往中国")}</h3>
            </div>
            <p>{say("Download the Lingo app and apply the sensor before leaving the U.S. Initial setup and pairing require a U.S. phone number. Once paired before departure, that sensor should continue to work in China.", "请在离开美国前下载 Lingo App 并佩戴传感器。首次设置和配对需要美国手机号码。在美国完成配对后，预计可以在中国继续使用这枚传感器。")}</p>
          </aside>
        </section>

      </div>
    </main>
  </Layout>;
}
