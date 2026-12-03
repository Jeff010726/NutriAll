import { useTranslation } from "react-i18next";
import { SiteLink } from "../components/SiteLink";
import { useLocation } from "react-router-dom";
import { LegacyPolicyRedirect } from "./StorePolicyPage";
import { Layout } from "../components/Layout";
import { getExpansionContent } from "../siteExpansionContent";

export function PrivacyPage() {
  const { i18n, t } = useTranslation();
  const content = getExpansionContent(i18n.resolvedLanguage).privacy;
  const { hash } = useLocation();
  if (hash === "#cookies") return <LegacyPolicyRedirect />;
  return <Layout title={`${content.eyebrow} | NutriAll`} description={content.intro}>
    <main className="policy-page">
      <header><p className="eyebrow">{content.eyebrow}</p><h1>{content.title}</h1><p>{content.intro}</p><small>{content.updated}</small></header>
      <div>
        {content.sections.map(([title, text]) => <section key={title}><h2>{title}</h2><p>{text}</p></section>)}
        <SiteLink to="/policies/cookies">{t("policy.cookies")}</SiteLink>
        <p className="policy-contact">{content.contact}</p>
      </div>
    </main>
  </Layout>;
}
