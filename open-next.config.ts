import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Every page that shows workspace data is rendered per request, so no incremental cache is set up.
export default defineCloudflareConfig();
