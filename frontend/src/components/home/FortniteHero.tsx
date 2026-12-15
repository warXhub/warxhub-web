import { getTranslations } from "next-intl/server";
import { ApiStatus } from "@/components/status/ApiStatus";

interface FortniteHeroProps {
  locale: "de" | "en";
}

export async function FortniteHero({ locale }: FortniteHeroProps) {
  const t = await getTranslations({ locale, namespace: "home" });

  return (
    <section className="fn-hero" id="top">
      <div aria-hidden="true" className="fn-hero-backdrop" />

      <div className="fn-hero-copy">
        <p className="eyebrow">
          <span aria-hidden="true" className="eyebrow-mark" />
          {t("hero.eyebrow")}
        </p>
        <h1>
          {t("hero.title")} <span>{t("hero.titleAccent")}</span>
        </h1>
        <p className="fn-hero-lede">{t("hero.lede")}</p>
        <div className="hero-actions">
          <a
            className="button button-primary"
            href={`/${locale}/fortnite/meta`}
          >
            {t("hero.metaButton")} <span aria-hidden="true">↗</span>
          </a>
          <a className="button button-secondary" href={`/${locale}/fortnite/map`}>
            {t("hero.mapButton")} <span aria-hidden="true">↗</span>
          </a>
        </div>
        <p className="hero-caption">{t("hero.caption")}</p>
      </div>

      <aside aria-label={t("panel.title")} className="fn-hero-panel">
        <div className="side-panel-heading">
          <span aria-hidden="true" className="eyebrow-mark" />
          <h2>{t("panel.title")}</h2>
        </div>
        <ul className="fn-hero-panel-rows">
          <li>
            <span>{t("panel.meta")}</span>
            <a href={`/${locale}/fortnite/meta`}>{t("panel.open")} ↗</a>
          </li>
          <li>
            <span>{t("panel.map")}</span>
            <a href={`/${locale}#maps`}>{t("panel.preview")} ↓</a>
          </li>
          <li>
            <span>{t("panel.intel")}</span>
            <a href={`/${locale}/fortnite/intel`}>{t("panel.open")} ↗</a>
          </li>
        </ul>
        <ApiStatus
          labels={{
            title: t("api.title"),
            checking: t("api.checking"),
            online: t("api.online"),
            offline: t("api.offline"),
            detail: t("api.detail"),
          }}
        />
      </aside>
    </section>
  );
}
