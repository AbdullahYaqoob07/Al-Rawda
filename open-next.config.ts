import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

/**
 * The app has no ISR or on-demand revalidation, so prerendered pages are served straight from
 * Workers static assets. Switch to the R2 incremental cache if revalidation is added later.
 */
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
});
