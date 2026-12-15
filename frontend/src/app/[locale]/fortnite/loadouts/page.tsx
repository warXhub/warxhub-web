import { getTranslations } from "next-intl/server";
import { fetchFortniteWeapons } from "@/lib/api";
import { FortniteLoadouts } from "@/components/games/FortniteLoadouts";

export default async function FortniteLoadoutsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ code?: string }>;
}) {
  const { locale } = await params;
  const { code } = await searchParams;
  const t = await getTranslations({ locale, namespace: "fortniteLoadouts" });

  let response: Awaited<ReturnType<typeof fetchFortniteWeapons>> | null = null;
  try {
    response = await fetchFortniteWeapons({});
  } catch {
    response = null;
  }
  const catalogLive =
    response !== null && response.status === "LIVE" && response.data.length > 0;
  const weapons = catalogLive && response
    ? response.data.map((weapon) => ({
        id: weapon.id,
        name: weapon.name,
        category: weapon.category,
      }))
    : [];

  return (
    <div className="dashboard">
      <section className="fn-core-page">
        <header className="fn-map-header">
          <p className="eyebrow">
            <span aria-hidden="true" className="eyebrow-mark" />
            {t("eyebrow")}
          </p>
          <div className="fn-map-title-row">
            <h1>{t("title")}</h1>
            <span className={`fn-map-demo-badge${catalogLive ? " fn-map-live-badge" : ""}`}>
              {catalogLive ? t("badgeLive") : t("badgeLocal")}
            </span>
          </div>
          <p className="fn-map-intro">{t("intro")}</p>
        </header>

        <div className="fn-core-hub-grid">
          <article className="fn-core-hub-card">
            <h2>{t("guideTitle")}</h2>
            <p>{t("guideBody")}</p>
            <a className="button button-secondary" href={`/${locale}/fortnite/weapons`}>
              {t("openWeapons")} <span aria-hidden="true">↗</span>
            </a>
          </article>
          <article className="fn-core-hub-card">
            <h2>{t("shareTitle")}</h2>
            <p>{t("shareBody")}</p>
            <a className="button button-secondary" href={`/${locale}/fortnite/community`}>
              {t("openCommunity")} <span aria-hidden="true">↗</span>
            </a>
          </article>
        </div>

        <FortniteLoadouts
          weapons={weapons}
          catalogLive={catalogLive}
          initialCode={typeof code === "string" ? code : null}
        />

        <p className="fn-core-note">{t("rightsNote")}</p>
      </section>
    </div>
  );
}
