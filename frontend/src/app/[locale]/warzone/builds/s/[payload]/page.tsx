import type { Metadata } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { notFound } from "next/navigation";
import { SharedBuild } from "@/components/meta/SharedBuild";
import {
  ApiRequestError,
  isShareBuildPayload,
  validateWarzoneShare,
  type ValidatedWarzoneShare,
} from "@/lib/api";
import { routing } from "@/i18n/routing";

type SharedBuildPageProps = {
  params: Promise<{ locale: string; payload: string }>;
};

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

function decodePayload(segment: string): unknown | null {
  if (
    segment.length === 0 ||
    segment.length > 8192 ||
    !/^[A-Za-z0-9_-]+$/.test(segment)
  ) {
    return null;
  }

  const bytes = Buffer.from(segment, "base64url");
  if (
    bytes.length > 6144 ||
    bytes.toString("base64url") !== segment
  ) {
    return null;
  }

  const json = bytes.toString("utf8");
  if (!Buffer.from(json, "utf8").equals(bytes)) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(json);
    return parsed;
  } catch (error: unknown) {
    if (error instanceof SyntaxError) {
      return null;
    }
    throw error;
  }
}

export default async function SharedBuildPage({
  params,
}: SharedBuildPageProps) {
  const { locale, payload: segment } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  const decodedPayload = decodePayload(segment);
  if (!decodedPayload || !isShareBuildPayload(decodedPayload)) {
    notFound();
  }

  let share: ValidatedWarzoneShare;
  try {
    share = await validateWarzoneShare(decodedPayload);
  } catch (error: unknown) {
    if (
      error instanceof ApiRequestError &&
      (error.status === 400 || error.status === 404)
    ) {
      notFound();
    }
    throw error;
  }

  const messages = await getMessages();
  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      <SharedBuild locale={locale} share={share} />
    </NextIntlClientProvider>
  );
}
