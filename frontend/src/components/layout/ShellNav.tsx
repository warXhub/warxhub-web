"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./NavIcon";

export interface ShellNavItem {
  key: string;
  href: string;
  icon: IconName;
  label: string;
}

/** Homepage sections -> navigation key (ids exist in the rendered homepage). */
const SECTION_TO_KEY: ReadonlyArray<readonly [string, string]> = [
  ["top", "home"],
  ["meta", "meta"],
  ["maps", "intel"],
  ["intel", "intel"],
  ["community", "community"],
  ["profile", "profile"],
];

export function routeKeyForPath(pathname: string, locale: string): string {
  const parts = pathname.split("/").filter(Boolean);
  if (parts[0] === locale) parts.shift();
  if (parts.length === 0) return "home";
  const rest = `/${parts.join("/")}`;
  if (rest.startsWith("/fortnite/meta")) return "meta";
  if (rest.startsWith("/fortnite/weapons") || rest.startsWith("/fortnite/loadouts")) {
    return "meta";
  }
  if (rest.startsWith("/fortnite/intel") || rest.startsWith("/fortnite/map")) {
    return "intel";
  }
  if (rest.startsWith("/fortnite/community")) return "community";
  return "";
}

export function ShellNav({
  items,
  locale,
  variant,
}: {
  items: ShellNavItem[];
  locale: string;
  variant: "rail" | "mobile";
}) {
  const pathname = usePathname() ?? "";
  const routeKey = routeKeyForPath(pathname, locale);
  const isHome = routeKey === "home";
  // Scroll/click state is scoped to the current pathname, so a route change can
  // never leave a stale highlight behind (and no setState runs in an effect).
  const [spy, setSpy] = useState<{ path: string; key: string } | null>(null);
  const visibleSections = useRef<Map<string, boolean>>(new Map());
  const active =
    spy && spy.path === pathname ? spy.key : isHome ? "home" : routeKey;

  const markActive = useCallback(
    (key: string) =>
      setSpy((previous) =>
        previous && previous.path === pathname && previous.key === key
          ? previous
          : { path: pathname, key },
      ),
    [pathname],
  );

  // Browser back/forward must not restore a highlight that belonged to the
  // previous document state.
  useEffect(() => {
    const onPopState = () => setSpy(null);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    if (!isHome) return;
    const elements = SECTION_TO_KEY.map(([id]) => document.getElementById(id)).filter(
      (element): element is HTMLElement => element !== null,
    );
    if (elements.length === 0 || typeof IntersectionObserver === "undefined") return;

    visibleSections.current = new Map();

    const applyActive = () => {
      const scrollBottom =
        window.scrollY + window.innerHeight >=
        document.documentElement.scrollHeight - 8;
      if (scrollBottom && document.getElementById("profile")) {
        markActive("profile");
        return;
      }
      const candidates = SECTION_TO_KEY.filter(([id]) => visibleSections.current.get(id));
      if (candidates.length === 0) return;
      // Document order: when two sections share the observation band (the
      // previous one still overlaps while the next one enters), the lower one
      // is the section the reader is scrolling into.
      markActive(candidates[candidates.length - 1][1]);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          visibleSections.current.set(entry.target.id, entry.isIntersecting);
        }
        applyActive();
      },
      // Band below the sticky header, upper half of the viewport.
      { rootMargin: "-88px 0px -55% 0px", threshold: [0, 0.01] },
    );
    elements.forEach((element) => observer.observe(element));

    let frame = 0;
    const onScroll = () => {
      if (frame !== 0) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const atBottom =
          window.scrollY + window.innerHeight >=
          document.documentElement.scrollHeight - 2;
        if (atBottom) markActive("profile");
        else applyActive();
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      if (frame !== 0) window.cancelAnimationFrame(frame);
    };
  }, [isHome, pathname, markActive]);

  const className = variant === "rail" ? "rail-link" : "mobile-tab";
  const navClassName = variant === "rail" ? "rail-nav" : "mobile-tab-bar";

  return (
    <nav className={navClassName}>
      {items.map((item) => {
        const isCurrent = active === item.key;
        return (
          <Link
            aria-current={isCurrent ? "page" : undefined}
            aria-label={item.label}
            className={`${className}${isCurrent ? " is-current" : ""}`}
            data-nav-key={item.key}
            href={item.href}
            key={item.key}
            onClick={() => markActive(item.key)}
            title={item.label}
          >
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}