"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { routing } from "@/i18n/routing";
import type { GameSlug } from "@/components/layout/GameSwitcher";

type Locale = (typeof routing.locales)[number];

interface MetaRouteLinkProps {
  children: ReactNode;
  locale: Locale;
  className: string;
  ariaLabel: string;
  title: string;
}

function isGameSlug(value: string | undefined): value is GameSlug {
  return (
    value === "fortnite" ||
    value === "warzone" ||
    value === "bf6" ||
    value === "apex"
  );
}

export function MetaRouteLink({
  children,
  locale,
  className,
  ariaLabel,
  title,
}: MetaRouteLinkProps) {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);
  const localeIndex = segments.indexOf(locale);
  const routeGame = localeIndex >= 0 ? segments[localeIndex + 1] : undefined;
  const game = isGameSlug(routeGame) ? routeGame : "fortnite";

  return (
    <Link
      aria-label={ariaLabel}
      className={className}
      href={`/${locale}/${game}/meta`}
      title={title}
    >
      {children}
    </Link>
  );
}
