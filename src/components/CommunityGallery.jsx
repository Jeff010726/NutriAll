import { useTranslation } from "react-i18next";
import "./communityVideo.css";
import { SiteLink } from "./SiteLink";

const videoId = "1ispmn2tlgv68y9HEyjFR1zf116m1c";
const platform = "https://www.ganjingworld.com";

export function CommunityGallery() {
  const { t } = useTranslation();
  const title = t("community.videoTitle");

  return (
    <section id="community-video" className="community-video" aria-labelledby="community-video-title">
      <header>
        <p className="eyebrow">{t("community.galleryEyebrow")}</p>
        <h2 id="community-video-title">{title}</h2>
        <p>{t("community.videoIntro")}</p>
        <a href={platform + "/video/" + videoId} target="_blank" rel="noopener noreferrer">
          {t("community.videoSource")}
        </a>
        <p><SiteLink to="/cgm">{t("nav.cgm")} →</SiteLink></p>
      </header>
      <iframe
        src={platform + "/embed/" + videoId}
        title={title}
        loading="lazy"
        allow="fullscreen; picture-in-picture; encrypted-media"
        allowFullScreen
      />
    </section>
  );
}
