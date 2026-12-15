"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { communityApi, type CommunityUser } from "@/lib/community-api";
import type { routing } from "@/i18n/routing";

type Locale = (typeof routing.locales)[number];

/** Header profile button reflecting the real session state. */
export function ProfileStateButton({ locale }: { locale: Locale }) {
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

  const href = user
    ? `/${locale}/fortnite/community/profiles/${user.handle}`
    : `/${locale}/fortnite/community`;

  return (
    <a
      aria-label={t("status.profileCta")}
      className="profile-button"
      data-auth={checked ? (user ? "signed-in" : "signed-out") : "checking"}
      href={href}
      title={user ? t("status.signedInAs", { handle: user.handle }) : t("status.signedOut")}
    >
      <span aria-hidden="true" className="profile-button-mark">
        {user ? user.handle.slice(0, 2).toUpperCase() : "◎"}
      </span>
      <span>{user ? `@${user.handle}` : t("status.profileCta")}</span>
    </a>
  );
}
