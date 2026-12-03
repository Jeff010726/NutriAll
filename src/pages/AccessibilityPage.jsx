import { useTranslation } from "react-i18next";
import { Layout } from "../components/Layout";
import { SiteLink } from "../components/SiteLink";

export function AccessibilityPage() {
  const { t } = useTranslation();
  return <Layout title={t("policy.accessibility") + " | NutriAll"} description={t("policy.accessIntro")}>
    <main className="policy-page">
      <header><h1>{t("policy.accessibility")}</h1><p>{t("policy.accessIntro")}</p></header>
      <div>
        <section><h2>{t("policy.reading")}</h2><p>{t("policy.readingHelp")}</p></section>
        <section><h2>{t("policy.feedback")}</h2><p>{t("policy.feedbackHelp")}</p>
          <SiteLink to="/book">{t("nav.book")}</SiteLink>
        </section>
      </div>
    </main>
  </Layout>;
}
