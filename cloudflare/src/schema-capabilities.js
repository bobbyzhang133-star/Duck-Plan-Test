const cached = new WeakMap();

// Cache the fully migrated schema, never absent columns or another request's
// D1 promise. A running Worker can detect an upgrade on its next request.
export async function scheduleCapabilities(db) {
  const known = cached.get(db);
  if (known) return known;
  const { results } = await db.prepare("PRAGMA table_info(items)").all();
  const names = new Set(results.map(column => column.name));
  const capabilities = {
    additionalWorkAlerts: names.has("additional_work_alerts"),
    allDayWork: names.has("work_all_day"),
    workRepeat: names.has("work_repeat"),
  };
  if (capabilities.additionalWorkAlerts && capabilities.allDayWork && capabilities.workRepeat) cached.set(db, capabilities);
  return capabilities;
}
