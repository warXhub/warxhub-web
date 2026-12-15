import { getTranslations } from "next-intl/server";
import { fetchFortniteWeapons } from "@/lib/api";
import { FortniteWeaponDetail } from "@/components/games/FortniteWeapons";

export default async function FortniteWeaponDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  const t = await getTranslations({ locale, namespace: "fortniteCore" });
  const decodedId = decodeURIComponent(id);

  let response: Awaited<ReturnType<typeof fetchFortniteWeapons>> | null = null;
  try {
    response = await fetchFortniteWeapons({});
  } catch {
    response = null;
  }

  const weapon =
    response?.status === "LIVE"
      ? response.data.find((entry) => entry.id === decodedId)
      : undefined;

  return (
    <div className="dashboard">
      <section className="fn-core-page">
        <header className="fn-map-header">
          <p className="eyebrow">
            <span aria-hidden="true" className="eyebrow-mark" />
            {t("detailEyebrow")}
          </p>
          <div className="fn-map-title-row">
            <h1>{t("notAvailableTitle")}</h1>
            <span className="fn-map-demo-badge">{t("statusGated")}</span>
          </div>
        </header>

        {weapon ? (
          <FortniteWeaponDetail weapon={weapon} locale={locale} />
        ) : (
          <div className="fn-map-blocked" data-fn-unavailable>
            <h2>{t("notAvailableTitle")}</h2>
            <p>{t("notAvailableBody")}</p>
            <p className="fn-map-blocked-reason">
              {t("sourceStatus", {
                status: response?.status ?? "UNAVAILABLE",
                code: response?.messageCode ?? "UPSTREAM_UNAVAILABLE",
              })}
            </p>
            <div className="fn-map-blocked-actions">
              <a className="button button-primary" href={`/${locale}/fortnite/map`}>
                {t("openMap")} <span aria-hidden="true">↗</span>
              </a>
              <a className="button button-secondary" href={`/${locale}/fortnite/weapons`}>
                {t("backToCatalog")}
              </a>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
