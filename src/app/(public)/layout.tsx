import { SiteHeader } from "@/components/public/site-header";
import { SiteFooter } from "@/components/public/site-footer";
import { MotionRuntime } from "@/components/public/motion-runtime";
import { PageTransition } from "@/components/shared/motion";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main id="main" tabIndex={-1} className="flex-1">
        <PageTransition>{children}</PageTransition>
      </main>
      <SiteFooter />
      <MotionRuntime />
    </div>
  );
}
