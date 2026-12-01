import React, { Suspense } from "react";
import LanguageDashboardClient from "@/components/LanguageDashboardClient";
import BabelGifLoader from "@/components/BabelGifLoader";

export const instant = false;

export default async function LanguageDashboardPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const formattedLang = lang.charAt(0).toUpperCase() + lang.slice(1).toLowerCase();

  return (
    <Suspense
      fallback={
        <BabelGifLoader
          fullScreen
          label={`Entering ${formattedLang}...`}
          sublabel="Setting up your voice tutor, conversation topics, and quiz deck."
        />
      }
    >
      <LanguageDashboardClient lang={lang} />
    </Suspense>
  );
}