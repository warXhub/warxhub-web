import { getTranslations } from "next-intl/server";
import { GameBadge } from "@/components/icons/GameBadge";
import type { GameSlug } from "@/components/layout/GameSwitcher";
import type { routing } from "@/i18n/routing";

type Locale = (typeof routing.locales)[number];

const gameSlugs: readonly (GameSlug | "fortnite")[] = [
  "fortnite",
  "warzone",
  "bf6",
  "apex",
];

interface MultiGameStripProps {
  locale: Locale;
}

export async function MultiGameStrip({ locale }: MultiGameStripProps) {
  const t = await getTranslations({ locale, namespace: "home" });

  return (
    <section className="dashboard-section fn-games-section" id="games">
      <div className="section-heading">
        <div>
          <p className="eyebrow">
            <span aria-hidden="true" className="eyebrow-mark" />
            {t("gamesEyebrow")}
          </p>
          <h2>{t("gamesTitle")}</h2>
        </div>
        <p className="section-intro">{t("gamesIntro")}</p>
      </div>

      <div className="fn-games-grid">
        {gameSlugs.map((game) => (
          <a
            className="fn-game-card"
            data-game={game}
            href={
              game === "fortnite"
                ? `/${locale}/fortnite/meta`
                : `/${locale}/${game}/meta`
            }
            key={game}
          >
            <div className="fn-game-card-top">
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
  );
}
