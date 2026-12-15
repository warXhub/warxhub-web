import { getTranslations } from "next-intl/server";
import {
  fetchFortniteIslandMap,
  type FortniteIslandMapResponse,
} from "@/lib/api";
import { loadIslandMap } from "@/lib/island-map";
import {
  FortniteMapExplorer,
  type FortniteMapSource,
} from "@/components/games/FortniteMapExplorer";

type Category = FortniteMapSource["pois"][number]["category"];

const CATEGORY_MAP: Record<string, Category> = {
  NAMED_LOCATION: "poi",
  LANDMARK: "landmark",
  LOOT: "loot",
  NPC: "npc",
  EVENT: "event",
};

async function loadRightsPayload(): Promise<FortniteIslandMapResponse | null> {
  try {
    return await fetchFortniteIslandMap();
  } catch {
    return null;
  }
}

export default async function FortniteMapPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { locale } = await params;
  const { q } = await searchParams;
  const initialQuery = typeof q === "string" ? q.slice(0, 80) : "";
  const t = await getTranslations({ locale, namespace: "mapExplorer" });
  const map = await loadIslandMap();

  if (map && map.pois.length > 0) {
    const source: FortniteMapSource = {
      pois: map.pois.map((poi) => ({
        ...poi,
        category: CATEGORY_MAP[poi.category] ?? "poi",
      })),
      imageUrl: map.images.de ?? map.images.blank,
      sourceName: map.sourceName,
      season: map.season,
      attribution: map.attribution,
    };
    return (
      <div className="dashboard">
        <FortniteMapExplorer
          images={map.images}
          initialQuery={initialQuery}
          localPreview={map.localPreview}
          source={source}
        />
      </div>
    );
  }

  const payload = await loadRightsPayload();

  const reasons: Record<string, string> = {
    RIGHTS_NOT_CLEARED: "SOURCE_RIGHTS_NOT_CLEARED",
    PUBLIC_DISABLED: "PUBLIC_RELEASE_DISABLED",
    UPSTREAM_UNAVAILABLE: "MAP_PROVIDER_UNAVAILABLE",
    NOT_CONFIGURED: "MAP_PROVIDER_NOT_CONFIGURED",
  };
  const rights = payload?.rights ?? null;
  const status = payload?.status ?? "UPSTREAM_UNAVAILABLE";

  return (
    <div className="dashboard">
      <section className="fortnite-map-page" data-map-panel="blocked">
        <header className="fn-map-header">
          <p className="eyebrow">
            <span aria-hidden="true" className="eyebrow-mark" />
            {t("eyebrow")}
          </p>
          <div className="fn-map-title-row">
            <h1>{t("title")}</h1>
            <span className="fn-map-demo-badge">{t("blockedTitle")}</span>
          </div>
        </header>

        <div className="fn-map-blocked" data-map-blocked>
          <h2>{payload ? t("blockedTitle") : t("errorTitle")}</h2>
          <p>{payload ? t("blockedBody") : t("errorBody")}</p>
          <dl className="fn-map-blocked-facts">
            <div>
              <dt>
                {t("blockedStatus", { status: rights?.approvalStatus ?? "UNVERIFIED" })}
              </dt>
              <dd>
                {rights?.commercialAllowed ? t("allowed") : t("denied")}
              </dd>
            </div>
            <div>
              <dt>{t("rightsLiveDisplay")}</dt>
              <dd>{rights?.liveDisplayAllowed ? t("allowed") : t("denied")}</dd>
            </div>
            <div>
              <dt>{t("rightsImages")}</dt>
              <dd>{rights?.imageHostingAllowed ? t("allowed") : t("denied")}</dd>
            </div>
            <div>
              <dt>{t("releaseEnabled")}</dt>
              <dd>
                {rights?.publicEnabled ? t("releaseEnabled") : t("releaseDisabled")}
              </dd>
            </div>
          </dl>
          <p className="fn-map-blocked-reason">
            {t("blockedReason", {
              reason: payload?.messageCode ?? reasons[status] ?? status,
            })}
          </p>
          <div className="fn-map-blocked-actions">
            <a className="button button-primary" href={`/${locale}/fortnite/meta`}>
              {t("openMeta")} <span aria-hidden="true">↗</span>
            </a>
            <a className="button button-secondary" href={`/${locale}/fortnite/map`}>
              {t("retry")}
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}

