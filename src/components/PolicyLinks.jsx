import { useTranslation } from "react-i18next";
import { SiteLink } from "./SiteLink";
import { storePolicyLinks } from "../storePolicyContent";

const links = [
  ["nav.privacy", "/privacy"], ["nav.terms", "/terms"],
  ...storePolicyLinks,
  ["policy.accessibility", "/accessibility"],
];

export function PolicyLinks() {
  const { t } = useTranslation();
  return <nav id="footer-policies" className="footer-policies" aria-label={t("policy.label")}>
    {links.map(([key, path]) => <SiteLink key={path} to={path}>{t(key)}</SiteLink>)}
  </nav>;
}
