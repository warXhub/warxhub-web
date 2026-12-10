import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { MetaOverview } from "@/components/meta/MetaOverview";
import { routing } from "@/i18n/routing";

type WarzoneMetaPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({
  params,
}: WarzoneMetaPageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  const t = await getTranslations({ locale, namespace: "metaPage" });
  return {
    title: t("title"),
    description: t("description"),
  };
}

export default async function WarzoneMetaPage({
  params,
}: WarzoneMetaPageProps) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  const messages = await getMessages();

  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      <MetaOverview locale={locale} />
    </NextIntlClientProvider>
  );
}
