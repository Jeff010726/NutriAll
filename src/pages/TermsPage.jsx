import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import { LegacyPolicyRedirect } from "./StorePolicyPage";
import { SiteLink } from "../components/SiteLink";
import { Layout } from "../components/Layout";
import { getExpansionContent } from "../siteExpansionContent";

export function TermsPage() {
  const { i18n, t } = useTranslation();
  const content = getExpansionContent(i18n.resolvedLanguage).terms;
  const { hash } = useLocation();
  if (hash === "#medical") return <LegacyPolicyRedirect />;
  return <Layout title={content.eyebrow + " | NutriAll"} description={content.title}>
    <main className="policy-page">
      <header><p className="eyebrow">{content.eyebrow}</p><h1>{content.title}</h1><small>{content.updated}</small></header>
      <div>
        {content.sections.map(([title, text]) => <section key={title}><h2>{title}</h2><p>{text}</p></section>)}
        <nav className="policy-links" aria-label={t("policy.label")}>
          <SiteLink to="/policies/medical">{t("policy.medical")}</SiteLink>
          <SiteLink to="/policies/payment">{t("policy.payment")}</SiteLink>
        </nav>
      </div>
    </main>
  </Layout>;
}
