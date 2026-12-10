"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { routing } from "@/i18n/routing";
import type { GameSlug } from "@/components/layout/GameSwitcher";

interface GameThemeContainerProps {
  children: ReactNode;
}

function isGameSlug(value: string | undefined): value is GameSlug {
  return (
    value === "warzone" ||
    value === "bf6" ||
    value === "apex" ||
    value === "fortnite"
  );
}

export function GameThemeContainer({ children }: GameThemeContainerProps) {
  const pathname = usePathname();
  const pathSegments = pathname.split("/").filter(Boolean);
  const localeIndex = pathSegments.findIndex((segment) =>
    routing.locales.some((locale) => locale === segment),
  );
  const routeGame =
    localeIndex >= 0
      ? pathSegments[localeIndex + 1]
      : pathSegments[0];
  const activeGame = isGameSlug(routeGame) ? routeGame : "fortnite";

  return (
    <div className="app-shell" data-game={activeGame}>
      {children}
    </div>
  );
}
