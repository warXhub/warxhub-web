"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import { fetchFortniteWeapons, type FortniteApiWeapon } from "@/lib/api";
import { communityApi } from "@/lib/community-api";
import {
  getLoadoutsSnapshot,
  getServerLoadoutsSnapshot,
  parseLoadoutsSnapshot,
  subscribeToLoadouts,
} from "@/lib/fortnite-loadouts";
import {
  AVAILABILITY_I18N,
  availabilityFromCommunity,
  availabilityFromLive,
  type FortniteAvailability,
} from "@/lib/fortnite-status";

type WeaponsState =
  | { kind: "loading" }
  | { kind: "ready"; weapons: FortniteApiWeapon[]; status: string }
  | { kind: "empty"; status: string }
  | { kind: "error" };

interface MetaCardCopy {
  eyebrow: string;
  title: string;
  empty: string;
}

export function MetaSection() {
  const locale = useLocale();
  const t = useTranslations("home");

  const [weaponsState, setWeaponsState] = useState<WeaponsState>({ kind: "loading" });
  const [reloadKey, setReloadKey] = useState(0);
  const [community, setCommunity] = useState<{ status: number | null; count: number }>({
    status: null,
    count: 0,
  });

  useEffect(() => {
    const controller = new AbortController();
    void fetchFortniteWeapons({}, controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return;
        if (response.status !== "LIVE" || response.data.length === 0) {
          setWeaponsState({ kind: "empty", status: response.status });
          return;
        }
        setWeaponsState({ kind: "ready", weapons: response.data, status: response.status });
      })
      .catch(() => {
        if (!controller.signal.aborted) setWeaponsState({ kind: "error" });
      });
    return () => controller.abort();
  }, [reloadKey]);

  useEffect(() => {
    let active = true;
    void communityApi
      .listBuilds({ sort: "newest" })
      .then((builds) => {
        if (active) setCommunity({ status: 200, count: builds.length });
      })
      .catch((error: unknown) => {
        const status =
          typeof error === "object" && error !== null && "status" in error
            ? Number((error as { status?: unknown }).status ?? 500)
            : 500;
        if (active) setCommunity({ status, count: 0 });
      });
    return () => {
      active = false;
    };
  }, []);

  const snapshot = useSyncExternalStore(
    subscribeToLoadouts,
    getLoadoutsSnapshot,
    getServerLoadoutsSnapshot,
  );
  const localLoadouts = useMemo(() => {
    try {
      return parseLoadoutsSnapshot(snapshot);
    } catch {
      return [];
    }
  }, [snapshot]);

  const weaponsStatus: FortniteAvailability | null =
    weaponsState.kind === "loading"
      ? null
      : weaponsState.kind === "error"
        ? "UNAVAILABLE"
        : availabilityFromLive(
            weaponsState.status,
            weaponsState.kind === "ready" && weaponsState.weapons.length > 0,
          );

  const buildsStatus = availabilityFromCommunity(community.status, community.count);

  const cards: Array<{
    key: "weapons" | "loadouts" | "stats" | "builds";
    copy: MetaCardCopy;
    status: FortniteAvailability | null;
    href: string;
    detail: string;
  }> = [
    {
      key: "weapons",
      copy: t.raw("metaSection.cards.weapons") as MetaCardCopy,
      status: weaponsStatus,
      href: `/${locale}/fortnite/weapons`,
      detail: t("metaSection.links.weapons"),
    },
    {
      key: "loadouts",
      copy: t.raw("metaSection.cards.loadouts") as MetaCardCopy,
      status: "LOCAL_ONLY",
      href: `/${locale}/fortnite/loadouts`,
      detail:
        localLoadouts.length > 0
          ? t("status.localCount", { count: localLoadouts.length })
          : t("metaSection.cards.loadouts.empty"),
    },
    {
      key: "stats",
      copy: t.raw("metaSection.cards.stats") as MetaCardCopy,
      status: weaponsStatus,
      href: `/${locale}/fortnite/weapons`,
      detail: t("metaSection.links.stats"),
    },
    {
      key: "builds",
      copy: t.raw("metaSection.cards.builds") as MetaCardCopy,
      status: buildsStatus,
      href: `/${locale}/fortnite/community`,
      detail:
        buildsStatus === "UNAVAILABLE"
          ? t("status.unavailable")
          : community.count > 0
            ? t("status.communityCount", { count: community.count })
            : t("status.communityEmpty"),
    },
  ];

  return (
    <section className="dashboard-section fn-meta-section" id="meta">
      <div className="section-heading">
        <div>
          <p className="eyebrow">
            <span aria-hidden="true" className="eyebrow-mark" />
            {t("metaSection.eyebrow")}
          </p>
          <h2>{t("metaSection.title")}</h2>
        </div>
        <p className="section-intro">{t("metaSection.intro")}</p>
      </div>

      <div className="fn-meta-grid">
        {cards.map(({ key, copy, status, href, detail }) => (
          <article className="fn-meta-card" data-status={status ?? "LOADING"} key={key}>
            <div className="fn-meta-card-top">
              <p className="fn-meta-card-label">{copy.eyebrow}</p>
              {status ? (
                <span className="status-tag">{t("status." + AVAILABILITY_I18N[status])}</span>
              ) : null}
            </div>
            <h3>{copy.title}</h3>
            {key === "weapons" ? (
              <WeaponListContent
                state={weaponsState}
                reload={() => setReloadKey((value) => value + 1)}
                copy={{
                  empty: copy.empty,
                  error: t("metaSection.loadError"),
                  retry: t("metaSection.retry"),
                  loading: t("metaSection.loading"),
                }}
              />
            ) : (
              <p className="fn-meta-card-empty">{detail}</p>
            )}
            <a className="fn-meta-card-link" href={href}>
              {t("metaSection.links." + key)} <span aria-hidden="true">↗</span>
            </a>
          </article>
        ))}
      </div>

      <div className="fn-meta-actions">
        <a className="button button-primary" href={`/${locale}/fortnite/meta`}>
          {t("metaSection.openMeta")} <span aria-hidden="true">↗</span>
        </a>
      </div>
    </section>
  );
}

function WeaponListContent({
  state,
  reload,
  copy,
}: {
  state: WeaponsState;
  reload: () => void;
  copy: { empty: string; error: string; retry: string; loading: string };
}) {
  if (state.kind === "loading") {
    return <p className="fn-meta-card-empty">{copy.loading}</p>;
  }
  if (state.kind === "error") {
    return (
      <div className="fn-meta-card-empty fn-meta-card-action">
        <p>{copy.error}</p>
        <button className="button button-secondary" onClick={reload} type="button">
          {copy.retry}
        </button>
      </div>
    );
  }
  if (state.kind === "empty" || state.weapons.length === 0) {
    return <p className="fn-meta-card-empty">{copy.empty}</p>;
  }
  return (
    <ul className="fn-weapon-list">
      {state.weapons.slice(0, 5).map((weapon) => (
        <li className="fn-weapon-item" key={weapon.id}>
          <span className="fn-weapon-name">{weapon.name}</span>
          <span className="fn-weapon-meta">
            {weapon.rarity ?? "-"} · {weapon.category ?? "-"}
          </span>
          <span className="font-mono-stats fn-weapon-stats">
            {weapon.damage !== null && weapon.damage !== undefined ? `DMG ${weapon.damage}` : null}
            {weapon.damage != null && weapon.fireRate != null ? " · " : ""}
            {weapon.fireRate !== null && weapon.fireRate !== undefined
              ? `RPM ${weapon.fireRate}`
              : ""}
          </span>
        </li>
      ))}
    </ul>
  );
}
