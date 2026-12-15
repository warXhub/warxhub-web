"use client";

import { useDeferredValue, useMemo, useState, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { FortniteApiWeapon } from "@/lib/api";
import {
  getWeaponFavorites,
  subscribeToWeaponFavorites,
  toggleWeaponFavorite,
} from "@/lib/fortnite-favorites";

interface CatalogProps {
  weapons: FortniteApiWeapon[];
  season: string | null;
  initialQuery?: string;
}

function unique(values: Array<string | null>): string[] {
  return Array.from(
    new Set(values.filter((value): value is string => !!value)),
  ).sort();
}

export function FortniteWeaponsCatalog({
  weapons,
  season,
  initialQuery = "",
}: CatalogProps) {
  const t = useTranslations("fortniteCore");
  const locale = useLocale();
  const [query, setQuery] = useState(initialQuery);
  const [type, setType] = useState("all");
  const [rarity, setRarity] = useState("all");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const deferredQuery = useDeferredValue(query);

  const favorites = useSyncExternalStore(
    subscribeToWeaponFavorites,
    () => JSON.stringify(getWeaponFavorites()),
    () => "[]",
  );
  const favoriteIds = useMemo<string[]>(() => {
    try {
      return JSON.parse(favorites) as string[];
    } catch {
      return [];
    }
  }, [favorites]);

  const types = useMemo(() => unique(weapons.map((w) => w.category)), [weapons]);
  const rarities = useMemo(() => unique(weapons.map((w) => w.rarity)), [weapons]);

  const filtered = useMemo(() => {
    const needle = deferredQuery.trim().toLowerCase();
    return weapons
      .filter((weapon) => (type === "all" ? true : weapon.category === type))
      .filter((weapon) => (rarity === "all" ? true : weapon.rarity === rarity))
      .filter((weapon) =>
        favoritesOnly ? favoriteIds.includes(weapon.id) : true,
      )
      .filter((weapon) =>
        needle ? weapon.name.toLowerCase().includes(needle) : true,
      )
      .sort(
        (a, b) =>
          (b.damage ?? -1) - (a.damage ?? -1) || a.name.localeCompare(b.name),
      );
  }, [weapons, type, rarity, favoritesOnly, favoriteIds, deferredQuery]);

  return (
    <div className="fn-core">
      <div className="fn-core-toolbar">
        <label className="fn-map-field">
          <span className="visually-hidden">{t("searchPlaceholder")}</span>
          <input
            autoComplete="off"
            id="fn-weapon-search"
            maxLength={60}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("searchPlaceholder")}
            type="search"
            value={query}
          />
        </label>
        <label className="fn-map-field">
          <span className="fn-map-field-label">{t("filterType")}</span>
          <select onChange={(event) => setType(event.target.value)} value={type}>
            <option value="all">{t("all")}</option>
            {types.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <label className="fn-map-field">
          <span className="fn-map-field-label">{t("filterRarity")}</span>
          <select
            onChange={(event) => setRarity(event.target.value)}
            value={rarity}
          >
            <option value="all">{t("all")}</option>
            {rarities.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <button
          aria-pressed={favoritesOnly}
          className="button button-secondary"
          data-fn-favorites-toggle
          onClick={() => setFavoritesOnly((value) => !value)}
          type="button"
        >
          {t("favoritesOnly")} ({favoriteIds.length})
        </button>
      </div>

      <p className="fn-core-meta" data-fn-weapon-count>
        {t("resultCount", { count: filtered.length })}
        {season ? ` · ${t("seasonLabel")} ${season}` : ""}
      </p>

      {filtered.length === 0 ? (
        <div className="fn-core-empty">
          <h2>{t("noResults")}</h2>
          <p>{t("noResultsBody")}</p>
        </div>
      ) : (
        <ul className="fn-core-grid" data-fn-weapon-grid>
          {filtered.map((weapon) => {
            const isFavorite = favoriteIds.includes(weapon.id);
            const href = `/${locale}/fortnite/weapons/${encodeURIComponent(weapon.id)}`;
            return (
              <li className="fn-core-card" key={weapon.id} data-fn-weapon={weapon.id}>
                <div className="fn-core-card-head">
                  <span className="fn-core-tag">
                    {weapon.category ?? t("unknown")}
                  </span>
                  <button
                    aria-label={
                      isFavorite ? t("favoriteRemove") : t("favoriteAdd")
                    }
                    aria-pressed={isFavorite}
                    className={`fn-core-fav${isFavorite ? " is-active" : ""}`}
                    data-fn-favorite={weapon.id}
                    onClick={() => toggleWeaponFavorite(weapon.id)}
                    type="button"
                  >
                    ★
                  </button>
                </div>
                <h3>
                  <a href={href}>{weapon.name}</a>
                </h3>
                <dl className="fn-core-stats">
                  <div>
                    <dt>{t("statDamage")}</dt>
                    <dd>{weapon.damage ?? "—"}</dd>
                  </div>
                  <div>
                    <dt>{t("statFireRate")}</dt>
                    <dd>{weapon.fireRate ?? "—"}</dd>
                  </div>
                  <div>
                    <dt>{t("statMagazine")}</dt>
                    <dd>{weapon.magazineSize ?? "—"}</dd>
                  </div>
                  <div>
                    <dt>{t("statReload")}</dt>
                    <dd>{weapon.reloadTime ?? "—"}</dd>
                  </div>
                </dl>
                <div className="fn-core-card-actions">
                  <a className="button button-primary" href={href}>
                    {t("openDetail")}
                  </a>
                  <a
                    className="button button-secondary"
                    href={`/${locale}/fortnite/map?q=${encodeURIComponent(weapon.name)}`}
                  >
                    {t("viewOnMap")}
                  </a>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function FortniteWeaponDetail({
  weapon,
  locale,
}: {
  weapon: FortniteApiWeapon;
  locale: string;
}) {
  const t = useTranslations("fortniteCore");
  const stats: Array<[string, number | null]> = [
    [t("statDamage"), weapon.damage],
    [t("statFireRate"), weapon.fireRate],
    [t("statMagazine"), weapon.magazineSize],
    [t("statReload"), weapon.reloadTime],
  ];

  return (
    <article className="fn-core-detail">
      <header className="fn-core-detail-head">
        <p className="eyebrow">
          <span aria-hidden="true" className="eyebrow-mark" />
          {t("detailEyebrow")}
        </p>
        <h1>{weapon.name}</h1>
        <p className="fn-core-meta">
          {weapon.category ?? t("unknown")} · {weapon.weaponClass ?? t("unknown")}
          {" · "}
          {weapon.rarity ?? t("unknown")}
        </p>
      </header>

      <dl className="fn-core-stats fn-core-stats-large">
        {stats.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value ?? "—"}</dd>
          </div>
        ))}
      </dl>

      <div className="fn-core-links">
        <a
          className="button button-primary"
          href={`/${locale}/fortnite/map?q=${encodeURIComponent(weapon.name)}`}
        >
          {t("viewOnMap")} <span aria-hidden="true">↗</span>
        </a>
        <a
          className="button button-secondary"
          href={`/${locale}/fortnite/community`}
        >
          {t("useInBuild")}
        </a>
        <a className="button button-secondary" href={`/${locale}/fortnite/weapons`}>
          {t("backToCatalog")}
        </a>
      </div>

      <p className="fn-core-note">{t("dataNote")}</p>
    </article>
  );
}
