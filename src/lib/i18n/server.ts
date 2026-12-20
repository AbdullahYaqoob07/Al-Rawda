import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { createTranslations, localeCookie, type Locale } from "./config";

export const getLocale = cache(async (): Promise<Locale> => {
  return (await cookies()).get(localeCookie)?.value === "ar" ? "ar" : "en";
});

export const getTranslations = cache(async () => {
  const locale = await getLocale();
  return createTranslations(locale).getFixedT(locale);
});
