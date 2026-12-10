"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "next-intl";
import type { BuildMode, MetaWeapon } from "@/lib/api";
import { LoadoutActions } from "@/components/meta/LoadoutActions";
import { LoadoutDetails } from "@/components/meta/LoadoutDetails";

type Locale = "de" | "en";

interface WeaponDetailProps {
  weapon: MetaWeapon;
  locale: Locale;
}

export function WeaponDetail({ weapon, locale }: WeaponDetailProps) {
  const t = useTranslations("metaPage");
  const [mode, setMode] = useState<BuildMode>("CASUAL");
  const build = weapon.editorialBuilds[mode];

  return (
    <div className="meta-page weapon-detail-page">
      <Link className="meta-back-link" href={`/${locale}/warzone/meta`}>
        <span aria-hidden="true">←</span>
        {t("backToMeta")}
      </Link>

      <header className="meta-page-header">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-mark" aria-hidden="true" />
            {t("weaponEyebrow")}
          </p>
          <h1>{weapon.name}</h1>
          <p className="meta-page-intro">{t("weaponIntro")}</p>
        </div>
        <div
          aria-label={t("modeLabel")}
          className="meta-mode-switch"
          role="group"
        >
          {(["CASUAL", "COMPETITIVE"] as const).map((buildMode) => (
            <button
              aria-pressed={mode === buildMode}
              className={mode === buildMode ? "is-active" : ""}
              key={buildMode}
              onClick={() => setMode(buildMode)}
              type="button"
            >
              {t(`modes.${buildMode}`)}
            </button>
          ))}
        </div>
      </header>

      <p className="meta-seed-notice">{t("seedNotice")}</p>
      <LoadoutDetails
        attachments={build.attachments}
        locale={locale}
        mode={mode}
        shareCode={build.shareCode}
        stats={build.stats}
        title={build.title[locale]}
        weapon={weapon}
      />
      <LoadoutActions
        attachments={build.attachments}
        includeShare
        locale={locale}
        mode={mode}
        shareCode={build.shareCode}
        title={build.title[locale]}
        weaponSlug={weapon.slug}
      />
    </div>
  );
}
