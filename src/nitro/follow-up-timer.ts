/** Cloudflare runs this on the schedule in wrangler.jsonc. It sends any follow-ups that are due. */
import { definePlugin } from "nitro";
import { followUps } from "../lib/automation/core";
import { serverDeps } from "../lib/automation/server";

export default definePlugin((nitroApp) => {
  nitroApp.hooks.hook("cloudflare:scheduled", async () => {
    const result = await followUps(serverDeps());
    if (result.done || result.failed) console.log("[follow-ups]", JSON.stringify(result));
  });
});
