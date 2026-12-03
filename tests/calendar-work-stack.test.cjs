const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const Model = require("../landing/planner-model.js");

const source = fs.readFileSync("landing/app.js", "utf8");
const layout = source.slice(source.indexOf("function workLaneCapacity("), source.indexOf("function renderTimeline("));
const safeText = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const context = vm.createContext({ Model, CALENDAR_COMPACT_BLOCK_HEIGHT: 56,
  classInfo: task => ({ color: task.color || "#538fc5", soft: "#e3edf7" }),
  safeText, safeAttribute: value => safeText(value).replaceAll('"', "&quot;"),
  formatTime: value => value, formatLongDate: value => value,
});
vm.runInContext(layout, context);

const work = (id, start = "2030-05-02T09:00", duration = 60, extra = {}) => ({
  id, title: id, scheduledStart: start, durationMinutes: duration, ...extra,
});

test("exact-slot work stays in independently selectable lanes when it fits", () => {
  const rows = [work("peer-b"), work("peer-a"), work("peer-c")];
  const events = context.layoutEvents(rows, { laneCapacity: 3 });
  assert.deepEqual(Array.from(events, event => event.task.id), ["peer-a", "peer-b", "peer-c"]);
  assert.ok(events.every(event => event.members.length === 1 && event.sideBySide));
  assert.ok(events.every(event => event.top === 558 && event.height === 62 && event.laneBreakpoint === 3));
  assert.ok(events.every((event, index) => !index || events[index - 1].left + events[index - 1].width <= event.left));
});

test("work overflow groups only identical start and end, leaving different intervals selectable", () => {
  const rows = [work("group-a"), work("group-b"), work("longer", "2030-05-02T09:00", 75),
    work("later", "2030-05-02T09:10", 50), work("separate", "2030-05-02T12:00")];
  const before = structuredClone(rows);
  const events = context.layoutEvents(rows, { laneCapacity: 3 });
  assert.equal(events.length, 4);
  const stacked = events.find(event => event.members.length === 2);
  assert.deepEqual(Array.from(stacked.members), rows.slice(0, 2));
  assert.equal(stacked.height, 62);
  assert.equal(stacked.overlapping, true);
  assert.equal(events.at(-1).overlapping, false);
  assert.deepEqual(rows, before);
});

test("dense exact-slot work is collapsed before lane allocation", () => {
  const rows = Array.from({ length: 10000 }, (_, index) => work(String(index)));
  const [stack, ...remaining] = context.layoutEvents(rows, { laneCapacity: 3 });
  assert.equal(stack.members.length, rows.length);
  assert.equal(stack.width, 100);
  assert.equal(remaining.length, 0);
});

test("capacity follows calendar width with a readable minimum and a scrollable week grid", () => {
  assert.equal(context.workLaneCapacity(294, 1), 2);
  assert.equal(context.workLaneCapacity(364, 1), 3);
  assert.equal(context.workLaneCapacity(740, 7), 1);
  assert.equal(context.workLaneCapacity(1300, 7), 2);
});

test("exact work slots include next-day endpoints and repeated occurrences", () => {
  const date = "2030-05-03", series = work("series", "2030-05-02T23:30", 60,
    { scheduledEnd: "2030-05-03T00:30", workRepeat: { frequency: "daily", interval: 1, count: 2 } });
  const occurrence = Model.workForDate(series, date);
  const sameSlot = work("ordinary", "2030-05-03T23:30", 60);
  const earlier = work("earlier", "2030-05-03T23:30", 20);
  assert.equal(Model.workSlotKey(occurrence), "2030-05-03T23:30/2030-05-04T00:30");
  assert.equal(Model.workSlotKey(occurrence), Model.workSlotKey(sameSlot));
  assert.notEqual(Model.workSlotKey(occurrence), Model.workSlotKey(earlier));
  assert.notEqual(Model.workSlotKey(occurrence), Model.workSlotKey(series));
  assert.equal(Model.workSlotKey(work("all-day", "2030-05-03T00:00", 1440, { workAllDay: true })), null);
});

test("a collapsed stack controls its adjacent inline panel without rendering task buttons", () => {
  const event = context.layoutEvents([work("ordinary"), work('with"quote')], { laneCapacity: 1 })[0];
  const markup = context.renderWorkStack(event, "2030-05-02");
  assert.equal((markup.match(/<button\b/g) || []).length, 1);
  assert.match(markup, /data-calendar-work-stack="2030-05-02T09:00\/2030-05-02T10:00"/);
  assert.match(markup, /data-work-stack-date="2030-05-02"/);
  assert.match(markup, /data-relationship-kind="work"/);
  assert.match(markup, /data-relationship-members="\[&quot;ordinary&quot;,&quot;with\\&quot;quote&quot;\]"/);
  assert.match(markup, /aria-label="Show 2 work sessions on 2030-05-02, 09:00–10:00"/);
  const panel = markup.match(/aria-expanded="false" aria-controls="([^"]+)"/);
  assert.ok(panel);
  assert.ok(markup.includes(`class="calendar-work-stack-disclosure" id="${panel[1]}" hidden`));
  assert.doesNotMatch(markup, /aria-haspopup|data-calendar-drag-task|data-select-task/);
});
