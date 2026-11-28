import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { handleRequest } from "../cloudflare/src/index.js";
import { cleanWorkAlerts } from "../cloudflare/src/work-alerts.js";
import { cleanTaskDetails } from "../cloudflare/src/task-details.js";
import { ORIGIN, createCtx, createFakeD1, createFakeEnv } from "./support/fake-cloudflare.mjs";

const require = createRequire(import.meta.url);
const Store = require("../landing/planner-store.js"), Model = require("../landing/planner-model.js"), Controller = require("../landing/work-alert-controller.js");
const uuid = n => `60000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const preferences = () => ({ version: 1, timeZone: "America/Los_Angeles",
  alarm: { enabled: true, mode: "work", at: null, sound: "gentle", snoozeMinutes: 5 },
  notification: { enabled: true, mode: "alarm", at: null } });
function memoryStorage() {
  const data = new Map();
  return { data, getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, String(value)), removeItem: key => data.delete(key) };
}
function app(overrides) {
  const fixture = createFakeEnv(overrides), ctx = createCtx();
  async function call(route, { method = "GET", cookie, body } = {}) {
    const headers = { Origin: ORIGIN };
    if (cookie) headers.Cookie = cookie;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const response = await handleRequest(new Request(ORIGIN + route, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), fixture.env, ctx);
    await ctx.settle();
    return { response, status: response.status, data: await response.clone().json() };
  }
  async function account(email) {
    const result = await call("/api/auth/sign-up", { method: "POST", body: { email, password: "fixture account password" } });
    assert.equal(result.status, 201);
    return { cookie: result.response.headers.get("set-cookie").split(";")[0], user: result.data.user };
  }
  return { ...fixture, ctx, call, account };
}
function browser(app, { storage = memoryStorage(), jar = { value: null }, legacy = false, before = async () => {}, after = async () => {}, WebSocketImpl = null } = {}) {
  const requests = [];
  const fetchImpl = async (input, init = {}) => {
    const url = new URL(input, ORIGIN), method = init.method || "GET";
    const body = init.body === undefined ? undefined : JSON.parse(init.body);
    const cookieAtStart = jar.value;
    requests.push({ path: url.pathname, method, body });
    await before({ path: url.pathname, method, body });
    const result = await app.call(url.pathname, { method, cookie: cookieAtStart, body });
    const replacement = await after({ path: url.pathname, method, body, result });
    const cookie = result.response.headers.get("set-cookie");
    if (cookie?.startsWith("duckplan_session=")) jar.value = cookie.includes("Max-Age=0") ? null : cookie.split(";")[0];
    if (replacement instanceof Response) return replacement;
    if (legacy && url.pathname === "/api/planner" && result.status === 200) {
      delete result.data.work_alerts_supported;
      delete result.data.task_details_supported;
      delete result.data.settings_adoption_supported;
      result.data.items.forEach(row => { delete row.work_alerts; delete row.task_details; delete row.sync_revision; });
      return new Response(JSON.stringify(result.data), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    return result.response;
  };
  const store = Store.createPlannerStore({ storage, model: Model, defaultClasses: () => [], defaultTasks: () => [], config: { apiUrl: "/api" },
    fetchImpl, WebSocketImpl, locationRef: { href: ORIGIN + "/" }, documentRef: null, historyRef: null });
  return { store, requests, storage, jar };
}

test("work alert JSON roundtrips locally, through rows and import fingerprints without activating legacy tasks", async () => {
  const storage = memoryStorage(), options = { storage, model: Model, defaultClasses: () => [], defaultTasks: () => [{ id: "legacy", title: "Legacy", scheduledStart: "2026-11-15T09:00" }] };
  const store = Store.createPlannerStore(options); await store.init();
  assert.equal(store.supportsWorkAlerts, true);
  assert.equal(store.listItems()[0].workAlerts, undefined);
  const prefs = preferences();
  const saved = await store.upsertItem({ id: "copy", title: "Work", workAlerts: prefs });
  assert.deepEqual(Store.rowToTask(Store.taskToRow(saved)).workAlerts, prefs);
  const reloaded = Store.createPlannerStore(options); await reloaded.init();
  assert.deepEqual(reloaded.listItems().find(t => t.id === "copy").workAlerts, prefs);
  const local = { tasks: [saved], classes: [], templates: [], resources: [], goals: [], habits: [], habitCheckins: [], notes: [] };
  const first = await Store.localImportFingerprint(local);
  const changed = structuredClone(local); changed.tasks[0].workAlerts.notification.enabled = false;
  assert.notEqual(await Store.localImportFingerprint(changed), first);
  const plan = Store.planLocalImport({ localTasks: [saved], localClasses: [], cloudClasses: [], makeId: () => uuid(4) });
  assert.deepEqual(JSON.parse(plan.itemRows[0].work_alerts), prefs);
});

test("work alert validation enforces explicit modes, complete manual times and server/client parity", () => {
  const valid = preferences();
  assert.deepEqual(cleanWorkAlerts(valid), Store.normalizeWorkAlerts(valid));
  const manual = structuredClone(valid); manual.alarm.mode = "manual"; manual.alarm.at = "2028-02-29T23:55";
  manual.notification.mode = "manual"; manual.notification.at = "2028-02-29T00:00";
  assert.deepEqual(cleanWorkAlerts(JSON.stringify(manual)), Store.normalizeWorkAlerts(manual));
  for (const mutate of [
    p => { p.version = 2; }, p => { p.timeZone = "Unknown/Clock"; }, p => { p.extra = true; }, p => { p.alarm.enabled = 1; },
    p => { p.alarm.at = "2026-11-15T09:00"; }, p => { p.alarm.mode = "manual"; }, p => { p.alarm.sound = "loud"; },
    p => { p.alarm.snoozeMinutes = 1; }, p => { p.notification.mode = "work"; }, p => { p.notification.mode = "manual"; p.notification.at = "2026-02-30T12:00"; },
    p => { p.notification.mode = "manual"; p.notification.at = "2026-11-15T24:00"; }, p => { delete p.alarm.enabled; },
  ]) {
    const invalid = structuredClone(valid); mutate(invalid);
    assert.throws(() => cleanWorkAlerts(invalid)); assert.throws(() => Store.normalizeWorkAlerts(invalid));
  }
  manual.alarm.enabled = false; manual.alarm.at = null;
  assert.deepEqual(cleanWorkAlerts(manual), Store.normalizeWorkAlerts(manual), "a disabled manual channel can retain an empty draft");
});

test("additional alerts sync on their own column and an older client's primary edit preserves them", async () => {
  const fixture = app(), { cookie } = await fixture.account("extra-alerts@example.test");
  const client = browser(fixture, { jar: { value: cookie } });
  await client.store.init();
  assert.equal(client.store.supportsAdditionalWorkAlerts, true);
  const id = uuid(312), path = `/api/items/${id}`, primary = preferences();
  const extras = { alarm: [{ id: "wake", at: "2026-11-15T07:45", sound: "bright", snoozeMinutes: 10 }],
    notification: [{ id: "prepare", at: "2026-11-15T07:15" }, { id: "begin", at: "2026-11-15T08:00" }] };
  await client.store.upsertItem({ id, title: "Additional alerts", workAlerts: { ...primary, extras } });
  let row = fixture.env.DB.raw.prepare("SELECT work_alerts, additional_work_alerts FROM items WHERE id=?").get(id);
  assert.deepEqual(JSON.parse(row.work_alerts), primary);
  assert.deepEqual(JSON.parse(row.additional_work_alerts), extras);
  const oldSave = await fixture.call(path, { method: "PUT", cookie, body: { title: "Old app", work_alerts: primary } });
  assert.equal(oldSave.status, 200);
  assert.deepEqual(JSON.parse(oldSave.data.item.additional_work_alerts), extras);
  await client.store.refresh();
  assert.deepEqual(client.store.listItems()[0].workAlerts, { ...primary, extras });
  await client.store.upsertItem({ ...client.store.listItems()[0], workAlerts: primary });
  row = fixture.env.DB.raw.prepare("SELECT additional_work_alerts FROM items WHERE id=?").get(id);
  assert.equal(row.additional_work_alerts, null);
  assert.deepEqual(client.store.listItems()[0].workAlerts, primary);
});

test("the same Worker can read, write and import ordinary tasks before scheduling migrations arrive", async () => {
  const fixture = app({ DB: createFakeD1({ through: 12 }) });
  const { cookie } = await fixture.account("before-schedule-migrations@example.test");
  const path = `/api/items/${uuid(313)}`;
  const ordinary = { title: "Ordinary task", work_alerts: preferences() };
  assert.equal((await fixture.call(path, { method: "PUT", cookie, body: ordinary })).status, 200);
  const snapshot = (await fixture.call("/api/planner", { cookie })).data;
  assert.equal(snapshot.work_alerts_supported, true);
  assert.equal(snapshot.additional_work_alerts_supported, false);
  assert.equal(snapshot.all_day_work_supported, false);
  assert.equal(snapshot.items.length, 1);
  const extras = { notification: [{ id: "prep", at: "2026-11-15T08:00" }], alarm: [] };
  assert.equal((await fixture.call(path, { method: "PUT", cookie, body: { ...ordinary, additional_work_alerts: extras } })).status, 409);
  assert.equal((await fixture.call(path, { method: "PUT", cookie, body: { ...ordinary, work_all_day: true, scheduled_start: "2026-11-15T00:00" } })).status, 409);
  const imported = await fixture.call("/api/import", { method: "POST", cookie, body: {
    itemRows: [{ ...ordinary, id: uuid(314), additional_work_alerts: null, work_all_day: false }],
  } });
  assert.equal(imported.status, 200);
  assert.equal(imported.data.imported, 1);

  const migrate = name => fixture.env.DB.raw.exec(readFileSync(new URL(`../cloudflare/migrations/${name}`, import.meta.url), "utf8"));
  migrate("0013_multiple_work_alerts.sql");
  const partial = (await fixture.call(`/api/planner?since=${encodeURIComponent(snapshot.planner_version)}`, { cookie })).data;
  assert.equal(partial.additional_work_alerts_supported, true);
  assert.equal(partial.all_day_work_supported, false);
  assert.equal(partial.items.length, 2);
  migrate("0014_all_day_work.sql");
  const complete = (await fixture.call(`/api/planner?since=${encodeURIComponent(partial.planner_version)}`, { cookie })).data;
  assert.equal(complete.additional_work_alerts_supported, true);
  assert.equal(complete.all_day_work_supported, true);
  assert.equal(complete.items.length, 2);
});

test("the API preserves alert settings across old-client edits/completion, scopes ownership, and supports explicit clearing", async () => {
  const fixture = app(), a = await fixture.account("alerts-a@example.test"), b = await fixture.account("alerts-b@example.test");
  const path = `/api/items/${uuid(1)}`, prefs = preferences();
  const result = await fixture.call(path, { method: "PUT", cookie: a.cookie, body: { title: "Plan", scheduled_start: "2026-11-15T09:00", work_alerts: prefs } });
  assert.equal(result.status, 200); assert.deepEqual(JSON.parse(result.data.item.work_alerts), prefs);
  assert.equal(result.data.item.user_id, a.user.id);
  assert.equal((await fixture.call(path, { method: "PUT", cookie: b.cookie, body: { title: "Hijack", work_alerts: prefs } })).status, 404);
  const older = await fixture.call(path, { method: "PUT", cookie: a.cookie, body: { title: "Older client", scheduled_start: "2026-11-16T09:00" } });
  assert.deepEqual(JSON.parse(older.data.item.work_alerts), prefs);
  const done = await fixture.call(path, { method: "PATCH", cookie: a.cookie, body: { completed: true } });
  assert.deepEqual(JSON.parse(done.data.item.work_alerts), prefs);
  const snapshot = (await fixture.call("/api/planner", { cookie: a.cookie })).data;
  assert.equal(snapshot.work_alerts_supported, true); assert.deepEqual(JSON.parse(snapshot.items[0].work_alerts), prefs);
  assert.equal((await fixture.call(path, { method: "PUT", cookie: a.cookie, body: { title: "Clear", work_alerts: null } })).data.item.work_alerts, null);
  assert.throws(() => fixture.env.DB.raw.prepare("UPDATE items SET work_alerts='bad json' WHERE id=?").run(uuid(1)), /CHECK constraint/);
});

test("import retains work alert JSON atomically and rejects invalid preferences without inserting any rows", async () => {
  const fixture = app(), { cookie } = await fixture.account("alerts-import@example.test"), prefs = preferences();
  const saved = await fixture.call("/api/import", { method: "POST", cookie, body: { itemRows: [{ id: uuid(2), title: "Import", work_alerts: JSON.stringify(prefs) }] } });
  assert.equal(saved.status, 200);
  assert.deepEqual(JSON.parse((await fixture.call("/api/planner", { cookie })).data.items[0].work_alerts), prefs);
  const failed = await fixture.call("/api/import", { method: "POST", cookie, body: { itemRows: [{ id: uuid(3), title: "Good" }, { id: uuid(4), title: "Invalid", work_alerts: { ...prefs, version: 999 } }] } });
  assert.equal(failed.status, 400); assert.equal((await fixture.call("/api/planner", { cookie })).data.items.length, 1);
});

test("capable cloud stores sync alert JSON while old servers retain it only in owner-scoped device extras", async () => {
  const fixture = app(), a = await fixture.account("alerts-store-a@example.test"), b = await fixture.account("alerts-store-b@example.test");
  const capable = browser(fixture, { jar: { value: a.cookie } }); await capable.store.init();
  assert.equal(capable.store.supportsWorkAlerts, true);
  const prefs = preferences(); await capable.store.upsertItem({ id: uuid(10), title: "Cloud", workAlerts: prefs });
  assert.deepEqual(JSON.parse(fixture.env.DB.raw.prepare("SELECT work_alerts FROM items WHERE id=?").get(uuid(10)).work_alerts), prefs);
  const legacy = browser(fixture, { jar: { value: a.cookie }, legacy: true }); await legacy.store.init();
  assert.equal(legacy.store.supportsWorkAlerts, false);
  const localPrefs = preferences(); localPrefs.notification.enabled = false;
  const task = await legacy.store.upsertItem({ id: uuid(11), title: "Device only", workAlerts: localPrefs });
  assert.equal(task.workAlertsDeviceOnly, true);
  const request = legacy.requests.findLast(r => r.method === "PUT"); assert.equal(Object.hasOwn(request.body, "work_alerts"), false);
  assert.equal(fixture.env.DB.raw.prepare("SELECT work_alerts FROM items WHERE id=?").get(uuid(11)).work_alerts, null);
  const reopen = browser(fixture, { storage: legacy.storage, jar: { value: a.cookie }, legacy: true }); await reopen.store.init();
  assert.deepEqual(reopen.store.listItems().find(t => t.id === uuid(11)).workAlerts, localPrefs);
  assert.equal(reopen.store.listItems().find(t => t.id === uuid(11)).workAlertsDeviceOnly, true);
  const other = browser(fixture, { storage: legacy.storage, jar: { value: b.cookie }, legacy: true }); await other.store.init();
  assert.equal(other.store.listItems().length, 0);
  const upgraded = browser(fixture, { storage: legacy.storage, jar: { value: a.cookie } }); await upgraded.store.init();
  const pending = upgraded.store.listItems().find(t => t.id === uuid(11)); assert.equal(pending.workAlertsDeviceOnly, undefined);
  assert.equal(upgraded.requests.some(request => request.method === "POST" && request.path.endsWith("/adopt-settings")), true);
  await upgraded.store.refresh();
  assert.deepEqual(upgraded.store.listItems().find(t => t.id === uuid(11)).workAlerts, localPrefs);
  assert.equal(upgraded.store.listItems().find(t => t.id === uuid(11)).workAlertsDeviceOnly, undefined);
});

test("an old-server live echo before response commit retains device-only preferences without replacing canonical task fields", async () => {
  const fixture = app(), a = await fixture.account("alerts-live-echo@example.test");
  let socket;
  class LiveSocket { constructor() { socket = this; } close() {} }
  const old = browser(fixture, { jar: { value: a.cookie }, legacy: true, WebSocketImpl: LiveSocket,
    after: ({ method, result }) => {
      if (method !== "PUT") return;
      const row = { ...result.data.item, title: "Canonical live title" }; delete row.work_alerts;
      socket.onmessage({ data: JSON.stringify({ table: "items", row }) });
    } });
  await old.store.init();
  const prefs = preferences();
  await old.store.upsertItem({ id: uuid(12), title: "Draft title", workAlerts: prefs });
  const saved = old.store.listItems().find(t => t.id === uuid(12));
  assert.deepEqual(saved.workAlerts, prefs);
  assert.equal(saved.workAlertsDeviceOnly, true);
  assert.equal(saved.title, "Canonical live title", "metadata recovery must preserve the server's live row fields");
  await old.store.refresh();
  assert.deepEqual(old.store.listItems().find(t => t.id === uuid(12)).workAlerts, prefs);
});

test("old-server failed saves do not persist new preferences and unsupported imports preserve local data", async () => {
  const fixture = app(), a = await fixture.account("alerts-failure@example.test"); let fail = false;
  const legacy = browser(fixture, { jar: { value: a.cookie }, legacy: true, before: async r => { if (fail && r.method === "PUT") throw new Error("offline"); } }); await legacy.store.init();
  const first = preferences(); await legacy.store.upsertItem({ id: uuid(20), title: "First", workAlerts: first });
  const next = preferences(); next.alarm.enabled = false; fail = true;
  await assert.rejects(legacy.store.upsertItem({ id: uuid(20), title: "Failed", workAlerts: next }), /reach DuckPlan/);
  fail = false;
  const reopen = browser(fixture, { storage: legacy.storage, jar: { value: a.cookie }, legacy: true }); await reopen.store.init();
  assert.deepEqual(reopen.store.listItems().find(t => t.id === uuid(20)).workAlerts, first);
  const local = Store.createPlannerStore({ storage: legacy.storage, model: Model, defaultClasses: () => [], defaultTasks: () => [] }); await local.init();
  await local.upsertItem({ title: "Private local", workAlerts: first });
  await assert.rejects(reopen.store.importLocalTasks(), /can't import.*work alarm/);
  assert.equal((await fixture.call("/api/planner", { cookie: a.cookie })).data.items.length, 1);
  const localReload = Store.createPlannerStore({ storage: legacy.storage, model: Model, defaultClasses: () => [], defaultTasks: () => [] }); await localReload.init();
  assert.deepEqual(localReload.listItems()[0].workAlerts, first);
});

test("out-of-order old-server saves keep the latest committed preferences and never hydrate them into another owner", async () => {
  const fixture = app(), a = await fixture.account("alerts-order-a@example.test"), b = await fixture.account("alerts-order-b@example.test");
  const pending = [];
  const legacy = browser(fixture, { jar: { value: a.cookie }, legacy: true, before: r => r.method === "PUT" ? new Promise(resolve => pending.push(resolve)) : Promise.resolve() }); await legacy.store.init();
  const older = preferences(), newer = preferences(); newer.notification.enabled = false;
  const first = legacy.store.upsertItem({ id: uuid(30), title: "Older", workAlerts: older });
  const second = legacy.store.upsertItem({ id: uuid(30), title: "Newer", workAlerts: newer });
  pending[1](); await second; pending[0](); await first;
  const reopened = browser(fixture, { storage: legacy.storage, jar: { value: a.cookie }, legacy: true }); await reopened.store.init();
  assert.deepEqual(reopened.store.listItems().find(t => t.id === uuid(30)).workAlerts, newer);
  const late = reopened.store.upsertItem({ id: uuid(31), title: "Committed for A", workAlerts: older });
  await late;
  const other = browser(fixture, { storage: legacy.storage, jar: { value: b.cookie }, legacy: true }); await other.store.init();
  assert.equal(other.store.listItems().length, 0);
});

test("an old-owner save retains fallback only for its captured account after sign-out", async () => {
  const fixture = app(), a = await fixture.account("alerts-switch-a@example.test"); let finish;
  const legacy = browser(fixture, { jar: { value: a.cookie }, legacy: true, after: r => r.method === "PUT" ? new Promise(resolve => { finish = resolve; }) : Promise.resolve() }); await legacy.store.init();
  const prefs = preferences();
  const pending = legacy.store.upsertItem({ id: uuid(40), title: "A pending", workAlerts: prefs });
  while (!finish) await new Promise(resolve => setImmediate(resolve));
  await legacy.store.signOut();
  finish(); await pending;
  assert.equal(legacy.store.mode, "local"); assert.equal(legacy.store.listItems().length, 0);
  // Sign-out invalidates the previous cookie; a normal sign-in obtains the next session.
  await legacy.store.signIn("alerts-switch-a@example.test", "fixture account password");
  assert.deepEqual(legacy.store.listItems().find(t => t.id === uuid(40)).workAlerts, prefs);
});

test("old-server storage failures prevent an unpersistable preference save without blocking capable cloud saves", async () => {
  const fixture = app(), a = await fixture.account("alerts-quota@example.test"), storage = memoryStorage();
  const write = storage.setItem; storage.setItem = (key, value) => { if (key.includes(":work-alerts:")) throw new Error("quota"); write(key, value); };
  const old = browser(fixture, { storage, jar: { value: a.cookie }, legacy: true }); await old.store.init();
  await assert.rejects(old.store.upsertItem({ id: uuid(50), title: "No space", workAlerts: preferences() }), /couldn't save the alert settings/);
  assert.equal(old.requests.some(r => r.method === "PUT"), false);
  assert.equal(old.store.listItems().length, 0);
  const current = browser(fixture, { storage, jar: { value: a.cookie } }); await current.store.init();
  await current.store.upsertItem({ id: uuid(51), title: "Cloud persists", workAlerts: preferences() });
  assert.deepEqual(JSON.parse(fixture.env.DB.raw.prepare("SELECT work_alerts FROM items WHERE id=?").get(uuid(51)).work_alerts), preferences());
});

test("a device-cache failure after task commit reports the saved identity so retry cannot duplicate the task", async () => {
  const fixture = app(), a = await fixture.account("alerts-partial@example.test"), storage = memoryStorage();
  let fail = true;
  const write = storage.setItem; storage.setItem = (key, value) => { if (fail && key.includes(":work-alerts:") && !key.endsWith(":check")) throw new Error("quota changed"); write(key, value); };
  const old = browser(fixture, { storage, jar: { value: a.cookie }, legacy: true }); await old.store.init();
  let partial;
  try { await old.store.upsertItem({ title: "Task survives", workAlerts: preferences() }); }
  catch (error) { partial = error; }
  assert.equal(partial.taskSaved, true); assert.match(partial.message, /^Task saved, but/);
  assert.match(partial.savedTask.id, /^[0-9a-f-]{36}$/);
  assert.equal(fixture.env.DB.raw.prepare("SELECT COUNT(*) AS n FROM items").get().n, 1);
  fail = false;
  await old.store.upsertItem(partial.savedTask);
  assert.equal(fixture.env.DB.raw.prepare("SELECT COUNT(*) AS n FROM items").get().n, 1);
  const reopened = browser(fixture, { storage, jar: { value: a.cookie }, legacy: true }); await reopened.store.init();
  assert.deepEqual(reopened.store.listItems()[0].workAlerts, preferences());
});

test("all saved task detail fields and work alert preferences roundtrip between independent signed-in clients", async () => {
  const fixture = app(), a = await fixture.account("all-task-details@example.test");
  const first = browser(fixture, { jar: { value: a.cookie } }), second = browser(fixture, { jar: { value: a.cookie } });
  await first.store.init(); await second.store.init();
  assert.equal(first.store.supportsTaskDetails, true); assert.equal(first.store.supportsSettingsAdoption, true);
  const prefs = preferences(); prefs.alarm.mode = "manual"; prefs.alarm.at = "2026-11-20T08:15";
  const id = uuid(60);
  await first.store.upsertItem({ id, title: "Shared", workAlerts: prefs, actualMinutes: 95, reminderChoice: "60", scheduledStart: "2026-11-20T09:00" });
  await second.store.refresh(); const received = second.store.listItems()[0];
  assert.deepEqual(received.workAlerts, prefs); assert.equal(received.actualMinutes, 95); assert.equal(received.reminderChoice, "60");
  assert.ok(Number.isSafeInteger(received.syncRevision)); assert.equal(Object.hasOwn(Store.taskToRow(received), "sync_revision"), false);
  await second.store.upsertItem({ id, title: "Edited on second", actualMinutes: 110, reminderChoice: "off" });
  await first.store.refresh(); const back = first.store.listItems()[0];
  assert.equal(back.actualMinutes, 110); assert.equal(back.reminderChoice, "off"); assert.deepEqual(back.workAlerts, prefs);
  await second.store.upsertItem({ id, title: "Only logged time changed", actualMinutes: 120 });
  await first.store.refresh(); assert.equal(first.store.listItems()[0].reminderChoice, "off", "an omitted detail preserves its canonical sibling");
  assert.equal(first.storage.data.has("duckplan-device-task-extras-v1"), false, "new saves do not write unscoped caches");
});

test("client task detail validation matches server bounds and preserves explicit clears versus omitted fields", () => {
  for (const actualMinutes of [null, 0, 10080]) for (const reminderChoice of ["default", "off", "15", "60", "1440"]) {
    const value = { version: 1, actualMinutes, reminderChoice };
    assert.deepEqual(Store.normalizeTaskDetails(value), cleanTaskDetails(value));
    assert.deepEqual(Store.rowToTask({ id: "task", task_details: JSON.stringify(value) }).taskDetails, value);
  }
  for (const value of [{ version: 1, actualMinutes: -1, reminderChoice: "off" }, { version: 1, actualMinutes: 10081, reminderChoice: "60" }, { version: 1, actualMinutes: 10, reminderChoice: "30" }, { version: 1, actualMinutes: "25", reminderChoice: "60" }, { version: 1, actualMinutes: null, reminderChoice: "off", extra: true }, " ".repeat(513), "null"]) {
    assert.throws(() => Store.normalizeTaskDetails(value)); assert.throws(() => cleanTaskDetails(value));
  }
  assert.equal(Object.hasOwn(Store.taskToRow({ title: "Older client" }), "task_details"), false);
  assert.equal(Store.taskToRow({ title: "Explicit clear", taskDetails: null }).task_details, null);
});

test("old-server detail fallback is owner scoped and automatically adopts both metadata fields after upgrade", async () => {
  const fixture = app(), a = await fixture.account("details-upgrade@example.test");
  const old = browser(fixture, { jar: { value: a.cookie }, legacy: true }); await old.store.init();
  await old.store.upsertItem({ id: uuid(61), title: "Pending metadata", workAlerts: preferences(), actualMinutes: 30, reminderChoice: "15" });
  assert.equal(old.store.listItems()[0].taskDetailsDeviceOnly, true);
  const fresh = browser(fixture, { jar: { value: a.cookie }, legacy: true }); await fresh.store.init();
  assert.equal(fresh.store.listItems()[0].actualMinutes, undefined);
  const upgraded = browser(fixture, { storage: old.storage, jar: { value: a.cookie } }); await upgraded.store.init();
  const task = upgraded.store.listItems()[0];
  assert.equal(task.actualMinutes, 30); assert.equal(task.reminderChoice, "15"); assert.equal(task.taskDetailsDeviceOnly, undefined); assert.equal(task.workAlertsDeviceOnly, undefined);
  const posts = upgraded.requests.filter(r => r.path.endsWith("/adopt-settings"));
  assert.equal(posts.length, 1); assert.deepEqual(posts[0].body.task_details, { version: 1, actualMinutes: 30, reminderChoice: "15" });
  assert.equal(upgraded.requests.some(r => r.method === "PUT"), false, "adoption must not rewrite task content");
  const independent = browser(fixture, { jar: { value: a.cookie } }); await independent.store.init();
  assert.equal(independent.store.listItems()[0].actualMinutes, 30); assert.deepEqual(independent.store.listItems()[0].workAlerts, preferences());
});

test("canonical cloud metadata wins over older device values and stale legacy caches cannot revive it", async () => {
  const fixture = app(), a = await fixture.account("details-canonical@example.test");
  const old = browser(fixture, { jar: { value: a.cookie }, legacy: true }); await old.store.init();
  await old.store.upsertItem({ id: uuid(62), title: "Same task", workAlerts: preferences(), actualMinutes: 12, reminderChoice: "60" });
  const cloud = browser(fixture, { jar: { value: a.cookie } }); await cloud.store.init();
  const canonical = preferences(); canonical.alarm.enabled = false;
  await cloud.store.upsertItem({ id: uuid(62), title: "New cloud title", workAlerts: canonical, actualMinutes: 70, reminderChoice: "off" });
  const reopened = browser(fixture, { storage: old.storage, jar: { value: a.cookie } }); await reopened.store.init();
  assert.equal(reopened.store.listItems()[0].title, "New cloud title"); assert.deepEqual(reopened.store.listItems()[0].workAlerts, canonical);
  assert.equal(reopened.store.listItems()[0].actualMinutes, 70); assert.equal(reopened.requests.some(r => r.path.endsWith("/adopt-settings")), false);
  await cloud.store.upsertItem({ id: uuid(62), title: "Cleared", workAlerts: null, taskDetails: null }); await reopened.store.refresh();
  assert.equal(reopened.store.listItems()[0].workAlerts, undefined); assert.equal(reopened.store.listItems()[0].actualMinutes, undefined);
});

test("legacy unscoped details are claimed only by the account whose loaded task ids match", async () => {
  const fixture = app(), a = await fixture.account("details-claim-a@example.test"), b = await fixture.account("details-claim-b@example.test"), id = uuid(63);
  await fixture.call(`/api/items/${id}`, { method: "PUT", cookie: a.cookie, body: { title: "Owned by A" } });
  const storage = memoryStorage(); storage.setItem("duckplan-device-task-extras-v1", JSON.stringify({ [id]: { actualMinutes: 25, reminderChoice: "1440" }, absent: { actualMinutes: 90, reminderChoice: "off" } }));
  const other = browser(fixture, { storage, jar: { value: b.cookie } }); await other.store.init();
  assert.equal(other.store.listItems().length, 0); assert.equal(other.requests.some(r => r.path.endsWith("/adopt-settings")), false);
  const owner = browser(fixture, { storage, jar: { value: a.cookie } }); await owner.store.init();
  assert.equal(owner.store.listItems()[0].actualMinutes, 25); assert.equal(owner.store.listItems()[0].reminderChoice, "1440");
  assert.deepEqual(JSON.parse(storage.getItem("duckplan-device-task-extras-v1:claims")), { [id]: `cloud:${a.user.id}` });
  assert.equal(JSON.parse(storage.getItem("duckplan-device-task-extras-v1")).absent.actualMinutes, 90, "unmatched legacy data remains intact");
});

test("failed automatic adoption retains device metadata and retries without duplicate tasks or a full PUT", async () => {
  const fixture = app(), a = await fixture.account("details-retry@example.test"), id = uuid(64);
  const old = browser(fixture, { jar: { value: a.cookie }, legacy: true }); await old.store.init();
  await old.store.upsertItem({ id, title: "Retry", workAlerts: preferences(), actualMinutes: 40, reminderChoice: "off" });
  let fail = true;
  const upgraded = browser(fixture, { storage: old.storage, jar: { value: a.cookie }, before: r => { if (fail && r.path.endsWith("/adopt-settings")) throw new Error("offline"); } });
  await upgraded.store.init(); assert.equal(upgraded.store.listItems()[0].workAlertsDeviceOnly, true); assert.equal(upgraded.store.listItems()[0].taskDetailsDeviceOnly, true);
  assert.match(upgraded.store.settingsSyncError, /reach DuckPlan/); fail = false; await upgraded.store.refresh();
  assert.equal(upgraded.store.listItems()[0].workAlertsDeviceOnly, undefined); assert.equal(upgraded.store.settingsSyncError, null);
  assert.equal(upgraded.requests.some(r => r.method === "PUT"), false); assert.equal((await fixture.call("/api/planner", { cookie: a.cookie })).data.items.length, 1);
});

test("a concurrent canonical edit wins an automatic adoption CAS without losing either task title or preference changes", async () => {
  const fixture = app(), a = await fixture.account("details-cas@example.test"), id = uuid(65);
  const old = browser(fixture, { jar: { value: a.cookie }, legacy: true }); await old.store.init();
  await old.store.upsertItem({ id, title: "Old", workAlerts: preferences(), actualMinutes: 5, reminderChoice: "15" });
  const canonical = preferences(); canonical.notification.enabled = false;
  const upgraded = browser(fixture, { storage: old.storage, jar: { value: a.cookie }, before: async r => {
    if (r.path.endsWith("/adopt-settings")) await fixture.call(`/api/items/${id}`, { method: "PUT", cookie: a.cookie, body: { title: "New from other device", work_alerts: canonical, task_details: { version: 1, actualMinutes: 80, reminderChoice: "60" } } });
  } });
  await upgraded.store.init(); const saved = upgraded.store.listItems()[0];
  assert.equal(saved.title, "New from other device"); assert.equal(saved.actualMinutes, 80); assert.deepEqual(saved.workAlerts, canonical);
  assert.equal(saved.workAlertsDeviceOnly, undefined); assert.equal(saved.taskDetailsDeviceOnly, undefined);
});

test("old-owner adoption responses cannot replace a newly signed-out planner", async () => {
  const fixture = app(), a = await fixture.account("details-owner-race@example.test"), id = uuid(66);
  const old = browser(fixture, { jar: { value: a.cookie }, legacy: true }); await old.store.init();
  await old.store.upsertItem({ id, title: "Private A", workAlerts: preferences() });
  let release;
  const upgraded = browser(fixture, { storage: old.storage, jar: { value: a.cookie }, after: r => r.path.endsWith("/adopt-settings") ? new Promise(resolve => { release = resolve; }) : Promise.resolve() });
  const pending = upgraded.store.init(); while (!release) await new Promise(resolve => setImmediate(resolve));
  await upgraded.store.signOut(); release(); await pending;
  assert.equal(upgraded.store.mode, "local"); assert.equal(upgraded.store.listItems().length, 0);
});

test("a local edit during pending adoption stays newer than its delayed canonical response", async () => {
  const fixture = app(), a = await fixture.account("details-local-race@example.test"), id = uuid(67);
  const old = browser(fixture, { jar: { value: a.cookie }, legacy: true }); await old.store.init();
  await old.store.upsertItem({ id, title: "Old", workAlerts: preferences(), actualMinutes: 10, reminderChoice: "15" });
  let release;
  const upgraded = browser(fixture, { storage: old.storage, jar: { value: a.cookie }, after: r => r.path.endsWith("/adopt-settings") ? new Promise(resolve => { release = resolve; }) : Promise.resolve() });
  const pending = upgraded.store.init(); while (!release) await new Promise(resolve => setImmediate(resolve));
  const newer = preferences(); newer.notification.enabled = false;
  await upgraded.store.upsertItem({ id, title: "Local newer", workAlerts: newer, actualMinutes: 90, reminderChoice: "off" });
  release(); await pending; await upgraded.store.refresh();
  const saved = upgraded.store.listItems()[0];
  assert.equal(saved.title, "Local newer"); assert.equal(saved.actualMinutes, 90); assert.deepEqual(saved.workAlerts, newer);
});

test("a deleted canonical adoption result removes the stale local task rather than resurrecting it", async () => {
  const fixture = app(), a = await fixture.account("details-delete-race@example.test"), id = uuid(68);
  const old = browser(fixture, { jar: { value: a.cookie }, legacy: true }); await old.store.init();
  await old.store.upsertItem({ id, title: "Delete me", workAlerts: preferences() });
  const upgraded = browser(fixture, { storage: old.storage, jar: { value: a.cookie }, after: async r => {
    if (!r.path.endsWith("/adopt-settings")) return;
    await fixture.call(`/api/items/${id}`, { method: "DELETE", cookie: a.cookie });
    const row = fixture.env.DB.raw.prepare("SELECT * FROM items WHERE id=?").get(id);
    return new Response(JSON.stringify({ item: row, adopted: false }), { status: 200, headers: { "Content-Type": "application/json" } });
  } });
  // The API can return a deleted authoritative row after its initial ownership
  // read loses a CAS race; the backend suite exercises that exact interleaving.
  await upgraded.store.init();
  assert.equal(upgraded.store.listItems().length, 0);
});

test("completed legacy tasks share cached manual alert history and logged details without scheduling an active alarm", async () => {
  const fixture = app(), a = await fixture.account("details-completed@example.test"), id = uuid(69);
  const old = browser(fixture, { jar: { value: a.cookie }, legacy: true }); await old.store.init();
  const prefs = preferences(); prefs.alarm.mode = "manual"; prefs.alarm.at = "2026-11-20T08:15";
  prefs.notification.mode = "manual"; prefs.notification.at = "2026-11-20T08:10";
  await old.store.upsertItem({ id, title: "Completed work", workAlerts: prefs, actualMinutes: 85, reminderChoice: "60" });
  await old.store.toggleComplete(id, true);
  const upgraded = browser(fixture, { storage: old.storage, jar: { value: a.cookie } }); await upgraded.store.init();
  const posts = upgraded.requests.filter(request => request.path.endsWith("/adopt-settings"));
  assert.equal(posts.length, 1); assert.deepEqual(posts[0].body.work_alerts, prefs);
  assert.deepEqual(posts[0].body.task_details, { version: 1, actualMinutes: 85, reminderChoice: "60" });
  const saved = upgraded.store.listItems()[0];
  assert.equal(saved.completed, true); assert.equal(saved.actualMinutes, 85); assert.equal(saved.taskDetailsDeviceOnly, undefined);
  assert.equal(saved.workAlertsDeviceOnly, undefined); assert.deepEqual(saved.workAlerts, prefs);
  const other = browser(fixture, { jar: { value: a.cookie } }); await other.store.init();
  assert.equal(other.store.listItems()[0].actualMinutes, 85); assert.equal(other.store.listItems()[0].reminderChoice, "60");
  assert.deepEqual(other.store.listItems()[0].workAlerts, prefs); assert.equal(other.store.listItems()[0].completed, true);
  const deliveries = [];
  const provider = channel => ({ native: true, available: true, canSave: () => true, get: () => undefined,
    async setContext() {}, async refresh() {}, async save(taskID, at) { deliveries.push({ channel, taskID, at }); } });
  const controller = Controller.create({ store: other.store, alarms: provider("alarm"), notifications: provider("notification"), timeZone: "America/Los_Angeles", now: () => Date.UTC(2026, 10, 15), timers: {} });
  await controller.reconcile({ refresh: true });
  assert.equal(deliveries.filter(delivery => delivery.at).length, 0, "completed metadata is history, never an active OS request");
  controller.destroy();
  const attempted = await upgraded.store.adoptItemSettings(id, { workAlerts: preferences() });
  assert.equal(attempted.adopted, false); assert.equal(upgraded.requests.filter(request => request.path.endsWith("/adopt-settings")).length, 1);
});
