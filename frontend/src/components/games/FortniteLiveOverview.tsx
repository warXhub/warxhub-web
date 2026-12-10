"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import {
  ApiRequestError,
  fetchLegacyFortnitePlayerStats,
  type FortniteAccountType,
  type FortniteMeta,
  type FortnitePlayerStats,
  type FortnitePlayerStatsLine,
} from "@/lib/api";
import { FortniteApiLiveSections } from "./FortniteApiLiveSections";

interface FortniteLiveOverviewProps {
  locale: "de" | "en";
  meta: FortniteMeta;
}

function formatDate(value: string, locale: "de" | "en"): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(value));
}

type StatsErrorKey = "notConfigured" | "notFound" | "private" | "upstream";

function isFortniteAccountType(value: string): value is FortniteAccountType {
  return value === "epic" || value === "psn" || value === "xbl";
}

function trustedMapImageUrl(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }

  try {
    const url = new URL(value);
    const hostname = url.hostname.toLocaleLowerCase("en-US");
    const isAllowedHost =
      hostname === "fortnite-api.com" ||
      hostname.endsWith(".fortnite-api.com") ||
      hostname === "fortniteapi.io" ||
      hostname.endsWith(".fortniteapi.io");
    return url.protocol === "https:" &&
      isAllowedHost &&
      url.username.length === 0 &&
      url.password.length === 0 &&
      url.port.length === 0
      ? value
      : null;
  } catch {
    return null;
  }
}

export function FortniteLiveOverview({
  locale,
  meta,
}: FortniteLiveOverviewProps) {
  const t = useTranslations("fortniteLive");
  const [query, setQuery] = useState("");
  const [playerName, setPlayerName] = useState("");
  const [accountType, setAccountType] = useState<FortniteAccountType>("epic");
  const [playerStats, setPlayerStats] = useState<FortnitePlayerStats | null>(
    null,
  );
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState<StatsErrorKey | null>(null);
  const [mapImageMode, setMapImageMode] = useState<"pois" | "blank">("pois");
  const [failedMapImageUrl, setFailedMapImageUrl] = useState<string | null>(
    null,
  );
  const normalizedQuery = query.trim().toLocaleLowerCase(locale);
  const visiblePois = meta.pois.filter((poi) =>
    poi.name[locale].toLocaleLowerCase(locale).includes(normalizedQuery),
  );
  const hasMapImageSources = Boolean(
    meta.mapImages?.pois || meta.mapImages?.blank,
  );
  const mapImageUrl = trustedMapImageUrl(meta.mapImages?.[mapImageMode]);
  const visibleMapImageUrl =
    mapImageUrl !== null && mapImageUrl !== failedMapImageUrl
      ? mapImageUrl
      : null;

  async function handleStatsLookup(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();
    const trimmedName = playerName.trim();
    if (trimmedName.length === 0) {
      return;
    }

    setStatsLoading(true);
    setStatsError(null);
    setPlayerStats(null);
    try {
      const result = await fetchLegacyFortnitePlayerStats(
        trimmedName,
        accountType,
      );
      setPlayerStats(result);
    } catch (error: unknown) {
      if (error instanceof ApiRequestError && error.status === 503) {
        setStatsError("notConfigured");
      } else if (error instanceof ApiRequestError && error.status === 404) {
        setStatsError("notFound");
      } else if (error instanceof ApiRequestError && error.status === 403) {
        setStatsError("private");
      } else {
        setStatsError("upstream");
      }
    } finally {
      setStatsLoading(false);
    }
  }

  function renderStatsLine(stats: FortnitePlayerStatsLine) {
    const metrics = ["wins", "winRate", "kd", "matches", "kills"] as const;
    const numberFormat = new Intl.NumberFormat(locale, {
      maximumFractionDigits: 2,
    });

    return (
      <dl className="fortnite-player-stat-grid">
        {metrics.map((metric) => {
          const value = stats[metric];
          return (
            <div key={metric}>
              <dt>{t(`stats.metrics.${metric}`)}</dt>
              <dd>
                {metric === "winRate"
                  ? `${numberFormat.format(value)}%`
                  : numberFormat.format(value)}
              </dd>
            </div>
          );
        })}
      </dl>
    );
  }

  return (
    <div className="fortnite-live-overview" data-game="fortnite">
      <header className="fortnite-live-header">
        <p className="eyebrow">
          <span aria-hidden="true" className="eyebrow-mark" />
          {t("eyebrow")}
        </p>
        <h1>{t("title")}</h1>
        <p className="fortnite-live-description">{t("description")}</p>
        <div aria-label={t("statusLabel")} className="fortnite-live-status">
          <span className="fortnite-live-indicator">
            {meta.status === "LIVE" ? t("liveStatus") : t("awaitingLiveData")}
          </span>
          <div>
            <span>{t("lastSyncedLabel")}</span>
            {meta.lastSyncedAt ? (
              <time dateTime={meta.lastSyncedAt}>
                {formatDate(meta.lastSyncedAt, locale)}
              </time>
            ) : (
              <strong>{t("awaitingLiveData")}</strong>
            )}
          </div>
          <div>
            <span>{t("sourceLabel")}</span>
            <strong>
              {meta.status === "LIVE"
                ? meta.source.sourceName
                : t("apiSource.sourceName")}
            </strong>
            <small>
              {meta.status === "LIVE"
                ? meta.source.licenseType
                : t("apiSource.volatileCacheNotice")}
            </small>
          </div>
        </div>
      </header>

      <FortniteApiLiveSections locale={locale} />

      {meta.status === "LIVE" && meta.lastSyncedAt !== null ? (
        <>
      <section
        aria-labelledby="fortnite-player-stats-heading"
        className="fortnite-live-section"
      >
        <div className="fortnite-live-section-heading">
          <div>
            <p className="eyebrow">
              <span aria-hidden="true" className="eyebrow-mark" />
              {t("stats.eyebrow")}
            </p>
            <h2 id="fortnite-player-stats-heading">{t("stats.title")}</h2>
          </div>
        </div>
        <form className="fortnite-stats-form" onSubmit={handleStatsLookup}>
          <label className="fortnite-live-search">
            <span>{t("stats.playerNameLabel")}</span>
            <input
              autoComplete="off"
              maxLength={80}
              onChange={(event) => setPlayerName(event.target.value)}
              placeholder={t("stats.playerNamePlaceholder")}
              required
              type="text"
              value={playerName}
            />
          </label>
          <label className="fortnite-live-search">
            <span>{t("stats.accountTypeLabel")}</span>
            <select
              onChange={(event) => {
                if (isFortniteAccountType(event.target.value)) {
                  setAccountType(event.target.value);
                }
              }}
              value={accountType}
            >
              <option value="epic">{t("stats.accountTypes.epic")}</option>
              <option value="psn">{t("stats.accountTypes.psn")}</option>
              <option value="xbl">{t("stats.accountTypes.xbl")}</option>
            </select>
          </label>
          <button
            className="fortnite-stats-submit"
            disabled={statsLoading}
            type="submit"
          >
            {statsLoading ? t("stats.searching") : t("stats.searchButton")}
          </button>
        </form>
        {statsError ? (
          <p aria-live="polite" className="fortnite-stats-message is-error">
            {t(`stats.errors.${statsError}`)}
          </p>
        ) : null}
        {playerStats ? (
          <section
            aria-label={t("stats.resultsLabel")}
            className="fortnite-player-stats"
          >
            <div className="fortnite-player-stats-heading">
              <h3>{playerStats.accountName}</h3>
              <span>
                {t("stats.levelLabel")}:{" "}
                {playerStats.level === null
                  ? t("stats.levelUnavailable")
                  : playerStats.level}
              </span>
            </div>
            <h4>{t("stats.overallLabel")}</h4>
            {renderStatsLine(playerStats.overall)}
            {(["solo", "duo", "squad"] as const).map((mode) => {
              const modeStats = playerStats.modes[mode];
              return modeStats ? (
                <div className="fortnite-player-mode-stats" key={mode}>
                  <h4>{t(`stats.modes.${mode}`)}</h4>
                  {renderStatsLine(modeStats)}
                </div>
              ) : null;
            })}
          </section>
        ) : null}
      </section>

      <section
        aria-labelledby="fortnite-pois-heading"
        className="fortnite-live-section"
      >
        <div className="fortnite-live-section-heading">
          <div>
            <p className="eyebrow">
              <span aria-hidden="true" className="eyebrow-mark" />
              {t("mapEyebrow")}
            </p>
            <h2 id="fortnite-pois-heading">{t("poisTitle")}</h2>
          </div>
          <label className="fortnite-live-search">
            <span>{t("searchLabel")}</span>
            <input
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("searchPlaceholder")}
              type="search"
              value={query}
            />
          </label>
        </div>
        {hasMapImageSources ? (
          <div className="fortnite-map-visual">
            <div className="fortnite-map-visual-toolbar">
              <span>{t("mapImages.modeLabel")}</span>
              <div
                aria-label={t("mapImages.modeLabel")}
                className="fortnite-map-image-switch"
                role="group"
              >
                <button
                  aria-pressed={mapImageMode === "pois"}
                  className={mapImageMode === "pois" ? "is-active" : ""}
                  onClick={() => setMapImageMode("pois")}
                  type="button"
                >
                  {t("mapImages.withPlaceNames")}
                </button>
                <button
                  aria-pressed={mapImageMode === "blank"}
                  className={mapImageMode === "blank" ? "is-active" : ""}
                  onClick={() => setMapImageMode("blank")}
                  type="button"
                >
                  {t("mapImages.blank")}
                </button>
              </div>
            </div>
            {visibleMapImageUrl ? (
              <div className="fortnite-map-image-frame">
                <Image
                  alt={
                    mapImageMode === "pois"
                      ? t("mapImages.withPlaceNamesAlt")
                      : t("mapImages.blankAlt")
                  }
                  className="fortnite-map-image"
                  fill
                  loading="lazy"
                  onError={() => setFailedMapImageUrl(visibleMapImageUrl)}
                  sizes="(max-width: 720px) 100vw, (max-width: 1100px) 85vw, 960px"
                  src={visibleMapImageUrl}
                />
              </div>
            ) : (
              <p aria-live="polite" className="fortnite-map-image-unavailable">
                {t("mapImages.unavailable")}
              </p>
            )}
          </div>
        ) : null}
        {visiblePois.length > 0 ? (
          <div className="fortnite-poi-grid">
            {visiblePois.map((poi) => (
              <article className="fortnite-poi-card" key={poi.id}>
                <h3>{poi.name[locale]}</h3>
                <code>
                  {poi.location.x.toFixed(1)}, {poi.location.y.toFixed(1)}
                </code>
              </article>
            ))}
          </div>
        ) : (
          <p className="fortnite-live-empty">{t("noPois")}</p>
        )}
      </section>

      <section
        aria-labelledby="fortnite-playlists-heading"
        className="fortnite-live-section"
      >
        <div className="fortnite-live-section-heading">
          <div>
            <p className="eyebrow">
              <span aria-hidden="true" className="eyebrow-mark" />
              {t("playlists.eyebrow")}
            </p>
            <h2 id="fortnite-playlists-heading">{t("playlists.title")}</h2>
          </div>
        </div>
        {meta.playlists.length > 0 ? (
          <div className="fortnite-playlist-grid">
            {meta.playlists.map((playlist) => (
              <article className="fortnite-playlist-card" key={playlist.id}>
                <div className="fortnite-playlist-heading">
                  <h3>{playlist.name[locale]}</h3>
                  <span>
                    {t("playlists.maxPlayers", {
                      count: playlist.maxPlayers,
                    })}
                  </span>
                </div>
                <p>{playlist.description[locale]}</p>
                <ul aria-label={t("playlists.modesLabel")}>
                  {playlist.modes.map((mode) => (
                    <li key={mode}>{t(`playlists.modes.${mode}`)}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        ) : (
          <p className="fortnite-live-empty">{t("playlists.empty")}</p>
        )}
      </section>

      <section
        aria-labelledby="fortnite-news-heading"
        className="fortnite-live-section"
      >
        <div className="fortnite-live-section-heading">
          <div>
            <p className="eyebrow">
              <span aria-hidden="true" className="eyebrow-mark" />
              {t("newsEyebrow")}
            </p>
            <h2 id="fortnite-news-heading">{t("newsTitle")}</h2>
          </div>
        </div>
        {meta.news.length > 0 ? (
          <div className="fortnite-news-grid">
            {meta.news.map((item) => (
              <article className="fortnite-news-card" key={item.id}>
                <time dateTime={item.date}>{formatDate(item.date, locale)}</time>
                <h3>{item.title[locale]}</h3>
                <p>{item.body[locale]}</p>
              </article>
            ))}
          </div>
        ) : (
          <p className="fortnite-live-empty">{t("noNews")}</p>
        )}
      </section>
        </>
      ) : null}
    </div>
  );
}
