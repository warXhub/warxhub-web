import { getTranslations } from "next-intl/server";
import type { routing } from "@/i18n/routing";
import { CommunitySection } from "@/components/home/CommunitySection";
import { FortniteHero } from "@/components/home/FortniteHero";
import { HomeProfileCard } from "@/components/home/HomeProfileCard";
import { MetaSection } from "@/components/home/MetaSection";
import { MultiGameStrip } from "@/components/home/MultiGameStrip";
import { PatchRadar } from "@/components/home/PatchRadar";
import { TacticalMapPreview } from "@/components/home/TacticalMapPreview";

type Locale = (typeof routing.locales)[number];

type HomePageProps = {
  params: Promise<{ locale: string }>;
};

export default async function HomePage({ params }: HomePageProps) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "home" });
  const resolvedLocale = locale as Locale;

  return (
    <div className="dashboard fortnite-home">
      <FortniteHero locale={resolvedLocale} />

      <MetaSection />

      <TacticalMapPreview locale={resolvedLocale} />

      <PatchRadar />

      <CommunitySection locale={resolvedLocale} />

      <section className="dashboard-section" id="build-creator">
        <div className="build-creator-card" data-status="LOCAL_ONLY">
          <div>
            <p className="eyebrow">
              <span aria-hidden="true" className="eyebrow-mark" />
              {t("buildEyebrow")}
            </p>
            <h2>{t("buildCreator.title")}</h2>
            <p>{t("buildCreator.description")}</p>
          </div>
          <div className="fn-core-links">
            <span className="status-tag">{t("status.localOnly")}</span>
            <a className="button button-primary" href={`/${locale}/fortnite/loadouts`}>
              {t("buildCreator.cta")} <span aria-hidden="true">↗</span>
            </a>
            <a className="button button-secondary" href={`/${locale}/fortnite/loadouts`}>
              {t("buildCreator.ctaNew")}
            </a>
          </div>
        </div>
      </section>

      <MultiGameStrip locale={resolvedLocale} />

      <section className="dashboard-section" id="profile">
        <HomeProfileCard locale={resolvedLocale} />
      </section>
    </div>
  );
}
