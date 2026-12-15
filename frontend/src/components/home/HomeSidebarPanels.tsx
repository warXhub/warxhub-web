"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { fetchFortniteIslandMap, fetchFortniteMeta } from "@/lib/api";
import { communityApi } from "@/lib/community-api";
import type { routing } from "@/i18n/routing";

type Locale = (typeof routing.locales)[number];

interface PatchInfo {
  state: "loading" | "ready" | "locked" | "error";
  count: number;
}
interface MapInfo {
  state: "loading" | "live" | "locked" | "error";
  pois: number;
}
interface CommunityInfo {
  state: "loading" | "ready" | "unavailable";
  count: number;
}

export function HomeSidebarPanels({ locale }: { locale: Locale }) {
  const t = useTranslations("home");
  const ts = useTranslations("shell");
  const [patch, setPatch] = useState<PatchInfo>({ state: "loading", count: 0 });
  const [map, setMap] = useState<MapInfo>({ state: "loading", pois: 0 });
  const [community, setCommunity] = useState<CommunityInfo>({ state: "loading", count: 0 });

  const loadPatch = useCallback(async () => {
    setPatch({ state: "loading", count: 0 });
    try {
      const meta = await fetchFortniteMeta();
      if (meta.status === "LIVE" && meta.news.length > 0) {
        setPatch({ state: "ready", count: meta.news.length });
      } else {
        setPatch({ state: "locked", count: 0 });
      }
    } catch {
      setPatch({ state: "error", count: 0 });
    }
  }, []);

  useEffect(() => {
    // Initial load is a legitimate effect; the rule cannot see the promise awaits.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadPatch();
    void fetchFortniteIslandMap()
      .then((island) => {
        if (island.status === "LIVE" && island.data) {
          setMap({ state: "live", pois: island.data.pois.length });
        } else {
          setMap({ state: "locked", pois: 0 });
        }
      })
      .catch(() => setMap({ state: "error", pois: 0 }));
    void communityApi
      .listBuilds({ sort: "newest" })
      .then((builds) => setCommunity({ state: "ready", count: builds.length }))
      .catch(() => setCommunity({ state: "unavailable", count: 0 }));
    // Initial load only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <section className="side-panel" data-sidebar-patch={patch.state}>
        <div className="side-panel-heading">
          <span className="eyebrow-mark" aria-hidden="true" />
          <h2>{ts("patchRadar")}</h2>
          {patch.state === "ready" ? (
            <span className="status-tag">{patch.count}</span>
          ) : null}
        </div>
        {patch.state === "loading" ? (
          <p className="side-panel-copy">{t("patchSection.loading")}</p>
        ) : patch.state === "ready" ? (
          <p className="side-panel-copy">{t("status.patchCount", { count: patch.count })}</p>
        ) : (
          <div className="patch-empty">
            <span className="patch-empty-mark" aria-hidden="true">
              {patch.state === "error" ? "!" : "01"}
            </span>
            <p>{patch.state === "error" ? t("patchSection.loadError") : t("status.mapLocked")}</p>
            <button
              className="button button-secondary"
              onClick={() => void loadPatch()}
              type="button"
            >
              {t("status.retry")}
            </button>
          </div>
        )}
        <a className="side-panel-link" href={`/${locale}#intel`}>
          {ts("patchLink")} <span aria-hidden="true">↗</span>
        </a>
      </section>

      <section className="side-panel map-side-panel" data-sidebar-map={map.state}>
        <div className="side-panel-heading">
          <span className="eyebrow-mark" aria-hidden="true" />
          <h2>{ts("mapQuickAccess")}</h2>
        </div>
        <p className="side-panel-copy">
          {map.state === "live"
            ? t("status.mapLive", { count: map.pois })
            : map.state === "loading"
              ? t("patchSection.loading")
              : t("status.mapLocked")}
        </p>
        <a className="side-panel-link" href={`/${locale}/fortnite/map`}>
          {t("status.mapCta")} <span aria-hidden="true">↗</span>
        </a>
      </section>

      <section className="side-panel community-side-panel" data-sidebar-community={community.state}>
        <div className="side-panel-heading">
          <span aria-hidden="true" className="eyebrow-mark" />
          <h2>{ts("communityActivityTitle")}</h2>
          {community.state === "ready" ? (
            <span className="status-tag">{community.count}</span>
          ) : null}
        </div>
        <p className="side-panel-copy">
          {community.state === "ready"
            ? community.count > 0
              ? t("status.communityCount", { count: community.count })
              : t("status.communityEmpty")
            : community.state === "loading"
              ? t("patchSection.loading")
              : t("status.unavailable")}
        </p>
        <a className="side-panel-link" href={`/${locale}/fortnite/community`}>
          {t("status.communityCta")} <span aria-hidden="true">↗</span>
        </a>
      </section>
    </>
  );
}
