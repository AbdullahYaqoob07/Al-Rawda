import { getTranslations } from "@/lib/i18n/server";
import Link from "next/link";
import { ChevronRight } from "@/components/ui/icons";

export async function Breadcrumb({ items }: { items: { label: string; href?: string }[] }) {
  const translate = await getTranslations();
  return (
    <nav aria-label={translate("Breadcrumb")}>
      <ol className="flex flex-wrap items-center gap-1.5 text-[15px] text-muted-foreground">
        {items.map((it, i) => (
          <li key={it.label} className="inline-flex items-center gap-1.5">
            {it.href ? (
              <Link href={it.href} className="underline-offset-4 hover:text-foreground hover:underline">
                {it.label}
              </Link>
            ) : (
              <span aria-current="page" className="text-foreground">
                {it.label}
              </span>
            )}
            {i < items.length - 1 ? <ChevronRight className="directional-icon size-4" aria-hidden="true" /> : null}
          </li>
        ))}
      </ol>
    </nav>
  );
}
