import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { GameMetaOverview } from "@/components/games/GameMetaOverview";
import { routing } from "@/i18n/routing";

const availableGameSlugs = ["bf6", "apex", "fortnite"] as const;
type AvailableGameSlug = (typeof availableGameSlugs)[number];

type GameMetaPageProps = {
  params: Promise<{ locale: string; game: string }>;
};

function isAvailableGameSlug(game: string): game is AvailableGameSlug {
  return availableGameSlugs.some((slug) => slug === game);
}

export function generateStaticParams() {
  return availableGameSlugs.map((game) => ({ game }));
}

export const dynamicParams = false;

export default async function GameMetaPage({ params }: GameMetaPageProps) {
  const { locale, game } = await params;
  if (!hasLocale(routing.locales, locale) || !isAvailableGameSlug(game)) {
    notFound();
  }

  return <GameMetaOverview game={game} locale={locale} />;
}
