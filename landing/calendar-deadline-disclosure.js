(function installDeadlineDisclosure(window) {
  "use strict";

  function create({ calendar, phone, getGroups, formatTime, formatShortDate, taskClassMarkup, safeText, safeAttribute, setupButtons, openDetails }) {
    const view = calendar.closest("#view-calendar");
    const schedule = calendar.parentElement;
    const tray = schedule.querySelector(".calendar-deadline-tray");
    const section = tray.querySelector(".calendar-deadline-disclosure");
    const title = section.querySelector("h3");
    const closeButton = section.querySelector(".close-button");
    const list = section.querySelector(".calendar-deadline-disclosure-list");
    let active = null;
    let launcher = null;
    let closing = 0;

    function size() {
      if (!active) return;
      const header = calendar.querySelector(".calendar-header-viewport");
      const timetable = Math.max(0, schedule.clientHeight - (header?.offsetHeight || 0));
      const height = Math.max(0, Math.floor(timetable * 0.35) - 2);
      schedule.style.setProperty("--deadline-tray-height", `${height}px`);
      schedule.toggleAttribute("data-deadline-tray-side", height < 94 || (phone.matches && window.innerWidth > window.innerHeight));
    }

    function close({ restoreFocus = true, immediate = false } = {}) {
      if (!active && section.hidden) return false;
      const source = launcher?.isConnected ? launcher : null;
      launcher?.setAttribute("aria-expanded", "false");
      launcher = null;
      active = null;
      section.inert = true;
      view.removeAttribute("data-deadline-disclosure-open");
      const revision = ++closing;
      // Keep the element in layout until the tray's size and the panel's fade settle.
      tray.getBoundingClientRect();
      const motions = [...tray.getAnimations(), ...section.getAnimations()];
      const finish = () => { if (closing === revision) section.hidden = true; };
      if (immediate || !motions.length) finish();
      else void Promise.allSettled(motions.map(animation => animation.finished)).then(finish);
      if (restoreFocus) (source || view.querySelector("#calendar-today"))?.focus({ preventScroll: true });
      return true;
    }

    function followLauncher(source, minute) {
      const scroller = calendar.querySelector(".calendar-timeline-scroller");
      if (!scroller || schedule.hasAttribute("data-deadline-tray-side")) return;
      const anchor = minute === null ? source : source.querySelector(`[data-deadline-minute="${minute}"] .timed-deadline-diamond`) || source;
      const initial = anchor.getBoundingClientRect();
      const viewport = scroller.getBoundingClientRect();
      if (initial.bottom > viewport.bottom + 1 || initial.bottom <= viewport.top) return;
      const revision = closing;
      let frame;
      function stop() {
        window.cancelAnimationFrame(frame);
        scroller.removeEventListener("wheel", stop);
        scroller.removeEventListener("pointerdown", stop);
        scroller.removeEventListener("keydown", stop);
      }
      function follow() {
        if (closing !== revision || !anchor.isConnected) { stop(); return; }
        const excess = anchor.getBoundingClientRect().bottom - scroller.getBoundingClientRect().bottom;
        if (excess > 0.5) scroller.scrollTop += Math.ceil(excess);
        const expanding = tray.getAnimations().some(animation => animation.transitionProperty === "height" || animation.transitionProperty === "block-size");
        if (expanding) frame = window.requestAnimationFrame(follow);
        else stop();
      }
      scroller.addEventListener("wheel", stop, { passive: true });
      scroller.addEventListener("pointerdown", stop);
      scroller.addEventListener("keydown", stop);
      frame = window.requestAnimationFrame(follow);
    }

    function sync() {
      if (!active) return;
      const groups = getGroups(active.date);
      const includesMinute = group => group.entries.some(entry => entry.minutes === active.minute);
      let group = groups.find(group => group.key === active.key && (active.minute === null || includesMinute(group)));
      if (!group && active.minute !== null) group = groups.find(includesMinute);
      const source = [...calendar.querySelectorAll("[data-timed-deadline-group]")]
        .find(button => button.dataset.timedDeadlineGroup === group?.key);
      if (!source) { close({ restoreFocus: section.contains(calendar.ownerDocument.activeElement) }); return; }
      if (launcher !== source) launcher?.setAttribute("aria-expanded", "false");
      launcher = source;
      active.key = group.key;
      const entries = active.minute === null ? group.entries : group.entries.filter(entry => entry.minutes === active.minute);
      const times = new Map();
      for (const entry of entries) {
        if (!times.has(entry.time)) times.set(entry.time, []);
        times.get(entry.time).push(entry.task);
      }
      const contents = [...times].map(([time, tasks]) => `<div class="calendar-deadline-time-group">
        <h4 class="calendar-deadline-time-heading">${safeText(formatTime(time))}</h4>
        ${tasks.map(task => `<button type="button" class="calendar-deadline-row" data-calendar-preview-task="${safeAttribute(task.id)}" data-calendar-kind="deadline" aria-haspopup="dialog"><strong>${safeText(task.title)}</strong>${taskClassMarkup(task)}</button>`).join("")}
      </div>`).join("");
      title.textContent = `${entries.length} due · ${formatShortDate(group.date)}`;
      if (active.contents !== contents) {
        const focused = calendar.ownerDocument.activeElement?.closest(".calendar-deadline-row");
        list.innerHTML = contents;
        active.contents = contents;
        setupButtons(section);
        if (focused) ([...list.querySelectorAll(".calendar-deadline-row")].find(row =>
          row.dataset.calendarPreviewTask === focused.dataset.calendarPreviewTask) || title).focus({ preventScroll: true });
      }
      launcher.setAttribute("aria-expanded", "true");
      size();
    }

    function toggle(source, minute) {
      const date = source.dataset.deadlineDate;
      const key = source.dataset.timedDeadlineGroup;
      const group = getGroups(date).find(group => group.key === key);
      if (!group) return;
      const selectedMinute = group.minutes === group.lastMinutes || minute == null ? null : Number(minute);
      if (active?.key === key && active.minute === selectedMinute) { close(); return; }
      ++closing;
      active = { key, date, minute: selectedMinute };
      sync();
      if (!active) return;
      list.scrollTop = 0;
      section.hidden = false;
      section.inert = false;
      tray.getBoundingClientRect();
      const starting = !view.hasAttribute("data-deadline-disclosure-open");
      const anchorMinute = minute == null ? group.lastMinutes : Number(minute);
      if (starting) followLauncher(source, anchorMinute);
      view.setAttribute("data-deadline-disclosure-open", "");
      title.focus({ preventScroll: true });
    }

    closeButton.addEventListener("click", () => close());
    list.addEventListener("click", event => {
      const row = event.target.closest(".calendar-deadline-row");
      if (row) openDetails(row.dataset.calendarPreviewTask, row);
    });
    if (window.ResizeObserver) new window.ResizeObserver(size).observe(schedule);
    return { close, sync, toggle, get isOpen() { return Boolean(active); } };
  }

  window.DuckCalendarDeadlineDisclosure = { create };
})(window);
