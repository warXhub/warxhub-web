import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { WarxhubLogo } from "@/components/brand/WarxhubLogo";
import { GameSwitcher, type GameSlug } from "@/components/layout/GameSwitcher";
import { GameThemeContainer } from "@/components/layout/GameThemeContainer";
import { MetaRouteLink } from "@/components/layout/MetaRouteLink";
import { routing } from "@/i18n/routing";

type Locale = (typeof routing.locales)[number];
type IconName =
  | "home"
  | "meta"
  | "intel"
  | "community"
  | "build"
  | "profile"
  | "search"
  | "map"
  | "chevron";

interface AppShellProps {
  children: ReactNode;
  locale: Locale;
}

interface IconProps {
  name: IconName;
}

const iconPaths: Record<IconName, string> = {
  home: "m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1V10Z",
  meta: "M4 19V5m0 14h16M8 16v-4m4 4V8m4 8v-6",
  intel: "M12 3v3m0 12v3M3 12h3m12 0h3m-9-5a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z",
  community: "M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20m6-8a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm6-6.5a3.5 3.5 0 0 1 0 6.8m2 3.2a3.5 3.5 0 0 1 2 3.2V20",
  build: "m4 7 8-4 8 4-8 4-8-4Zm0 5 8 4 8-4M4 17l8 4 8-4M12 7v4",
  profile: "M20 21a8 8 0 0 0-16 0m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
  search: "m20 20-4.5-4.5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z",
  map: "m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15",
  chevron: "m8 10 4 4 4-4",
};

function Icon({ name }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      className="ui-icon"
      fill="none"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d={iconPaths[name]}
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.6"
      />
    </svg>
  );
}

export function AppShell({ children, locale }: AppShellProps) {
  const t = useTranslations("shell");
  const desktopItems: {
    anchor: string;
    icon: IconName;
    key: "home" | "meta" | "intel" | "community" | "buildCreator";
  }[] = [
    { key: "home", icon: "home", anchor: "top" },
    { key: "meta", icon: "meta", anchor: "meta" },
    { key: "intel", icon: "intel", anchor: "intel" },
    { key: "community", icon: "community", anchor: "community" },
    { key: "buildCreator", icon: "build", anchor: "build-creator" },
  ];
  const mobileItems: {
    anchor: string;
    icon: IconName;
    key: "home" | "meta" | "intel" | "community" | "profile";
  }[] = [
    { key: "home", icon: "home", anchor: "top" },
    { key: "meta", icon: "meta", anchor: "meta" },
    { key: "intel", icon: "intel", anchor: "intel" },
    { key: "community", icon: "community", anchor: "community" },
    { key: "profile", icon: "profile", anchor: "profile" },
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

        <a
          aria-label={t("profileLabel")}
          className="profile-button"
          href={`/${locale}#profile`}
        >
          <Icon name="profile" />
          <span>{t("navigation.profile")}</span>
        </a>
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
            <span className="rail-toggle-copy">
              {t("navigation.toggle")}
            </span>
          </label>

          <nav className="rail-nav">
            {desktopItems.map((item) => {
              const label = t(`navigation.${item.key}`);
              const className = `rail-link${item.key === "home" ? " is-current" : ""}`;
              const content = (
                <>
                  <Icon name={item.icon} />
                  <span>{label}</span>
                </>
              );

              return item.key === "meta" ? (
                <MetaRouteLink
                  ariaLabel={label}
                  className={className}
                  key={item.key}
                  locale={locale}
                  title={label}
                >
                  {content}
                </MetaRouteLink>
              ) : (
                <a
                  aria-label={label}
                  className={className}
                  href={`/${locale}#${item.anchor}`}
                  key={item.key}
                  title={label}
                >
                  {content}
                </a>
              );
            })}
          </nav>

          <div className="rail-footer">
            <WarxhubLogo
              className="brand-icon rail-brand-icon"
              variant="icon"
            />
            <div className="rail-brand-wordmark">
              <WarxhubLogo variant="full" />
            </div>
          </div>
        </aside>

        <main className="main-content" id="main-content">
          {children}
        </main>

        <aside aria-label={t("intelPanelLabel")} className="intel-sidebar">
          <section className="side-panel">
            <div className="side-panel-heading">
              <span className="eyebrow-mark" aria-hidden="true" />
              <h2>{t("patchRadar")}</h2>
            </div>
            <div className="patch-empty">
              <span className="patch-empty-mark" aria-hidden="true">
                01
              </span>
              <p>{t("patchEmpty")}</p>
            </div>
            <a className="side-panel-link" href={`/${locale}#intel`}>
              {t("patchLink")}
              <span aria-hidden="true">↗</span>
            </a>
          </section>

          <section className="side-panel map-side-panel">
            <div className="side-panel-heading">
              <span className="eyebrow-mark" aria-hidden="true" />
              <h2>{t("mapQuickAccess")}</h2>
            </div>
            <div aria-hidden="true" className="map-preview">
              <span className="map-grid-line map-grid-line-one" />
              <span className="map-grid-line map-grid-line-two" />
              <span className="map-point map-point-one" />
              <span className="map-point map-point-two" />
              <span className="map-point map-point-three" />
              <span className="map-preview-label">{t("mapPreview")}</span>
            </div>
            <p className="side-panel-copy">{t("mapDescription")}</p>
            <a className="side-panel-link" href={`/${locale}#maps`}>
              {t("mapLink")}
              <span aria-hidden="true">↗</span>
            </a>
          </section>
        </aside>
      </div>

      <footer className="site-footer">{t("independenceDisclaimer")}</footer>

      <nav aria-label={t("navigationLabel")} className="mobile-tab-bar">
        {mobileItems.map((item) => {
          const label = t(`navigation.${item.key}`);
          const className = `mobile-tab${item.key === "home" ? " is-current" : ""}`;
          const content = (
            <>
              <Icon name={item.icon} />
              <span>{label}</span>
            </>
          );

          return item.key === "meta" ? (
            <MetaRouteLink
              ariaLabel={label}
              className={className}
              key={item.key}
              locale={locale}
              title={label}
            >
              {content}
            </MetaRouteLink>
          ) : (
            <a
              aria-label={label}
              className={className}
              href={`/${locale}#${item.anchor}`}
              key={item.key}
            >
              {content}
            </a>
          );
        })}
      </nav>
    </GameThemeContainer>
  );
}
