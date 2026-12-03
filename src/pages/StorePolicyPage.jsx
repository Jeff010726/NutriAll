import { useTranslation } from "react-i18next";
import { Navigate, useLocation } from "react-router-dom";
import { Layout } from "../components/Layout";
import { SiteLink } from "../components/SiteLink";
import { getExpansionContent } from "../siteExpansionContent";
import { storePolicyContent } from "../storePolicyContent";

const oldDestinations = new Map([
  ["#pricing", "/policies/payment"], ["#shipping", "/policies/shipping"],
  ["#returns", "/policies/returns-refunds"], ["#cancellation", "/policies/cancellations"],
  ["#suitability", "/cgm#cgm-eligibility"], ["#contact", "/policies/contact"],
  ["#medical", "/policies/medical"], ["#cookies", "/policies/cookies"],
]);

export function LegacyPolicyRedirect() {
  const { hash, search } = useLocation();
  const [pathname, anchor] = (oldDestinations.get(hash) || "/policies/payment").split("#");
  return <Navigate replace to={{ pathname, search, hash: anchor || "" }} />;
}

export function StorePolicyPage({ slug, label }) {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage || "en";
  const content = getExpansionContent(language);
  const title = t(label);
  let sections;
  if (slug === "cookies") {
    sections = [[t("policy.cookieStorage"), t("policy.cookieUse")], [t("policy.cookieSettings"), t("policy.cookieControls")]];
  } else if (slug === "medical") {
    sections = [content.terms.sections[0], content.terms.sections[2], content.terms.sections[4]];
  } else {
    sections = (storePolicyContent[language.split("-")[0]] || storePolicyContent.en)[slug];
  }
  return <Layout title={title + " | NutriAll"} description={sections[0][1]}>
    <main className="policy-page">
      <header><h1>{title}</h1><small>{content.terms.updated}</small></header>
      <div>
        {sections.map(([heading, body]) => <section key={heading}><h2>{heading}</h2><p>{body}</p></section>)}
        {slug === "contact" && <p><a href="mailto:xtdiabetescare@outlook.com">xtdiabetescare@outlook.com</a></p>}
        <nav className="policy-links" aria-label={t("policy.label")}>
          {slug === "cookies" && <SiteLink to="/privacy">{t("nav.privacy")}</SiteLink>}
          {slug === "medical" && <SiteLink to="/terms">{t("nav.terms")}</SiteLink>}
          {slug === "cancellations" && <SiteLink to="/policies/returns-refunds">{t("policy.returns")}</SiteLink>}
          {slug === "contact"
            ? <SiteLink to="/book">{t("nav.book")}</SiteLink>
            : <SiteLink to="/policies/contact">{t("policy.contact")}</SiteLink>}
        </nav>
      </div>
    </main>
  </Layout>;
}
