(function calendarDatePresentationFactory(root, factory) {
  const model = typeof module === "object" && module.exports ? require("./planner-model.js") : root?.DuckPlannerModel;
  const api = factory(model);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.DuckCalendarDatePresentation = api;
})(typeof window !== "undefined" ? window : globalThis, function buildCalendarDatePresentation(defaultModel) {
  "use strict";

  const TIMED_DEADLINE_PIN_RADIUS = 10;
  const DEADLINE_CARD_MIN_WIDTH = 44;
  const DEADLINE_CARD_GAP = 4;
  const escape = value => String(value ?? "").replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  const flag = '<svg class="calendar-kind-icon" aria-hidden="true" viewBox="0 0 16 16" fill="none"><path d="M3 14V2m0 0c3-2 6 2 10 0v7c-4 2-7-2-10 0" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const workIcon = (className = "calendar-kind-icon") => `<svg class="${escape(className)}" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="3"/><path d="m8 12 3 3 5-6"/></svg>`;
  const workMark = workIcon();
  const schoolMark = '<svg class="calendar-kind-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6.5C9.7 4.8 6.5 4.6 3 6v13c3.5-1.4 6.7-1.2 9 .5 2.3-1.7 5.5-1.9 9-.5V6c-3.5-1.4-6.7-1.2-9 .5v13"/></svg>';
  const countText = (count, singular, plural = `${singular}s`) => `${count} ${count === 1 ? singular : plural}`;

  const classAccentPalette = ["#427eb7", "#387e61", "#7762ae", "#2f808c", "#a47724", "#5e7843"];

  function safeClassAccent(value) {
    if (!/^#[a-f\d]{6}$/i.test(value || "")) return null;
    const [red, green, blue] = value.slice(1).match(/../g).map(channel => parseInt(channel, 16));
    const spread = Math.max(red, green, blue) - Math.min(red, green, blue);
    if (spread && red === Math.max(red, green, blue)) {
      const hue = 60 * (green - blue) / spread;
      if (hue >= -30 && hue <= 20) return null;
    }
    return value;
  }

  function classAccent(name, value) {
    const color = safeClassAccent(value);
    if (color) return color;
    const index = Array.from(String(name || "").trim().toLowerCase()).reduce((hash, char) => (Math.imul(hash, 31) + char.codePointAt(0)) >>> 0, 0);
    return classAccentPalette[index % classAccentPalette.length];
  }

  function create({ model = defaultModel, classInfo = () => ({}), classForSchoolMeeting = () => null, safeText = escape, formatTime = value => value, formatLongDate = value => value,
    nowKey = () => model.todayKey(), selectedTaskId = () => null, now = () => new Date() } = {}) {
    const deadlineCardFits = new WeakMap();
    const currentSelection = () => typeof selectedTaskId === "function" ? selectedTaskId() : selectedTaskId;
    const className = task => classInfo(task)?.name || "No class";
    const classCaption = task => `<span class="calendar-entry-class">${safeText(className(task))}</span>`;
    const colors = task => {
      const info = classInfo(task) || {};
      const color = info.id ? classAccent(info.name, info.color) : safeClassAccent(info.color) || "#8f8a7d";
      const soft = /^#[a-f\d]{6}$/i.test(info.soft || "") ? info.soft : "#efede7";
      return `--course-color:${color};--course-soft:${soft}`;
    };
    const workClassStripe = (task, info = classInfo(task)) =>
      !task.completed && info?.id ? classAccent(info.name, info.color) : null;
    const timing = task => task.completed ? { overdue: false, plannedAfterDeadline: false } : typeof model.taskTiming === "function" ? model.taskTiming(task, now())
      : { overdue: Boolean(!task.completed && model.activeDeadlineDate(task) && model.activeDeadlineDate(task) < nowKey()), plannedAfterDeadline: false };
    const visibleTasks = (tasks, includeCompleted = false) => (Array.isArray(tasks) ? tasks : []).filter(task => task && (includeCompleted || !task.completed) && !task.deleted && !task.deleted_at);
    const validTime = value => typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
    const deadlineClock = task => model.deadlineAt(task)?.slice(11);
    const dueTime = task => {
      const time = deadlineClock(task);
      return time ? formatTime(time) : "Time unavailable";
    };
    const workTime = task => {
      const start = model.scheduledParts(task);
      if (!start) return "Not scheduled";
      if (model.isAllDayWork(task)) return "All day";
      const endAt = model.scheduledEndAt?.(task);
      const end = endAt ? endAt.slice(11, 16) : model.scheduledEnd(task);
      return `${formatTime(start.time)}–${formatTime(end)}${endAt && endAt.slice(0, 10) > start.date ? " next day" : ""}`;
    };
    const sortedDeadlines = (tasks, date, includeCompleted = false) => visibleTasks(tasks, includeCompleted).filter(task => model.activeDeadlineDate(task) === date)
      .sort((a, b) => Number(Boolean(a.completed)) - Number(Boolean(b.completed)) || (a.dueTime || "23:59").localeCompare(b.dueTime || "23:59") || String(a.title).localeCompare(String(b.title)) || String(a.id).localeCompare(String(b.id)));
    const sortedWork = (tasks, date, includeCompleted = false) => visibleTasks(tasks, includeCompleted)
      .map(task => model.workForDate(task, date)).filter(Boolean)
      .sort((a, b) => Number(Boolean(a.completed)) - Number(Boolean(b.completed)) || model.scheduledParts(a).minutes - model.scheduledParts(b).minutes || String(a.title).localeCompare(String(b.title)) || String(a.id).localeCompare(String(b.id)));
    const taskAttributes = (task, kind, date) => `data-select-task="${escape(task.id)}" data-edit-task="${escape(task.id)}" data-calendar-kind="${kind}"${kind === "work" && workClassStripe(task) ? " data-work-class" : ""}${kind === "work" && task.workRepeat ? ` data-work-occurrence-date="${escape(date)}"` : ""}`;
    function schoolMeetingsForDate(events, date) {
      const midnight = `${date}T00:00`;
      return events.filter(event => event.start.slice(0, 10) <= date && midnight < event.end)
        .sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
    }
    function schoolEntry(event, mode, bounds) {
      const subject = event.title.trim().replace(/\s+-\s+\d+.*$/, "").toLowerCase();
      const stripe = event.kind ? "#4a79a5" : classAccent(subject, classForSchoolMeeting(subject)?.color);
      const startDay = event.start.slice(0, 10), endDay = event.end.slice(0, 10);
      const start = formatTime(event.start.slice(11)), end = formatTime(event.end.slice(11));
      const time = event.allDay ? "All day" : startDay === endDay ? `${start}–${end}` : `${formatLongDate(startDay)}, ${start} – ${formatLongDate(endDay)}, ${end}`;
      const location = event.location ? ` · ${event.location}` : "";
      const caption = mode === "timeline" && startDay === endDay
        ? `<span class="school-time-range"><span class="school-event-time">${safeText(start)}–</span><wbr><span class="school-event-time">${safeText(end)}</span></span>
           <span class="school-time-compact"><span>${safeText(event.start.slice(11))}</span><span>${safeText(event.end.slice(11))}</span></span>${location ? `<wbr><span class="school-event-location">${safeText(location)}</span>` : ""}`
        : safeText(time + location);
      const label = `${event.kind === "break" ? "School break" : event.kind === "external" ? "Calendar event" : "Class"}: ${event.title}. ${time}${startDay === endDay ? ` on ${formatLongDate(startDay)}` : ""}${event.location ? `. ${event.location}` : ""}`;
      const shape = mode === "timeline" ? "school-event-block" : mode === "month" ? "month-entry" : "calendar-agenda-item";
      const position = bounds ? `;--work-lane-width:${bounds.width}%;top:${bounds.top}px;height:${bounds.height}px;left:${bounds.left}%;width:${bounds.width}%` : "";
      const layout = `${bounds ? ` data-work-lane="${bounds.sideBySide}"` : ""} style="--school-stripe:${stripe}${position}"`;
      return `<article class="${shape} school-calendar-entry" data-school-event-id="${escape(event.id)}" tabindex="0" aria-label="${escape(label)}" title="${escape(label)}"${layout}>${schoolMark}<span><strong>${safeText(event.title)}</strong><small>${caption}</small></span></article>`;
    }
    function accessibleLabel(task, kind, date) {
      const status = timing(task);
      const label = kind === "deadline" ? `Deadline: ${task.title}. ${dueTime(task)} on ${formatLongDate(date)}.${status.overdue ? " Overdue." : ""}`
        : `${task.workRepeat ? "Repeating work session" : "Work session"}: ${task.title}. ${workTime(task)} on ${formatLongDate(date)}.${status.plannedAfterDeadline ? " Work ends after the deadline." : ""}`;
      return `${task.completed ? "Completed. " : ""}${label} ${className(task)}.`;
    }
    function deadlineChip(task, date) {
      const status = timing(task);
      return `<button type="button" class="deadline-chip calendar-deadline-marker${status.overdue ? " is-overdue" : ""}${task.id === currentSelection() ? " selected" : ""}" style="${colors(task)}" ${taskAttributes(task, "deadline")} aria-label="${escape(accessibleLabel(task, "deadline", date))}">${flag}<span class="deadline-title">${safeText(task.title)}</span><small class="deadline-time">${safeText(dueTime(task))}</small>${status.overdue ? '<span class="sr-only">Overdue</span>' : ""}</button>`;
    }
    function daySummary(tasks, date, { interactive = true, practiceIds } = {}) {
      const { workCount, dueCount } = model.daySummary(tasks, date);
      const deadlines = dueCount ? sortedDeadlines(tasks, date) : [];
      const practiceDueIds = practiceIds?.size ? deadlines.filter(task => practiceIds.has(task.id)).map(task => task.id) : [];
      const onlyDeadline = deadlines.length === 1 && deadlines[0];
      const dueDragTaskId = interactive && onlyDeadline && !onlyDeadline.workRepeat ? String(onlyDeadline.id ?? "") : "";
      const count = value => value > 99 ? "99+" : String(value);
      const dense = workCount > 0 && dueCount > 0 && Math.max(workCount, dueCount) >= 10;
      const item = (kind, value, icon, word) => {
        if (!value) return "";
        const tag = interactive ? "button" : "span";
        const control = interactive ? ` type="button" data-day-list="${kind}" data-summary-date="${escape(date)}" aria-haspopup="dialog" aria-expanded="false" aria-label="${escape(`Show ${countText(value, kind === "work" ? "work session" : "deadline")} for ${formatLongDate(date)}`)}"` : "";
        const drag = kind === "due" && dueDragTaskId ? ` data-due-pointer-drag data-drag-task="${escape(dueDragTaskId)}" data-calendar-kind="deadline" aria-describedby="task-scheduling-instructions"` : "";
        const members = kind === "due" ? deadlines.filter(task => !deadlineClock(task)).map(task => String(task.id)) : [];
        const relationship = members.length ? ` data-relationship-kind="deadline" data-relationship-members="${escape(JSON.stringify(members))}"` : "";
        const practice = interactive && kind === "due" && practiceDueIds.length ? ` data-tutorial-practice-due="${escape(JSON.stringify(practiceDueIds))}"` : "";
        return `<${tag}${control}${drag}${relationship}${practice} data-day-${kind === "work" ? "work" : "due"}-count>${icon}<span data-day-count-value>${count(value)}</span><span class="calendar-count-label">${word}</span></${tag}>`;
      };
      return { workCount, dueCount, dueDragTaskId, practiceDueIds,
        label: `${formatLongDate(date)}. ${countText(workCount, "scheduled assignment")}, ${countText(dueCount, "deadline")}.`,
        markup: `<span class="calendar-day-counts${interactive ? " is-interactive" : ""}${dense ? " is-dense" : ""}${Boolean(workCount) !== Boolean(dueCount) ? " is-single" : ""}"${interactive ? "" : ' aria-hidden="true"'}>${item("work", workCount, workMark, "work")}${item("due", dueCount, flag, "due")}</span>` };
    }
    function deadlineChips(tasks, date, { expanded = false, limit = 3, dateOnly = false } = {}) {
      const deadlines = sortedDeadlines(tasks, date).filter(task => !dateOnly || !validTime(task.dueTime));
      if (!deadlines.length) return "";
      const visibleLimit = Number.isInteger(limit) && limit > 0 ? limit : 3;
      const visible = expanded ? deadlines : deadlines.slice(0, visibleLimit);
      const remaining = deadlines.length - visible.length;
      const overflow = deadlines.length > visibleLimit ? `<button type="button" class="deadline-overflow" data-deadline-overflow="${escape(date)}" aria-expanded="${expanded ? "true" : "false"}" aria-label="${escape(expanded ? `Show fewer deadlines for ${formatLongDate(date)}` : `Show ${remaining} more deadline${remaining === 1 ? "" : "s"} for ${formatLongDate(date)}`)}">${expanded ? "Show fewer" : `+${remaining} more`}</button>` : "";
      return `<div class="deadline-chip-list" data-deadline-expanded="${expanded ? "true" : "false"}">${visible.map(task => deadlineChip(task, date)).join("")}</div>${overflow}`;
    }
    function deadlineRow(tasks, dates, { expanded = false, expandedDates = new Set() } = {}) {
      const counts = dates.map(date => sortedDeadlines(tasks, date).filter(task => !validTime(task.dueTime)).length);
      const total = counts.reduce((sum, count) => sum + count, 0);
      if (!total) return "";
      const controls = 'aria-controls="calendar-date-only-deadlines"';
      const toggle = `<button type="button" class="deadline-row-toggle" data-toggle-deadline-row aria-expanded="${expanded}" ${controls} aria-label="${expanded ? "Collapse" : "Expand"} ${countText(total, "date-only deadline")}"><span>Due</span><svg viewBox="0 0 12 12" width="12" height="12" fill="none" aria-hidden="true"><path d="m3 4.5 3 3 3-3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
      const cells = dates.map((date, index) => {
        const count = counts[index];
        const summary = count ? `<button type="button" class="deadline-day-summary" data-toggle-deadline-row aria-expanded="false" ${controls} aria-label="${escape(`Show ${countText(count, "date-only deadline")} for ${formatLongDate(date)}`)}">${flag}<span>${count > 99 ? "99+" : count} due</span></button>` : "";
        const content = expanded ? deadlineChips(tasks, date, { expanded: expandedDates.has(date), dateOnly: true }) : summary;
        return `<div class="deadline-cell" data-deadline-date="${escape(date)}">${content}</div>`;
      }).join("");
      return `<div class="timeline-deadline-label" data-deadline-row-expanded="${expanded}">${toggle}</div><div class="timeline-deadlines" id="calendar-date-only-deadlines" data-deadline-row-expanded="${expanded}">${cells}</div>`;
    }
    function allDayRow(tasks, dates, linkedEvents = []) {
      const buckets = new Map(dates.map(date => [date, []]));
      for (const task of visibleTasks(tasks)) {
        if (!model.isAllDayWork(task)) continue;
        for (const [date, items] of buckets) {
          const work = model.workForDate(task, date);
          if (work) items.push(work);
        }
      }
      if (!linkedEvents.length && ![...buckets.values()].some(items => items.length)) return "";
      const cells = [...buckets].map(([date, items]) => {
        const task = items[0];
        const single = task && items.length === 1;
        const content = !task ? "" : single
          ? `<button type="button" class="calendar-all-day-event${task.id === currentSelection() ? " selected" : ""}" style="${colors(task)}" ${taskAttributes(task, "work", date)} aria-label="${escape(accessibleLabel(task, "work", date))}"><span>${safeText(task.title)}${classCaption(task)}</span></button>`
          : `<button type="button" class="calendar-all-day-event calendar-all-day-group" data-day-list="work" data-summary-date="${escape(date)}" aria-haspopup="dialog" aria-expanded="false" aria-label="${escape(`Show work for ${formatLongDate(date)}, including ${countText(items.length, "all-day task")}`)}"><span>${items.length > 99 ? "99+" : items.length} all day</span></button>`;
        const grouped = !single && task ? content.replace('data-day-list="work"', `data-day-list="work" data-relationship-kind="work" data-relationship-members="${escape(JSON.stringify(items.map(item => String(item.id))))}"`) : content;
        const imports = schoolMeetingsForDate(linkedEvents, date).map(event => `<div class="calendar-all-day-event" aria-label="${escape(event.title)}"><span>${safeText(event.title)}</span></div>`).join("");
        return `<div class="timeline-all-day-cell" data-date="${escape(date)}">${grouped}${imports}</div>`;
      }).join("");
      return `<div class="timeline-all-day-label" aria-hidden="true">All day</div><div class="timeline-all-day" role="group" aria-label="All-day events">${cells}</div>`;
    }
    function timedDeadlineGroups(tasks, date, { hourHeight = 62, markerHeight = 44 } = {}) {
      // Use the planner's end-of-day default for date-only deadlines. Invalid
      // legacy timestamps are still accessible in the heading's Due list.
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) return [];
      const [year, month, day] = date.split("-").map(Number), check = new Date(0);
      check.setUTCFullYear(year, month - 1, day); check.setUTCHours(0, 0, 0, 0);
      if (year < 1 || check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return [];
      const scale = Number.isFinite(hourHeight) && hourHeight > 0 ? hourHeight : 62;
      const dayHeight = 24 * scale;
      const height = Math.min(dayHeight, Number.isFinite(markerHeight) && markerHeight > 0 ? markerHeight : 44);
      const groups = [];
      for (const task of sortedDeadlines(tasks, date)) {
        const time = deadlineClock(task);
        if (!time) continue;
        const minutes = model.minutesFromTime(time);
        const markerTop = minutes * scale / 60;
        const top = Math.max(0, Math.min(dayHeight - height, markerTop - height / 2));
        const entry = { task, time, minutes, markerTop };
        let group = groups.at(-1);
        // Anchor each cluster to its first fixed-height label. Extending the
        // comparison for every new pin would chain a whole morning into a group.
        if (!group || top >= group.top + height + 4) {
          group = { key: `${date}-${minutes}`, date, minutes, lastMinutes: minutes, markerTop, top, height, dayHeight, bottom: Math.min(dayHeight, Math.max(top + height, markerTop + 5)), tasks: [], entries: [] };
          groups.push(group);
        }
        group.tasks.push(task); group.entries.push(entry); group.lastMinutes = minutes;
        group.bottom = Math.min(dayHeight, Math.max(group.top + group.height, markerTop + 5));
      }
      return groups;
    }
    function deadlinePoint(group, minutes, point) {
      const nearStart = point.markerTop < TIMED_DEADLINE_PIN_RADIUS;
      const nearEnd = group.dayHeight - point.markerTop < TIMED_DEADLINE_PIN_RADIUS;
      const tooltip = point.time ? `<title>${safeText(`${countText(point.count, "deadline")} at ${point.time}`)}</title>` : "";
      const count = point.count > 99 ? "99+" : point.count;
      return `<span class="timed-deadline-point${nearStart ? " is-day-start" : ""}${nearEnd ? " is-day-end" : ""}" data-deadline-minute="${minutes}" style="top:${point.markerTop - group.top}px" aria-hidden="true"><svg class="timed-deadline-diamond" viewBox="0 0 10 10" focusable="false">${tooltip}<path d="M5 0 10 5 5 10 0 5Z" fill="currentColor"/></svg>${point.count > 1 ? `<span class="timed-deadline-point-count">${count}</span>` : ""}</span>`;
    }
    function deadlineCard(task, group, pins, { compact = false } = {}) {
      const classLabel = compact
        ? `<span class="timed-deadline-card-class" title="${escape(className(task))}"><span>${safeText(className(task))}</span></span>`
        : classCaption(task);
      const drag = !task.completed && !task.workRepeat ? ` draggable="true" data-drag-task="${escape(task.id)}" aria-describedby="task-scheduling-instructions"` : "";
      return `<button type="button" class="timed-deadline-marker${timing(task).overdue ? " is-overdue" : ""}${task.id === currentSelection() ? " selected" : ""}" style="${colors(task)}" ${taskAttributes(task, "deadline")}${drag} aria-label="${escape(accessibleLabel(task, "deadline", group.date))}"><span class="timed-deadline-kicker">${flag}${compact ? "" : '<span class="timed-deadline-kind">Deadline</span>'}<span class="timed-deadline-time">${safeText(dueTime(task))}</span>${classLabel}</span><strong class="timed-deadline-title">${safeText(task.title)}</strong>${pins}</button>`;
    }
    function fitTimedDeadlineCards(calendar, groups) {
      if (!groups && !calendar.clientWidth) return false;
      const candidates = [];
      for (const anchor of calendar.querySelectorAll("[data-deadline-fit-key]")) {
        let state = deadlineCardFits.get(anchor);
        if (!state) {
          const group = groups?.get(anchor.dataset.deadlineFitKey);
          if (!group) continue;
          state = { group, folded: anchor.querySelector(".timed-deadline-group-trigger"), row: null, requiredWidth: Infinity };
          deadlineCardFits.set(anchor, state);
        }
        const { group } = state;
        const availableWidth = anchor.getBoundingClientRect().width;
        const minimumWidth = group.entries.length * (DEADLINE_CARD_MIN_WIDTH + DEADLINE_CARD_GAP) - DEADLINE_CARD_GAP;
        candidates.push({ anchor, state, availableWidth, measure: !state.row && availableWidth >= minimumWidth });
      }
      // Batch the temporary DOM insertions before reading any intrinsic widths.
      for (const { anchor, state, measure } of candidates) {
        if (!measure) continue;
        const group = state.group;
        const row = calendar.ownerDocument.createElement("div");
        const pin = deadlinePoint(group, group.minutes, { markerTop: group.markerTop, count: 1 });
        row.className = "timed-deadline-card-row is-measuring";
        row.setAttribute("aria-hidden", "true");
        row.innerHTML = group.entries.map(({ task }, index) => deadlineCard(task, group, index === 0 ? pin : "", { compact: true })).join("");
        anchor.append(row);
        state.row = row;
      }
      for (const { state, measure } of candidates) {
        if (measure) state.requiredWidth = Math.ceil(state.row.getBoundingClientRect().width);
      }
      let changed = false;
      for (const { anchor, state, availableWidth, measure } of candidates) {
        const { row, folded } = state;
        const split = state.requiredWidth <= availableWidth;
        const wasSplit = !measure && row?.parentElement === anchor;
        if (measure) {
          row.classList.remove("is-measuring");
          row.removeAttribute("aria-hidden");
          if (!split) row.remove();
        }
        if (split === wasSplit) continue;
        const outgoing = split ? folded : row;
        const hadFocus = outgoing.contains(calendar.ownerDocument.activeElement);
        if (split) {
          for (const button of row.children) button.classList.toggle("selected", button.dataset.selectTask === currentSelection());
          if (measure) folded.remove();
          else folded.replaceWith(row);
        } else row.replaceWith(folded);
        if (hadFocus) (split ? row.firstElementChild : folded).focus({ preventScroll: true });
        changed = true;
      }
      const classLabels = candidates.flatMap(({ anchor, state: { row } }) => row?.parentElement === anchor
        ? [...row.querySelectorAll(".timed-deadline-card-class > span")].map(label => ({ label, fits: label.scrollWidth <= label.clientWidth })) : []);
      for (const { label, fits } of classLabels) label.classList.toggle("fits-class-name", fits);
      return changed;
    }
    function timedDeadlineMarker(group, { overlapsWork = false, canFitCards = false } = {}) {
      if (!group?.entries?.length || !Number.isFinite(group.top) || !Number.isFinite(group.bottom)) return "";
      const task = group.entries[0].task, multiple = group.entries.length > 1;
      const points = new Map();
      for (const entry of group.entries) {
        const point = points.get(entry.minutes);
        if (point) point.count += 1;
        else points.set(entry.minutes, { markerTop: entry.markerTop, time: multiple ? formatTime(entry.time) : "", count: 1 });
      }
      const pins = [...points].map(([minutes, point]) => deadlinePoint(group, minutes, point)).join("");
      let label;
      if (multiple) {
        const first = points.get(group.minutes).time;
        const last = points.get(group.lastMinutes).time;
        const sameTime = group.minutes === group.lastMinutes;
        const range = sameTime ? first : `${first}–${last}`;
        const timingLabel = sameTime ? `at ${first}` : `from ${first} to ${last}`;
        const description = `Show ${countText(group.entries.length, "deadline")} ${timingLabel} on ${formatLongDate(group.date)}`;
        const members = escape(JSON.stringify(group.tasks.map(item => String(item.id))));
        const count = sameTime ? `<strong class="timed-deadline-count is-folded-summary">${group.entries.length} due</strong>`
          : `<span class="timed-deadline-kind">Deadlines</span><span class="timed-deadline-count">${group.entries.length}</span>`;
        label = `<button type="button" class="timed-deadline-group-trigger" data-relationship-kind="deadline" data-relationship-members="${members}" data-timed-deadline-group="${escape(group.key)}" data-deadline-date="${escape(group.date)}" aria-expanded="false" aria-controls="calendar-deadline-disclosure" aria-label="${escape(description)}"><span class="timed-deadline-kicker">${flag}${count}</span><strong class="timed-deadline-title">${safeText(range)}</strong>${pins}</button>`;
      } else {
        label = deadlineCard(task, group, pins);
      }
      const fitKey = canFitCards ? ` data-deadline-fit-key="${escape(group.key)}"` : "";
      return `<div class="timed-deadline-anchor${overlapsWork ? " has-work-overlap" : ""}" data-overlaps-work="${overlapsWork ? "true" : "false"}"${fitKey} style="top:${group.top}px;height:${group.bottom - group.top}px">${label}</div>`;
    }
    function monthEntry(task, kind, date) {
      const status = timing(task);
      const time = kind === "deadline" ? dueTime(task) : model.isAllDayWork(task) ? "All day" : formatTime(model.scheduledParts(task).time);
      return `<button type="button" class="month-entry month-${kind}-entry${kind === "deadline" && status.overdue ? " is-overdue" : ""}${task.completed ? " is-completed" : ""}${task.id === currentSelection() ? " selected" : ""}" style="${colors(task)}" ${taskAttributes(task, kind, date)} aria-label="${escape(accessibleLabel(task, kind, date))}">${kind === "deadline" ? flag : workMark}<span><strong>${safeText(task.title)}</strong><small>${safeText(time)}${classCaption(task)}${task.completed ? ' · <span class="calendar-completed-label">✓ Completed</span>' : ""}</small></span></button>`;
    }
    function agendaItem(task, kind, date) {
      const status = timing(task);
      return `<button type="button" class="calendar-agenda-item calendar-agenda-${kind}${status.overdue && kind === "deadline" ? " is-overdue" : ""}${task.completed ? " is-completed" : ""}" style="${colors(task)}" ${taskAttributes(task, kind, date)} aria-label="${escape(accessibleLabel(task, kind, date))}">${kind === "deadline" ? flag : workMark}<span><strong>${safeText(task.title)}</strong><small>${safeText(kind === "deadline" ? `Due ${dueTime(task)}` : workTime(task))}${classCaption(task)}</small>${task.completed ? '<small class="calendar-completed-label">✓ Completed</small>' : ""}${status.overdue && kind === "deadline" ? '<small class="calendar-agenda-warning">Overdue</small>' : ""}${status.plannedAfterDeadline && kind === "work" ? '<small class="calendar-agenda-warning">Work ends after deadline</small>' : ""}</span></button>`;
    }
    function agenda(tasks, date, schoolEvents = []) {
      const deadlines = sortedDeadlines(tasks, date, true), work = sortedWork(tasks, date, true);
      const school = schoolMeetingsForDate(schoolEvents, date);
      const sections = [
        school.length ? `<div class="calendar-agenda-group"><h4>${countText(school.length, "class", "classes")}</h4>${school.map(event => schoolEntry(event, "agenda")).join("")}</div>` : "",
        work.length ? `<div class="calendar-agenda-group"><h4>${countText(work.length, "work session")}</h4>${work.map(task => agendaItem(task, "work", date)).join("")}</div>` : "",
        deadlines.length ? `<div class="calendar-agenda-group"><h4>${countText(deadlines.length, "deadline")}</h4>${deadlines.map(task => agendaItem(task, "deadline", date)).join("")}</div>` : "",
      ].join("");
      return `<section class="month-selected-agenda" aria-labelledby="month-agenda-heading" data-month-agenda="${escape(date)}"><h3 id="month-agenda-heading">${safeText(formatLongDate(date))}</h3>${sections || '<p class="calendar-agenda-empty">No work sessions or deadlines for this day.</p>'}</section>`;
    }
    function month(tasks, dates, selectedDate, schoolEvents = []) {
      const currentMonth = selectedDate.slice(0, 7);
      const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => `<span>${day}</span>`).join("");
      let hasSchool = false;
      const cells = dates.map(date => {
        const deadlines = sortedDeadlines(tasks, date, true), work = sortedWork(tasks, date, true);
        const school = schoolMeetingsForDate(schoolEvents, date);
        hasSchool ||= school.length > 0;
        const entries = [...deadlines.map(task => ({ task, kind: "deadline" })), ...work.map(task => ({ task, kind: "work" }))]
          .sort((a, b) => Number(Boolean(a.task.completed)) - Number(Boolean(b.task.completed)));
        const related = entries.filter(entry => entry.task.id === currentSelection());
        const visible = [...related, ...school.map(event => ({ event })), ...entries.filter(entry => entry.task.id !== currentSelection())].slice(0, 3);
        const remaining = entries.length + school.length - visible.length;
        const unique = new Set(entries.map(({ task }) => task.id)).size;
        const counts = [deadlines.length ? countText(deadlines.length, "deadline") : "", work.length ? countText(work.length, "work session") : "", school.length ? countText(school.length, "class", "classes") : ""].filter(Boolean).join(" · ");
        const marker = `<span class="month-kind-markers" aria-hidden="true">${deadlines.length ? `<span class="month-deadline-count">${flag}<b>${deadlines.length}</b></span>` : ""}${work.length ? `<span class="month-work-count">${workMark}<b>${work.length}</b></span>` : ""}${school.length ? `<span class="month-school-count">${schoolMark}<b>${school.length}</b></span>` : ""}</span>`;
        return `<div class="month-day${date === selectedDate ? " selected" : ""}${date === nowKey() ? " today" : ""}${date.slice(0, 7) !== currentMonth ? " outside" : ""}" data-date="${escape(date)}"><button type="button" class="month-date-button" data-date="${escape(date)}" aria-pressed="${date === selectedDate ? "true" : "false"}"${date === nowKey() ? ' aria-current="date"' : ""} aria-label="${escape(`${formatLongDate(date)}${counts ? `, ${counts}${unique ? `, ${countText(unique, "task")}` : ""}` : ", no work or deadlines"}`)}"><strong>${Number(date.slice(8, 10))}</strong>${marker}</button><div class="month-entries">${visible.map(({ task, kind, event }) => event ? schoolEntry(event, "month") : monthEntry(task, kind, date)).join("")}${remaining ? `<button type="button" class="month-overflow" data-calendar-open-day="${escape(date)}" aria-label="${escape(`Show ${remaining} more calendar entries for ${formatLongDate(date)}`)}">+${remaining} more</button>` : ""}</div><small class="month-entry-counts">${safeText(counts)}</small></div>`;
      }).join("");
      return `<div class="month-calendar calendar-layered-month"><div class="calendar-kind-legend" aria-label="Calendar key"><span>${workMark}Work session</span><span>${flag}Deadline</span>${hasSchool ? `<span>${schoolMark}Class</span>` : ""}</div><div class="month-weekdays">${weekdays}</div><div class="month-grid">${cells}</div>${agenda(tasks, selectedDate, schoolEvents)}</div>`;
    }
    return { workClassStripe, daySummary, deadlineChips, deadlineRow, allDayRow, timedDeadlineGroups, timedDeadlineMarker, fitTimedDeadlineCards, month, agenda, schoolMeetingsForDate, schoolEntry };
  }
  return { create, workIcon, classAccent, safeClassAccent };
});
