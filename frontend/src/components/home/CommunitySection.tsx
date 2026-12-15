import { getTranslations } from "next-intl/server";
import { communityApi } from "@/lib/community-api";
import type { routing } from "@/i18n/routing";

type Locale = (typeof routing.locales)[number];
type CommunityCardKey = "squads" | "creators" | "builds" | "shared";
type CardStatus = "AUTH_REQUIRED" | "AVAILABLE" | "UNAVAILABLE" | "LOCAL_ONLY";

const cardKeys: readonly CommunityCardKey[] = ["squads", "creators", "builds", "shared"];

export async function CommunitySection({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "home" });

  let backendStatus = 500;
  let publicBuilds = 0;
  try {
    const builds = await communityApi.listBuilds({ sort: "newest" });
    backendStatus = 200;
    publicBuilds = builds.length;
  } catch (error: unknown) {
    backendStatus =
      typeof error === "object" && error !== null && "status" in error
        ? Number((error as { status?: unknown }).status ?? 500)
        : 500;
  }
  const backendReady = backendStatus < 500;

  const cards: Record<CommunityCardKey, { status: CardStatus; href: string; detail?: string }> = {
    squads: {
      status: backendReady ? "AUTH_REQUIRED" : "UNAVAILABLE",
      href: `/${locale}/fortnite/community`,
    },
    creators: {
      status: backendReady ? "AUTH_REQUIRED" : "UNAVAILABLE",
      href: `/${locale}/fortnite/community`,
    },
    builds: {
      status: backendReady ? "AVAILABLE" : "UNAVAILABLE",
      href: `/${locale}/fortnite/community`,
      detail:
        publicBuilds > 0
          ? t("status.communityCount", { count: publicBuilds })
          : t("status.communityEmpty"),
    },
    shared: {
      status: "LOCAL_ONLY",
      href: `/${locale}/fortnite/loadouts`,
    },
  };

  const statusLabel = (status: CardStatus): string =>
    status === "AUTH_REQUIRED"
      ? t("status.authRequired")
      : status === "AVAILABLE"
        ? t("status.available")
        : status === "LOCAL_ONLY"
          ? t("status.localOnly")
          : t("status.unavailable");

  return (
    <section className="dashboard-section fn-community-section" id="community">
      <div className="section-heading">
        <div>
          <p className="eyebrow">
            <span aria-hidden="true" className="eyebrow-mark" />
            {t("communitySection.eyebrow")}
          </p>
          <h2>{t("communitySection.title")}</h2>
        </div>
        <p className="section-intro">{t("communitySection.intro")}</p>
      </div>

      <div className="fn-community-grid">
        {cardKeys.map((key, index) => {
          const card = cards[key];
          return (
            <article className="fn-community-card" data-status={card.status} key={key}>
              <div className="fn-community-card-top">
                <span className="feature-number">0{index + 1}</span>
                <span className="status-tag">{statusLabel(card.status)}</span>
              </div>
              <p className="fn-community-card-label">
                {t(`communitySection.cards.${key}.eyebrow`)}
              </p>
              <h3>{t(`communitySection.cards.${key}.title`)}</h3>
              <p className="fn-community-card-description">
                {card.detail ?? t(`communitySection.cards.${key}.description`)}
              </p>
              <a className="fn-meta-card-link" href={card.href}>
                {t(`communitySection.links.${key}`)} <span aria-hidden="true">↗</span>
              </a>
            </article>
          );
        })}
      </div>
    </section>
  );
}
