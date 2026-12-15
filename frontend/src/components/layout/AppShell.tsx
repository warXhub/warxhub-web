import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { WarxhubLogo } from "@/components/brand/WarxhubLogo";
import { GameSwitcher, type GameSlug } from "@/components/layout/GameSwitcher";
import { GameThemeContainer } from "@/components/layout/GameThemeContainer";
import { Icon } from "@/components/layout/NavIcon";
import { ShellNav, type ShellNavItem } from "@/components/layout/ShellNav";
import { HomeSidebarPanels } from "@/components/home/HomeSidebarPanels";
import { ProfileStateButton } from "@/components/home/ProfileStateButton";
import { ShellSavedLoadoutsPanel } from "@/components/layout/ShellSavedLoadoutsPanel";
import { routing } from "@/i18n/routing";

type Locale = (typeof routing.locales)[number];

interface AppShellProps {
  children: ReactNode;
  locale: Locale;
}

export function AppShell({ children, locale }: AppShellProps) {
  const t = useTranslations("shell");
  // Real routes per spec: HOME / META / INTEL / COMMUNITY; profile points at the
  // existing profile section of the homepage.
  const desktopItems: ShellNavItem[] = [
    { key: "home", icon: "home", label: t("navigation.home"), href: `/${locale}` },
    { key: "meta", icon: "meta", label: t("navigation.meta"), href: `/${locale}/fortnite/meta` },
    {
      key: "intel",
      icon: "intel",
      label: t("navigation.intel"),
      href: `/${locale}/fortnite/intel`,
    },
    {
      key: "community",
      icon: "community",
      label: t("navigation.community"),
      href: `/${locale}/fortnite/community`,
    },
    {
      key: "profile",
      icon: "profile",
      label: t("navigation.profile"),
      href: `/${locale}#profile`,
    },
    {
      key: "buildCreator",
      icon: "build",
      label: t("navigation.buildCreator"),
      href: `/${locale}/fortnite/loadouts`,
    },
  ];
  const mobileItems: ShellNavItem[] = [
    { key: "home", icon: "home", label: t("navigation.home"), href: `/${locale}` },
    { key: "meta", icon: "meta", label: t("navigation.meta"), href: `/${locale}/fortnite/meta` },
    {
      key: "intel",
      icon: "intel",
      label: t("navigation.intel"),
      href: `/${locale}/fortnite/intel`,
    },
    {
      key: "community",
      icon: "community",
      label: t("navigation.community"),
      href: `/${locale}/fortnite/community`,
    },
    {
      key: "profile",
      icon: "profile",
      label: t("navigation.profile"),
      href: `/${locale}#profile`,
    },
  ];

  return (
    <GameThemeContainer>
      <a className="skip-link" href="#main-content">
        {t("skipToMain")}
      </a>

      <header className="top-bar">
        <a
          aria-label={t("shellLabel")}
          className="top-bar-brand"
          href={`/${locale}#top`}
        >
          <WarxhubLogo variant="full" />
        </a>

        <GameSwitcher
          labels={{
            switchGame: t("gameSwitcher.switchGame"),
            games: {
              warzone: t("gameSwitcher.games.warzone"),
              bf6: t("gameSwitcher.games.bf6"),
              apex: t("gameSwitcher.games.apex"),
              fortnite: t("gameSwitcher.games.fortnite"),
            } satisfies Record<GameSlug, string>,
          }}
          locale={locale}
        />

        <div aria-label={t("searchLabel")} className="search-placeholder" role="search">
          <Icon name="search" />
          <span>{t("searchPlaceholder")}</span>
          <kbd>{t("searchShortcut")}</kbd>
        </div>

        <ProfileStateButton locale={locale} />
      </header>

      <div className="shell-body">
        <aside aria-label={t("navigationLabel")} className="left-rail">
          <label className="rail-toggle-control">
            <input
              aria-label={t("navigation.toggle")}
              className="rail-toggle"
              type="checkbox"
            />
            <span className="rail-toggle-icon">
              <Icon name="chevron" />
            </span>
            <span className="rail-toggle-copy">{t("navigation.toggle")}</span>
          </label>

          <ShellNav items={desktopItems} locale={locale} variant="rail" />

          <div className="rail-footer">
            <WarxhubLogo className="brand-icon rail-brand-icon" variant="icon" />
            <div className="rail-brand-wordmark">
              <WarxhubLogo variant="full" />
            </div>
          </div>
        </aside>

        <main className="main-content" id="main-content">
          {children}
        </main>

        <aside aria-label={t("intelPanelLabel")} className="intel-sidebar">
          <HomeSidebarPanels locale={locale} />
          <ShellSavedLoadoutsPanel locale={locale} />
        </aside>
      </div>

      <footer className="site-footer">{t("independenceDisclaimer")}</footer>

      <ShellNav items={mobileItems} locale={locale} variant="mobile" />
    </GameThemeContainer>
  );
}