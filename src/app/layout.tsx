import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import { StoreProvider } from "@/lib/store";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Al Rawda — Arabic and Qur’an for young learners", template: "%s · Al Rawda" },
  description:
    "Online Arabic and Qur’an lessons with playful practice for children aged 8 to 12. A four-week pilot with one enrollment for both tracks.",
};

export const viewport: Viewport = {
  themeColor: "#F2EBDE",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir="ltr">
      <body>
        <a href="#main" className="skip-link">
          Skip to main content
        </a>
        <StoreProvider>{children}</StoreProvider>
        <Toaster
          position="bottom-center"
          toastOptions={{
            style: { background: "#FFF9EF", color: "#492310", border: "1px solid #D7C8B5", fontFamily: "var(--font-sans)" },
          }}
        />
      </body>
    </html>
  );
}
