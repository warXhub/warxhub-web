import { getTranslations } from "next-intl/server";
import { loadIslandMap } from "@/lib/island-map";

interface TacticalMapPreviewProps {
  locale: "de" | "en";
}

export async function TacticalMapPreview({ locale }: TacticalMapPreviewProps) {
  const t = await getTranslations({ locale, namespace: "home" });

  const island = await loadIslandMap();
  const live = island !== null && island.pois.length > 0;
  const imageUrl = live ? island.images.de ?? island.images.blank : null;
  const poiCount = live ? island.pois.length : 0;

  return (
    <section className="dashboard-section fn-map-section" id="maps">
      <div className="section-heading">
        <div>
          <p className="eyebrow">
            <span aria-hidden="true" className="eyebrow-mark" />
            {t("mapSection.eyebrow")}
          </p>
          <h2>{t("mapSection.title")}</h2>
        </div>
        <p className="section-intro">{t("mapSection.intro")}</p>
      </div>

      <div className="fn-map-preview" data-map-live={live}>
        {live && imageUrl ? (
          <div className="fn-map-preview-frame fn-map-preview-frame-live">
            {/* Real map image from the cleared provider; no decorative substitute. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt={t("mapSection.title")}
              className="fn-map-preview-image"
              loading="lazy"
              src={imageUrl}
            />
            <span className="fn-map-preview-label">
              {t("status.mapLive", { count: poiCount })}
            </span>
          </div>
        ) : (
          <div className="fn-map-preview-locked" data-map-locked data-status="RIGHTS_LOCKED">
            <span className="status-tag">{t("status.rightsLocked")}</span>
            <p>{t("status.mapLocked")}</p>
          </div>
        )}
        <div className="fn-map-preview-note">
          <a className="button button-secondary" href={`/${locale}/fortnite/map`}>
            {t("status.mapCta")} <span aria-hidden="true">↗</span>
          </a>
          <a className="button button-secondary" href={`/${locale}/fortnite/loadouts`}>
            {t("status.loadoutsCta")}
          </a>
        </div>
      </div>
    </section>
  );
}
