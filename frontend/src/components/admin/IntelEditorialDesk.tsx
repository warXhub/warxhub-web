"use client";

import {
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { useTranslations } from "next-intl";
import { GameBadge } from "@/components/icons/GameBadge";
import {
  ApiRequestError,
  fetchDataIntelStatus,
  triggerDataIntelSync,
  type DataIntelPipelineEntry,
  type DataIntelStatus,
} from "@/lib/api";

type Locale = "de" | "en";
type AdminAuthError = "invalidToken" | "notConfigured";

const ADMIN_TOKEN_STORAGE_KEY = "warxhub-admin-token";
const ADMIN_TOKEN_CHANGE_EVENT = "warxhub-admin-token-change";
const ADMIN_SESSION_LOADING = "__warxhub_admin_session_loading__";

function subscribeToAdminTokenChanges(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(ADMIN_TOKEN_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(ADMIN_TOKEN_CHANGE_EVENT, callback);
  };
}

function getAdminTokenSnapshot(): string {
  const token = window.sessionStorage.getItem(ADMIN_TOKEN_STORAGE_KEY)?.trim();
  return token ? `token:${token}` : "";
}

function getServerAdminTokenSnapshot(): string {
  return ADMIN_SESSION_LOADING;
}

function updateStoredAdminToken(token: string | null): void {
  if (token) {
    window.sessionStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token);
  } else {
    window.sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
  }
  window.dispatchEvent(new Event(ADMIN_TOKEN_CHANGE_EVENT));
}

interface IntelEditorialDeskProps {
  locale: Locale;
}

function pipelineEntries(
  status: DataIntelStatus | null,
  outcome: DataIntelPipelineEntry["outcome"],
): DataIntelPipelineEntry[] {
  return status?.recentEntries.filter((entry) => entry.outcome === outcome) ?? [];
}

export function IntelEditorialDesk({ locale }: IntelEditorialDeskProps) {
  const t = useTranslations("adminIntel");
  const adminSessionSnapshot = useSyncExternalStore(
    subscribeToAdminTokenChanges,
    getAdminTokenSnapshot,
    getServerAdminTokenSnapshot,
  );
  const isSessionReady = adminSessionSnapshot !== ADMIN_SESSION_LOADING;
  const adminToken = adminSessionSnapshot.startsWith("token:")
    ? adminSessionSnapshot.slice("token:".length)
    : null;
  const [tokenInput, setTokenInput] = useState("");
  const [status, setStatus] = useState<DataIntelStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<AdminAuthError | null>(null);
  const [lastRun, setLastRun] = useState<{
    autoPublishedCount: number;
    quarantinedCount: number;
  } | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  const clearAdminSession = useCallback((reason: AdminAuthError) => {
    updateStoredAdminToken(null);
    setAuthError(reason);
    setStatus(null);
    setLoadError(null);
    setSyncError(null);
    setIsLoading(false);
    setIsSyncing(false);
  }, []);

  const handleAuthenticationFailure = useCallback(
    (error: unknown): boolean => {
      if (!(error instanceof ApiRequestError)) {
        return false;
      }

      if (error.status === 401) {
        clearAdminSession("invalidToken");
        return true;
      }
      if (error.status === 503) {
        clearAdminSession("notConfigured");
        return true;
      }

      return false;
    },
    [clearAdminSession],
  );

  useEffect(() => {
    if (!isSessionReady) {
      return;
    }
    if (!adminToken) {
      return;
    }

    const controller = new AbortController();
    void fetchDataIntelStatus(adminToken, controller.signal).then(
      (result) => {
        if (!controller.signal.aborted) {
          setStatus(result);
          setAuthError(null);
          setIsLoading(false);
        }
      },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          if (handleAuthenticationFailure(error)) {
            return;
          }
          setLoadError(error instanceof Error ? error.message : String(error));
          setIsLoading(false);
        }
      },
    );
    return () => controller.abort();
  }, [adminToken, handleAuthenticationFailure, isSessionReady, retryKey]);

  const publishedEntries = pipelineEntries(status, "AUTO_PUBLISHED");
  const quarantinedEntries = pipelineEntries(status, "QUARANTINE");
  const dateFormatter = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  });

  async function synchronizeAllGames(): Promise<void> {
    if (isSyncing || !adminToken) {
      return;
    }

    setIsSyncing(true);
    setSyncError(null);
    try {
      const result = await triggerDataIntelSync(adminToken);
      setLastRun({
        autoPublishedCount: result.autoPublishedCount,
        quarantinedCount: result.quarantinedCount,
      });
      setStatus(await fetchDataIntelStatus(adminToken));
    } catch (error: unknown) {
      if (handleAuthenticationFailure(error)) {
        return;
      }
      setSyncError(error instanceof Error ? error.message : String(error));
    } finally {
      setIsSyncing(false);
    }
  }

  function submitToken(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const token = tokenInput.trim();
    if (!token) {
      return;
    }

    updateStoredAdminToken(token);
    setTokenInput("");
    setAuthError(null);
    setLoadError(null);
    setIsLoading(true);
  }

  function logOut(): void {
    updateStoredAdminToken(null);
    setStatus(null);
    setAuthError(null);
    setLoadError(null);
    setSyncError(null);
    setIsLoading(false);
  }

  const pageHeader = (
    <header className="admin-intel-header">
      <div className="admin-intel-header-top">
        <p className="eyebrow">
          <span aria-hidden="true" className="eyebrow-mark" />
          {t("eyebrow")}
        </p>
        {adminToken ? (
          <button
            className="admin-intel-logout"
            onClick={logOut}
            type="button"
          >
            {t("logout")}
          </button>
        ) : null}
      </div>
      <h1>{t("title")}</h1>
      <p className="admin-intel-intro">{t("description")}</p>
    </header>
  );

  if (!isSessionReady) {
    return (
      <div className="admin-intel-page">
        {pageHeader}
        <p aria-live="polite" className="admin-intel-state">
          {t("sessionLoading")}
        </p>
      </div>
    );
  }

  if (!adminToken) {
    return (
      <div className="admin-intel-page">
        {pageHeader}
        <section aria-labelledby="admin-intel-login-title" className="admin-intel-auth">
          <div>
            <h2 id="admin-intel-login-title">{t("loginTitle")}</h2>
            <p id="admin-intel-login-description">{t("loginDescription")}</p>
          </div>
          {authError ? (
            <p aria-live="assertive" className="admin-intel-auth-error" role="alert">
              {t(`authErrors.${authError}`)}
            </p>
          ) : null}
          <form className="admin-intel-login" onSubmit={submitToken}>
            <label htmlFor="admin-intel-token">{t("tokenLabel")}</label>
            <input
              autoComplete="current-password"
              id="admin-intel-token"
              onChange={(event) => setTokenInput(event.target.value)}
              placeholder={t("tokenPlaceholder")}
              required
              type="password"
              value={tokenInput}
            />
            <button disabled={!tokenInput.trim()} type="submit">
              {t("login")}
            </button>
          </form>
        </section>
      </div>
    );
  }

  function renderEntries(entries: DataIntelPipelineEntry[]) {
    if (entries.length === 0) {
      return <p className="admin-intel-state">{t("emptyPipeline")}</p>;
    }

    return (
      <div className="admin-intel-pipeline-list">
        {entries.map((entry) => (
          <article
            className="admin-intel-pipeline-entry"
            data-outcome={entry.outcome}
            key={entry.id}
          >
            <header>
              <GameBadge game={entry.gameSlug} size="small" />
              <div>
                <p className="admin-intel-game-name">
                  {t(`games.${entry.gameSlug}`)}
                </p>
                <h3>
                  {entry.entityType === "INVALID"
                    ? t("invalidRecord")
                    : entry.entityName}
                </h3>
              </div>
              <span className="admin-intel-outcome-tag">
                {t(`outcomes.${entry.outcome}`)}
              </span>
            </header>
            {entry.outcome === "QUARANTINE" && entry.quarantineReason ? (
              <p className="admin-intel-quarantine-reason">
                <strong>{t("quarantineReason")}</strong>
                <code className="font-mono-stats">{entry.quarantineReason}</code>
              </p>
            ) : null}
            <dl className="admin-intel-entry-meta">
              <div>
                <dt>{t("sourceLabel")}</dt>
                <dd>{entry.sourceName}</dd>
              </div>
              <div>
                <dt>{t("licenseLabel")}</dt>
                <dd>{entry.licenseType}</dd>
              </div>
              <div>
                <dt>{t("updatedLabel")}</dt>
                <dd>{dateFormatter.format(new Date(entry.createdAt))}</dd>
              </div>
            </dl>
            {entry.previousValue !== null || entry.proposedValue !== null ? (
              <div className="admin-intel-comparison">
                <div>
                  <span>{t("previousValue")}</span>
                  <code className="font-mono-stats">
                    {entry.previousValue ?? t("valueMissing")}
                  </code>
                </div>
                <div>
                  <span>{t("proposedValue")}</span>
                  <code className="font-mono-stats">
                    {entry.proposedValue ?? t("valueMissing")}
                  </code>
                </div>
              </div>
            ) : null}
          </article>
        ))}
      </div>
    );
  }

  return (
    <div className="admin-intel-page">
      {pageHeader}

      <section
        aria-label={t("statusHeading")}
        className="admin-intel-status-grid"
      >
        <article className="admin-intel-status-card">
          <span>{t("operatingMode")}</span>
          <strong>{t("fullAutomation")}</strong>
        </article>
        <article className="admin-intel-status-card">
          <span>{t("publicationRule")}</span>
          <strong>{t("guardrailsActive")}</strong>
        </article>
        <article className="admin-intel-status-card">
          <span>{t("publishedCountLabel")}</span>
          <strong className="font-mono-stats">
            {status?.autoPublishedCount ?? "—"}
          </strong>
        </article>
        <article className="admin-intel-status-card">
          <span>{t("quarantineCountLabel")}</span>
          <strong className="font-mono-stats">
            {status?.quarantinedCount ?? "—"}
          </strong>
        </article>
      </section>

      <section aria-labelledby="admin-intel-connectors" className="admin-intel-connectors">
        <div className="admin-intel-section-heading">
          <div>
            <p className="eyebrow">{t("connectorEyebrow")}</p>
            <h2 id="admin-intel-connectors">{t("connectorsTitle")}</h2>
          </div>
          <button
            className="admin-intel-sync-button"
            disabled={isLoading || isSyncing || status?.executionStatus === "RUNNING"}
            onClick={() => void synchronizeAllGames()}
            type="button"
          >
            {isSyncing ? t("syncing") : t("syncAll")}
          </button>
        </div>

        {status?.liveIngestionEnabled === false ? (
          <p className="admin-intel-demo-notice">
            {t("noSourcesConfigured")}
          </p>
        ) : null}

        {lastRun ? (
          <p aria-live="polite" className="admin-intel-sync-result">
            {t("syncResult", {
              published: lastRun.autoPublishedCount,
              quarantined: lastRun.quarantinedCount,
            })}
          </p>
        ) : null}
        {syncError ? (
          <p aria-live="polite" className="admin-intel-action-error" role="alert">
            {t("syncError")} <span>{syncError}</span>
          </p>
        ) : null}

        {status ? (
          <div className="admin-intel-connector-grid">
            {status.connectors.map((connector) => (
              <article
                className="admin-intel-connector-card"
                data-status={connector.status}
                key={connector.gameSlug}
              >
                <div className="admin-intel-connector-title">
                  <GameBadge game={connector.gameSlug} size="small" />
                  <div>
                    <h3>
                      {t(`games.${connector.gameSlug}`)}
                    </h3>
                    <p>{connector.sourceName}</p>
                  </div>
                </div>
                <span className="admin-intel-connector-status">
                  {t(`connectorStatuses.${connector.status}`)}
                </span>
                <dl>
                  <div>
                    <dt>{t("lastSyncLabel")}</dt>
                    <dd>
                      {connector.lastSyncAt
                        ? dateFormatter.format(new Date(connector.lastSyncAt))
                        : t("neverSynced")}
                    </dd>
                  </div>
                  <div>
                    <dt>{t("recordsSeenLabel")}</dt>
                    <dd className="font-mono-stats">
                      {connector.recordsSeen}
                    </dd>
                  </div>
                  <div>
                    <dt>{t("licenseTypeLabel")}</dt>
                    <dd>{connector.licenseType}</dd>
                  </div>
                  <div>
                    <dt>{t("commercialUseLabel")}</dt>
                    <dd>
                      {t(
                        connector.commercialUseAllowed
                          ? "commercialUseAllowed"
                          : "commercialUseBlocked",
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>{t("licenseReviewLabel")}</dt>
                    <dd>
                      {t(
                        connector.licenseReviewed
                          ? "licenseReviewed"
                          : "licenseNotReviewed",
                      )}
                    </dd>
                  </div>
                </dl>
                {connector.error ? (
                  <p className="admin-intel-connector-error">
                    {connector.error}
                  </p>
                ) : null}
              </article>
            ))}
          </div>
        ) : null}
      </section>

      {isLoading ? (
        <p aria-live="polite" className="admin-intel-state">
          {t("loading")}
        </p>
      ) : null}
      {loadError ? (
        <section aria-live="polite" className="admin-intel-state" role="alert">
          <h2>{t("loadError")}</h2>
          <p className="font-mono-stats">{loadError}</p>
          <button
            className="admin-intel-retry"
            onClick={() => {
              setIsLoading(true);
              setLoadError(null);
              setRetryKey((current) => current + 1);
            }}
            type="button"
          >
            {t("retry")}
          </button>
        </section>
      ) : null}

      <section
        aria-labelledby="admin-intel-published"
        className="admin-intel-pipeline-section"
      >
        <div className="admin-intel-section-heading">
          <div>
            <p className="eyebrow">{t("publishedEyebrow")}</p>
            <h2 id="admin-intel-published">{t("publishedTitle")}</h2>
          </div>
          <span className="admin-intel-count">{publishedEntries.length}</span>
        </div>
        {renderEntries(publishedEntries)}
      </section>

      <section
        aria-labelledby="admin-intel-quarantine"
        className="admin-intel-pipeline-section"
      >
        <div className="admin-intel-section-heading">
          <div>
            <p className="eyebrow">{t("quarantineEyebrow")}</p>
            <h2 id="admin-intel-quarantine">{t("quarantineTitle")}</h2>
          </div>
          <span className="admin-intel-count">{quarantinedEntries.length}</span>
        </div>
        {renderEntries(quarantinedEntries)}
      </section>
    </div>
  );
}
