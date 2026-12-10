"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  fetchWarzoneMeta,
  type BuildMode,
  type MetaWeapon,
  type WeaponClass,
  type WarzoneMetaCatalog,
} from "@/lib/api";
import { AttachmentSlotIcon } from "@/components/icons/AttachmentSlotIcon";
import {
  findGuestBuild,
  getGuestBuildsSnapshot,
  getServerGuestBuildsSnapshot,
  parseGuestBuildsSnapshot,
  removeGuestBuild,
  saveGuestBuild,
  subscribeToGuestBuilds,
} from "@/lib/guest-builds";

type Locale = "de" | "en";
type ClassFilter = "ALL" | WeaponClass;

interface MetaOverviewProps {
  locale: Locale;
}

type CatalogState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "loaded"; catalog: WarzoneMetaCatalog };

interface CopyState {
  shareCode: string;
  status: "copied" | "error";
}

const classFilters: readonly ClassFilter[] = [
  "ALL",
  "AR",
  "SMG",
  "SNIPER",
];

function guestBuildKey(weaponSlug: string, mode: BuildMode): string {
  return `${weaponSlug}:${mode}`;
}

export function MetaOverview({ locale }: MetaOverviewProps) {
  const t = useTranslations("metaPage");
  const [catalogState, setCatalogState] = useState<CatalogState>({
    status: "loading",
  });
  const [mode, setMode] = useState<BuildMode>("CASUAL");
  const [classFilter, setClassFilter] = useState<ClassFilter>("ALL");
  const [search, setSearch] = useState("");
  const [retryKey, setRetryKey] = useState(0);
  const [copyState, setCopyState] = useState<CopyState | null>(null);
  const [storageActionError, setStorageActionError] = useState<string | null>(
    null,
  );
  const copyTimer = useRef<number | null>(null);
  const guestBuildsSnapshot = useSyncExternalStore(
    subscribeToGuestBuilds,
    getGuestBuildsSnapshot,
    getServerGuestBuildsSnapshot,
  );

  let savedBuildKeys = new Set<string>();
  let storageReadError: string | null = null;
  try {
    savedBuildKeys = new Set(
      parseGuestBuildsSnapshot(guestBuildsSnapshot).map((build) =>
        guestBuildKey(build.weaponSlug, build.mode),
      ),
    );
  } catch (error: unknown) {
    storageReadError = error instanceof Error ? error.message : String(error);
  }
  const storageError = storageActionError ?? storageReadError;

  useEffect(() => {
    const controller = new AbortController();

    void fetchWarzoneMeta(controller.signal).then(
      (catalog) => {
        if (!controller.signal.aborted) {
          setCatalogState({ status: "loaded", catalog });
        }
      },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          setCatalogState({
            status: "error",
            message:
              error instanceof Error ? error.message : String(error),
          });
        }
      },
    );

    return () => controller.abort();
  }, [retryKey]);

  useEffect(
    () => () => {
      if (copyTimer.current !== null) {
        window.clearTimeout(copyTimer.current);
      }
    },
    [],
  );

  function classLabel(weaponClass: WeaponClass): string {
    switch (weaponClass) {
      case "AR":
        return t("classes.AR");
      case "SMG":
        return t("classes.SMG");
      case "SNIPER":
        return t("classes.SNIPER");
    }
  }

  function tierLabel(tier: MetaWeapon["tier"]): string {
    switch (tier) {
      case "TOP_META":
        return t("tiers.TOP_META");
      case "META":
        return t("tiers.META");
      case "CONTENDER":
        return t("tiers.CONTENDER");
    }
  }

  const visibleWeapons =
    catalogState.status === "loaded"
      ? catalogState.catalog.weapons.filter((weapon) => {
          const matchesClass =
            classFilter === "ALL" || weapon.weaponClass === classFilter;
          const query = search.trim().toLocaleLowerCase(locale);
          const matchesSearch =
            query.length === 0 ||
            `${weapon.name} ${weapon.slug} ${classLabel(weapon.weaponClass)}`
              .toLocaleLowerCase(locale)
              .includes(query);

          return matchesClass && matchesSearch;
        })
      : [];

  async function copyBuild(weapon: MetaWeapon, modeBuild: MetaWeapon["editorialBuilds"][BuildMode]) {
    const text = [
      `${weapon.name} — ${modeBuild.title[locale]}`,
      `${t("shareCode")}: ${modeBuild.shareCode}`,
      ...modeBuild.attachments.map(
        (attachment) =>
          `${t(`slots.${attachment.slot}`)}: ${attachment.name[locale]}`,
      ),
    ].join("\n");

    if (copyTimer.current !== null) {
      window.clearTimeout(copyTimer.current);
    }

    try {
      await navigator.clipboard.writeText(text);
      setCopyState({ shareCode: modeBuild.shareCode, status: "copied" });
    } catch {
      setCopyState({ shareCode: modeBuild.shareCode, status: "error" });
    }

    copyTimer.current = window.setTimeout(() => {
      setCopyState(null);
      copyTimer.current = null;
    }, 1800);
  }

  function toggleSavedBuild(
    weapon: MetaWeapon,
    build: MetaWeapon["editorialBuilds"][BuildMode],
  ): void {
    try {
      const savedBuild = findGuestBuild(weapon.slug, build.mode);
      if (savedBuild) {
        removeGuestBuild(savedBuild.client_build_id);
      } else {
        saveGuestBuild({
          weaponSlug: weapon.slug,
          mode: build.mode,
          title: build.title[locale],
          shareCode: build.shareCode,
          attachments: build.attachments,
        });
      }
      setStorageActionError(null);
    } catch (error: unknown) {
      setStorageActionError(
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  const numberFormat = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 1,
  });

  return (
    <div className="meta-page">
      <header className="meta-page-header">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-mark" aria-hidden="true" />
            {t("eyebrow")}
          </p>
          <h1>{t("title")}</h1>
          <p className="meta-page-intro">{t("intro")}</p>
        </div>
        <div
          aria-label={t("modeLabel")}
          className="meta-mode-switch"
          role="group"
        >
          <button
            aria-pressed={mode === "CASUAL"}
            className={mode === "CASUAL" ? "is-active" : ""}
            onClick={() => setMode("CASUAL")}
            type="button"
          >
            {t("modes.CASUAL")}
          </button>
          <button
            aria-pressed={mode === "COMPETITIVE"}
            className={mode === "COMPETITIVE" ? "is-active" : ""}
            onClick={() => setMode("COMPETITIVE")}
            type="button"
          >
            {t("modes.COMPETITIVE")}
          </button>
        </div>
      </header>

      <p className="meta-seed-notice">{t("seedNotice")}</p>
      {storageError ? (
        <p aria-live="polite" className="meta-storage-error" role="alert">
          {t("storageError")} <span>{storageError}</span>
        </p>
      ) : null}

      <section aria-label={t("filtersLabel")} className="meta-toolbar">
        <div className="meta-class-filters" role="group">
          {classFilters.map((filter) => (
            <button
              aria-pressed={classFilter === filter}
              className={classFilter === filter ? "is-active" : ""}
              key={filter}
              onClick={() => setClassFilter(filter)}
              type="button"
            >
              {filter === "ALL" ? t("classes.ALL") : classLabel(filter)}
            </button>
          ))}
        </div>
        <label className="meta-search">
          <span className="sr-only">{t("searchLabel")}</span>
          <input
            onChange={(event) => setSearch(event.currentTarget.value)}
            placeholder={t("searchPlaceholder")}
            type="search"
            value={search}
          />
        </label>
      </section>

      {catalogState.status === "loading" ? (
        <p aria-live="polite" className="meta-state">
          {t("loading")}
        </p>
      ) : null}

      {catalogState.status === "error" ? (
        <section aria-live="polite" className="meta-state meta-error" role="alert">
          <h2>{t("loadError")}</h2>
          <p className="font-mono-stats">{catalogState.message}</p>
          <button
            className="meta-retry-button"
            onClick={() => {
              setCatalogState({ status: "loading" });
              setRetryKey((current) => current + 1);
            }}
            type="button"
          >
            {t("retry")}
          </button>
        </section>
      ) : null}

      {catalogState.status === "loaded" ? (
        <>
          <div className="meta-results-heading">
            <p aria-live="polite">
              {t("resultsCount", { count: visibleWeapons.length })}
            </p>
          </div>
          {visibleWeapons.length > 0 ? (
            <div className="meta-weapon-grid">
              {visibleWeapons.map((weapon) => {
                const build = weapon.editorialBuilds[mode];
                const latestImpact = weapon.latestImpact;
                const copied =
                  copyState?.shareCode === build.shareCode ? copyState : null;
                const isSaved = savedBuildKeys.has(
                  guestBuildKey(weapon.slug, mode),
                );

                return (
                  <article
                    className="meta-weapon-card"
                    data-impact={latestImpact?.impactType ?? "NONE"}
                    data-tier={weapon.tier}
                    key={weapon.id}
                  >
                    <div className="meta-weapon-heading">
                      <div>
                        <p className="meta-weapon-class">
                          {classLabel(weapon.weaponClass)}
                        </p>
                        <h2>{weapon.name}</h2>
                      </div>
                      <span className="meta-tier-tag">
                        {tierLabel(weapon.tier)}
                      </span>
                    </div>

                    <div className="meta-build-heading">
                      <h3>{build.title[locale]}</h3>
                      <span>{t(`modes.${mode}`)}</span>
                    </div>

                    <dl className="meta-attachment-list">
                      {build.attachments.map((attachment) => (
                        <div className="meta-attachment-row" key={attachment.slot}>
                          <dt>
                            <AttachmentSlotIcon slot={attachment.slot} />
                            <span>{t(`slots.${attachment.slot}`)}</span>
                          </dt>
                          <dd>
                            {attachment.name[locale]}
                            {attachment.attachmentCategory &&
                            attachment.attachmentCategory !== "STANDARD" ? (
                              <span className="attachment-category-badge">
                                {t(
                                  `attachmentCategories.${attachment.attachmentCategory}`,
                                )}
                              </span>
                            ) : null}
                          </dd>
                        </div>
                      ))}
                    </dl>

                    {mode === "COMPETITIVE" ? (
                      <section
                        aria-label={t("competitiveDetails")}
                        className="meta-competitive-details"
                      >
                        <h4>{t("statsTitle")}</h4>
                        <dl className="meta-stat-grid">
                          <div>
                            <dt>{t("stats.ttk")}</dt>
                            <dd className="font-mono-stats">
                              {numberFormat.format(build.stats.ttkMs)}
                              <span> ms</span>
                            </dd>
                          </div>
                          <div>
                            <dt>{t("stats.ads")}</dt>
                            <dd className="font-mono-stats">
                              {numberFormat.format(build.stats.adsMs)}
                              <span> ms</span>
                            </dd>
                          </div>
                          <div>
                            <dt>{t("stats.range")}</dt>
                            <dd className="font-mono-stats">
                              {numberFormat.format(build.stats.effectiveRangeM)}
                              <span> m</span>
                            </dd>
                          </div>
                          <div>
                            <dt>{t("stats.recoil")}</dt>
                            <dd className="font-mono-stats">
                              {numberFormat.format(build.stats.recoilRating)}
                              <span> / 10</span>
                            </dd>
                          </div>
                        </dl>

                        <div className="meta-patch-delta">
                          <h4>{t("patchDelta")}</h4>
                          {latestImpact ? (
                            <>
                              <p className={`meta-impact-label impact-${latestImpact.impactType.toLowerCase()}`}>
                                {t(`impacts.${latestImpact.impactType}`)} ·{" "}
                                {latestImpact.versionLabel} ·{" "}
                                {t("sequenceNumber", {
                                  sequenceNumber: latestImpact.sequenceNumber,
                                })}
                              </p>
                              <p>{latestImpact.summary[locale]}</p>
                            </>
                          ) : (
                            <p>{t("noPatchDelta")}</p>
                          )}
                        </div>
                      </section>
                    ) : null}

                    <footer className="meta-build-footer">
                      <code className="font-mono-stats">{build.shareCode}</code>
                      <button
                        aria-live="polite"
                        className="meta-copy-button"
                        data-copy-state={copied?.status ?? "idle"}
                        onClick={() => void copyBuild(weapon, build)}
                        type="button"
                      >
                        {copied?.status === "copied"
                          ? t("copied")
                          : copied?.status === "error"
                            ? t("copyFailed")
                            : t("copyBuild")}
                      </button>
                    </footer>
                    <div className="meta-card-actions">
                      <Link
                        className="meta-detail-link"
                        href={`/${locale}/warzone/weapons/${weapon.slug}`}
                      >
                        {t("weaponDetails")}
                        <span aria-hidden="true">↗</span>
                      </Link>
                      <button
                        aria-pressed={isSaved}
                        className="meta-save-button"
                        data-saved={isSaved}
                        onClick={() => toggleSavedBuild(weapon, build)}
                        type="button"
                      >
                        {isSaved
                          ? t("removeSavedBuild")
                          : t("saveBuild")}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="meta-state">{t("noResults")}</p>
          )}
        </>
      ) : null}
    </div>
  );
}
