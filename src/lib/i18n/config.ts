import { createInstance } from "i18next";
import arabic from "./ar.json";

export const localeCookie = "alr_locale";
export type Locale = "en" | "ar";

export function createTranslations(locale: Locale) {
  const instance = createInstance();
  void instance.init({
    lng: locale,
    supportedLngs: ["en", "ar"],
    fallbackLng: "en",
    resources: { en: { translation: {} }, ar: { translation: arabic } },
    initAsync: false,
    keySeparator: false,
    nsSeparator: false,
    interpolation: { escapeValue: false },
  });
  return instance;
}

export function direction(locale: Locale) {
  return locale === "ar" ? "rtl" : "ltr";
}
