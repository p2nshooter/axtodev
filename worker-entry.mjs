// axto.dev Worker entry: the OpenNext app plus a cron that runs the platform's automation
// (/api/cron/tick: crypto payments, webhooks, backups, trial pool, licence auction, payouts) without a person.
import app from "./.open-next/worker.js";
export * from "./.open-next/worker.js";

export default {
  fetch: (request, env, ctx) => app.fetch(request, env, ctx),
  async scheduled(_event, env, ctx) {
    if (!env.CRON_SECRET) return;
    const req = new Request(`${env.APP_URL || "https://axto.dev"}/api/cron/tick`, {
      headers: { "x-cron-secret": env.CRON_SECRET, "User-Agent": "AXTO-Automation/3.0" },
    });
    ctx.waitUntil(app.fetch(req, env, ctx).then((r) => r.text()).catch(() => {}));
  },
};
