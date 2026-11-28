/* Work recurrences operate on floating civil dates, independent of time zone. */
(function workRepeatFactory(root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.DuckWorkRepeat = factory();
})(typeof self !== "undefined" ? self : globalThis, function buildWorkRepeat() {
  "use strict";

  const DAY_MS = 86400000;
  const MAX_INTERVAL = 99;
  const MAX_COUNT = 730;
  const FREQUENCIES = ["daily", "weekly", "monthly", "yearly"];
  const FIELDS = new Set(["frequency", "interval", "weekdays", "until", "count"]);

  function civilDate(value) {
    const match = typeof value === "string" && /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return null;
    const [, year, month, day] = match.map(Number);
    if (year < 1) return null;
    const date = new Date(0);
    date.setUTCFullYear(year, month - 1, day);
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
    return { year, month, day, weekday: date.getUTCDay(), ordinal: date.getTime() / DAY_MS };
  }

  function normalize(value, anchorDate) {
    if (value == null) return null;
    if (typeof value !== "object" || Array.isArray(value) ||
        Object.keys(value).some(key => !FIELDS.has(key)) || !FREQUENCIES.includes(value.frequency)) {
      throw new TypeError("Choose a valid work repeat frequency.");
    }
    const anchor = anchorDate == null ? null : civilDate(anchorDate);
    if (anchorDate != null && !anchor) throw new RangeError("Choose a valid first date for repeating work.");
    const interval = value.interval ?? 1;
    if (!Number.isInteger(interval) || interval < 1 || interval > MAX_INTERVAL) {
      throw new RangeError(`Choose a repeat interval from 1 to ${MAX_INTERVAL}.`);
    }
    const rule = { frequency: value.frequency, interval };
    if (value.weekdays != null) {
      if (value.frequency !== "weekly" || !Array.isArray(value.weekdays) || value.weekdays.length < 1 ||
          value.weekdays.length > 7 || [...value.weekdays].some(day => !Number.isInteger(day) || day < 0 || day > 6)) {
        throw new RangeError("Choose at least one valid day for weekly repeats.");
      }
      rule.weekdays = [...new Set(value.weekdays)].sort((a, b) => a - b);
    }
    if (value.until != null && value.count != null) throw new RangeError("Choose either an end date or a number of repeats.");
    if (value.until != null) {
      if (!civilDate(value.until) || (anchor && value.until < anchorDate)) {
        throw new RangeError("Choose a repeat end date on or after the first work date.");
      }
      rule.until = value.until;
    }
    if (value.count != null) {
      if (!Number.isInteger(value.count) || value.count < 1 || value.count > MAX_COUNT) {
        throw new RangeError(`Choose between 1 and ${MAX_COUNT} occurrences.`);
      }
      rule.count = value.count;
    }
    return rule;
  }

  function weekdayInWeek(day) {
    return (day + 6) % 7;
  }

  function weeklyRank(rule, anchor, candidate) {
    const days = rule.weekdays ?? [anchor.weekday];
    if (!days.includes(candidate.weekday)) return null;
    const first = weekdayInWeek(anchor.weekday), latest = weekdayInWeek(candidate.weekday);
    const week = (candidate.ordinal - anchor.ordinal + first - latest) / 7;
    if (week % rule.interval !== 0) return null;
    if (week === 0) {
      return 1 + days.filter(day => {
        const offset = weekdayInWeek(day);
        return offset > first && offset <= latest;
      }).length;
    }
    const firstWeek = days.filter(day => weekdayInWeek(day) > first).length;
    const lastWeek = days.filter(day => weekdayInWeek(day) <= latest).length;
    return 1 + firstWeek + (week / rule.interval - 1) * days.length + lastWeek;
  }

  function daysInMonth(year, month) {
    if (month === 2) return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
    return [4, 6, 9, 11].includes(month) ? 30 : 31;
  }

  function monthOrYearMatches(rule, anchor, candidate) {
    const annual = rule.frequency === "yearly";
    const anchorMonth = (anchor.year - 1) * 12 + anchor.month - 1;
    const monthDifference = (candidate.year - 1) * 12 + candidate.month - 1 - anchorMonth;
    const monthsPerStep = rule.interval * (annual ? 12 : 1);
    if (candidate.day !== anchor.day || monthDifference <= 0 || monthDifference % monthsPerStep !== 0) return false;
    if (rule.count == null) return true;
    const steps = monthDifference / monthsPerStep;
    if (steps < rule.count) return true;
    // Only end-by-count schedules need to count skipped civil dates. Stop
    // as soon as the count is reached, even if the candidate is far away.
    let rank = 1;
    for (let step = 1; step <= steps; step += 1) {
      const month = anchorMonth + monthsPerStep * step;
      if (anchor.day <= daysInMonth(Math.floor(month / 12) + 1, month % 12 + 1)) rank += 1;
      if (rank > rule.count) return false;
    }
    return true;
  }

  function matches(rule, anchorDate, candidateDate) {
    if (typeof candidateDate !== "string" || typeof anchorDate !== "string" ||
        candidateDate < anchorDate || (rule?.until && candidateDate > rule.until)) return false;
    if (anchorDate !== candidateDate && !FREQUENCIES.includes(rule?.frequency)) return false;
    const anchor = civilDate(anchorDate);
    if (!anchor) return false;
    if (anchorDate === candidateDate) return true;
    const candidate = civilDate(candidateDate);
    if (!candidate) return false;
    if (rule.frequency === "monthly" || rule.frequency === "yearly") {
      return monthOrYearMatches(rule, anchor, candidate);
    }
    const days = candidate.ordinal - anchor.ordinal;
    const rank = rule.frequency === "daily"
      ? days % rule.interval === 0 ? days / rule.interval + 1 : null
      : weeklyRank(rule, anchor, candidate);
    return rank !== null && (rule.count == null || rank <= rule.count);
  }

  return Object.freeze({ normalize, matches, MAX_INTERVAL, MAX_COUNT });
});
