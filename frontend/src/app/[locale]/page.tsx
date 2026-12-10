import { getTranslations } from "next-intl/server";
import { GameBadge } from "@/components/icons/GameBadge";
import type { GameSlug } from "@/components/layout/GameSwitcher";
import { ApiStatus } from "@/components/status/ApiStatus";

const featureKeys = ["meta", "maps", "community"] as const;
const secondaryGameSlugs = ["warzone", "bf6", "apex"] as const satisfies readonly GameSlug[];

type HomePageProps = {
  params: Promise<{ locale: string }>;
};

export default async function HomePage({ params }: HomePageProps) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "home" });

  return (
    <div className="dashboard">
      <section className="dashboard-hero" id="top">
        <div className="dashboard-hero-copy">
          <p className="eyebrow">
            <span className="eyebrow-mark" aria-hidden="true" />
            {t("eyebrow")}
          </p>
          <h1>
            {t("title")} <span>{t("titleAccent")}</span>
          </h1>
          <p className="dashboard-lede">{t("intro")}</p>
          <div className="hero-actions">
            <a
              className="button button-primary"
              href={`/${locale}/fortnite/meta`}
            >
              {t("primaryAction")}
              <span aria-hidden="true">↗</span>
            </a>
            <a className="button button-secondary" href={`/${locale}#games`}>
              {t("secondaryAction")}
              <span aria-hidden="true">↓</span>
            </a>
          </div>
          <p className="hero-caption">{t("caption")}</p>
        </div>

        <ApiStatus
          labels={{
            title: t("api.title"),
            checking: t("api.checking"),
            online: t("api.online"),
            offline: t("api.offline"),
            detail: t("api.detail"),
          }}
        />
      </section>

      <section className="dashboard-section home-game-section" id="games">
        <div className="section-heading">
          <div>
            <p className="eyebrow">
              <span className="eyebrow-mark" aria-hidden="true" />
              {t("gamesEyebrow")}
            </p>
            <h2>{t("gamesTitle")}</h2>
          </div>
          <p className="section-intro">{t("gamesIntro")}</p>
        </div>
        <div className="home-game-grid">
          {secondaryGameSlugs.map((game) => (
            <a
              className="home-game-card"
              data-game={game}
              href={`/${locale}/${game}/meta`}
              key={game}
            >
              <div className="home-game-card-top">
                <GameBadge game={game} size="large" />
                <span className="home-game-card-label">
                  {t(`games.${game}.eyebrow`)}
                </span>
              </div>
              <h3>{t(`games.${game}.name`)}</h3>
              <p>{t(`games.${game}.description`)}</p>
              <span className="home-game-card-link">
                {t("openGame")} <span aria-hidden="true">↗</span>
              </span>
            </a>
          ))}
        </div>
      </section>

      <section className="dashboard-section" id="meta">
        <div className="section-heading">
          <div>
            <p className="eyebrow">
              <span className="eyebrow-mark" aria-hidden="true" />
              {t("focusEyebrow")}
            </p>
            <h2>{t("focusTitle")}</h2>
          </div>
          <p className="section-intro">{t("focusIntro")}</p>
        </div>

        <div className="feature-grid">
          {featureKeys.map((key, index) => (
            <a
              className="feature-card"
              href={
                key === "meta"
                  ? `/${locale}/fortnite/meta`
                  : `/${locale}#${key}`
              }
              key={key}
              id={key === "meta" ? undefined : `${key}-card`}
            >
              <div className="feature-card-top">
                <span className="feature-number">0{index + 1}</span>
                <span className="feature-symbol" aria-hidden="true">
                  <span>{t(`features.${key}.mark`)}</span>
                </span>
              </div>
              <p className="feature-label">{t(`features.${key}.label`)}</p>
              <h3>{t(`features.${key}.title`)}</h3>
              <p className="feature-description">
                {t(`features.${key}.description`)}
              </p>
              <span className="feature-link">
                {t("openSection")} <span aria-hidden="true">↗</span>
              </span>
            </a>
          ))}
        </div>
      </section>

      <section className="dashboard-section" id="intel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">
              <span className="eyebrow-mark" aria-hidden="true" />
              {t("intelEyebrow")}
            </p>
            <h2>{t("intelTitle")}</h2>
          </div>
          <p className="section-intro">{t("intelIntro")}</p>
        </div>
        <div className="intel-empty-state">
          <span className="intel-empty-icon" aria-hidden="true">
            +
          </span>
          <div>
            <h3>{t("intelEmptyTitle")}</h3>
            <p>{t("intelEmptyDescription")}</p>
          </div>
          <span className="status-tag">{t("comingSoon")}</span>
        </div>
      </section>

      <section className="dashboard-section" id="community">
        <div className="community-callout">
          <div>
            <p className="eyebrow">
              <span className="eyebrow-mark" aria-hidden="true" />
              {t("communityEyebrow")}
            </p>
            <h2>{t("communityTitle")}</h2>
            <p>{t("communityDescription")}</p>
          </div>
        </div>
      </section>

      <section className="dashboard-section" id="build-creator">
        <div className="build-creator-card">
          <div>
            <p className="eyebrow">
              <span className="eyebrow-mark" aria-hidden="true" />
              {t("buildEyebrow")}
            </p>
            <h2>{t("buildTitle")}</h2>
            <p>{t("buildDescription")}</p>
          </div>
          <span className="status-tag">{t("comingSoon")}</span>
        </div>
      </section>

      <section className="dashboard-section" id="maps">
        <div className="map-quick-access">
          <div>
            <p className="eyebrow">
              <span className="eyebrow-mark" aria-hidden="true" />
              {t("mapEyebrow")}
            </p>
            <h2>{t("mapTitle")}</h2>
            <p>{t("mapDescription")}</p>
          </div>
          <span className="map-grid-mark">
            {t("mapGridMark")}
          </span>
        </div>
      </section>

      <section className="dashboard-section" id="profile">
        <div className="build-creator-card">
          <div>
            <p className="eyebrow">
              <span className="eyebrow-mark" aria-hidden="true" />
              {t("profileEyebrow")}
            </p>
            <h2>{t("profileTitle")}</h2>
            <p>{t("profileDescription")}</p>
          </div>
          <span className="status-tag">{t("comingSoon")}</span>
        </div>
      </section>
    </div>
  );
}
