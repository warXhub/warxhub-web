"use client";

import type { FocusEvent, KeyboardEvent } from "react";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { GameBadge } from "@/components/icons/GameBadge";
import type { routing } from "@/i18n/routing";

type Locale = (typeof routing.locales)[number];
export type GameSlug = "warzone" | "bf6" | "apex" | "fortnite";

const gameSlugs: readonly GameSlug[] = [
  "fortnite",
  "warzone",
  "bf6",
  "apex",
];

function isGameSlug(value: string | undefined): value is GameSlug {
  return gameSlugs.some((slug) => slug === value);
}

interface GameSwitcherProps {
  locale: Locale;
  labels: {
    switchGame: string;
    games: Record<GameSlug, string>;
  };
}

export function GameSwitcher({ locale, labels }: GameSwitcherProps) {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const pathSegments = pathname.split("/").filter(Boolean);
  const localeIndex = pathSegments.indexOf(locale);
  const routeGame =
    localeIndex >= 0
      ? pathSegments[localeIndex + 1]
      : pathSegments[0];
  const activeGame = isGameSlug(routeGame) ? routeGame : "fortnite";

  function closeOnBlur(event: FocusEvent<HTMLDivElement>): void {
    const nextTarget = event.relatedTarget;
    if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
      setIsOpen(false);
    }
  }

  function closeOnEscape(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === "Escape") {
      setIsOpen(false);
    }
  }

  return (
    <div
      className="game-switcher"
      onBlur={closeOnBlur}
      onKeyDown={closeOnEscape}
    >
      <button
        aria-controls="game-switcher-menu"
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label={labels.switchGame}
        className="game-context game-switcher-trigger"
        onClick={() => setIsOpen((open) => !open)}
        type="button"
      >
        <GameBadge game={activeGame} size="small" />
        <span className="game-switcher-current">{labels.games[activeGame]}</span>
        <svg
          aria-hidden="true"
          className="game-switcher-chevron"
          fill="none"
          viewBox="0 0 16 16"
        >
          <path
            d="m4 6 4 4 4-4"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.5"
          />
        </svg>
      </button>
      {isOpen ? (
        <div
          className="game-switcher-menu"
          id="game-switcher-menu"
          role="menu"
        >
          {gameSlugs.map((gameSlug) => (
            <Link
              aria-current={activeGame === gameSlug ? "page" : undefined}
              className="game-switcher-option"
              href={`/${locale}/${gameSlug}/meta`}
              key={gameSlug}
              onClick={() => setIsOpen(false)}
              role="menuitem"
            >
              <GameBadge game={gameSlug} size="small" />
              {labels.games[gameSlug]}
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}
