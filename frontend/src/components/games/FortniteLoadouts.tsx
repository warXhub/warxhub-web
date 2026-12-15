"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  buildShareUrl,
  duplicateLocalLoadout,
  favoriteLocalLoadout,
  getLoadoutsSnapshot,
  getServerLoadoutsSnapshot,
  parseLoadoutsSnapshot,
  removeLoadout,
  saveLoadout,
  subscribeToLoadouts,
} from "@/lib/fortnite-loadouts";
import {
  FORTNITE_MODES,
  FORTNITE_PLAYSTYLES,
  FORTNITE_SLOT_INDICES,
  decodeShareCode,
  filterLoadouts,
  sortLoadouts,
  type FortniteLoadout,
  type FortniteMode,
  type FortnitePlaystyle,
  type LoadoutSort,
} from "@/lib/fortnite-loadout-model";

interface CatalogWeapon {
  id: string;
  name: string;
  category: string | null;
}

interface EditorState {
  id: string | null;
  name: string;
  description: string;
  mode: FortniteMode;
  playstyle: FortnitePlaystyle;
  author: string;
  slots: Record<number, { weaponId: string; label: string }>;
}

function emptyEditor(): EditorState {
  return {
    id: null,
    name: "",
    description: "",
    mode: "battleRoyale",
    playstyle: "balanced",
    author: "",
    slots: {},
  };
}

const SORT_OPTIONS: readonly LoadoutSort[] = [
  "updatedDesc",
  "createdDesc",
  "nameAsc",
  "favoriteFirst",
];

export function FortniteLoadouts({
  weapons,
  catalogLive,
  initialCode,
}: {
  weapons: CatalogWeapon[];
  catalogLive: boolean;
  initialCode: string | null;
}) {
  const t = useTranslations("fortniteLoadouts");
  const locale = useLocale();
  const snapshot = useSyncExternalStore(
    subscribeToLoadouts,
    getLoadoutsSnapshot,
    getServerLoadoutsSnapshot,
  );

  const [editor, setEditor] = useState<EditorState | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<FortniteMode | "all">("all");
  const [playstyle, setPlaystyle] = useState<FortnitePlaystyle | "all">("all");
  const [sort, setSort] = useState<LoadoutSort>("updatedDesc");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [importOffer, setImportOffer] = useState<FortniteLoadout | null>(() => {
    if (!initialCode) return null;
    const decoded = decodeShareCode(initialCode);
    if (!decoded) return null;
    const now = new Date().toISOString();
    return {
      ...decoded,
      id: "import-preview",
      favorite: false,
      createdAt: now,
      updatedAt: now,
    };
  });

  const { loadouts, storageError } = useMemo<{
    loadouts: FortniteLoadout[];
    storageError: boolean;
  }>(() => {
    try {
      return { loadouts: parseLoadoutsSnapshot(snapshot), storageError: false };
    } catch {
      return { loadouts: [], storageError: true };
    }
  }, [snapshot]);

  const visible = useMemo(
    () =>
      sortLoadouts(
        filterLoadouts(loadouts, {
          query,
          mode,
          playstyle,
          favoritesOnly,
        }),
        sort,
      ),
    [loadouts, query, mode, playstyle, favoritesOnly, sort],
  );

  function startCreate(): void {
    setEditor(emptyEditor());
    setErrors([]);
  }

  function startEdit(loadout: FortniteLoadout): void {
    const slots: EditorState["slots"] = {};
    for (const slot of loadout.slots) {
      slots[slot.slot] = { weaponId: slot.weaponId ?? "", label: slot.label };
    }
    setEditor({
      id: loadout.id,
      name: loadout.name,
      description: loadout.description,
      mode: loadout.mode,
      playstyle: loadout.playstyle,
      author: loadout.author ?? "",
      slots,
    });
    setErrors([]);
  }

  function submit(): void {
    if (!editor) return;
    const slots = FORTNITE_SLOT_INDICES.map((slot) => ({
      slot,
      weaponId: editor.slots[slot]?.weaponId?.trim() ? editor.slots[slot].weaponId : null,
      label: editor.slots[slot]?.label ?? "",
    })).filter((slot) => (slot.weaponId ?? "") !== "" || slot.label.trim() !== "");

    const result = saveLoadout(
      {
        name: editor.name,
        description: editor.description,
        mode: editor.mode,
        playstyle: editor.playstyle,
        author: editor.author.trim() ? editor.author : null,
        slots,
      },
      editor.id ?? undefined,
    );

    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setEditor(null);
    setErrors([]);
  }

  function copyShare(loadout: FortniteLoadout): void {
    const url = buildShareUrl(loadout, locale);
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(url).then(() => {
        setCopiedId(loadout.id);
        window.setTimeout(() => setCopiedId(null), 1800);
      });
    }
  }

  return (
    <div className="fn-lo">
      <div className="fn-lo-toolbar">
        <label className="fn-map-field">
          <span className="visually-hidden">{t("searchPlaceholder")}</span>
          <input
            id="fn-lo-search"
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("searchPlaceholder")}
            type="search"
            value={query}
          />
        </label>
        <label className="fn-map-field">
          <span className="fn-map-field-label">{t("filterMode")}</span>
          <select
            onChange={(event) => setMode(event.target.value as FortniteMode | "all")}
            value={mode}
          >
            <option value="all">{t("all")}</option>
            {FORTNITE_MODES.map((value) => (
              <option key={value} value={value}>
                {t(`modes.${value}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="fn-map-field">
          <span className="fn-map-field-label">{t("filterPlaystyle")}</span>
          <select
            onChange={(event) =>
              setPlaystyle(event.target.value as FortnitePlaystyle | "all")
            }
            value={playstyle}
          >
            <option value="all">{t("all")}</option>
            {FORTNITE_PLAYSTYLES.map((value) => (
              <option key={value} value={value}>
                {t(`playstyles.${value}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="fn-map-field">
          <span className="fn-map-field-label">{t("sortLabel")}</span>
          <select
            onChange={(event) => setSort(event.target.value as LoadoutSort)}
            value={sort}
          >
            {SORT_OPTIONS.map((value) => (
              <option key={value} value={value}>
                {t(`sort.${value}`)}
              </option>
            ))}
          </select>
        </label>
        <button
          aria-pressed={favoritesOnly}
          className="button button-secondary"
          data-lo-favorites-toggle
          onClick={() => setFavoritesOnly((value) => !value)}
          type="button"
        >
          {t("favoritesOnly")}
        </button>
        <button
          className="button button-primary"
          data-lo-create
          onClick={startCreate}
          type="button"
        >
          {t("createLoadout")}
        </button>
      </div>

      <p className="fn-core-meta" data-lo-count>
        {t("resultCount", { count: visible.length })}
        {catalogLive
          ? ` · ${t("catalogLive", { count: weapons.length })}`
          : ` · ${t("catalogGated")}`}
      </p>

      {storageError ? (
        <p className="fn-lo-alert" data-lo-storage-error>
          {t("storageError")}
        </p>
      ) : null}

      {importOffer ? (
        <div className="fn-lo-alert fn-lo-import" data-lo-import>
          <strong>{t("importTitle")}</strong>
          <span>
            {importOffer.name} · {t(`modes.${importOffer.mode}`)} ·{" "}
            {t("slotCount", { count: importOffer.slots.length })}
          </span>
          <div className="fn-core-links">
            <button
              className="button button-primary"
              onClick={() => {
                const local = saveLoadout({
                  name: importOffer.name,
                  description: importOffer.description,
                  mode: importOffer.mode,
                  playstyle: importOffer.playstyle,
                  author: importOffer.author ?? null,
                  slots: importOffer.slots,
                });
                if (local.ok) setImportOffer(null);
              }}
              type="button"
            >
              {t("importAction")}
            </button>
            <button
              className="button button-secondary"
              onClick={() => setImportOffer(null)}
              type="button"
            >
              {t("cancel")}
            </button>
          </div>
        </div>
      ) : null}


      {editor ? (
        <form
          className="fn-lo-editor"
          data-lo-editor
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <h2>{editor.id ? t("editLoadout") : t("createLoadout")}</h2>
          <div className="fn-lo-editor-grid">
            <label className="fn-map-field">
              <span className="fn-map-field-label">{t("nameLabel")}</span>
              <input
                maxLength={60}
                onChange={(event) => setEditor({ ...editor, name: event.target.value })}
                required
                value={editor.name}
              />
            </label>
            <label className="fn-map-field">
              <span className="fn-map-field-label">{t("authorLabel")}</span>
              <input
                maxLength={40}
                onChange={(event) => setEditor({ ...editor, author: event.target.value })}
                placeholder={t("authorPlaceholder")}
                value={editor.author}
              />
            </label>
            <label className="fn-map-field">
              <span className="fn-map-field-label">{t("filterMode")}</span>
              <select
                onChange={(event) =>
                  setEditor({ ...editor, mode: event.target.value as FortniteMode })
                }
                value={editor.mode}
              >
                {FORTNITE_MODES.map((value) => (
                  <option key={value} value={value}>
                    {t(`modes.${value}`)}
                  </option>
                ))}
              </select>
            </label>
            <label className="fn-map-field">
              <span className="fn-map-field-label">{t("filterPlaystyle")}</span>
              <select
                onChange={(event) =>
                  setEditor({
                    ...editor,
                    playstyle: event.target.value as FortnitePlaystyle,
                  })
                }
                value={editor.playstyle}
              >
                {FORTNITE_PLAYSTYLES.map((value) => (
                  <option key={value} value={value}>
                    {t(`playstyles.${value}`)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="fn-map-field">
            <span className="fn-map-field-label">{t("descriptionLabel")}</span>
            <textarea
              maxLength={280}
              onChange={(event) =>
                setEditor({ ...editor, description: event.target.value })
              }
              rows={2}
              value={editor.description}
            />
          </label>


          <fieldset className="fn-lo-slots">
            <legend>{t("slotsTitle")}</legend>
            {FORTNITE_SLOT_INDICES.map((slot) => {
              const value = editor.slots[slot] ?? { weaponId: "", label: "" };
              return (
                <div className="fn-lo-slot-row" key={slot} data-lo-slot={slot}>
                  <span className="fn-lo-slot-index">{slot}</span>
                  {catalogLive ? (
                    <select
                      aria-label={t("slotWeapon", { slot })}
                      onChange={(event) =>
                        setEditor({
                          ...editor,
                          slots: {
                            ...editor.slots,
                            [slot]: { ...value, weaponId: event.target.value },
                          },
                        })
                      }
                      value={value.weaponId}
                    >
                      <option value="">{t("slotEmpty")}</option>
                      {weapons.map((weapon) => (
                        <option key={weapon.id} value={weapon.id}>
                          {weapon.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      aria-label={t("slotLabelManual", { slot })}
                      maxLength={40}
                      onChange={(event) =>
                        setEditor({
                          ...editor,
                          slots: {
                            ...editor.slots,
                            [slot]: { ...value, label: event.target.value },
                          },
                        })
                      }
                      placeholder={t("slotPlaceholder")}
                      value={value.label}
                    />
                  )}
                  {catalogLive ? (
                    <input
                      aria-label={t("slotNote", { slot })}
                      maxLength={40}
                      onChange={(event) =>
                        setEditor({
                          ...editor,
                          slots: {
                            ...editor.slots,
                            [slot]: { ...value, label: event.target.value },
                          },
                        })
                      }
                      placeholder={t("slotNotePlaceholder")}
                      value={value.label}
                    />
                  ) : null}
                </div>
              );
            })}
          </fieldset>

          {errors.length > 0 ? (
            <ul className="fn-lo-errors" data-lo-errors>
              {errors.map((code) => (
                <li key={code}>{t(`errors.${code}`)}</li>
              ))}
            </ul>
          ) : null}

          <div className="fn-core-links">
            <button className="button button-primary" type="submit">
              {t("save")}
            </button>
            <button
              className="button button-secondary"
              onClick={() => {
                setEditor(null);
                setErrors([]);
              }}
              type="button"
            >
              {t("cancel")}
            </button>
          </div>
        </form>
      ) : null}


      {visible.length === 0 ? (
        <div className="fn-core-empty" data-lo-empty>
          <h2>{t("emptyTitle")}</h2>
          <p>{t("emptyBody")}</p>
          {!editor ? (
            <button
              className="button button-primary"
              onClick={startCreate}
              type="button"
            >
              {t("createLoadout")}
            </button>
          ) : null}
        </div>
      ) : (
        <ul className="fn-lo-grid" data-lo-grid>
          {visible.map((loadout) => {
            const shareUrl = buildShareUrl(loadout, locale);
            return (
              <li className="fn-lo-card" key={loadout.id} data-lo-loadout={loadout.id}>
                <div className="fn-lo-card-head">
                  <span className="fn-core-tag">{t(`modes.${loadout.mode}`)}</span>
                  <span className="fn-core-tag">{t(`playstyles.${loadout.playstyle}`)}</span>
                  <button
                    aria-label={t("favoriteToggle")}
                    aria-pressed={loadout.favorite}
                    className={`fn-core-fav${loadout.favorite ? " is-active" : ""}`}
                    data-lo-favorite={loadout.id}
                    onClick={() => favoriteLocalLoadout(loadout.id)}
                    type="button"
                  >
                    ★
                  </button>
                </div>
                <h3>{loadout.name}</h3>
                {loadout.description ? <p>{loadout.description}</p> : null}
                <ul className="fn-lo-slot-list">
                  {loadout.slots.map((slot) => (
                    <li key={`${loadout.id}-${slot.slot}`}>
                      <span className="fn-lo-slot-index">{slot.slot}</span>
                      {slot.weaponId ? (
                        <a href={`/${locale}/fortnite/weapons/${encodeURIComponent(slot.weaponId)}`}>
                          {weapons.find((weapon) => weapon.id === slot.weaponId)?.name ??
                            slot.weaponId}
                        </a>
                      ) : (
                        <span>{slot.label || t("slotEmpty")}</span>
                      )}
                      {slot.weaponId && slot.label ? <em>{slot.label}</em> : null}
                    </li>
                  ))}
                </ul>
                <p className="fn-core-meta">
                  {loadout.author ? `${t("byAuthor", { author: loadout.author })} · ` : ""}
                  {t("updatedAt", {
                    date: loadout.updatedAt.slice(0, 10),
                  })}
                </p>
                <div className="fn-lo-share">
                  <input
                    aria-label={t("shareUrl")}
                    readOnly
                    value={shareUrl}
                    onFocus={(event) => event.currentTarget.select()}
                  />
                  <button
                    className="button button-secondary"
                    data-lo-copy={loadout.id}
                    onClick={() => copyShare(loadout)}
                    type="button"
                  >
                    {copiedId === loadout.id ? t("copied") : t("copyShare")}
                  </button>
                </div>
                <div className="fn-core-links">
                  <button
                    className="button button-secondary"
                    data-lo-edit={loadout.id}
                    onClick={() => startEdit(loadout)}
                    type="button"
                  >
                    {t("edit")}
                  </button>
                  <button
                    className="button button-secondary"
                    data-lo-duplicate={loadout.id}
                    onClick={() => duplicateLocalLoadout(loadout.id)}
                    type="button"
                  >
                    {t("duplicate")}
                  </button>
                  <button
                    className="button button-secondary"
                    data-lo-delete={loadout.id}
                    onClick={() => {
                      if (window.confirm(t("deleteConfirm", { name: loadout.name }))) {
                        removeLoadout(loadout.id);
                      }
                    }}
                    type="button"
                  >
                    {t("remove")}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <p className="fn-core-note">{t("storageNote")}</p>
    </div>
  );
}

