"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  communityApi,
  communityErrorCode,
  isCommunityUnavailable,
  type CommunityBuild,
  type CommunityUser,
} from "@/lib/community-api";
import {
  buildShareUrl,
  getLoadoutsSnapshot,
  getServerLoadoutsSnapshot,
  parseLoadoutsSnapshot,
  subscribeToLoadouts,
} from "@/lib/fortnite-loadouts";
import { useSyncExternalStore } from "react";

type AuthMode = "login" | "register";
type SortKey = "newest" | "popular" | "rating";

interface AuthForm {
  email: string;
  password: string;
  handle: string;
  displayName: string;
}

const EMPTY_FORM: AuthForm = { email: "", password: "", handle: "", displayName: "" };

export function FortniteCommunityApp() {
  const t = useTranslations("fortniteCommunity");
  const locale = useLocale();

  const [user, setUser] = useState<CommunityUser | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [unavailableCode, setUnavailableCode] = useState<string | null>(null);
  const [builds, setBuilds] = useState<CommunityBuild[]>([]);
  const [loadingBuilds, setLoadingBuilds] = useState(true);
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [form, setForm] = useState<AuthForm>(EMPTY_FORM);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState("all");
  const [playstyle, setPlaystyle] = useState("all");
  const [sort, setSort] = useState<SortKey>("newest");
  const [publishIndex, setPublishIndex] = useState(0);
  const [publishing, setPublishing] = useState(false);
  const [publishNotice, setPublishNotice] = useState<string | null>(null);

  const snapshot = useSyncExternalStore(
    subscribeToLoadouts,
    getLoadoutsSnapshot,
    getServerLoadoutsSnapshot,
  );
  const loadouts = useMemo(() => {
    try {
      return parseLoadoutsSnapshot(snapshot);
    } catch {
      return [];
    }
  }, [snapshot]);
  const selectedLoadout = loadouts[publishIndex] ?? null;

  const markUnavailable = useCallback((error: unknown) => {
    if (isCommunityUnavailable(error)) {
      setUnavailable(true);
      setUnavailableCode(communityErrorCode(error));
      return true;
    }
    return false;
  }, []);

  const loadBuilds = useCallback(
    async (next?: { q?: string; mode?: string; playstyle?: string; sort?: string }) => {
      await Promise.resolve();
      setLoadingBuilds(true);
      try {
        const list = await communityApi.listBuilds({
          q: next?.q ?? query,
          mode: (next?.mode ?? mode) === "all" ? undefined : (next?.mode ?? mode),
          playstyle:
            (next?.playstyle ?? playstyle) === "all"
              ? undefined
              : (next?.playstyle ?? playstyle),
          sort: next?.sort ?? sort,
        });
        setBuilds(list);
        setUnavailable(false);
        setUnavailableCode(null);
      } catch (error) {
        setBuilds([]);
        if (!markUnavailable(error)) setUnavailableCode(communityErrorCode(error));
      } finally {
        setLoadingBuilds(false);
      }
    },
    [markUnavailable, mode, playstyle, query, sort],
  );

  useEffect(() => {
    void communityApi
      .me()
      .then((result) => setUser(result.user))
      .catch((error: unknown) => {
        setUser(null);
        markUnavailable(error);
      });
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadBuilds({ q: "", mode: "all", playstyle: "all", sort: "newest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submitAuth(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (unavailable) return;
    setAuthBusy(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      const result =
        authMode === "login"
          ? await communityApi.login({ email: form.email, password: form.password })
          : await communityApi.register({
              email: form.email,
              password: form.password,
              handle: form.handle,
              displayName: form.displayName,
            });
      setUser(result.profile);
      setForm(EMPTY_FORM);
      setAuthNotice(t("welcomeBack", { handle: result.profile.handle }));
    } catch (error) {
      if (markUnavailable(error)) setAuthError(t("dbUnavailable"));
      else setAuthError(t("errors." + communityErrorCode(error)));
    } finally {
      setAuthBusy(false);
    }
  }

  async function logout(): Promise<void> {
    try {
      await communityApi.logout();
    } catch {
      /* session already invalid */
    }
    setUser(null);
    setAuthNotice(t("loggedOut"));
  }

  async function publish(): Promise<void> {
    if (!selectedLoadout || !user || unavailable) return;
    setPublishing(true);
    setPublishNotice(null);
    try {
      const shareCode = buildShareUrl(selectedLoadout, locale).split("/").pop() ?? "";
      const created = await communityApi.publish({
        title: selectedLoadout.name,
        description: selectedLoadout.description,
        mode: selectedLoadout.mode,
        playstyle: selectedLoadout.playstyle,
        slots: selectedLoadout.slots.map((slot) => ({
          slot: slot.slot,
          weaponId: slot.weaponId,
          label: slot.label,
        })),
        shareCode,
      });
      setPublishNotice(t("publishOk"));
      setBuilds((current) => [created, ...current]);
    } catch (error) {
      setPublishNotice(
        markUnavailable(error)
          ? t("dbUnavailable")
          : t("errors." + communityErrorCode(error)),
      );
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div className="fn-core">
      {unavailable ? (
        <div className="fn-map-blocked" data-cm-unavailable>
          <h2>{t("unavailableTitle")}</h2>
          <p>{t("unavailableBody")}</p>
          <p className="fn-map-blocked-reason">{unavailableCode ?? "DATABASE_UNAVAILABLE"}</p>
          <div className="fn-map-blocked-actions">
            <button
              className="button button-secondary"
              onClick={() => void loadBuilds()}
              type="button"
            >
              {t("retry")}
            </button>
            <a className="button button-secondary" href={"/" + locale + "/fortnite/loadouts"}>
              {t("openLoadouts")}
            </a>
          </div>
          <p className="fn-core-note">{t("unavailableHint")}</p>
        </div>
      ) : null}

      <section className="fn-core-hub-grid">
        <article className="fn-core-hub-card" data-cm-session>
          <h2>{user ? t("sessionTitle") : authMode === "login" ? t("login") : t("register")}</h2>

          {user ? (
            <>
              <p className="fn-core-meta">
                {t("signedInAs", { handle: user.handle })} · {t("roles." + user.role)}
              </p>
              <div className="fn-core-links">
                <a
                  className="button button-secondary"
                  href={"/" + locale + "/fortnite/community/profiles/" + user.handle}
                >
                  {t("myProfile")}
                </a>
                {user.role === "admin" ? (
                  <a className="button button-secondary" href={"/" + locale + "/admin/community"}>
                    {t("adminConsole")}
                  </a>
                ) : null}
                <button
                  className="button button-secondary"
                  onClick={() => void logout()}
                  type="button"
                >
                  {t("logout")}
                </button>
              </div>
            </>
          ) : (
            <form className="fn-cm-auth" onSubmit={(event) => void submitAuth(event)}>
              <div className="fn-core-links">
                <button
                  className={
                    "button " + (authMode === "login" ? "button-primary" : "button-secondary")
                  }
                  onClick={() => {
                    setAuthMode("login");
                    setAuthError(null);
                  }}
                  type="button"
                >
                  {t("login")}
                </button>
                <button
                  className={
                    "button " + (authMode === "register" ? "button-primary" : "button-secondary")
                  }
                  onClick={() => {
                    setAuthMode("register");
                    setAuthError(null);
                  }}
                  type="button"
                >
                  {t("register")}
                </button>
              </div>

              <label className="fn-map-field">
                <span className="fn-map-field-label">{t("email")}</span>
                <input
                  autoComplete="email"
                  disabled={unavailable || authBusy}
                  onChange={(event) => setForm({ ...form, email: event.target.value })}
                  required
                  type="email"
                  value={form.email}
                />
              </label>

              <label className="fn-map-field">
                <span className="fn-map-field-label">{t("passwordLabel")}</span>
                <input
                  autoComplete={authMode === "login" ? "current-password" : "new-password"}
                  disabled={unavailable || authBusy}
                  minLength={10}
                  onChange={(event) => setForm({ ...form, password: event.target.value })}
                  required
                  type="password"
                  value={form.password}
                />
                <span className="fn-core-meta">{t("passwordHint")}</span>
              </label>

              {authMode === "register" ? (
                <>
                  <label className="fn-map-field">
                    <span className="fn-map-field-label">{t("handle")}</span>
                    <input
                      disabled={unavailable || authBusy}
                      maxLength={24}
                      onChange={(event) => setForm({ ...form, handle: event.target.value })}
                      pattern="[a-z0-9_]{3,24}"
                      required
                      value={form.handle}
                    />
                    <span className="fn-core-meta">{t("handleHint")}</span>
                  </label>
                  <label className="fn-map-field">
                    <span className="fn-map-field-label">{t("displayName")}</span>
                    <input
                      disabled={unavailable || authBusy}
                      maxLength={40}
                      onChange={(event) =>
                        setForm({ ...form, displayName: event.target.value })
                      }
                      value={form.displayName}
                    />
                  </label>
                </>
              ) : null}

              <button
                className="button button-primary"
                disabled={unavailable || authBusy}
                type="submit"
              >
                {authBusy ? t("working") : authMode === "login" ? t("loginCta") : t("registerCta")}
              </button>

              {authError ? (
                <p className="fn-lo-alert" data-cm-auth-error>
                  {authError}
                </p>
              ) : null}
              {authNotice ? <p className="fn-core-meta">{authNotice}</p> : null}
              {unavailable ? <p className="fn-core-meta">{t("authDisabled")}</p> : null}
              <p className="fn-core-note">{t("authNote")}</p>
            </form>
          )}
        </article>

        <article className="fn-core-hub-card" data-cm-publish>
          <h2>{t("publishTitle")}</h2>
          <p>{t("publishBody")}</p>
          {!user ? (
            <p className="fn-core-meta">{t("publishAuthHint")}</p>
          ) : loadouts.length === 0 ? (
            <p className="fn-core-meta">
              {t("publishEmpty")}{" "}
              <a href={"/" + locale + "/fortnite/loadouts"}>{t("openLoadouts")}</a>
            </p>
          ) : (
            <>
              <select
                disabled={unavailable || publishing}
                onChange={(event) => setPublishIndex(Number(event.target.value))}
                value={publishIndex}
              >
                {loadouts.map((loadout, index) => (
                  <option key={loadout.id} value={index}>
                    {loadout.name} · {loadout.mode}
                  </option>
                ))}
              </select>
              <button
                className="button button-primary"
                disabled={unavailable || publishing}
                onClick={() => void publish()}
                type="button"
              >
                {publishing ? t("working") : t("publishCta")}
              </button>
              {publishNotice ? <p className="fn-core-meta">{publishNotice}</p> : null}
              <p className="fn-core-note">{t("publishHint")}</p>
            </>
          )}
        </article>
      </section>
      <section className="fn-core-section" data-cm-builds>
        <div className="fn-core-links" role="group" aria-label={t("sortLabel")}>
          {(["newest", "popular", "rating"] as SortKey[]).map((key) => (
            <button
              aria-pressed={sort === key}
              className={"button " + (sort === key ? "button-primary" : "button-secondary")}
              key={key}
              onClick={() => {
                setSort(key);
                void loadBuilds({ sort: key });
              }}
              type="button"
            >
              {t("sort." + key)}
            </button>
          ))}
        </div>

        <div className="fn-core-toolbar">
          <label className="fn-map-field">
            <span className="visually-hidden">{t("searchPlaceholder")}</span>
            <input
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void loadBuilds();
              }}
              placeholder={t("searchPlaceholder")}
              type="search"
              value={query}
            />
          </label>
          <label className="fn-map-field">
            <span className="fn-map-field-label">{t("modeLabel")}</span>
            <select
              onChange={(event) => {
                setMode(event.target.value);
                void loadBuilds({ mode: event.target.value });
              }}
              value={mode}
            >
              <option value="all">{t("all")}</option>
              <option value="battleRoyale">{t("modes.battleRoyale")}</option>
              <option value="zeroBuild">{t("modes.zeroBuild")}</option>
            </select>
          </label>
          <label className="fn-map-field">
            <span className="fn-map-field-label">{t("playstyleLabel")}</span>
            <select
              onChange={(event) => {
                setPlaystyle(event.target.value);
                void loadBuilds({ playstyle: event.target.value });
              }}
              value={playstyle}
            >
              <option value="all">{t("all")}</option>
              <option value="aggressive">{t("playstyles.aggressive")}</option>
              <option value="balanced">{t("playstyles.balanced")}</option>
              <option value="defensive">{t("playstyles.defensive")}</option>
              <option value="support">{t("playstyles.support")}</option>
            </select>
          </label>
          <button className="button button-secondary" onClick={() => void loadBuilds()} type="button">
            {t("applyFilters")}
          </button>
        </div>

        <h2>{t("buildsTitle")}</h2>

        {loadingBuilds ? (
          <p className="fn-core-note" data-cm-loading>
            {t("loading")}
          </p>
        ) : builds.length === 0 ? (
          <p className="fn-core-note" data-cm-empty>
            {t("emptyBuilds")}
          </p>
        ) : (
          <ul className="fn-lo-grid" data-cm-grid>
            {builds.map((build) => (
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
                {build.description ? <p>{build.description}</p> : null}
                <p className="fn-core-meta">
                  {t("byAuthor", { author: build.authorHandle })} ·{" "}
                  {build.createdAt.slice(0, 10)} · ★ {build.ratingAverage.toFixed(1)} (
                  {build.ratingCount})
                </p>
                <p className="fn-core-meta">
                  ♥ {build.favoriteCount} · {t("commentCount", { count: build.commentCount })}
                </p>
                <div className="fn-core-links">
                  <a
                    className="button button-primary"
                    href={"/" + locale + "/fortnite/community/builds/" + build.id}
                  >
                    {t("openBuild")}
                  </a>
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
      </section>
    </div>
  );
}


