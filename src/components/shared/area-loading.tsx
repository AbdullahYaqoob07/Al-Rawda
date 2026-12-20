import { getTranslations } from "@/lib/i18n/server";
import { Skeleton } from "@/components/ui/misc";

/** Size-matched skeleton with visible loading text (spec 16/17). */
export async function AreaLoading() {
  const translate = await getTranslations();
  return (
    <div aria-busy="true" className="mx-auto flex w-full max-w-[1100px] flex-col gap-4 p-6">
      <p role="status" className="text-sm text-muted-foreground">
        {translate("Loading…")}
      </p>
      <Skeleton className="h-10 w-2/3 max-w-md" />
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-28 w-full" />
    </div>
  );
}
