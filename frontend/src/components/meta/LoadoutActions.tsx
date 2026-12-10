"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import type { BuildMode, MetaAttachment } from "@/lib/api";
import {
  findGuestBuild,
  getGuestBuildsSnapshot,
  getServerGuestBuildsSnapshot,
  parseGuestBuildsSnapshot,
  removeGuestBuild,
  saveGuestBuild,
  subscribeToGuestBuilds,
} from "@/lib/guest-builds";
import { encodeSharePayload } from "@/lib/share-payload";

type Locale = "de" | "en";
type ActionStatus = "idle" | "copied" | "error";
type ActionTimer = number | null;

interface LoadoutActionsProps {
  locale: Locale;
  weaponSlug: string;
  mode: BuildMode;
  title: string;
  shareCode: string;
  attachments: MetaAttachment[];
  includeShare: boolean;
}

export function LoadoutActions({
  locale,
  weaponSlug,
  mode,
  title,
  shareCode,
  attachments,
  includeShare,
}: LoadoutActionsProps) {
  const t = useTranslations("metaPage");
  const snapshot = useSyncExternalStore(
    subscribeToGuestBuilds,
    getGuestBuildsSnapshot,
    getServerGuestBuildsSnapshot,
  );
  const [storageActionError, setStorageActionError] = useState<string | null>(
    null,
  );
  const [copyStatus, setCopyStatus] = useState<ActionStatus>("idle");
  const [shareStatus, setShareStatus] = useState<ActionStatus>("idle");
  const copyTimer = useRef<ActionTimer>(null);
  const shareTimer = useRef<ActionTimer>(null);

  let saved = false;
  let storageReadError: string | null = null;
  try {
    saved = parseGuestBuildsSnapshot(snapshot).some(
      (build) => build.weaponSlug === weaponSlug && build.mode === mode,
    );
  } catch (error: unknown) {
    storageReadError = error instanceof Error ? error.message : String(error);
  }
  const storageError = storageActionError ?? storageReadError;

  useEffect(
    () => () => {
      if (copyTimer.current !== null) {
        window.clearTimeout(copyTimer.current);
      }
      if (shareTimer.current !== null) {
        window.clearTimeout(shareTimer.current);
      }
    },
    [],
  );

  async function copyBuild(): Promise<void> {
    const text = [
      `${title}`,
      `${t("shareCode")}: ${shareCode}`,
      ...attachments.map(
        (attachment) =>
          `${t(`slots.${attachment.slot}`)}: ${attachment.name[locale]}`,
      ),
    ].join("\n");

    if (copyTimer.current !== null) {
      window.clearTimeout(copyTimer.current);
    }

    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("error");
    }

    copyTimer.current = window.setTimeout(() => {
      setCopyStatus("idle");
      copyTimer.current = null;
    }, 1800);
  }

  function toggleSaved(): void {
    try {
      const existingBuild = findGuestBuild(weaponSlug, mode);
      if (existingBuild) {
        removeGuestBuild(existingBuild.client_build_id);
      } else {
        saveGuestBuild({
          weaponSlug,
          mode,
          title,
          shareCode,
          attachments,
        });
      }
      setStorageActionError(null);
    } catch (error: unknown) {
      setStorageActionError(
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  async function copyShareLink(): Promise<void> {
    const payload = encodeSharePayload({
      weaponSlug,
      mode,
      title,
      attachments,
    });
    const url = `${window.location.origin}/${locale}/warzone/builds/s/${payload}`;

    if (shareTimer.current !== null) {
      window.clearTimeout(shareTimer.current);
    }

    try {
      await navigator.clipboard.writeText(url);
      setShareStatus("copied");
    } catch {
      setShareStatus("error");
    }

    shareTimer.current = window.setTimeout(() => {
      setShareStatus("idle");
      shareTimer.current = null;
    }, 1800);
  }

  return (
    <div className="loadout-actions">
      {storageError ? (
        <p aria-live="polite" className="meta-storage-error" role="alert">
          {t("storageError")} <span>{storageError}</span>
        </p>
      ) : null}
      <div className="loadout-action-buttons">
        <button
          aria-live="polite"
          className="meta-copy-button"
          data-copy-state={copyStatus}
          onClick={() => void copyBuild()}
          type="button"
        >
          {copyStatus === "copied"
            ? t("copied")
            : copyStatus === "error"
              ? t("copyFailed")
              : t("copyBuild")}
        </button>
        {includeShare ? (
          <button
            aria-live="polite"
            className="meta-secondary-action"
            data-copy-state={shareStatus}
            onClick={() => void copyShareLink()}
            type="button"
          >
            {shareStatus === "copied"
              ? t("shareCopied")
              : shareStatus === "error"
                ? t("shareFailed")
                : t("shareBuild")}
          </button>
        ) : null}
        <button
          aria-pressed={saved}
          className="meta-save-button"
          data-saved={saved}
          onClick={toggleSaved}
          type="button"
        >
          {saved
            ? t("removeSavedBuild")
            : t(includeShare ? "saveBuild" : "saveToMyBuilds")}
        </button>
      </div>
    </div>
  );
}
