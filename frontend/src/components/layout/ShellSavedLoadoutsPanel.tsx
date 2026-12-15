"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { routing } from "@/i18n/routing";
import {
  getLoadoutsSnapshot,
  parseLoadoutsSnapshot,
  subscribeToLoadouts,
} from "@/lib/fortnite-loadouts";
import type { FortniteLoadout } from "@/lib/fortnite-loadout-model";

type Locale = (typeof routing.locales)[number];

/** Sidebar panel bound to the real local Fortnite loadouts. */
export function ShellSavedLoadoutsPanel({ locale }: { locale: Locale }) {
  const t = useTranslations("shell");
  const [loadouts, setLoadouts] = useState<FortniteLoadout[] | null>(null);

  useEffect(() => {
    function refresh(): void {
      try {
        setLoadouts(parseLoadoutsSnapshot(getLoadoutsSnapshot()));
      } catch {
        setLoadouts([]);
      }
    }
    refresh();
    return subscribeToLoadouts(refresh);
  }, []);

  const visible = loadouts ?? [];
  const isLoading = loadouts === null;

  return (
    <section className="side-panel saved-loadouts-panel" data-count={visible.length}>
      <div className="side-panel-heading">
        <span aria-hidden="true" className="eyebrow-mark" />
        <h2>{t("savedLoadoutsTitle")}</h2>
        {!isLoading && visible.length > 0 ? (
          <span className="status-tag saved-loadouts-count">{visible.length}</span>
        ) : null}
      </div>

      {isLoading ? (
        <p className="side-panel-copy">{t("savedLoadoutsLoading")}</p>
      ) : visible.length === 0 ? (
        <div className="patch-empty">
          <span aria-hidden="true" className="patch-empty-mark">00</span>
          <p>{t("savedLoadoutsEmpty")}</p>
        </div>
      ) : (
        <ul className="saved-loadout-list">
          {visible.slice(0, 3).map((loadout) => (
            <li className="saved-loadout-item" key={loadout.id}>
              <span className="saved-loadout-title">{loadout.name}</span>
              <span className="saved-loadout-mode font-mono-stats">
                {loadout.mode} · {loadout.slots.length}
              </span>
            </li>
          ))}
        </ul>
      )}

      <a className="side-panel-link" href={`/${locale}/fortnite/loadouts`}>
        {t("savedLoadoutsLink")} <span aria-hidden="true">↗</span>
      </a>
    </section>
  );
}
