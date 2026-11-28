async (page) => {
  const origin = "https://duckplan-latest.ocs-learning.workers.dev";
  const browser = page.context().browser();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    locale: "en-US",
    serviceWorkers: "allow"
  });
  try {
    const phone = await context.newPage();
    await phone.goto(origin + "/#calendar");
    await phone.waitForFunction(() => typeof store !== "undefined" && workAlertContextReady);
    const setup = await phone.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      await store.upsertItem({ title: "Offline release smoke test", dueDate: "2027-12-01" });
      return {
        scope: registration.scope,
        mode: store.mode,
        signedIn: Boolean(store.user),
        cache: (await caches.keys()).find(name => name.endsWith("173"))
      };
    });
    if (!setup.cache || setup.mode !== "local" || setup.signedIn) throw new Error("Guest cache initialization failed");
    await phone.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    await context.setOffline(true);
    await phone.reload({ timeout: 20000 });
    await phone.waitForFunction(() => typeof store !== "undefined" && store.listItems().some(item => item.title === "Offline release smoke test"));
    await context.setOffline(false);
    const config = await context.request.get(origin + "/api/push/config");
    const protectedPlanner = await context.request.get(origin + "/api/planner?all_day_alerts=1");
    if (config.status() !== 401 || protectedPlanner.status() !== 401) {
      throw new Error(`Unexpected anonymous API status: push ${config.status()}, planner ${protectedPlanner.status()}`);
    }
    return { runtime: browser.version(), viewport: [390, 844], setup, offlineReload: true,
      anonymousPushConfigStatus: config.status(), anonymousPlannerStatus: protectedPlanner.status(), passed: true };
  } finally {
    await context.close();
  }
}
