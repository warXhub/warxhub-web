"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ValidatedWarzoneShare } from "@/lib/api";
import { LoadoutActions } from "@/components/meta/LoadoutActions";
import { LoadoutDetails } from "@/components/meta/LoadoutDetails";

type Locale = "de" | "en";

interface SharedBuildProps {
  share: ValidatedWarzoneShare;
  locale: Locale;
}

export function SharedBuild({ share, locale }: SharedBuildProps) {
  const t = useTranslations("metaPage");

  return (
    <div className="meta-page shared-build-page">
      <Link className="meta-back-link" href={`/${locale}/warzone/meta`}>
        <span aria-hidden="true">←</span>
        {t("backToMeta")}
      </Link>
      <header className="meta-page-header">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-mark" aria-hidden="true" />
            {t("sharedBuildEyebrow")}
          </p>
          <h1>{t("sharedBuildTitle")}</h1>
          <p className="meta-page-intro">{t("sharedBuildIntro")}</p>
        </div>
      </header>
      <LoadoutDetails
        attachments={share.build.attachments}
        locale={locale}
        mode={share.build.mode}
        shareCode={share.build.shareCode}
        stats={share.build.stats}
        title={share.build.title}
        weapon={share.weapon}
      />
      <LoadoutActions
        attachments={share.build.attachments}
        includeShare={false}
        locale={locale}
        mode={share.build.mode}
        shareCode={share.build.shareCode}
        title={share.build.title}
        weaponSlug={share.weapon.slug}
      />
    </div>
  );
}
