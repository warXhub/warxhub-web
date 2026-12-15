"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { communityApi, type CommunityUser } from "@/lib/community-api";
import type { routing } from "@/i18n/routing";

type Locale = (typeof routing.locales)[number];

/** Homepage profile section driven by the real session state. */
export function HomeProfileCard({ locale }: { locale: Locale }) {
  const t = useTranslations("home");
  const [user, setUser] = useState<CommunityUser | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let active = true;
    void communityApi
      .me()
      .then((result) => {
        if (active) setUser(result.user);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const status = checked ? (user ? "AVAILABLE" : "AUTH_REQUIRED") : "LOADING";

  return (
    <div className="build-creator-card" data-status={status} data-home-profile>
      <div>
        <p className="eyebrow">
          <span aria-hidden="true" className="eyebrow-mark" />
          {t("profileEyebrow")}
        </p>
        <h2>{t("profileTitle")}</h2>
        <p>
          {user
            ? t("status.signedInAs", { handle: user.handle })
            : t("status.signedOut")}
        </p>
      </div>
      <div className="fn-core-links">
        <span className="status-tag">
          {user ? t("status.available") : t("status.authRequired")}
        </span>
        <a className="button button-secondary" href={`/${locale}/fortnite/community`}>
          {t("status.profileCta")} <span aria-hidden="true">↗</span>
        </a>
        {user ? (
          <a
            className="button button-secondary"
            href={`/${locale}/fortnite/community/profiles/${user.handle}`}
          >
            {t("status.signedInAs", { handle: user.handle })}
          </a>
        ) : null}
      </div>
    </div>
  );
}
