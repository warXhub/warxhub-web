"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  communityApi,
  communityApiExtra,
  communityErrorCode,
  isCommunityUnavailable,
  type CommunityBuild,
} from "@/lib/community-api";

type AdminState = {
  loading: boolean;
  error: string | null;
  allowed: boolean;
  builds: CommunityBuild[];
};

export default function FortniteAdminCommunityPage() {
  const t = useTranslations("fortniteCommunity");
  const locale = useLocale();
  const [state, setState] = useState<AdminState>({
    loading: true,
    error: null,
    allowed: false,
    builds: [],
  });
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    await Promise.resolve();
    try {
      const me = await communityApi.me();
      if (me.user.role !== "admin") {
        setState({ loading: false, error: null, allowed: false, builds: [] });
        return;
      }
      const builds = await communityApi.listBuilds({ sort: "newest" });
      setState({ loading: false, error: null, allowed: true, builds });
    } catch (error) {
      setState({
        loading: false,
        error: isCommunityUnavailable(error)
          ? "DATABASE_UNAVAILABLE"
          : communityErrorCode(error),
        allowed: false,
        builds: [],
      });
    }
  }, []);

  useEffect(() => {
    // Initial fetch is a legitimate effect; the rule cannot see the awaits.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function moderate(id: string, status: string): Promise<void> {
    setBusyId(id);
    setNotice(null);
    try {
      await communityApiExtra.moderate(id, status, "");
      setNotice(t("moderationSaved", { status: t("status." + status) }));
      await load();
    } catch (error) {
      setNotice(
        isCommunityUnavailable(error)
          ? t("dbUnavailable")
          : t("errors." + communityErrorCode(error)),
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="dashboard">
      <section className="fn-core-page">
        <header className="fn-map-header">
          <p className="eyebrow">
            <span aria-hidden="true" className="eyebrow-mark" />
            {t("adminEyebrow")}
          </p>
          <div className="fn-map-title-row">
            <h1>{t("adminTitle")}</h1>
            <span className="fn-map-demo-badge">{t("adminBadge")}</span>
          </div>
          <p className="fn-map-intro">{t("adminIntro")}</p>
        </header>

        {state.loading ? (
          <p className="fn-core-note" data-cm-loading>
            {t("loading")}
          </p>
        ) : null}

        {state.error ? (
          <div className="fn-map-blocked" data-cm-admin-error>
            <h2>{state.error === "DATABASE_UNAVAILABLE" ? t("unavailableTitle") : t("adminErrorTitle")}</h2>
            <p>{state.error === "DATABASE_UNAVAILABLE" ? t("unavailableBody") : t("adminErrorBody")}</p>
            <p className="fn-map-blocked-reason">{state.error}</p>
          </div>
        ) : null}

        {!state.loading && !state.error && !state.allowed ? (
          <div className="fn-map-blocked" data-cm-admin-denied>
            <h2>{t("adminDeniedTitle")}</h2>
            <p>{t("adminDeniedBody")}</p>
            <a className="button button-primary" href={"/" + locale + "/fortnite/community"}>
              {t("backToCommunity")}
            </a>
          </div>
        ) : null}
        {!state.loading && !state.error && state.allowed ? (
          <section className="fn-core-section" data-cm-admin-list>
            <h2>{t("adminListTitle")}</h2>
            {state.builds.length === 0 ? (
              <p className="fn-core-note">{t("adminListEmpty")}</p>
            ) : (
              <ul className="fn-core-news">
                {state.builds.map((build) => (
                  <li key={build.id} data-cm-admin-build={build.id}>
                    <h3>
                      <a href={"/" + locale + "/fortnite/community/builds/" + build.id}>
                        {build.title}
                      </a>
                    </h3>
                    <p className="fn-core-meta">
                      @{build.authorHandle} · {t("modes." + build.mode)} ·{" "}
                      {t("status." + build.moderationStatus)} · {build.createdAt.slice(0, 10)}
                    </p>
                    <div className="fn-core-links">
                      <button
                        className="button button-secondary"
                        disabled={busyId !== null}
                        onClick={() => void moderate(build.id, "VISIBLE")}
                        type="button"
                      >
                        {t("moderateVisible")}
                      </button>
                      <button
                        className="button button-secondary"
                        disabled={busyId !== null}
                        onClick={() => void moderate(build.id, "HIDDEN")}
                        type="button"
                      >
                        {t("moderateHidden")}
                      </button>
                      <button
                        className="button button-secondary"
                        disabled={busyId !== null}
                        onClick={() => void moderate(build.id, "REMOVED")}
                        type="button"
                      >
                        {t("moderateRemoved")}
                      </button>
                      <a
                        className="button button-secondary"
                        href={"/" + locale + "/fortnite/community/profiles/" + build.authorHandle}
                      >
                        {t("openProfile")}
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {notice ? (
              <p className="fn-core-meta" data-cm-admin-notice>
                {notice}
              </p>
            ) : null}
            <p className="fn-core-note">{t("adminNote")}</p>
          </section>
        ) : null}

        <div className="fn-core-links">
          <a className="button button-secondary" href={"/" + locale + "/fortnite/community"}>
            {t("backToCommunity")}
          </a>
          <button className="button button-secondary" onClick={() => void load()} type="button">
            {t("retry")}
          </button>
        </div>
      </section>
    </div>
  );
}


