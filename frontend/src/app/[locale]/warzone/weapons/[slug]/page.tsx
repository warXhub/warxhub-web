import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { notFound } from "next/navigation";
import { WeaponDetail } from "@/components/meta/WeaponDetail";
import {
  ApiRequestError,
  fetchWarzoneWeapon,
  type MetaWeapon,
} from "@/lib/api";
import { routing } from "@/i18n/routing";

type WarzoneWeaponPageProps = {
  params: Promise<{ locale: string; slug: string }>;
};

export const dynamic = "force-dynamic";

export default async function WarzoneWeaponPage({
  params,
}: WarzoneWeaponPageProps) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  let weapon: MetaWeapon;
  try {
    weapon = await fetchWarzoneWeapon(slug);
  } catch (error: unknown) {
    if (error instanceof ApiRequestError && error.status === 404) {
      notFound();
    }
    throw error;
  }

  const messages = await getMessages();
  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      <WeaponDetail locale={locale} weapon={weapon} />
    </NextIntlClientProvider>
  );
}
