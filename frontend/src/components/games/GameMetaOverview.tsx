import { getTranslations } from "next-intl/server";
import { GameBadge } from "@/components/icons/GameBadge";
import { FortniteLiveOverview } from "@/components/games/FortniteLiveOverview";
import type { GameSlug } from "@/components/layout/GameSwitcher";
import {
  ApiRequestError,
  EMPTY_FORTNITE_META,
  fetchFortniteMeta,
  type FortniteMeta,
} from "@/lib/api";

interface GameMetaOverviewProps {
  game: Exclude<GameSlug, "warzone">;
  locale: "de" | "en";
}

export async function GameMetaOverview({
  game,
  locale,
}: GameMetaOverviewProps) {
  const t = await getTranslations({ locale, namespace: "gameModule" });
  const gameName = t(`games.${game}`);
  let liveMeta: FortniteMeta | null = null;

  if (game === "fortnite") {
    try {
      liveMeta = await fetchFortniteMeta();
    } catch (error: unknown) {
      if (!(error instanceof ApiRequestError) && !(error instanceof TypeError)) {
        throw error;
      }
      console.warn("Fortnite live data is unavailable.", error);
    }
  }

  if (game === "fortnite") {
    return (
      <FortniteLiveOverview
        locale={locale}
        meta={liveMeta ?? EMPTY_FORTNITE_META}
      />
    );
  }

  return (
    <div className="game-module-page">
      <header className="game-module-header">
        <p className="eyebrow">
          <span aria-hidden="true" className="eyebrow-mark" />
          {t("eyebrow")}
        </p>
        <div className="game-module-title-row">
          <div className="game-module-title-copy">
            <div className="game-module-heading">
              <GameBadge game={game} size="large" />
              <h1>{t("title", { game: gameName })}</h1>
            </div>
            <p>{t("description")}</p>
          </div>
          <span className="status-tag">{t("status")}</span>
        </div>
      </header>

      <section
        aria-labelledby="game-module-empty-title"
        className="game-module-empty"
      >
        <span aria-hidden="true" className="game-module-empty-mark">
          +
        </span>
        <div>
          <h2 id="game-module-empty-title">{t("emptyTitle")}</h2>
          <p>{t("emptyDescription")}</p>
        </div>
      </section>
    </div>
  );
}
