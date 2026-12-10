"use client";

import { useTranslations } from "next-intl";
import { AttachmentSlotIcon } from "@/components/icons/AttachmentSlotIcon";
import type {
  BuildMode,
  BuildStats,
  LatestImpact,
  MetaAttachment,
  MetaWeapon,
} from "@/lib/api";

type Locale = "de" | "en";

interface LoadoutDetailsProps {
  weapon: MetaWeapon;
  mode: BuildMode;
  title: string;
  shareCode: string;
  attachments: MetaAttachment[];
  stats: BuildStats;
  locale: Locale;
}

export function LoadoutDetails({
  weapon,
  mode,
  title,
  shareCode,
  attachments,
  stats,
  locale,
}: LoadoutDetailsProps) {
  const t = useTranslations("metaPage");
  const impact: LatestImpact | null = weapon.latestImpact;
  const numberFormat = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 1,
  });

  return (
    <article
      className="meta-weapon-card loadout-details"
      data-impact={impact?.impactType ?? "NONE"}
      data-tier={weapon.tier}
    >
      <div className="meta-weapon-heading">
        <div>
          <p className="meta-weapon-class">
            {t(`classes.${weapon.weaponClass}`)}
          </p>
          <h2>{weapon.name}</h2>
        </div>
        <span className="meta-tier-tag">{t(`tiers.${weapon.tier}`)}</span>
      </div>

      <div className="meta-build-heading">
        <h3>{title}</h3>
        <span>{t(`modes.${mode}`)}</span>
      </div>

      <h3 className="loadout-section-title">{t("attachmentsTitle")}</h3>
      <dl className="meta-attachment-list">
        {attachments.map((attachment) => (
          <div className="meta-attachment-row" key={attachment.slot}>
            <dt>
              <AttachmentSlotIcon slot={attachment.slot} />
              <span>{t(`slots.${attachment.slot}`)}</span>
            </dt>
            <dd>
              {attachment.name[locale]}
              {attachment.attachmentCategory &&
              attachment.attachmentCategory !== "STANDARD" ? (
                <span className="attachment-category-badge">
                  {t(
                    `attachmentCategories.${attachment.attachmentCategory}`,
                  )}
                </span>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>

      <section
        aria-label={t("statsTitle")}
        className="meta-competitive-details"
      >
        <h3 className="loadout-section-title">{t("statsTitle")}</h3>
        <dl className="meta-stat-grid">
          <div>
            <dt>{t("stats.ttk")}</dt>
            <dd className="font-mono-stats">
              {numberFormat.format(stats.ttkMs)}
              <span> ms</span>
            </dd>
          </div>
          <div>
            <dt>{t("stats.ads")}</dt>
            <dd className="font-mono-stats">
              {numberFormat.format(stats.adsMs)}
              <span> ms</span>
            </dd>
          </div>
          <div>
            <dt>{t("stats.range")}</dt>
            <dd className="font-mono-stats">
              {numberFormat.format(stats.effectiveRangeM)}
              <span> m</span>
            </dd>
          </div>
          <div>
            <dt>{t("stats.recoil")}</dt>
            <dd className="font-mono-stats">
              {numberFormat.format(stats.recoilRating)}
              <span> / 10</span>
            </dd>
          </div>
        </dl>
        {mode === "COMPETITIVE" ? (
          <div className="meta-patch-delta">
            <h4>{t("patchDelta")}</h4>
            {impact ? (
              <>
                <p className={`meta-impact-label impact-${impact.impactType.toLowerCase()}`}>
                  {t(`impacts.${impact.impactType}`)} · {impact.versionLabel} ·{" "}
                  {t("sequenceNumber", {
                    sequenceNumber: impact.sequenceNumber,
                  })}
                </p>
                <p>{impact.summary[locale]}</p>
              </>
            ) : (
              <p>{t("noPatchDelta")}</p>
            )}
          </div>
        ) : null}
      </section>

      <footer className="meta-build-footer loadout-code-row">
        <span>{t("shareCode")}</span>
        <code className="font-mono-stats">{shareCode}</code>
      </footer>
    </article>
  );
}
