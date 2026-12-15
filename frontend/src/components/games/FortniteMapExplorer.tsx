"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  clampPan,
  clampZoom,
  filterMapPois,
  toPercent,
  DEMO_MAP_POIS,
  type MapPoiCategory,
} from "@/lib/fortnite-map-demo";

const CATEGORIES: readonly ("all" | MapPoiCategory)[] = [
  "all",
  "poi",
  "landmark",
  "loot",
  "npc",
  "event",
];

/** Small glyphs per category; colour/shape differences come from CSS. */
const MARKER_ICON_PATHS: Record<MapPoiCategory, string> = {
  poi: "M4 13V7l4-2 4 2v6M6 13v-4h4v4",
  landmark: "M5 13V6l3-2 3 2v7M4 13h8M12 6l3 1v6",
  loot: "M4 8h8v4H4zM4 10h8M6 8V6h4v2",
  npc: "M8 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4M4 13c0-2 1.8-3 4-3s4 1 4 3",
  event: "M8 3v3M8 10v3M3 8h3M10 8h3M4.6 4.6l1.8 1.8M9.6 9.6l1.8 1.8M11.4 4.6 9.6 6.4M6.4 9.6 4.6 11.4",
};

interface DragOrigin {
  pointerX: number;
  pointerY: number;
  offsetX: number;
  offsetY: number;
}

interface PointerPoint {
  x: number;
  y: number;
}

interface PinchOrigin {
  distance: number;
  zoom: number;
}

export type FortniteMapVariant = "de" | "blank";

export interface FortniteMapImageVariants {
  de: string | null;
  blank: string | null;
}

export interface FortniteMapSourcePoi {
  id: string;
  name: string;
  category: MapPoiCategory;
  x: number;
  y: number;
  rawX: number;
  rawY: number;
}

export interface FortniteMapSource {
  pois: FortniteMapSourcePoi[];
  imageUrl: string | null;
  sourceName: string;
  season: string | null;
  attribution: string;
}

export function FortniteMapExplorer({
  source = null,
  images = null,
  localPreview = false,
  initialQuery = "",
  compact = false,
}: {
  source?: FortniteMapSource | null;
  images?: FortniteMapImageVariants | null;
  localPreview?: boolean;
  initialQuery?: string;
  compact?: boolean;
}) {
  const t = useTranslations("mapExplorer");
  const locale = useLocale();

  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<"all" | MapPoiCategory>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showGrid, setShowGrid] = useState(!localPreview);
  const [variant, setVariant] = useState<FortniteMapVariant>(() =>
    images?.de ? "de" : "blank",
  );

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragOrigin | null>(null);
  const pointersRef = useRef<Map<number, PointerPoint>>(new Map());
  const pinchRef = useRef<PinchOrigin | null>(null);

  const imageUrl = images?.[variant] ?? source?.imageUrl ?? null;
  const availableVariants = (["de", "blank"] as const).filter(
    (key) => images?.[key],
  );

  const pois = useMemo(
    () => filterMapPois(source?.pois ?? DEMO_MAP_POIS, query, category),
    [query, category, source],
  );
  const selected = pois.find((poi) => poi.id === selectedId) ?? null;

  const categoryCounts = useMemo(() => {
    const counts = new Map<MapPoiCategory, number>();
    for (const poi of source?.pois ?? DEMO_MAP_POIS) {
      counts.set(poi.category, (counts.get(poi.category) ?? 0) + 1);
    }
    return counts;
  }, [source]);
  const presentCategories = CATEGORIES.filter(
    (key): key is MapPoiCategory =>
      key !== "all" && (categoryCounts.get(key) ?? 0) > 0,
  );

  /**
   * Wheel zoom is bound natively to the stage with { passive: false } so only
   * the hovered map consumes the gesture. React's onWheel is passive and cannot
   * prevent page scrolling. No global listener is installed, and the listener
   * is removed with the component.
   */
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (event: globalThis.WheelEvent) => {
      event.preventDefault();
      const delta = event.deltaY !== 0 ? event.deltaY : event.deltaX;
      if (delta === 0) return;
      const factor = Math.min(1.25, Math.max(0.8, Math.exp(-delta * 0.0015)));
      setZoom((current) => clampZoom(current * factor));
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, []);

  function changeZoom(delta: number): void {
    setZoom((current) => clampZoom(current + delta));
  }

  function resetView(): void {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }

  function toggleFullscreen(): void {
    const stage = stageRef.current;
    if (!stage) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
      return;
    }
    if (typeof stage.requestFullscreen === "function") {
      void stage.requestFullscreen();
    }
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>): void {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    pointersRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    event.currentTarget.setPointerCapture?.(event.pointerId);

    if (pointersRef.current.size >= 2) {
      const points = Array.from(pointersRef.current.values());
      pinchRef.current = {
        distance: Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y),
        zoom,
      };
      dragRef.current = null;
      return;
    }

    dragRef.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      offsetX: offset.x,
      offsetY: offset.y,
    };
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>): void {
    if (pointersRef.current.has(event.pointerId)) {
      pointersRef.current.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      });
    }

    const points = Array.from(pointersRef.current.values());
    if (points.length >= 2) {
      const pinch = pinchRef.current;
      const distance = Math.hypot(
        points[0].x - points[1].x,
        points[0].y - points[1].y,
      );
      if (pinch && pinch.distance > 0) {
        setZoom(clampZoom(pinch.zoom * (distance / pinch.distance)));
      }
      return;
    }

    const drag = dragRef.current;
    if (!drag) return;
    setOffset({
      x: clampPan(drag.offsetX + (event.clientX - drag.pointerX)),
      y: clampPan(drag.offsetY + (event.clientY - drag.pointerY)),
    });
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>): void {
    pointersRef.current.delete(event.pointerId);
    if (pointersRef.current.size < 2) {
      pinchRef.current = null;
    }
    dragRef.current = null;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  }

  return (
    <section className="fortnite-map-page">
      {compact ? null : (
        <header className="fn-map-header">
          <p className="eyebrow">
            <span aria-hidden="true" className="eyebrow-mark" />
            {t("eyebrow")}
          </p>
          <div className="fn-map-title-row">
            <h1>{t("title")}</h1>
            {source ? (
              <span className="fn-map-demo-badge fn-map-live-badge">{t("liveBadge")}</span>
            ) : (
              <span className="fn-map-demo-badge">{t("demoBadge")}</span>
            )}
          </div>
          <p className="fn-map-intro">{t("intro")}</p>
        </header>
      )}

      <div className="fn-map-layout">
        <div className="fn-map-main">
          <div className="fn-map-toolbar">
            <label className="fn-map-field">
              <span className="visually-hidden">{t("searchLabel")}</span>
              <input
                autoComplete="off"
                id="fn-map-search"
                maxLength={80}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("searchPlaceholder")}
                type="search"
                value={query}
              />
            </label>

            <label className="fn-map-field">
              <span className="fn-map-field-label">{t("categoryLabel")}</span>
              <select
                id="fn-map-category"
                onChange={(event) =>
                  setCategory(event.target.value as "all" | MapPoiCategory)
                }
                value={category}
              >
                {(["all", ...presentCategories] as const).map((key) => (
                  <option key={key} value={key}>
                    {t(`categories.${key}`)}
                  </option>
                ))}
              </select>
            </label>

            <div className="fn-map-controls" role="group" aria-label={t("controlsLabel")}>
              {availableVariants.length > 1 ? (
                <div className="fn-map-variants" role="group" aria-label={t("variantLabel")}>
                  {availableVariants.map((key) => (
                    <button
                      aria-pressed={variant === key}
                      data-map-variant-action={key}
                      key={key}
                      onClick={() => setVariant(key)}
                      type="button"
                    >
                      {t(`variants.${key}`)}
                    </button>
                  ))}
                </div>
              ) : null}
              <button
                data-map-action="zoom-in"
                onClick={() => changeZoom(0.5)}
                title={t("zoomIn")}
                type="button"
              >
                +
              </button>
              <button
                data-map-action="zoom-out"
                onClick={() => changeZoom(-0.5)}
                title={t("zoomOut")}
                type="button"
              >
                −
              </button>
              <button data-map-action="reset" onClick={resetView} type="button">
                {t("reset")}
              </button>
              <button
                data-map-action="fullscreen"
                onClick={toggleFullscreen}
                type="button"
              >
                {t("fullscreen")}
              </button>
              <button
                aria-pressed={showGrid}
                data-map-action="toggle-grid"
                onClick={() => setShowGrid((value) => !value)}
                type="button"
              >
                {t("toggleGrid")}
              </button>
            </div>
          </div>

          <span className="visually-hidden" data-map-count>
            {t("resultCount", { count: pois.length })}
          </span>

          <div
            className="fn-map-stage"
            data-map-stage
            onPointerCancel={handlePointerUp}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            ref={stageRef}
          >
            <div
              className="fn-map-canvas"
              data-map-canvas
              style={{
                transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
              }}
            >
              {source?.imageUrl || images ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  alt={t("mapImageAlt", { source: source?.sourceName ?? "unknown" })}
                  className="fn-map-basemap"
                  data-map-variant={variant}
                  draggable={false}
                  src={imageUrl ?? source?.imageUrl ?? ""}
                />
              ) : null}
              {showGrid ? <div aria-hidden="true" className="fn-map-grid" /> : null}
              {pois.map((poi) => (
                <button
                  aria-label={poi.name}
                  className={`fn-map-marker fn-map-marker-${poi.category}${
                    selectedId === poi.id ? " is-selected" : ""
                  }`}
                  data-map-poi={poi.id}
                  data-map-marker-kind={poi.category}
                  key={poi.id}
                  onClick={() => setSelectedId(poi.id)}
                  style={{ left: toPercent(poi.x), top: toPercent(poi.y) }}
                  title={poi.name}
                  type="button"
                >
                  <svg
                    aria-hidden="true"
                    className="fn-map-marker-icon"
                    fill="none"
                    viewBox="0 0 16 16"
                  >
                    <path
                      d={MARKER_ICON_PATHS[poi.category]}
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="1.6"
                    />
                  </svg>
                </button>
              ))}
            </div>
            <span className="fn-map-stage-flag">
              {source ? source.sourceName : t("demoBadge")}
              {localPreview ? ` · ${t("localPreviewFlag")}` : ""}
            </span>
            <span className="fn-map-zoom-indicator" data-map-zoom>
              {zoom.toFixed(2)}×
            </span>
            <p className="fn-map-stage-hint">{t("stageHint")}</p>
          </div>

          <p className="fn-map-notice">
            {source
              ? t("sourceNotice", {
                  source: source.sourceName,
                  season: source.season ?? t("seasonUnknown"),
                })
              : t("demoNotice")}
          </p>
        </div>

        <aside aria-label={t("detailsLabel")} className="fn-map-side">
          <div className="fn-map-legend">
            <h2>{t("legendTitle")}</h2>
            <ul>
              {presentCategories.map((key) => (
                <li
                  className={`fn-map-legend-${key}`}
                  data-map-legend-kind={key}
                  data-map-legend-count={categoryCounts.get(key) ?? 0}
                  key={key}
                >
                  <span aria-hidden="true" />
                  {t(`categories.${key}`)}
                  <em className="fn-map-legend-count">{categoryCounts.get(key)}</em>
                </li>
              ))}
            </ul>
          </div>

          {selected ? (
            <article className="fn-map-detail" data-map-detail>
              <p className="fn-map-detail-label">
                {t(`categories.${selected.category}`)}
              </p>
              <h2>{selected.name}</h2>
              <dl>
                <div>
                  <dt>{t("coordinatesLabel")}</dt>
                  <dd className="font-mono-stats">
                    x {selected.x.toFixed(3)} · y {selected.y.toFixed(3)}
                  </dd>
                </div>
                <div>
                  <dt>{t("rawCoordinatesLabel")}</dt>
                  <dd className="font-mono-stats" data-map-raw-coords>
                    x {(selected.rawX ?? selected.x).toFixed(1)} · y {(selected.rawY ?? selected.y).toFixed(1)}
                  </dd>
                </div>
                <div>
                  <dt>{t("sourceLabel")}</dt>
                  <dd>{source ? source.sourceName : t("sourceDemo")}</dd>
                </div>
              </dl>
              <p className="fn-map-detail-note">
                {source
                  ? t("sourceNotice", {
                      source: source.sourceName,
                      season: source.season ?? t("seasonUnknown"),
                    })
                  : t("demoNotice")}
              </p>
              <div className="fn-map-detail-actions">
                <a
                  className="button button-primary"
                  href={`/${locale}/fortnite/meta`}
                >
                  {t("openMeta")} <span aria-hidden="true">↗</span>
                </a>
                <button
                  className="button button-secondary"
                  onClick={() => setSelectedId(null)}
                  type="button"
                >
                  {t("closeDetails")}
                </button>
              </div>
            </article>
          ) : (
            <div className="fn-map-empty" data-map-empty>
              <span aria-hidden="true" className="fn-map-empty-mark">
                ⌖
              </span>
              <h2>{t("emptyTitle")}</h2>
              <p>{t("emptyDescription")}</p>
            </div>
          )}

          <div className="fn-map-list">
            <h2>{t("markersLabel")}</h2>
            {pois.length === 0 ? (
              <p className="fn-map-list-empty">{t("noResults")}</p>
            ) : (
              <ul>
                {pois.map((poi) => (
                  <li key={poi.id}>
                    <button
                      className={`fn-map-list-item${
                        selectedId === poi.id ? " is-selected" : ""
                      }`}
                      data-map-list-poi={poi.id}
                      onClick={() => setSelectedId(poi.id)}
                      type="button"
                    >
                      <span
                        aria-hidden="true"
                        className={`fn-map-dot fn-map-marker-${poi.category}`}
                      />
                      {poi.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}
