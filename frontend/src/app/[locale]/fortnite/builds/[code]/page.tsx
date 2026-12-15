import { getTranslations } from "next-intl/server";
import {
  decodeShareCode,
  type FortniteLoadoutInput,
} from "@/lib/fortnite-loadout-model";

export default async function FortniteBuildPage({
  params,
}: {
  params: Promise<{ locale: string; code: string }>;
}) {
  const { locale, code } = await params;
  const t = await getTranslations({ locale, namespace: "fortniteLoadouts" });

  let build: FortniteLoadoutInput | null = null;
  try {
    build = decodeShareCode(decodeURIComponent(code));
  } catch {
    build = null;
  }

  return (
    <div className="dashboard">
      <section className="fn-core-page">
        <header className="fn-map-header">
          <p className="eyebrow">
            <span aria-hidden="true" className="eyebrow-mark" />
            {t("buildEyebrow")}
          </p>
          <div className="fn-map-title-row">
            <h1>{build ? build.name : t("buildInvalidTitle")}</h1>
            <span className="fn-map-demo-badge">
              {build ? t("badgeBuild") : t("badgeInvalid")}
            </span>
          </div>
          {build ? (
            <p className="fn-map-intro">
              {t(`modes.${build.mode}`)} · {t(`playstyles.${build.playstyle}`)}
              {build.author ? ` · ${t("byAuthor", { author: build.author })}` : ""}
            </p>
          ) : (
            <p className="fn-map-intro">{t("buildInvalidBody")}</p>
          )}
        </header>

        {build ? (
          <>
            {build.description ? (
              <p className="fn-core-note" data-build-description>
                {build.description}
              </p>
            ) : null}

            <ol className="fn-lo-slot-list fn-lo-slot-list-large" data-build-slots>
              {build.slots.map((slot) => (
                <li key={`build-${slot.slot}`}>
                  <span className="fn-lo-slot-index">{slot.slot}</span>
                  {slot.weaponId ? (
                    <a
                      href={`/${locale}/fortnite/weapons/${encodeURIComponent(slot.weaponId)}`}
                    >
                      {slot.weaponId}
                    </a>
                  ) : (
                    <span>{slot.label || t("slotEmpty")}</span>
                  )}
                  {slot.weaponId && slot.label ? <em>{slot.label}</em> : null}
                </li>
              ))}
            </ol>

            <div className="fn-core-links">
              <a
                className="button button-primary"
                href={`/${locale}/fortnite/loadouts?code=${encodeURIComponent(code)}`}
              >
                {t("importCta")} <span aria-hidden="true">↗</span>
              </a>
              <a className="button button-secondary" href={`/${locale}/fortnite/weapons`}>
                {t("openWeapons")}
              </a>
              <a className="button button-secondary" href={`/${locale}/fortnite/loadouts`}>
                {t("openLoadouts")}
              </a>
            </div>

            <p className="fn-core-note">{t("shareCodeNote")}</p>
          </>
        ) : (
          <div className="fn-map-blocked" data-build-invalid>
            <h2>{t("buildInvalidTitle")}</h2>
            <p>{t("buildInvalidBody")}</p>
            <p className="fn-map-blocked-reason">SHARE_CODE_INVALID</p>
            <div className="fn-map-blocked-actions">
              <a className="button button-primary" href={`/${locale}/fortnite/loadouts`}>
                {t("openLoadouts")} <span aria-hidden="true">↗</span>
              </a>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
