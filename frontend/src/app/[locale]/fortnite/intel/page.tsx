import { getTranslations } from "next-intl/server";
import {
  fetchFortniteMeta,
  fetchFortniteStudioTools,
  fetchFortniteWeapons,
  fetchFortniteIslandMap,
  type FortniteIslandMapResponse,
} from "@/lib/api";
import { loadIslandMap } from "@/lib/island-map";
import {
  FortniteMapExplorer,
  type FortniteMapSource,
} from "@/components/games/FortniteMapExplorer";
import { FortniteApiLiveSections } from "@/components/games/FortniteApiLiveSections";

type Category = FortniteMapSource["pois"][number]["category"];

const CATEGORY_MAP: Record<string, Category> = {
  NAMED_LOCATION: "poi",
  LANDMARK: "landmark",
  LOOT: "loot",
  NPC: "npc",
  EVENT: "event",
};

type ModuleStatus = "LIVE" | "LOCKED" | "UNAVAILABLE";

export default async function FortniteIntelPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { locale } = await params;
  const { q } = await searchParams;
  const initialQuery = typeof q === "string" ? q.slice(0, 80) : "";
  const t = await getTranslations({ locale, namespace: "fortniteIntel" });

  let island: FortniteIslandMapResponse | null = null;
  try {
    island = await fetchFortniteIslandMap();
  } catch {
    island = null;
  }
  const localMap = await loadIslandMap();
  let arsenal: Awaited<ReturnType<typeof fetchFortniteWeapons>> | null = null;
  try {
    arsenal = await fetchFortniteWeapons({});
  } catch {
    arsenal = null;
  }
  let meta: Awaited<ReturnType<typeof fetchFortniteMeta>> | null = null;
  try {
    meta = await fetchFortniteMeta();
  } catch {
    meta = null;
  }
  let studio: Awaited<ReturnType<typeof fetchFortniteStudioTools>> | null = null;
  try {
    studio = await fetchFortniteStudioTools();
  } catch {
    studio = null;
  }

  const mapLive =
    localMap !== null || (island?.status === "LIVE" && island.data !== null);
  const arsenalLive = arsenal?.status === "LIVE" && arsenal.data.length > 0;
  const news = meta?.status === "LIVE" ? meta.news.slice(0, 5) : [];
  const studioEntries =
    studio?.status === "LIVE"
      ? ((studio.data as unknown as { entries?: unknown[] }).entries?.length ?? 0)
      : 0;

  const statusOf = (live: boolean, known: boolean): ModuleStatus =>
    live ? "LIVE" : known ? "LOCKED" : "UNAVAILABLE";

  const statuses: Array<{
    key: string;
    label: string;
    status: ModuleStatus;
    href: string;
  }> = [
    {
      key: "map",
      label: t("statusMap"),
      status: statusOf(mapLive, island !== null),
      href: `/${locale}/fortnite/map`,
    },
    {
      key: "arsenal",
      label: t("statusArsenal"),
      status: statusOf(arsenalLive, arsenal !== null),
      href: `/${locale}/fortnite/weapons`,
    },
    {
      key: "news",
      label: t("statusNews"),
      status: statusOf(news.length > 0, meta !== null),
      href: `/${locale}/fortnite/intel`,
    },
    {
      key: "creative",
      label: t("statusCreative"),
      status: statusOf(studioEntries > 0, studio !== null),
      href: `/${locale}/fortnite/meta`,
    },
  ];
  const liveCount = statuses.filter((entry) => entry.status === "LIVE").length;
  const overall: "LIVE" | "LOCKED" | "PARTIAL" =
    liveCount === statuses.length ? "LIVE" : liveCount === 0 ? "LOCKED" : "PARTIAL";

  const source: FortniteMapSource | null = localMap
    ? {
        pois: localMap.pois.map((poi) => ({
          ...poi,
          category: CATEGORY_MAP[poi.category] ?? "poi",
        })),
        imageUrl: localMap.images.de ?? localMap.images.blank,
        sourceName: localMap.sourceName,
        season: localMap.season,
        attribution: localMap.attribution,
      }
    : null;
  const mapImages = localMap?.images ?? null;
  const mapLocalPreview = localMap?.localPreview ?? false;

  return (
    <div className="dashboard">
      <section className="fn-core-page fn-intel" data-intel>
        <header className="fn-map-header fn-intel-header">
          <p className="eyebrow">
            <span aria-hidden="true" className="eyebrow-mark" />
            {t("eyebrow")}
          </p>
          <div className="fn-map-title-row">
            <h1>{t("title")}</h1>
            <span
              className={
                "fn-map-demo-badge" + (overall === "LIVE" ? " fn-map-live-badge" : "")
              }
              data-intel-status={overall}
            >
              {overall === "LIVE"
                ? t("statusLive")
                : overall === "PARTIAL"
                  ? t("statusPartial", { live: liveCount, total: statuses.length })
                  : t("statusLocked")}
            </span>
          </div>
          <p className="fn-map-intro">
            {t("statusLine", { live: liveCount, total: statuses.length })}
          </p>
        </header>

        <div className="fn-intel-layout">
          <div className="fn-intel-map" data-intel-map>
            {source ? (
              <FortniteMapExplorer
                compact
                images={mapImages}
                initialQuery={initialQuery}
                localPreview={mapLocalPreview}
                source={source}
              />
            ) : (
              <div className="fn-intel-map-locked" data-intel-map-locked>
                <span className="fn-map-demo-badge">{t("statusLocked")}</span>
                <h2>{t("mapLockedTitle")}</h2>
                <p>{t("mapLockedBody")}</p>
                <p className="fn-map-blocked-reason">
                  {island?.messageCode ?? "MAP_PROVIDER_UNAVAILABLE"}
                </p>
                <div className="fn-core-links">
                  <a
                    className="button button-primary"
                    href={`/${locale}/fortnite/loadouts`}
                  >
                    {t("openLoadouts")} <span aria-hidden="true">↗</span>
                  </a>
                  <a
                    className="button button-secondary"
                    href={`/${locale}/fortnite/weapons`}
                  >
                    {t("openWeapons")}
                  </a>
                </div>
              </div>
            )}
          </div>

          <aside className="fn-intel-status" aria-label={t("statusPanelTitle")}>
            <h2>{t("statusPanelTitle")}</h2>
            <ul>
              {statuses.map((entry) => (
                <li key={entry.key} data-intel-status-row={entry.key}>
                  <span>{entry.label}</span>
                  <strong className={"is-" + entry.status.toLowerCase()}>
                    {entry.status === "LIVE"
                      ? t("rowLive")
                      : entry.status === "LOCKED"
                        ? t("rowLocked")
                        : t("rowUnavailable")}
                  </strong>
                </li>
              ))}
            </ul>
            <p className="fn-core-note">{t("statusNote")}</p>
            <div className="fn-core-links">
              <a className="button button-secondary" href={`/${locale}/fortnite/loadouts`}>
                {t("openLoadouts")}
              </a>
              <a
                className="button button-secondary"
                href={`/${locale}/fortnite/community`}
              >
                {t("openCommunity")}
              </a>
            </div>
          </aside>
        </div>
        <section className="fn-core-section fn-intel-modules" data-intel-modules>
          <div className="fn-intel-modules-head">
            <div>
              <h2>{t("modulesTitle")}</h2>
              <p className="fn-core-note">{t("modulesNote")}</p>
            </div>
            <a className="button button-secondary" href={`/${locale}/fortnite/weapons`}>
              {t("openWeapons")} <span aria-hidden="true">↗</span>
            </a>
          </div>
          <FortniteApiLiveSections
            locale={locale === "en" ? "en" : "de"}
            moduleTabs={["arsenal-shop", "stats-replays", "studio-3d"]}
          />
        </section>

        {news.length > 0 ? (
          <section className="fn-core-section" data-fn-news>
            <h2>{t("newsTitle")}</h2>
            <ul className="fn-core-news">
              {news.map((item) => (
                <li key={item.id}>
                  <h3>{locale === "en" ? item.title.en : item.title.de}</h3>
                  <p>{locale === "en" ? item.body.en : item.body.de}</p>
                  <a
                    className="fn-core-news-link"
                    href={`/${locale}/fortnite/map?q=${encodeURIComponent(
                      locale === "en" ? item.title.en : item.title.de,
                    )}`}
                  >
                    {t("linkToMap")}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </section>
    </div>
  );
}

