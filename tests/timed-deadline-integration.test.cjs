const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const Model = require("../landing/planner-model.js");
const Presentation = require("../landing/calendar-date-presentation.js");

const source = fs.readFileSync("landing/app.js", "utf8");
const functions = ["workLaneCapacity", "layoutEvents", "renderWorkStack", "renderTimeline", "relevantCalendarMinutes"]
  .map(name => source.match(new RegExp(`^function ${name}\\(.*\\) \\{[\\s\\S]*?^\\}`, "m"))?.[0]);
assert.ok(functions.every(Boolean), "Use the real timeline rendering and initial-scroll functions");
const compactBlockHeight = source.match(/^const CALENDAR_COMPACT_BLOCK_HEIGHT = \d+;/m)?.[0];
assert.ok(compactBlockHeight, "Use the real compact block threshold");
const date = "2030-05-02";
const escape = value => String(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
const task = (id, values = {}) => ({ id, title: `Task ${id}`, dueDate: date, dueTime: null,
  scheduledStart: null, durationMinutes: 45, completed: false, ...values });

test("the timed deadline list is mounted with the timetable across layouts", () => {
  const html = fs.readFileSync("landing/index.html", "utf8");
  assert.match(html, /class="calendar-deadline-schedule"[^>]*>\s*<div id="planner-calendar"[^>]*><\/div>\s*<div class="calendar-deadline-tray"[^>]*>\s*<section class="calendar-deadline-disclosure" id="calendar-deadline-disclosure"/);
  assert.equal((html.match(/id="calendar-deadline-disclosure"/g) || []).length, 1);
});

function fixture(tasks) {
  const classInfo = () => ({ name: "Calculus", color: "#538fc5", soft: "#e3eef7" });
  const calendarDates = Presentation.create({ model: Model, classInfo, formatTime: value => value });
  const context = vm.createContext({ tasks, Model, calendarDates, classInfo,
    CALENDAR_START_HOUR: 0, CALENDAR_END_HOUR: 24, selectedDate: date, selectedTaskId: null,
    expandedDeadlineDates: new Set(), calendarFocusSlot: { date, time: "09:00" },
    nowKey: () => "2030-05-01", dateObject: value => new Date(`${value}T12:00`),
    formatLongDate: value => value, formatShortDate: value => value, formatTime: value => value,
    safeText: escape, safeAttribute: escape,
    taskScheduleText: () => "Scheduled work", Date, Intl,
  });
  vm.runInContext([compactBlockHeight, ...functions].join("\n"), context);
  return { render: width => context.renderTimeline([date], width), relevant: () => context.relevantCalendarMinutes([date]), layout: () => context.layoutEvents(tasks) };
}

test("explicit deadlines and date-only defaults appear at their effective time and in the header Due list", () => {
  const tasks = [task("due", { dueTime: "17:00", scheduledStart: `${date}T15:00`, durationMinutes: 60 }), task("date-only")];
  const before = structuredClone(tasks), f = fixture(tasks), html = f.render();
  assert.doesNotMatch(html, /timeline-deadline-label|timeline-deadlines|calendar-date-only-deadlines|data-toggle-deadline-row/);
  assert.match(html, /data-day-list="due"[^>]*data-summary-date="2030-05-02"[^>]*aria-label="Show 2 deadlines/);
  const grid = html.slice(html.indexOf('<div class="timeline-columns">'));
  assert.match(grid, /data-calendar-kind="work" data-calendar-drag-task="due"/);
  assert.match(grid, /class="timed-deadline-marker[^\"]*"[^>]*data-select-task="due"[^>]*data-calendar-kind="deadline"/);
  assert.match(grid, /data-deadline-minute="1020"/);
  assert.match(grid, /data-select-task="date-only"/);
  assert.match(grid, /data-deadline-minute="1439"/);
  assert.deepEqual(tasks, before, "Rendering never changes task identity, dates or duration");
});

test("a timed-only day removes the empty top strip and initially scrolls to its real due time", () => {
  const f = fixture([task("night", { dueTime: "23:59" })]);
  assert.doesNotMatch(f.render(), /timeline-deadline-label|timeline-deadlines/);
  assert.equal(f.relevant(), 1439);
  assert.equal(fixture([task("date-only")]).relevant(), 1439, "A date-only deadline uses the planner's end-of-day time");
});

test("all-day work appears in a separate header band and does not scroll to midnight", () => {
  const allDay = task("long", { scheduledStart: `${date}T00:00`, workAllDay: true, dueDate: null });
  const f = fixture([allDay]), html = f.render(), hourly = html.indexOf('aria-label="Hourly schedule"');
  assert.match(html.slice(0, hourly), /class="calendar-all-day-event"[^>]+data-select-task="long"[^>]+All day/);
  assert.doesNotMatch(html.slice(hourly), /data-select-task="long"/);
  assert.equal(f.relevant(), 540);
  const timed = fixture([{ ...allDay, workAllDay: false }]);
  assert.doesNotMatch(timed.render(), /class="calendar-all-day-event"/);
  assert.match(timed.render(), /data-calendar-drag-task="long"/);
  assert.equal(timed.relevant(), 0);
});

test("a recurring work occurrence reuses its task and time without a duplicate deadline or drag handle", () => {
  const series = task("series", {
    scheduledStart: "2030-05-01T16:30", dueDate: "2030-05-01", dueTime: "17:00",
    workRepeat: { frequency: "daily", interval: 1 },
  });
  const f = fixture([series]), html = f.render();
  assert.match(html, /data-edit-task="series" data-calendar-kind="work" data-work-occurrence-date="2030-05-02"/);
  assert.doesNotMatch(html, /data-calendar-kind="deadline"|data-calendar-drag-task="series"/);
  assert.match(html, /16:30/);
  assert.equal(f.relevant(), 990);
  assert.equal(series.scheduledStart, "2030-05-01T16:30");
  assert.doesNotMatch(fixture([{ ...series, completed: true }]).render(), /data-edit-task="series"/);
});

test("deadline labels overlay full-width work without changing either time", () => {
  const settings = { version: 1, alarm: { enabled: false } };
  const tasks = [task("work", { scheduledStart: `${date}T16:30`, durationMinutes: 90, dueTime: "17:00", workAlerts: settings }),
    task("near", { dueTime: "17:05" }), task("separate", { scheduledStart: `${date}T11:00`, dueDate: null })];
  const before = structuredClone(tasks), html = fixture(tasks).render();
  assert.match(html, /data-calendar-drag-task="work"[^>]*width:100%/);
  assert.match(html, /data-calendar-drag-task="separate"[^>]*width:100%/);
  assert.match(html, /data-overlaps-work="true"/);
  assert.match(html, /data-timed-deadline-group="2030-05-02-1020"/);
  assert.match(html, /data-deadline-minute="1020"/);
  assert.match(html, /data-deadline-minute="1025"/);
  assert.deepEqual(tasks, before);
});

test("work-block deadline hints show the same effective time as the schedule", () => {
  const work = task("work", { scheduledStart: `${date}T16:30`, durationMinutes: 90 });
  assert.match(fixture([work]).render(), /data-counterpart-hint="⚑ Due 2030-05-02 · 23:59"/);
});

test("close work headings use independent lanes even when a deadline overlaps them", () => {
  const tasks = [task("short", { scheduledStart: `${date}T16:00`, durationMinutes: 30, dueDate: null }),
    task("long", { scheduledStart: `${date}T16:00`, durationMinutes: 120, dueDate: null }), task("due", { dueTime: "17:00" })];
  const html = fixture(tasks).render();
  assert.match(html, /data-calendar-drag-task="long"[^>]*data-work-lane="true"[^>]*left:0%;width:50%/);
  assert.match(html, /data-calendar-drag-task="short"[^>]*left:50%;width:50%/);
});

test("exact-slot work renders separate task buttons when readable and one inline trigger when dense", () => {
  const start = `${date}T09:00`;
  const tasks = ["a", "b", "c"].map(id => task(id, { scheduledStart: start, durationMinutes: 60, dueDate: null }));
  const f = fixture(tasks);
  const wide = f.render(380), narrow = f.render(295);
  assert.match(wide, /data-work-lane-breakpoints="3" data-work-lane-capacity="3"/);
  assert.equal((wide.match(/data-work-slot=/g) || []).length, tasks.length);
  assert.doesNotMatch(wide, /data-calendar-work-stack=/);
  assert.match(narrow, /data-work-lane-breakpoints="3" data-work-lane-capacity="2"/);
  assert.match(narrow, /data-calendar-work-stack="2030-05-02T09:00\/2030-05-02T10:00"[^>]*aria-expanded="false"/);
  assert.doesNotMatch(narrow, /data-calendar-drag-task=/);
});

test("separated overlapping headings keep full width with a five percent inset", () => {
  const tasks = [task("earlier", { scheduledStart: `${date}T14:00`, durationMinutes: 135 }),
    task("later", { scheduledStart: `${date}T14:45`, durationMinutes: 90 })];
  const before = structuredClone(tasks), layout = fixture(tasks).layout();
  assert.deepEqual(Array.from(layout, e => [e.task.id, e.left, e.width]), [["earlier", 0, 100], ["later", 5, 95]]);
  assert.deepEqual(tasks, before);
});

test("one connected conflict group shares its peak columns, including earlier cards", () => {
  const tasks = [task("long", { scheduledStart: `${date}T09:00`, durationMinutes: 180 }),
    task("first", { scheduledStart: `${date}T09:00`, durationMinutes: 45 }),
    task("second", { scheduledStart: `${date}T09:30`, durationMinutes: 90 }),
    task("separate", { scheduledStart: `${date}T14:00`, durationMinutes: 60 })];
  const layout = fixture(tasks).layout();
  assert.ok(layout.slice(0, 3).every(e => e.lanes === 3));
  assert.deepEqual(Array.from(layout, e => e.left), [0, 100 / 3, 200 / 3, 0]);
  assert.equal(layout[3].width, 100);
  assert.equal(layout[3].overlapping, false);
});

test("adjacent sessions separate cleanly, while minimum-height short cards avoid hidden headings", () => {
  let layout = fixture([task("a", { scheduledStart: `${date}T09:00`, durationMinutes: 60 }), task("b", { scheduledStart: `${date}T10:00`, durationMinutes: 60 })]).layout();
  assert.ok(layout.every(e => e.left === 0 && e.width === 100 && !e.overlapping));
  layout = fixture([task("a", { scheduledStart: `${date}T09:00`, durationMinutes: 10 }), task("b", { scheduledStart: `${date}T09:10`, durationMinutes: 10 })]).layout();
  assert.equal(layout[0].height, 30);
  assert.deepEqual(Array.from(layout, e => e.left), [0, 50]);
});

test("reused lanes and input reordering keep deterministic bounded overlap geometry", () => {
  const tasks = [task("long", { scheduledStart: `${date}T09:00`, durationMinutes: 180 }),
    task("early", { scheduledStart: `${date}T09:00`, durationMinutes: 45 }),
    task("reuse", { scheduledStart: `${date}T10:00`, durationMinutes: 45 })];
  const layout = fixture(tasks).layout(), reverse = fixture([...tasks].reverse()).layout();
  const values = list => Array.from(list, e => [e.task.id, e.left, e.width, e.stack]);
  assert.deepEqual(values(layout), values(reverse));
  assert.equal(layout[1].lane, layout[2].lane);
  assert.ok(layout.every(e => e.left >= 0 && e.width > 0 && e.left + e.width <= 100));
});

test("a long chain caps the inset and resets full width after the conflict ends", () => {
  const tasks = Array.from({ length: 14 }, (_, i) => task(`chain-${i}`, { scheduledStart: `${date}T${String(1 + Math.floor(i * 45 / 60)).padStart(2, "0")}:${String(i * 45 % 60).padStart(2, "0")}`, durationMinutes: 60 }));
  tasks.push(task("separate", { scheduledStart: `${date}T20:00`, durationMinutes: 45 }));
  const layout = fixture(tasks).layout();
  assert.ok(layout.slice(0, -1).every(e => e.left <= 40 && e.width >= 60));
  assert.equal(layout.at(-1).left, 0);
  assert.equal(layout.at(-1).width, 100);
});

test("deadline diamonds are descendants of their own accessible button", () => {
  const html = fixture([
    task("first", { dueTime: "17:00" }),
    task("nearby", { dueTime: "17:45" }),
    task("later", { dueTime: "17:50" }),
  ]).render();
  const group = html.match(/<button type="button" class="timed-deadline-group-trigger"[^>]*>([\s\S]*?)<\/button>/);
  const single = html.match(/<button type="button" class="timed-deadline-marker[^"]*"[^>]*>([\s\S]*?)<\/button>/);
  assert.ok(group && single);
  assert.deepEqual([...group[1].matchAll(/data-deadline-minute="(\d+)"/g)].map(match => match[1]), ["1020", "1065"]);
  assert.match(single[1], /data-deadline-minute="1070"/);
  assert.doesNotMatch(group[1] + single[1], /<button|tabindex=/);
});
