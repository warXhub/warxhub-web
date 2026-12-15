"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import {
  fetchFortniteBattlePass,
  fetchFortniteCosmetics,
  fetchFortniteEvents,
  fetchFortniteMap,
  fetchFortnitePlayerStats,
  fetchFortniteReplayTracks,
  fetchFortniteShop,
  fetchFortniteShop3dModels,
  fetchFortniteStudioTools,
  fetchFortniteWeapons,
  type FortniteApiBattlePass,
  type FortniteApiCosmetic,
  type FortniteApiEvents,
  type FortniteApiEvent,
  type FortniteApiLiveResponse,
  type FortniteApiMap,
  type FortniteApiPlayerStats,
  type FortniteApiReplayTracksData,
  type FortniteApiShop3dData,
  type FortniteApiShopOffer,
  type FortniteApiStudioToolsData,
  type FortniteApiStudioEntry,
  type FortniteApiWeapon,
} from "@/lib/api";

interface FortniteApiLiveSectionsProps {
  locale: "de" | "en";
  /** Restrict the module tabs, e.g. to avoid duplicating a dominant map panel. */
  moduleTabs?: ModuleTab[];
}

type LookupType = "displayName" | "accountId";

type ModuleTab =
  | "tactical-map"
  | "arsenal-shop"
  | "stats-replays"
  | "studio-3d";

type ArsenalSubTab = "weapons" | "shop" | "battlepass" | "cosmetics" | "shop3d";
type StatsSubTab = "player" | "events" | "replay-tracks";
type StudioSubTab = "marshal" | "uefn" | "uiPackages";

function formatNumber(value: number | null, locale: "de" | "en"): string {
  return value === null
    ? "—"
    : new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);
}

function formatDate(value: string | null, locale: "de" | "en"): string {
  if (!value) {
    return "—";
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(locale, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
}

function getPointPosition(
  x: number,
  y: number,
  bounds: NonNullable<FortniteApiMap["worldBounds"]>,
): { left: string; top: string } {
  const left = ((x - bounds.minX) / (bounds.maxX - bounds.minX)) * 100;
  const top = 100 - ((y - bounds.minY) / (bounds.maxY - bounds.minY)) * 100;
  return {
    left: `${Math.min(100, Math.max(0, left))}%`,
    top: `${Math.min(100, Math.max(0, top))}%`,
  };
}

function unique(values: Array<string | null>): string[] {
  return [...new Set(values.filter((value): value is string => Boolean(value)))].sort(
    (left, right) => left.localeCompare(right),
  );
}

export function FortniteApiLiveSections({
  locale,
  moduleTabs: availableModuleTabs,
}: FortniteApiLiveSectionsProps) {
  const t = useTranslations("fortniteLive.apiSource");
  const [map, setMap] =
    useState<FortniteApiLiveResponse<FortniteApiMap> | null>(null);
  const [weapons, setWeapons] =
    useState<FortniteApiLiveResponse<FortniteApiWeapon[]> | null>(null);
  const [shop, setShop] =
    useState<FortniteApiLiveResponse<FortniteApiShopOffer[]> | null>(null);
  const [battlePass, setBattlePass] =
    useState<FortniteApiLiveResponse<FortniteApiBattlePass> | null>(null);
  const [cosmetics, setCosmetics] =
    useState<FortniteApiLiveResponse<FortniteApiCosmetic[]> | null>(null);
  const [events, setEvents] =
    useState<FortniteApiLiveResponse<FortniteApiEvents> | null>(null);
  const [mapLoading, setMapLoading] = useState(true);
  const [weaponsLoading, setWeaponsLoading] = useState(true);
  const [shopLoading, setShopLoading] = useState(true);
  const [battlePassLoading, setBattlePassLoading] = useState(true);
  const [cosmeticsLoading, setCosmeticsLoading] = useState(true);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [mapError, setMapError] = useState(false);
  const [weaponsError, setWeaponsError] = useState(false);
  const [shopError, setShopError] = useState(false);
  const [battlePassError, setBattlePassError] = useState(false);
  const [cosmeticsError, setCosmeticsError] = useState(false);
  const [eventsError, setEventsError] = useState(false);
  const [poiSearch, setPoiSearch] = useState("");
  const [poiCategory, setPoiCategory] = useState("");
  const [mapMode, setMapMode] = useState("br");
  const [selectedPoiId, setSelectedPoiId] = useState<string | null>(null);
  const [weaponSearch, setWeaponSearch] = useState("");
  const [weaponType, setWeaponType] = useState("");
  const [weaponRarity, setWeaponRarity] = useState("");
  const [shopSearch, setShopSearch] = useState("");
  const [shopType, setShopType] = useState("");
  const [shopRarity, setShopRarity] = useState("");
  const [shopSection, setShopSection] = useState("");
  const [lookupType, setLookupType] = useState<LookupType>("displayName");
  const [lookupValue, setLookupValue] = useState("");
  const [playerStats, setPlayerStats] =
    useState<FortniteApiLiveResponse<FortniteApiPlayerStats | null> | null>(
      null,
    );
  const [playerStatsLoading, setPlayerStatsLoading] = useState(false);
  const [playerStatsError, setPlayerStatsError] = useState(false);
  const [matchId, setMatchId] = useState("");
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardError, setLeaderboardError] = useState(false);
  const [showAllAreas, setShowAllAreas] = useState(false);
  const [moduleTab, setModuleTab] = useState<ModuleTab>(
    availableModuleTabs?.[0] ?? "tactical-map",
  );
  const [arsenalSubTab, setArsenalSubTab] = useState<ArsenalSubTab>("weapons");
  const [statsSubTab, setStatsSubTab] = useState<StatsSubTab>("player");
  const [studioSubTab, setStudioSubTab] = useState<StudioSubTab>("marshal");
  const [shop3d, setShop3d] =
    useState<FortniteApiLiveResponse<FortniteApiShop3dData> | null>(null);
  const [shop3dLoading, setShop3dLoading] = useState(true);
  const [shop3dError, setShop3dError] = useState(false);
  const [replayTracks, setReplayTracks] =
    useState<FortniteApiLiveResponse<FortniteApiReplayTracksData | null> | null>(
      null,
    );
  const [replayTracksLoading, setReplayTracksLoading] = useState(false);
  const [replayTracksError, setReplayTracksError] = useState(false);
  const [studioTools, setStudioTools] =
    useState<FortniteApiLiveResponse<FortniteApiStudioToolsData> | null>(null);
  const [studioToolsLoading, setStudioToolsLoading] = useState(true);
  const [studioToolsError, setStudioToolsError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void fetchFortniteWeapons({}, controller.signal)
      .then(setWeapons)
      .catch(() => {
        if (!controller.signal.aborted) setWeaponsError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setWeaponsLoading(false);
      });
    void fetchFortniteShop({ lang: locale }, controller.signal)
      .then(setShop)
      .catch(() => {
        if (!controller.signal.aborted) setShopError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setShopLoading(false);
      });
    void fetchFortniteBattlePass(locale, controller.signal)
      .then(setBattlePass)
      .catch(() => {
        if (!controller.signal.aborted) setBattlePassError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setBattlePassLoading(false);
      });
    void fetchFortniteCosmetics(undefined, controller.signal)
      .then(setCosmetics)
      .catch(() => {
        if (!controller.signal.aborted) setCosmeticsError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setCosmeticsLoading(false);
      });
    void fetchFortniteEvents(undefined, controller.signal)
      .then(setEvents)
      .catch(() => {
        if (!controller.signal.aborted) setEventsError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setEventsLoading(false);
      });
    void fetchFortniteShop3dModels(controller.signal)
      .then(setShop3d)
      .catch(() => {
        if (!controller.signal.aborted) setShop3dError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setShop3dLoading(false);
      });
    void fetchFortniteStudioTools(controller.signal)
      .then(setStudioTools)
      .catch(() => {
        if (!controller.signal.aborted) setStudioToolsError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setStudioToolsLoading(false);
      });

    return () => controller.abort();
  }, [locale]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchFortniteMap(mapMode, controller.signal)
      .then(setMap)
      .catch(() => {
        if (!controller.signal.aborted) setMapError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setMapLoading(false);
      });

    return () => controller.abort();
  }, [mapMode]);

  const mapData = map?.status === "LIVE" ? map.data : null;
  const worldBounds = mapData?.worldBounds ?? null;
  const matchingPois =
    mapData?.pois.filter((poi) => {
      const matchesSearch = poi.name
        .toLocaleLowerCase(locale)
        .includes(poiSearch.trim().toLocaleLowerCase(locale));
      const matchesCategory = !poiCategory || poi.category === poiCategory;
      return matchesSearch && matchesCategory;
    }) ?? [];
  const selectedPoi =
    matchingPois.find((poi) => poi.id === selectedPoiId) ??
    matchingPois[0] ??
    null;
  const filteredWeapons =
    weapons?.data.filter((weapon) => {
      const search = weaponSearch.trim().toLocaleLowerCase(locale);
      return (
        weapon.name.toLocaleLowerCase(locale).includes(search) &&
        (!weaponType || weapon.category === weaponType) &&
        (!weaponRarity || weapon.rarity === weaponRarity)
      );
    }) ?? [];
  const filteredShop =
    shop?.data.filter((offer) => {
      const search = shopSearch.trim().toLocaleLowerCase(locale);
      return (
        offer.name.toLocaleLowerCase(locale).includes(search) &&
        (!shopType || offer.itemType === shopType) &&
        (!shopRarity || offer.rarity === shopRarity) &&
        (!shopSection || offer.section === shopSection)
      );
    }) ?? [];
  const filteredCosmetics =
    cosmetics?.data.filter((cosmetic) =>
      cosmetic.name
        .toLocaleLowerCase(locale)
        .includes(shopSearch.trim().toLocaleLowerCase(locale)),
    ) ?? [];
  const poiCategories = unique((mapData?.pois ?? []).map((poi) => poi.category));
  const weaponTypes = unique((weapons?.data ?? []).map((weapon) => weapon.category));
  const weaponRarities = unique((weapons?.data ?? []).map((weapon) => weapon.rarity));
  const shopTypes = unique((shop?.data ?? []).map((offer) => offer.itemType));
  const shopRarities = unique((shop?.data ?? []).map((offer) => offer.rarity));
  const shopSections = unique((shop?.data ?? []).map((offer) => offer.section));

  async function handlePlayerSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = lookupValue.trim();
    if (!value) return;
    setPlayerStatsLoading(true);
    setPlayerStatsError(false);
    setPlayerStats(null);
    try {
      const lookup =
        lookupType === "displayName"
          ? { displayName: value }
          : { accountId: value };
      setPlayerStats(await fetchFortnitePlayerStats(lookup));
    } catch {
      setPlayerStatsError(true);
    } finally {
      setPlayerStatsLoading(false);
    }
  }

  async function handleReplayTracksSearch(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    const value = matchId.trim();
    if (!value) return;
    setReplayTracksLoading(true);
    setReplayTracksError(false);
    setReplayTracks(null);
    try {
      setReplayTracks(await fetchFortniteReplayTracks(value));
    } catch {
      setReplayTracksError(true);
    } finally {
      setReplayTracksLoading(false);
    }
  }

  async function handleEventSelect(event: FortniteApiEvent) {
    setLeaderboardLoading(true);
    setLeaderboardError(false);
    try {
      setEvents(await fetchFortniteEvents(event.id));
    } catch {
      setLeaderboardError(true);
    } finally {
      setLeaderboardLoading(false);
    }
  }

  function fetchMapMode(mode: string) {
    setMapMode(mode);
    setMapLoading(true);
    setMapError(false);
  }

  function moduleNotice(
    response: FortniteApiLiveResponse<unknown> | null,
    loading: boolean,
    hasError: boolean,
  ) {
    if (loading) return <p className="fortnite-live-empty">{t("loading")}</p>;
    if (hasError)
      return (
        <p aria-live="polite" className="fortnite-live-empty is-error">
          {t("unavailableDescription")}
        </p>
      );
    if (response?.status === "NOT_CONFIGURED")
      return <p className="fortnite-live-empty">{t("notConfiguredDescription")}</p>;
    if (response?.status === "TIER_LOCKED")
      return (
        <p aria-live="polite" className="fortnite-live-empty is-locked">
          {t("tierLockedDescription")}
        </p>
      );
    if (response?.messageCode === "RIGHTS_NOT_CLEARED")
      return (
        <p aria-live="polite" className="fortnite-live-empty is-locked">
          {t("rightsLockedDescription")}
        </p>
      );
    if (response?.status === "UNAVAILABLE")
      return (
        <p aria-live="polite" className="fortnite-live-empty is-error">
          {t("unavailableDescription")}
        </p>
      );
    return null;
  }

  const allModuleTabs: ModuleTab[] = [
    "tactical-map",
    "arsenal-shop",
    "stats-replays",
    "studio-3d",
  ];
  const moduleTabs =
    availableModuleTabs && availableModuleTabs.length > 0
      ? availableModuleTabs
      : allModuleTabs;

  const arsenalSubTabs: ArsenalSubTab[] = [
    "weapons",
    "shop",
    "battlepass",
    "cosmetics",
    "shop3d",
  ];

  const statsSubTabs: StatsSubTab[] = ["player", "events", "replay-tracks"];

  const studioSubTabs: StudioSubTab[] = ["marshal", "uefn", "uiPackages"];

  function renderModuleSection(tab: ModuleTab) {
    switch (tab) {
      case "tactical-map":
        return renderTacticalMapSection();
      case "arsenal-shop":
        return renderArsenalShopSection();
      case "stats-replays":
        return renderStatsReplaysSection();
      case "studio-3d":
        return renderStudio3dSection();
    }
  }

  function renderTacticalMapSection() {
    return (
      <section aria-labelledby="fortnite-api-map-heading" className="fortnite-live-section">
        <div className="fortnite-live-section-heading">
          <div>
            <p className="eyebrow"><span aria-hidden="true" className="eyebrow-mark" />{t("mapEyebrow")}</p>
            <h2 id="fortnite-api-map-heading">{t("mapTitle")}</h2>
          </div>
          {moduleNotice(map, mapLoading, mapError)}
        </div>
        <div className="fortnite-api-filter-row">
          <label className="fortnite-live-search">
            <span>{t("mapModeLabel")}</span>
            <select onChange={(event) => fetchMapMode(event.target.value)} value={mapMode}>
              <option value="br">{t("modes.br")}</option>
              <option value="zb">{t("modes.zb")}</option>
              <option value="ranked">{t("modes.ranked")}</option>
            </select>
          </label>
          <label className="fortnite-live-search">
            <span>{t("poiSearchLabel")}</span>
            <input onChange={(event) => setPoiSearch(event.target.value)} placeholder={t("poiSearchPlaceholder")} type="search" value={poiSearch} />
          </label>
          <label className="fortnite-live-search">
            <span>{t("poiCategoryLabel")}</span>
            <select onChange={(event) => setPoiCategory(event.target.value)} value={poiCategory}>
              <option value="">{t("allCategories")}</option>
              {poiCategories.map((category) => <option key={category} value={category}>{category}</option>)}
            </select>
          </label>
        </div>
        {moduleNotice(map, mapLoading, mapError)}
        {map?.status === "LIVE" && matchingPois.length === 0 ? (
          <p className="fortnite-live-empty">{t("noPois")}</p>
        ) : map?.status === "LIVE" && mapData ? (
          <div className="fortnite-api-map-layout">
            {worldBounds ? (
              <div aria-label={t("coordinateMapLabel")} className="fortnite-api-coordinate-map">
                {matchingPois.map((poi, index) => (
                  <button
                    aria-label={t("selectPoi", { name: poi.name })}
                    aria-pressed={poi.id === selectedPoi?.id}
                    className={poi.id === selectedPoi?.id ? "fortnite-api-map-point is-selected" : "fortnite-api-map-point"}
                    key={`${poi.id}-${index}`}
                    onClick={() => setSelectedPoiId(poi.id)}
                    style={getPointPosition(poi.x, poi.y, worldBounds)}
                    title={poi.name}
                    type="button"
                  ><span /></button>
                ))}
                <span className="fortnite-api-map-axis x-axis">{t("eastWestAxis")}</span>
                <span className="fortnite-api-map-axis y-axis">{t("northSouthAxis")}</span>
              </div>
            ) : (
              <p className="fortnite-live-empty">{t("worldBoundsUnavailable")}</p>
            )}
            <div className="fortnite-api-map-details">
              {worldBounds ? (
                <p className="fortnite-api-bounds">
                  <span>{t("worldBoundsLabel")}</span>
                  <code>X {formatNumber(worldBounds.minX, locale)}–{formatNumber(worldBounds.maxX, locale)} / Y {formatNumber(worldBounds.minY, locale)}–{formatNumber(worldBounds.maxY, locale)}</code>
                  {mapData.imageDimensions ? <small>{t("imageDimensions", { width: mapData.imageDimensions.width ?? "—", height: mapData.imageDimensions.height ?? "—" })}</small> : null}
                </p>
              ) : null}
              {selectedPoi ? (
                <div className="fortnite-api-selected-poi">
                  <span>{t("selectedPoi")}</span><strong>{selectedPoi.name}</strong>
                  <code>X {formatNumber(selectedPoi.x, locale)} · Y {formatNumber(selectedPoi.y, locale)}</code>
                  {selectedPoi.category ? <small>{selectedPoi.category}</small> : null}
                </div>
              ) : null}
              <ul aria-label={t("poiListLabel")} className="fortnite-api-poi-list">
                {matchingPois.map((poi, index) => (
                  <li key={`${poi.id}-list-${index}`}>
                    <button aria-pressed={poi.id === selectedPoi?.id} onClick={() => setSelectedPoiId(poi.id)} type="button">
                      <span>{poi.name}</span><code>{formatNumber(poi.x, locale)}, {formatNumber(poi.y, locale)}</code>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}
      </section>
    );
  }

  function renderArsenalShopSection() {
    return (
      <section className="fortnite-live-section">
        <div className="fortnite-live-section-heading">
          <div>
            <p className="eyebrow"><span aria-hidden="true" className="eyebrow-mark" />{t("arsenalShopEyebrow")}</p>
            <h2>{t("arsenalShopTitle")}</h2>
          </div>
        </div>
        <div aria-label={t("arsenalShopSubtabsLabel")} className="fortnite-api-subtabs" role="tablist">
          {arsenalSubTabs.map((subTab) => (
            <button
              aria-selected={arsenalSubTab === subTab}
              className={arsenalSubTab === subTab ? "is-active" : ""}
              key={subTab}
              onClick={() => setArsenalSubTab(subTab)}
              role="tab"
              type="button"
            >
              {t(`arsenalSubTabs.${subTab}`)}
            </button>
          ))}
        </div>
        {arsenalSubTab === "weapons" ? (
          <>
            <div className="fortnite-live-section-heading">
              <div>
                <p className="eyebrow"><span aria-hidden="true" className="eyebrow-mark" />{t("weaponsEyebrow")}</p>
                <h3>{t("weaponsTitle")}</h3>
              </div>
              {moduleNotice(weapons, weaponsLoading, weaponsError)}
            </div>
            <div className="fortnite-api-filter-row">
              <label className="fortnite-live-search">
                <span>{t("searchLabel")}</span>
                <input onChange={(event) => setWeaponSearch(event.target.value)} placeholder={t("searchPlaceholder")} type="search" value={weaponSearch} />
              </label>
              <label className="fortnite-live-search">
                <span>{t("weaponTypeLabel")}</span>
                <select onChange={(event) => setWeaponType(event.target.value)} value={weaponType}>
                  <option value="">{t("allTypes")}</option>
                  {weaponTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                </select>
              </label>
              <label className="fortnite-live-search">
                <span>{t("rarityLabel")}</span>
                <select onChange={(event) => setWeaponRarity(event.target.value)} value={weaponRarity}>
                  <option value="">{t("allRarities")}</option>
                  {weaponRarities.map((rarity) => <option key={rarity} value={rarity}>{rarity}</option>)}
                </select>
              </label>
            </div>
            {weapons?.status === "LIVE" ? filteredWeapons.length ? (
              <div className="fortnite-api-card-grid">
                {filteredWeapons.map((weapon) => (
                  <article className="fortnite-api-weapon-card" key={weapon.id}>
                    <div className="fortnite-api-card-heading">
                      <div>
                        <p>{weapon.category ?? t("unknown")}</p>
                        <h3>{weapon.name}</h3>
                      </div>
                      <span className="fortnite-api-rarity">{weapon.rarity ?? t("rarityUnavailable")}</span>
                    </div>
                    <dl className="fortnite-api-weapon-stats">
                      <div><dt>{t("damage")}</dt><dd>{formatNumber(weapon.damage, locale)}</dd></div>
                      <div><dt>{t("fireRate")}</dt><dd>{formatNumber(weapon.fireRate, locale)}</dd></div>
                      <div><dt>{t("magazineSize")}</dt><dd>{formatNumber(weapon.magazineSize, locale)}</dd></div>
                      <div><dt>{t("reloadTime")}</dt><dd>{formatNumber(weapon.reloadTime, locale)}</dd></div>
                    </dl>
                  </article>
                ))}
              </div>
            ) : <p className="fortnite-live-empty">{t("weaponsEmpty")}</p> : null}
          </>
        ) : arsenalSubTab === "shop" ? (
          <>
            <div className="fortnite-live-section-heading">
              <div>
                <p className="eyebrow"><span aria-hidden="true" className="eyebrow-mark" />{t("shopEyebrow")}</p>
                <h3>{t("shopTitle")}</h3>
              </div>
              {moduleNotice(shop, shopLoading, shopError)}
            </div>
            <div className="fortnite-api-filter-row">
              <label className="fortnite-live-search">
                <span>{t("searchLabel")}</span>
                <input onChange={(event) => setShopSearch(event.target.value)} placeholder={t("shopSearchPlaceholder")} type="search" value={shopSearch} />
              </label>
              <label className="fortnite-live-search">
                <span>{t("itemTypeLabel")}</span>
                <select onChange={(event) => setShopType(event.target.value)} value={shopType}>
                  <option value="">{t("allTypes")}</option>
                  {shopTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                </select>
              </label>
              <label className="fortnite-live-search">
                <span>{t("rarityLabel")}</span>
                <select onChange={(event) => setShopRarity(event.target.value)} value={shopRarity}>
                  <option value="">{t("allRarities")}</option>
                  {shopRarities.map((rarity) => <option key={rarity} value={rarity}>{rarity}</option>)}
                </select>
              </label>
              <label className="fortnite-live-search">
                <span>{t("sectionLabel")}</span>
                <select onChange={(event) => setShopSection(event.target.value)} value={shopSection}>
                  <option value="">{t("allSections")}</option>
                  {shopSections.map((section) => <option key={section} value={section}>{section}</option>)}
                </select>
              </label>
            </div>
            {shop?.status === "LIVE" ? filteredShop.length ? (
              <div className="fortnite-api-card-grid">
                {filteredShop.map((offer) => (
                  <article className="fortnite-api-shop-card" key={offer.id}>
                    <p>{offer.itemType ?? t("unknown")}</p>
                    <h3>{offer.name}</h3>
                    <strong>{offer.price !== null ? `${formatNumber(offer.price, locale)}${offer.currency ? ` ${offer.currency}` : ""}` : t("priceUnavailable")}</strong>
                    <span className="fortnite-api-shop-meta">
                      {offer.rarity ?? t("rarityUnavailable")}
                      {offer.setName ? ` · ${offer.setName}` : ""}
                    </span>
                    <small>{t("releaseDate")}: {formatDate(offer.releaseDate, locale)}</small>
                  </article>
                ))}
              </div>
            ) : <p className="fortnite-live-empty">{t("shopEmpty")}</p> : null}
          </>
        ) : arsenalSubTab === "battlepass" ? (
          <>
            <div className="fortnite-live-section-heading">
              <div>
                <p className="eyebrow"><span aria-hidden="true" className="eyebrow-mark" />{t("storeTabs.battlepass")}</p>
                <h3>{t("battlepassTitle")}</h3>
              </div>
              {moduleNotice(battlePass, battlePassLoading, battlePassError)}
            </div>
            {battlePass?.status === "LIVE" ? (
              <div className="fortnite-api-battlepass">
                <header>
                  <span>{battlePass.data.season ?? t("currentSeason")}</span>
                  <h3>{battlePass.data.title ?? t("battlepassTitle")}</h3>
                </header>
                {battlePass.data.items.length ? (
                  <div className="fortnite-api-card-grid">
                    {battlePass.data.items.map((item) => (
                      <CosmeticCard item={item} key={item.id} locale={locale} t={t} />
                    ))}
                  </div>
                ) : <p className="fortnite-live-empty">{t("battlepassEmpty")}</p>}
              </div>
            ) : null}
          </>
        ) : arsenalSubTab === "cosmetics" ? (
          <>
            <div className="fortnite-live-section-heading">
              <div>
                <p className="eyebrow"><span aria-hidden="true" className="eyebrow-mark" />{t("storeTabs.cosmetics")}</p>
                <h3>{t("storeTabs.cosmetics")}</h3>
              </div>
              {moduleNotice(cosmetics, cosmeticsLoading, cosmeticsError)}
            </div>
            <div className="fortnite-api-filter-row">
              <label className="fortnite-live-search">
                <span>{t("searchLabel")}</span>
                <input onChange={(event) => setShopSearch(event.target.value)} placeholder={t("cosmeticsSearchPlaceholder")} type="search" value={shopSearch} />
              </label>
            </div>
            {cosmetics?.status === "LIVE" ? filteredCosmetics.length ? (
              <div className="fortnite-api-card-grid">
                {filteredCosmetics.map((cosmetic) => (
                  <CosmeticCard item={cosmetic} key={cosmetic.id} locale={locale} t={t} />
                ))}
              </div>
            ) : <p className="fortnite-live-empty">{t("cosmeticsEmpty")}</p> : null}
          </>
        ) : arsenalSubTab === "shop3d" ? (
          <>
            <div className="fortnite-live-section-heading">
              <div>
                <p className="eyebrow"><span aria-hidden="true" className="eyebrow-mark" />{t("shop3dEyebrow")}</p>
                <h3>{t("shop3dTitle")}</h3>
              </div>
              {moduleNotice(shop3d, shop3dLoading, shop3dError)}
            </div>
            {shop3d?.status === "LIVE" ? (
              <>
                <p className="fortnite-live-empty">
                  {shop3d.data.assetRightsStatus === "CLEARED" ? t("shop3d.rightsCleared") : t("shop3d.rightsRestricted")}
                </p>
                {shop3d.data.models.length ? (
                  <div className="fortnite-api-card-grid">
                    {shop3d.data.models.map((model) => (
                      <article className="fortnite-api-shop-card" key={model.id}>
                        <p>{model.itemType ?? t("unknown")}</p>
                        <h3>{model.name}</h3>
                        <span className="fortnite-api-shop-meta">
                          {model.rarity ?? t("rarityUnavailable")}
                          {model.setName ? ` · ${model.setName}` : ""}
                        </span>
                        <small>{t("format")}: {model.format}</small>
                        {model.fileSizeBytes !== null ? <small>{t("fileSize")}: {formatNumber(model.fileSizeBytes, locale)} {t("bytes")}</small> : null}
                        {model.version ? <small>{t("version")}: {model.version}</small> : null}
                        {model.assetUrlStatus === "AVAILABLE" && model.assetUrl ? (
                          <a className="fortnite-stats-submit" href={model.assetUrl} rel="noopener noreferrer" target="_blank">{t("shop3d.openModel")}</a>
                        ) : (
                          <small>
                            {model.assetUrlStatus === "RIGHTS_RESTRICTED"
                              ? t("shop3d.modelRestricted")
                              : model.assetUrlStatus === "INVALID_URL"
                                ? t("shop3d.invalidUrl")
                                : t("shop3d.noModel")}
                          </small>
                        )}
                      </article>
                    ))}
                  </div>
                ) : <p className="fortnite-live-empty">{t("shop3d.empty")}</p>}
              </>
            ) : null}
          </>
        ) : null}
      </section>
    );
  }

  function renderStatsReplaysSection() {
    return (
      <section className="fortnite-live-section">
        <div className="fortnite-live-section-heading">
          <div>
            <p className="eyebrow"><span aria-hidden="true" className="eyebrow-mark" />{t("statsReplaysEyebrow")}</p>
            <h2>{t("statsReplaysTitle")}</h2>
          </div>
        </div>
        <div aria-label={t("statsReplaysSubtabsLabel")} className="fortnite-api-subtabs" role="tablist">
          {statsSubTabs.map((subTab) => (
            <button
              aria-selected={statsSubTab === subTab}
              className={statsSubTab === subTab ? "is-active" : ""}
              key={subTab}
              onClick={() => setStatsSubTab(subTab)}
              role="tab"
              type="button"
            >
              {t(`statsSubTabs.${subTab}`)}
            </button>
          ))}
        </div>
        {statsSubTab === "player" ? (
          <>
            <div className="fortnite-live-section-heading">
              <div>
                <p className="eyebrow"><span aria-hidden="true" className="eyebrow-mark" />{t("playerEyebrow")}</p>
                <h3>{t("playerTitle")}</h3>
              </div>
              {moduleNotice(playerStats, playerStatsLoading, playerStatsError)}
            </div>
            <form className="fortnite-api-player-form" onSubmit={handlePlayerSearch}>
              <label className="fortnite-live-search"><span>{t("lookupTypeLabel")}</span><select onChange={(event) => {
                if (event.target.value === "displayName" || event.target.value === "accountId") {
                  setLookupType(event.target.value);
                }
              }} value={lookupType}><option value="displayName">{t("displayNameLabel")}</option><option value="accountId">{t("accountIdLabel")}</option></select></label>
              <label className="fortnite-live-search"><span>{lookupType === "displayName" ? t("displayNameLabel") : t("accountIdLabel")}</span><input autoComplete="off" maxLength={120} onChange={(event) => setLookupValue(event.target.value)} placeholder={lookupType === "displayName" ? t("displayNamePlaceholder") : t("accountIdPlaceholder")} required value={lookupValue} /></label>
              <button className="fortnite-stats-submit" disabled={playerStatsLoading} type="submit">{playerStatsLoading ? t("searching") : t("search")}</button>
            </form>
            {moduleNotice(playerStats, playerStatsLoading, playerStatsError)}
            {playerStats?.status === "LIVE" ? playerStats.data ? (
              <div className="fortnite-api-player-result">
                <div className="fortnite-api-card-heading"><div><p>{t("playerIdentity")}</p><h3>{playerStats.data.displayName ?? playerStats.data.accountId ?? t("unknown")}</h3></div><span className="fortnite-api-rarity">{playerStats.data.rankedRank ?? t("rankUnavailable")}</span></div>
                <dl className="fortnite-api-player-stats">
                  <div><dt>{t("wins")}</dt><dd>{formatNumber(playerStats.data.wins, locale)}</dd></div>
                  <div><dt>{t("kills")}</dt><dd>{formatNumber(playerStats.data.kills, locale)}</dd></div>
                  <div><dt>{t("matches")}</dt><dd>{formatNumber(playerStats.data.matches, locale)}</dd></div>
                  <div><dt>{t("winRate")}</dt><dd>{playerStats.data.winRate === null ? "—" : `${formatNumber(playerStats.data.winRate, locale)}%`}</dd></div>
                  <div><dt>{t("kd")}</dt><dd>{formatNumber(playerStats.data.kd, locale)}</dd></div>
                  <div><dt>{t("rankedDivision")}</dt><dd>{playerStats.data.rankedDivision ?? "—"}</dd></div>
                  <div><dt>{t("level")}</dt><dd>{formatNumber(playerStats.data.level, locale)}</dd></div>
                </dl>
              </div>
            ) : <p className="fortnite-live-empty">{t("playerNotFound")}</p> : null}
          </>
        ) : statsSubTab === "events" ? (
          <>
            <div className="fortnite-live-section-heading">
              <div>
                <p className="eyebrow"><span aria-hidden="true" className="eyebrow-mark" />{t("eventsEyebrow")}</p>
                <h3>{t("eventsTitle")}</h3>
              </div>
              {moduleNotice(events, eventsLoading || leaderboardLoading, eventsError || leaderboardError)}
            </div>
            <div className="fortnite-api-events-heading">
              <h4>{t("eventsListTitle")}</h4>
              {events?.status === "LIVE" ? <span className="fortnite-api-status is-live">{t("liveTtl")}</span> : null}
            </div>
            {moduleNotice(events, eventsLoading, eventsError)}
            {events?.status === "LIVE" ? events.data.events.length ? (
              <div className="fortnite-api-event-list">
                {events.data.events.map((event) => (
                  <article className="fortnite-api-event-card" key={event.id}>
                    <div><span>{event.status ?? t("statusUnknown")}</span><h3>{event.name}</h3><p>{event.mode ?? t("modeUnknown")} · {formatDate(event.startsAt, locale)}</p></div>
                    <button className="fortnite-stats-submit" onClick={() => void handleEventSelect(event)} type="button">{t("leaderboardButton")}</button>
                  </article>
                ))}
              </div>
            ) : <p className="fortnite-live-empty">{t("eventsEmpty")}</p> : null}
            {events?.status === "LIVE" && events.data.selectedEventId ? (
              <div className="fortnite-api-leaderboard">
                <h4>{t("leaderboardTitle")}</h4>
                {events.data.leaderboardStatus === "TIER_LOCKED" ? <p className="fortnite-live-empty is-locked">{t("tierLockedDescription")}</p> : null}
                {events.data.leaderboardStatus === "UNAVAILABLE" ? <p className="fortnite-live-empty is-error">{t("unavailableDescription")}</p> : null}
                {events.data.leaderboardStatus === "LIVE" && events.data.leaderboard.length ? (
                  <ol>{events.data.leaderboard.map((entry, index) => <li key={`${entry.displayName ?? "player"}-${index}`}><span>{entry.rank ?? index + 1}</span><strong>{entry.displayName ?? t("unknown")}</strong><span>{t("points")}: {formatNumber(entry.points, locale)}</span><span>{t("wins")}: {formatNumber(entry.wins, locale)}</span></li>)}</ol>
                ) : null}
              </div>
            ) : null}
          </>
        ) : statsSubTab === "replay-tracks" ? (
          <>
            <div className="fortnite-live-section-heading">
              <div>
                <p className="eyebrow"><span aria-hidden="true" className="eyebrow-mark" />{t("replayTracksEyebrow")}</p>
                <h3>{t("replayTracksTitle")}</h3>
              </div>
              {moduleNotice(replayTracks, replayTracksLoading, replayTracksError)}
            </div>
            <form className="fortnite-api-player-form" onSubmit={handleReplayTracksSearch}>
              <label className="fortnite-live-search"><span>{t("matchIdLabel")}</span><input autoComplete="off" maxLength={120} onChange={(event) => setMatchId(event.target.value)} placeholder={t("replayTracksPlaceholder")} value={matchId} /></label>
              <button className="fortnite-stats-submit" disabled={replayTracksLoading} type="submit">{replayTracksLoading ? t("searching") : t("replayTracksSearch")}</button>
            </form>
            {moduleNotice(replayTracks, replayTracksLoading, replayTracksError)}
            {replayTracks?.status === "LIVE" ? replayTracks.data ? (
              <>
                <article className="fortnite-api-replay-card">
                  <div className="fortnite-api-card-heading"><div><p>{t("replayAnalysis")}</p><h3>{replayTracks.data.matchId}</h3></div><span className="fortnite-api-rarity">{t("trackData")}</span></div>
                  <dl className="fortnite-api-player-stats">
                    <div><dt>{t("tracks")}</dt><dd>{formatNumber(replayTracks.data.tracks.length, locale)}</dd></div>
                    <div><dt>{t("stormZonesTitle")}</dt><dd>{formatNumber(replayTracks.data.stormZones.length, locale)}</dd></div>
                    <div><dt>{t("eliminations")}</dt><dd>{formatNumber(replayTracks.data.eliminations.length, locale)}</dd></div>
                    <div><dt>{t("lootEvents")}</dt><dd>{formatNumber(replayTracks.data.lootEvents.length, locale)}</dd></div>
                  </dl>
                </article>
              </>
            ) : <p className="fortnite-live-empty">{t("replayTracksNotFound")}</p> : null}
          </>
        ) : null}
      </section>
    );
  }
  function renderStudio3dSection() {
    return (
      <section className="fortnite-live-section">
        <div className="fortnite-live-section-heading">
          <div>
            <p className="eyebrow"><span aria-hidden="true" className="eyebrow-mark" />{t("studio3dEyebrow")}</p>
            <h2>{t("studio3dTitle")}</h2>
          </div>
        </div>
        <div aria-label={t("studio3dSubtabsLabel")} className="fortnite-api-subtabs" role="tablist">
          {studioSubTabs.map((subTab) => (
            <button
              aria-selected={studioSubTab === subTab}
              className={studioSubTab === subTab ? "is-active" : ""}
              key={subTab}
              onClick={() => setStudioSubTab(subTab)}
              role="tab"
              type="button"
            >
              {t(`studioSubTabs.${subTab}`)}
            </button>
          ))}
        </div>
        {studioSubTab === "marshal" ? (
          <>
            <div className="fortnite-live-section-heading">
              <div>
                <p className="eyebrow"><span aria-hidden="true" className="eyebrow-mark" />{t("marshalEyebrow")}</p>
                <h3>{t("marshalTitle")}</h3>
              </div>
              {moduleNotice(studioTools?.data.marshal ?? null, studioToolsLoading, studioToolsError)}
            </div>
            {studioTools?.data.marshal?.status === "LIVE" ? (
              renderStudioEntries(studioTools.data.marshal.data, t, locale)
            ) : null}
          </>
        ) : studioSubTab === "uefn" ? (
          <>
            <div className="fortnite-live-section-heading">
              <div>
                <p className="eyebrow"><span aria-hidden="true" className="eyebrow-mark" />{t("uefnEyebrow")}</p>
                <h3>{t("uefnTitle")}</h3>
              </div>
              {moduleNotice(studioTools?.data.uefn ?? null, studioToolsLoading, studioToolsError)}
            </div>
            {studioTools?.data.uefn?.status === "LIVE" ? (
              renderStudioEntries(studioTools.data.uefn.data, t, locale)
            ) : null}
          </>
        ) : studioSubTab === "uiPackages" ? (
          <>
            <div className="fortnite-live-section-heading">
              <div>
                <p className="eyebrow"><span aria-hidden="true" className="eyebrow-mark" />{t("uiPackagesEyebrow")}</p>
                <h3>{t("uiPackagesTitle")}</h3>
              </div>
              {moduleNotice(studioTools?.data.uiPackages ?? null, studioToolsLoading, studioToolsError)}
            </div>
            {studioTools?.data.uiPackages?.status === "LIVE" ? (
              renderStudioEntries(studioTools.data.uiPackages.data, t, locale)
            ) : null}
          </>
        ) : null}
      </section>
    );
  }

  function renderStudioEntries(
    entries: FortniteApiStudioEntry[] | null,
    t: ReturnType<typeof useTranslations<"fortniteLive.apiSource">>,
    locale: "de" | "en",
  ) {
    if (!entries || entries.length === 0) {
      return <p className="fortnite-live-empty">{t("studioEntriesEmpty")}</p>;
    }
    return (
      <div className="fortnite-api-card-grid">
        {entries.map((entry) => (
          <article key={entry.id} className="fortnite-api-studio-card">
            <div className="fortnite-api-card-heading">
              <div>
                <p>{entry.category ?? t("unknown")}</p>
                <h4>{entry.name}</h4>
              </div>
              <span className="fortnite-api-rarity">{entry.status ?? t("statusUnknown")}</span>
            </div>
            {entry.description ? <p className="fortnite-api-studio-description">{entry.description}</p> : null}
            <dl className="fortnite-api-studio-stats">
              {entry.version && <div><dt>{t("version")}</dt><dd>{entry.version}</dd></div>}
              {entry.updatedAt && <div><dt>{t("updatedAt")}</dt><dd>{formatDate(entry.updatedAt, locale)}</dd></div>}
            </dl>
          </article>
        ))}
      </div>
    );
  }

  return (
    <div className="fortnite-api-live">
      <div aria-label={t("navigationLabel")} className="fortnite-api-tabs" role="tablist">
        {moduleTabs.map((tab) => (
          <button
            aria-controls={`fortnite-api-module-panel-${tab}`}
            aria-selected={moduleTab === tab}
            className={moduleTab === tab ? "is-active" : ""}
            id={`fortnite-api-module-tab-${tab}`}
            key={tab}
            onClick={() => setModuleTab(tab)}
            role="tab"
            type="button"
          >
            {t(`moduleTabs.${tab}`)}
          </button>
        ))}
      </div>
      <label
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "8px",
          marginBottom: "14px",
          fontSize: "12px",
          letterSpacing: "0.06em",
          textTransform: "uppercase",
          color: "var(--text-secondary)",
          cursor: "pointer",
        }}
      >
        <input
          checked={showAllAreas}
          onChange={(event) => setShowAllAreas(event.target.checked)}
          style={{ width: "16px", height: "16px", accentColor: "var(--accent-primary)" }}
          type="checkbox"
        />
        <span>{t("toggleShowAllAreas")}</span>
      </label>
      {showAllAreas ? (
    <div className="fortnite-api-all-areas">
      {moduleTabs.map((tab) => (
        <div key={tab}>{renderModuleSection(tab)}</div>
      ))}
    </div>
  ) : (
    <div
      aria-labelledby={`fortnite-api-module-tab-${moduleTab}`}
      className="fortnite-api-panel"
      id={`fortnite-api-module-panel-${moduleTab}`}
      role="tabpanel"
    >
      {renderModuleSection(moduleTab)}
    </div>
  )}
  <p className="fortnite-api-cache-note">{t("volatileCacheNotice")}</p>
    </div>
  );
}

function CosmeticCard({
  item,
  t,
  locale,
}: {
  item: FortniteApiCosmetic;
  t: ReturnType<typeof useTranslations<"fortniteLive.apiSource">>;
  locale: "de" | "en";
}) {
  return (
    <article className="fortnite-api-shop-card">
      <p>{item.type ?? t("unknown")}</p>
      <h3>{item.name}</h3>
      <span className="fortnite-api-shop-meta">
        {item.rarity ?? t("rarityUnavailable")}
        {item.setName ? ` · ${item.setName}` : ""}
      </span>
      <small>{t("releaseDate")}: {formatDate(item.releaseDate, locale)}</small>
    </article>
  );
}
