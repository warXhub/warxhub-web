import { getTranslations } from "next-intl/server";
import { fetchFortniteWeapons } from "@/lib/api";
import { FortniteWeaponsCatalog } from "@/components/games/FortniteWeapons";

export default async function FortniteWeaponsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { locale } = await params;
  const { q } = await searchParams;
  const initialQuery = typeof q === "string" ? q.slice(0, 60) : "";
  const t = await getTranslations({ locale, namespace: "fortniteCore" });

  let weapons: Awaited<ReturnType<typeof fetchFortniteWeapons>> | null = null;
  try {
    weapons = await fetchFortniteWeapons({});
  } catch {
    weapons = null;
  }
  const live = weapons?.status === "LIVE" && weapons.data.length > 0;

  return (
    <div className="dashboard">
      <section className="fn-core-page">
        <header className="fn-map-header">
          <p className="eyebrow">
            <span aria-hidden="true" className="eyebrow-mark" />
            {t("metaEyebrow")}
          </p>
          <div className="fn-map-title-row">
            <h1>{t("metaTitle")}</h1>
            <span className={`fn-map-demo-badge${live ? " fn-map-live-badge" : ""}`}>
              {live ? t("statusLive") : t("statusGated")}
            </span>
          </div>
          <p className="fn-map-intro">{t("metaIntro")}</p>
        </header>

        {live && weapons ? (
          <FortniteWeaponsCatalog
            weapons={weapons.data}
            season={null}
            initialQuery={initialQuery}
          />
        ) : (
          <div className="fn-map-blocked" data-fn-unavailable>
            <h2>{t("notAvailableTitle")}</h2>
            <p>{t("notAvailableBody")}</p>
            <p className="fn-map-blocked-reason">
              {t("sourceStatus", {
                status: weapons?.status ?? "UNAVAILABLE",
                code: weapons?.messageCode ?? "UPSTREAM_UNAVAILABLE",
              })}
            </p>
            <div className="fn-map-blocked-actions">
              <a className="button button-primary" href={`/${locale}/fortnite/map`}>
                {t("openMap")} <span aria-hidden="true">↗</span>
              </a>
              <a className="button button-secondary" href={`/${locale}/fortnite/community`}>
                {t("openCommunity")}
              </a>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
