const assert = require("node:assert/strict");
const test = require("node:test");
const Repeat = require("../landing/work-repeat.js");

test("repeat rules are canonical and validate mutually exclusive, bounded end conditions", () => {
  assert.equal(Repeat.normalize(null), null);
  assert.deepEqual(Repeat.normalize({ frequency: "daily" }), { frequency: "daily", interval: 1 });
  assert.deepEqual(Repeat.normalize({ frequency: "weekly", weekdays: [5, 0, 5], count: 4 }, "2026-11-27"),
    { frequency: "weekly", interval: 1, weekdays: [0, 5], count: 4 });
  for (const rule of [
    { frequency: "secondly" },
    { frequency: "daily", interval: 100 },
    { frequency: "daily", weekdays: [1] },
    { frequency: "weekly", weekdays: [] },
    { frequency: "weekly", weekdays: ["1"] },
    { frequency: "daily", count: Repeat.MAX_COUNT + 1 },
    { frequency: "daily", until: "2026-11-27", count: 1 },
    { frequency: "daily", until: "2027-02-29" },
    { frequency: "daily", until: "2026-11-26" },
    { frequency: "daily", arbitrary: true },
  ]) {
    assert.throws(() => Repeat.normalize(rule, "2026-11-27"));
  }
});

test("no repeat, anchor and civil-day arithmetic across clock shifts and inclusive ends", () => {
  assert.equal(Repeat.matches(null, "2026-03-07", "2026-03-07"), true);
  assert.equal(Repeat.matches(null, "2026-03-07", "2026-03-09"), false);
  const rule = Repeat.normalize({ frequency: "daily", interval: 2, until: "2026-03-11" }, "2026-03-07");
  for (const day of [7, 9, 11]) assert.equal(Repeat.matches(rule, "2026-03-07", `2026-03-${String(day).padStart(2, "0")}`), true);
  for (const day of [6, 8, 13]) assert.equal(Repeat.matches(rule, "2026-03-07", `2026-03-${String(day).padStart(2, "0")}`), false);
  assert.equal(Repeat.matches(Repeat.normalize({ frequency: "daily", count: 3 }), "0001-01-01", "9999-12-31"), false);
  assert.equal(Repeat.matches(rule, "2026-03-07", "2026-03-0X"), false);
});

test("weekly rules count the first occurrence and skip intervening weeks", () => {
  const anchor = "2026-11-27"; // Friday
  const rule = Repeat.normalize({ frequency: "weekly", interval: 2, weekdays: [1, 3, 0], count: 4 }, anchor);
  for (const date of [anchor, "2026-11-29", "2026-12-07", "2026-12-09"]) assert.equal(Repeat.matches(rule, anchor, date), true, date);
  for (const date of ["2026-11-25", "2026-11-30", "2026-12-02", "2026-12-11", "2026-12-13"]) {
    assert.equal(Repeat.matches(rule, anchor, date), false, date);
  }
  const byAnchor = Repeat.normalize({ frequency: "weekly" });
  assert.equal(Repeat.matches(byAnchor, anchor, "2026-12-04"), true);
  assert.equal(Repeat.matches(byAnchor, anchor, "2026-12-03"), false);
});

test("monthly and yearly rules skip missing dates and count only real occurrences", () => {
  const month = Repeat.normalize({ frequency: "monthly", count: 3 });
  for (const date of ["2027-01-31", "2027-03-31", "2027-05-31"]) assert.equal(Repeat.matches(month, "2027-01-31", date), true, date);
  for (const date of ["2027-02-28", "2027-02-31", "2027-04-30", "2027-07-31"]) assert.equal(Repeat.matches(month, "2027-01-31", date), false, date);
  const year = Repeat.normalize({ frequency: "yearly", count: 2 });
  assert.equal(Repeat.matches(year, "2096-02-29", "2100-02-28"), false);
  assert.equal(Repeat.matches(year, "2096-02-29", "2104-02-29"), true);
  assert.equal(Repeat.matches(year, "2096-02-29", "2108-02-29"), false);
});
