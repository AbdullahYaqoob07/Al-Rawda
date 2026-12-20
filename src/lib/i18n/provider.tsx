"use client";

import { useMemo } from "react";
import { Direction } from "radix-ui";
import { I18nextProvider } from "react-i18next";
import { createTranslations, direction, type Locale } from "./config";

export function LocaleProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const i18n = useMemo(() => createTranslations(locale), [locale]);
  return (
    <I18nextProvider i18n={i18n}>
      <Direction.Provider dir={direction(locale)}>{children}</Direction.Provider>
    </I18nextProvider>
  );
}
