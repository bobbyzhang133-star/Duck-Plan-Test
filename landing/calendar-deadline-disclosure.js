(function installDeadlineDisclosure(window) {
  "use strict";

  function create({ calendar, getGroups, formatTime, formatShortDate, taskClassMarkup, safeText, safeAttribute, setupButtons, openDetails }) {
    const view = calendar.closest("#view-calendar");
    const template = calendar.ownerDocument.querySelector("#calendar-deadline-disclosure-template");
    const section = template.content.firstElementChild.cloneNode(true);
    const heading = section.querySelector("header");
    const title = section.querySelector("h3");
    const headingCount = title.querySelector(".calendar-deadline-heading-count");
    const headingDate = title.querySelector(".calendar-deadline-heading-date");
    const closeButton = section.querySelector(".close-button");
    const list = section.querySelector(".calendar-deadline-disclosure-list");
    let active = null;
    let launcher = null;
    let scroller = null;
    let closing = 0;

    function place() {
      if (!active || !launcher || section.hidden || !scroller) return;
      const inset = 4;
      const grid = section.parentElement;
      const bounds = scroller.getBoundingClientRect();
      const origin = grid.getBoundingClientRect();
      const trigger = launcher.getBoundingClientRect();
      const axisWidth = grid.querySelector(".time-axis").offsetWidth;
      const left = bounds.left + scroller.clientLeft + axisWidth + inset;
      const right = bounds.left + scroller.clientLeft + scroller.clientWidth - inset;
      const top = bounds.top + scroller.clientTop + inset;
      const bottom = bounds.top + scroller.clientTop + scroller.clientHeight - inset;
      const above = Math.max(0, Math.min(trigger.top - inset, bottom) - top);
      const below = Math.max(0, bottom - Math.max(trigger.bottom + inset, top));
      const before = trigger.left - left - inset;
      const after = right - trigger.right - inset;
      const apply = (x, y, height, upwards) => {
        section.style.left = `${x - origin.left}px`;
        section.style.top = `${y - origin.top}px`;
        section.style.blockSize = `${height}px`;
        section.toggleAttribute("data-opens-above", upwards);
      };
      if (active.linkedWork && !active.linkedWork.isConnected) {
        close({ restoreFocus: section.contains(calendar.ownerDocument.activeElement), immediate: !section.hasAttribute("data-open") });
        return;
      }
      if (active.linkedWork) {
        const work = active.linkedWork.getBoundingClientRect();
        // Keep the linked card and the space the line can occupy clear.
        const pair = {
          left: Math.min(work.left, trigger.left), right: Math.max(work.right, trigger.right),
          top: Math.min(work.top, trigger.top), bottom: Math.max(work.bottom, trigger.bottom),
        };
        const row = [...list.querySelectorAll("[data-calendar-preview-task]")]
          .find(button => button.dataset.calendarPreviewTask === active.focusTaskId);
        const candidates = [
          { room: below, position: "below" }, { room: above, position: "above" },
          { room: after, position: "after" }, { room: before, position: "before" },
        ];
        for (const { room, position } of candidates) {
          const horizontal = position === "after" || position === "before";
          if (room < (horizontal ? 240 : 80)) continue;
          const width = Math.min(308, horizontal ? room : right - left);
          section.toggleAttribute("data-compact", horizontal);
          section.style.inlineSize = `${width}px`;
          const header = horizontal ? 44 : heading.offsetHeight;
          const contentHeight = horizontal ? Math.max(header, list.scrollHeight) : header + list.scrollHeight;
          const height = Math.min(184, contentHeight, horizontal ? bottom - top : room);
          const minimum = (row?.offsetHeight || 44) + (horizontal ? 12 : header + 12);
          if (height < minimum) continue;
          const x = position === "after" ? trigger.right + inset : position === "before" ? trigger.left - inset - width
            : Math.min(Math.max(left, trigger.left), right - width);
          const y = horizontal ? Math.min(Math.max(top, trigger.top), bottom - height)
            : position === "above" ? Math.min(trigger.top - inset, bottom) - height : Math.max(trigger.bottom + inset, top);
          if (x < pair.right && x + width > pair.left && y < pair.bottom && y + height > pair.top) continue;
          apply(x, y, height, position === "above");
          return;
        }
        close({ restoreFocus: section.contains(calendar.ownerDocument.activeElement), immediate: !section.hasAttribute("data-open") });
        return;
      }
      const beside = Math.max(above, below) < 112 && Math.max(before, after) >= 240;
      // In a short, one-day landscape grid the trigger can span the whole row.
      // The far edge still leaves its label and diamond available.
      const farEdge = !beside && bottom - top < 108 && right - left >= 420;
      const horizontal = beside || farEdge;
      const compact = horizontal || Math.max(above, below) < 106;
      const width = Math.max(0, Math.min(308, beside ? Math.max(before, after) : right - left));
      section.toggleAttribute("data-compact", compact);
      section.style.inlineSize = `${width}px`;
      const headingHeight = compact ? 44 : heading.offsetHeight;
      const contentHeight = Math.min(184, compact ? Math.max(headingHeight, list.scrollHeight) : headingHeight + list.scrollHeight);
      const upwards = !horizontal && below < contentHeight && above > below;
      const availableHeight = horizontal ? bottom - top : upwards ? above : below;
      const height = Math.max(0, Math.min(contentHeight, availableHeight));
      const x = farEdge ? right - width : beside ? (after >= before ? trigger.right + inset : trigger.left - width - inset)
        : Math.min(Math.max(left, trigger.left), right - width);
      const y = horizontal ? Math.min(Math.max(top, trigger.top), bottom - height)
        : upwards ? Math.min(trigger.top - inset, bottom) - height : Math.max(trigger.bottom + inset, top);
      apply(x, y, height, upwards);
    }

    function close({ restoreFocus = true, immediate = false, focusFallback = null } = {}) {
      if (!active && section.hidden) return false;
      const source = launcher?.isConnected ? launcher : null;
      launcher?.setAttribute("aria-expanded", "false");
      launcher = null;
      active = null;
      section.inert = true;
      section.removeAttribute("data-open");
      const revision = ++closing;
      // Keep the list visible until its closing animation settles.
      section.getBoundingClientRect();
      const motions = section.getAnimations();
      const finish = () => { if (closing === revision) section.hidden = true; };
      if (immediate || !motions.length) finish();
      else void Promise.allSettled(motions.map(animation => animation.finished)).then(finish);
      if (restoreFocus) (source || focusFallback || view.querySelector("#calendar-today"))?.focus({ preventScroll: true });
      return true;
    }

    const observer = window.ResizeObserver ? new window.ResizeObserver(place) : null;
    function captureFocus() {
      const focused = calendar.ownerDocument.activeElement;
      return section.contains(focused) ? focused : null;
    }

    function sync(previousFocus = captureFocus()) {
      const grid = calendar.querySelector(".calendar-body-grid");
      if (grid && section.parentElement !== grid) {
        observer?.disconnect();
        grid.append(section);
        scroller = grid.parentElement.closest(".calendar-timeline-scroller");
        if (scroller) observer?.observe(scroller);
      } else if (!grid && scroller) {
        observer?.disconnect();
        scroller = null;
      }
      if (!active) return;
      const groups = getGroups(active.date);
      const includesMinute = group => group.entries.some(entry => entry.minutes === active.minute);
      let group = groups.find(group => group.key === active.key && (active.minute === null || includesMinute(group)));
      if (!group && active.minute !== null) group = groups.find(includesMinute);
      const source = [...calendar.querySelectorAll("[data-timed-deadline-group]")]
        .find(button => button.dataset.timedDeadlineGroup === group?.key);
      if (!source) {
        const taskId = previousFocus?.dataset.calendarPreviewTask || group?.tasks[0]?.id;
        const focusFallback = taskId && [...calendar.querySelectorAll('.timed-deadline-marker[data-select-task]')]
          .find(button => button.dataset.selectTask === String(taskId));
        close({ restoreFocus: Boolean(previousFocus), immediate: !grid, focusFallback });
        return;
      }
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
        ${tasks.map(task => `<button type="button" class="calendar-deadline-row" data-calendar-preview-task="${safeAttribute(task.id)}" data-calendar-kind="deadline" aria-haspopup="dialog"${task.completed || task.workRepeat ? "" : ` draggable="true" data-drag-task="${safeAttribute(task.id)}" aria-describedby="task-scheduling-instructions"`}><strong>${safeText(task.title)}</strong>${taskClassMarkup(task)}</button>`).join("")}
      </div>`).join("");
      headingCount.textContent = `${entries.length} due`;
      headingDate.textContent = ` · ${formatShortDate(group.date)}`;
      section.toggleAttribute("data-single-minute", group.minutes === group.lastMinutes);
      if (active.contents !== contents) {
        const focused = previousFocus?.closest(".calendar-deadline-row");
        list.innerHTML = contents;
        active.contents = contents;
        setupButtons(section);
        if (focused) previousFocus = [...list.querySelectorAll(".calendar-deadline-row")].find(row =>
          row.dataset.calendarPreviewTask === focused.dataset.calendarPreviewTask) || title;
      }
      launcher.setAttribute("aria-expanded", "true");
      place();
      if (previousFocus && previousFocus !== calendar.ownerDocument.activeElement) previousFocus.focus({ preventScroll: true });
    }

    function toggle(source, minute, { focusTaskId, linkedWork } = {}) {
      const date = source.dataset.deadlineDate;
      const key = source.dataset.timedDeadlineGroup;
      const group = getGroups(date).find(group => group.key === key);
      if (!group) return;
      const selectedMinute = group.minutes === group.lastMinutes || minute == null ? null : Number(minute);
      if (!focusTaskId && active?.key === key && active.minute === selectedMinute) { close(); return; }
      ++closing;
      active = { key, date, minute: selectedMinute, focusTaskId, linkedWork };
      sync();
      if (!active) return;
      list.scrollTop = 0;
      section.hidden = false;
      section.inert = false;
      place();
      if (!active) return;
      section.getBoundingClientRect();
      section.setAttribute("data-open", "");
      const row = focusTaskId && [...list.querySelectorAll("[data-calendar-preview-task]")]
        .find(button => button.dataset.calendarPreviewTask === focusTaskId);
      if (row) list.scrollTop += row.getBoundingClientRect().top - list.getBoundingClientRect().top;
      (row || title).focus({ preventScroll: true });
      return row;
    }

    closeButton.addEventListener("click", () => close());
    list.addEventListener("click", event => {
      const row = event.target.closest(".calendar-deadline-row");
      if (row) openDetails(row.dataset.calendarPreviewTask, row);
    });
    return { captureFocus, close, sync, toggle, get isOpen() { return Boolean(active); } };
  }

  window.DuckCalendarDeadlineDisclosure = { create };
})(window);
