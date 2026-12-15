"use client";

import { useMemo, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import { FortniteCommunityApp } from "@/components/community/FortniteCommunityApp";
import {
  getGuestBuildsSnapshot,
  subscribeToGuestBuilds,
} from "@/lib/guest-builds";

interface LocalBuild {
  client_build_id: string;
  weaponSlug: string;
  mode: string;
  title: string;
  shareCode: string;
}

export default function FortniteCommunityPage() {
  const t = useTranslations("fortniteCore");
  const tc = useTranslations("fortniteCommunity");
  const locale = useLocale();
  const snapshot = useSyncExternalStore(
    subscribeToGuestBuilds,
    getGuestBuildsSnapshot,
    () => "",
  );

  const builds = useMemo<LocalBuild[]>(() => {
    if (!snapshot) return [];
    try {
      const parsed: unknown = JSON.parse(snapshot);
      return Array.isArray(parsed) ? (parsed as LocalBuild[]) : [];
    } catch {
      return [];
    }
  }, [snapshot]);

  return (
    <div className="dashboard">
      <section className="fn-core-page">
        <header className="fn-map-header">
          <p className="eyebrow">
            <span aria-hidden="true" className="eyebrow-mark" />
            {t("communityEyebrow")}
          </p>
          <div className="fn-map-title-row">
            <h1>{t("communityTitle")}</h1>
            <span className="fn-map-demo-badge">{tc("badge")}</span>
          </div>
          <p className="fn-map-intro">{t("communityIntro")}</p>
        </header>

        <FortniteCommunityApp />

        <div className="fn-map-blocked" data-fn-auth-required>
          <h2>{t("communityAuthTitle")}</h2>
          <p>{t("communityAuthBody")}</p>
          <p className="fn-map-blocked-reason">{t("communityAuthCode")}</p>
          <div className="fn-map-blocked-actions">
            <a className="button button-primary" href={"/" + locale + "/fortnite/weapons"}>
              {t("openWeapons")} <span aria-hidden="true">↗</span>
            </a>
            <a className="button button-secondary" href={"/" + locale + "/fortnite/map"}>
              {t("openMap")}
            </a>
          </div>
        </div>

        <section className="fn-core-section" data-fn-local-builds>
          <h2>{t("savedBuildsTitle")}</h2>
          {builds.length === 0 ? (
            <p className="fn-core-note">{t("savedBuildsEmpty")}</p>
          ) : (
            <ul className="fn-core-news">
              {builds.map((build) => (
                <li key={build.client_build_id}>
                  <h3>{build.title}</h3>
                  <p className="fn-core-meta">
                    {build.mode} · {t("buildWeaponLabel")} {build.weaponSlug}
                  </p>
                  <p className="fn-core-note">
                    {t("buildShareCode")} {build.shareCode}
                  </p>
                  <a
                    className="fn-core-news-link"
                    href={"/" + locale + "/fortnite/weapons"}
                  >
                    {t("buildWeaponLink")}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>

        <p className="fn-core-note">{t("communityDataNote")}</p>
      </section>
    </div>
  );
}
