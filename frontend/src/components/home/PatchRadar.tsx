"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { fetchFortniteMeta, type FortniteBrNews } from "@/lib/api";
import { availabilityFromLive, type FortniteAvailability } from "@/lib/fortnite-status";

type PatchState =
  | { kind: "loading" }
  | { kind: "ready"; count: number; latest: FortniteBrNews[] }
  | { kind: "empty"; status: FortniteAvailability }
  | { kind: "error" };

export function PatchRadar() {
  const locale = useLocale();
  const t = useTranslations("home");
  const [state, setState] = useState<PatchState>({ kind: "loading" });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void fetchFortniteMeta(controller.signal)
      .then((meta) => {
        if (controller.signal.aborted) return;
        if (meta.status === "LIVE" && meta.news.length > 0) {
          setState({ kind: "ready", count: meta.news.length, latest: meta.news });
          return;
        }
        setState({
          kind: "empty",
          status: availabilityFromLive(meta.status, meta.news.length > 0),
        });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ kind: "error" });
      });
    return () => controller.abort();
  }, [reloadKey]);

  const dateFormatter = new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return (
    <section className="dashboard-section fn-patch-section" id="intel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">
            <span aria-hidden="true" className="eyebrow-mark" />
            {t("patchSection.eyebrow")}
          </p>
          <h2>{t("patchSection.title")}</h2>
        </div>
        <p className="section-intro">{t("patchSection.intro")}</p>
      </div>

      {state.kind === "loading" ? (
        <div className="intel-empty-state">
          <span aria-hidden="true" className="intel-empty-icon">+</span>
          <div>
            <h3>{t("patchSection.loading")}</h3>
          </div>
        </div>
      ) : null}

      {state.kind === "error" ? (
        <div className="intel-empty-state" data-patch-error>
          <span aria-hidden="true" className="intel-empty-icon">!</span>
          <div>
            <h3>{t("patchSection.loadError")}</h3>
            <button
              className="button button-secondary"
              onClick={() => {
                setState({ kind: "loading" });
                setReloadKey((value) => value + 1);
              }}
              type="button"
            >
              {t("status.retry")}
            </button>
          </div>
        </div>
      ) : null}

      {state.kind === "empty" ? (
        <div className="intel-empty-state" data-patch-empty data-status={state.status}>
          <span aria-hidden="true" className="intel-empty-icon">+</span>
          <div>
            <h3>{t("intelEmptyTitle")}</h3>
            <p>{t("intelEmptyDescription")}</p>
          </div>
          <span className="status-tag">{t("status.rightsLocked")}</span>
        </div>
      ) : null}

      {state.kind === "ready" ? (
        <>
          <p className="fn-core-meta" data-patch-count>
            {t("patchSection.countLabel", { count: state.count })}
          </p>
          <ul className="fn-patch-list">
            {state.latest.slice(0, 6).map((entry) => (
              <li className="fn-patch-item" key={entry.id}>
                <span className="fn-patch-date font-mono-stats">
                  {dateFormatter.format(new Date(entry.date))}
                </span>
                <h3>{entry.title[locale as "de" | "en"]}</h3>
                <p>{entry.body[locale as "de" | "en"]}</p>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}
