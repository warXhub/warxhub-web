"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  communityApiExtra,
  communityErrorCode,
  isCommunityUnavailable,
  type CommunityBuild,
} from "@/lib/community-api";

interface ProfileState {
  loading: boolean;
  error: string | null;
  handle: string;
  displayName: string;
  bio: string;
  createdAt: string;
  builds: CommunityBuild[];
}

export default function FortniteCommunityProfilePage() {
  const t = useTranslations("fortniteCommunity");
  const locale = useLocale();
  const params = useParams<{ handle: string }>();
  const handle = typeof params.handle === "string" ? params.handle : "";
  const [state, setState] = useState<ProfileState>({
    loading: true,
    error: null,
    handle,
    displayName: "",
    bio: "",
    createdAt: "",
    builds: [],
  });

  useEffect(() => {
    let cancelled = false;
    void communityApiExtra
      .profile(handle)
      .then((data) => {
        if (cancelled) return;
        setState({
          loading: false,
          error: null,
          handle: data.profile.handle,
          displayName: data.profile.displayName,
          bio: data.profile.bio,
          createdAt: data.profile.createdAt,
          builds: data.builds,
        });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setState((current) => ({
          ...current,
          loading: false,
          error: isCommunityUnavailable(error)
            ? "DATABASE_UNAVAILABLE"
            : communityErrorCode(error),
        }));
      });
    return () => {
      cancelled = true;
    };
  }, [handle]);

  return (
    <div className="dashboard">
      <section className="fn-core-page">
        <header className="fn-map-header">
          <p className="eyebrow">
            <span aria-hidden="true" className="eyebrow-mark" />
            {t("profileEyebrow")}
          </p>
          <div className="fn-map-title-row">
            <h1>{state.displayName || "@" + handle}</h1>
            <span className="fn-map-demo-badge">{t("profileBadge")}</span>
          </div>
          <p className="fn-map-intro">
            @{state.handle || handle}
            {state.createdAt ? " · " + t("memberSince", { date: state.createdAt.slice(0, 10) }) : ""}
          </p>
        </header>

        {state.loading ? (
          <p className="fn-core-note" data-cm-loading>
            {t("loading")}
          </p>
        ) : null}

        {state.error ? (
          <div className="fn-map-blocked" data-cm-profile-error>
            <h2>
              {state.error === "DATABASE_UNAVAILABLE"
                ? t("unavailableTitle")
                : t("profileErrorTitle")}
            </h2>
            <p>
              {state.error === "DATABASE_UNAVAILABLE"
                ? t("unavailableBody")
                : t("profileErrorBody")}
            </p>
            <p className="fn-map-blocked-reason">{state.error}</p>
            <a className="button button-primary" href={"/" + locale + "/fortnite/community"}>
              {t("backToCommunity")}
            </a>
          </div>
        ) : null}
        {!state.loading && !state.error ? (
          <>
            {state.bio ? <p className="fn-core-note">{state.bio}</p> : null}
            <section className="fn-core-section" data-cm-profile-builds>
              <h2>{t("profileBuildsTitle", { count: state.builds.length })}</h2>
              {state.builds.length === 0 ? (
                <p className="fn-core-note">{t("profileEmpty")}</p>
              ) : (
                <ul className="fn-lo-grid">
                  {state.builds.map((build) => (
                    <li className="fn-lo-card" key={build.id} data-cm-build={build.id}>
                      <div className="fn-lo-card-head">
                        <span className="fn-core-tag">{t("modes." + build.mode)}</span>
                        <span className="fn-core-tag">{t("playstyles." + build.playstyle)}</span>
                      </div>
                      <h3>
                        <a href={"/" + locale + "/fortnite/community/builds/" + build.id}>
                          {build.title}
                        </a>
                      </h3>
                      <p className="fn-core-meta">
                        ★ {build.ratingAverage.toFixed(1)} ({build.ratingCount}) · ♥{" "}
                        {build.favoriteCount} ·{" "}
                        {t("commentCount", { count: build.commentCount })} ·{" "}
                        {build.createdAt.slice(0, 10)}
                      </p>
                      <a
                        className="button button-primary"
                        href={"/" + locale + "/fortnite/community/builds/" + build.id}
                      >
                        {t("openBuild")}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        ) : null}

        <p className="fn-core-note">{t("profileDataNote")}</p>
        <div className="fn-core-links">
          <a className="button button-secondary" href={"/" + locale + "/fortnite/community"}>
            {t("backToCommunity")}
          </a>
        </div>
      </section>
    </div>
  );
}

