import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import { StoreProvider } from "@/lib/store";
import { AuthProgressProvider } from "@/components/auth/auth-progress";
import { direction } from "@/lib/i18n/config";
import { LocaleProvider } from "@/lib/i18n/provider";
import { getLocale, getTranslations } from "@/lib/i18n/server";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return {
    icons: { icon: "/images/al-rawda.svg" },
    title: { default: t("Al Rawda — Arabic and Qur’an for young learners"), template: `%s · ${t("Al Rawda")}` },
    description: t("Online Arabic and Qur’an lessons with playful practice for children aged 8 to 12. A four-week pilot with one enrollment for both tracks."),
  };
}

export const viewport: Viewport = {
  themeColor: "#F2EBDE",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const t = await getTranslations();
  return (
    <html lang={locale} dir={direction(locale)}>
      <body>
        <a href="#main" className="skip-link">
          {t("Skip to main content")}
        </a>
        <LocaleProvider locale={locale}>
          <AuthProgressProvider>
            <StoreProvider>{children}</StoreProvider>
          </AuthProgressProvider>
        </LocaleProvider>
        <Toaster
          position="bottom-center"
          dir={direction(locale)}
          toastOptions={{
            style: { background: "#FFF9EF", color: "#492310", border: "1px solid #D7C8B5", fontFamily: "var(--font-sans)" },
          }}
        />
      </body>
    </html>
  );
}
