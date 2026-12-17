(function calendarTaskPreviewFactory(root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.DuckCalendarTaskPreview = api;
})(typeof window !== "undefined" ? window : globalThis, function buildCalendarTaskPreview() {
  "use strict";

  function create(host) {
    const doc = host.document || document, store = host.store;
    const model = host.model || doc.defaultView?.DuckPlannerModel;
    const motion = host.motion || doc.defaultView?.DuckPopupMotion;
    const expansion = doc.defaultView?.DuckExpansionMotion;
    let dialog = null, generation = 0, destroyed = false;
    const onResize = () => { if (dialog?.type === "day-list") close({ immediate: true }); };
    doc.defaultView?.addEventListener?.("resize", onResize);
    const ownerKey = () => `${store.mode}:${store.user?.id || "local"}:${host.getOwnerVersion?.() ?? 0}`;
    const viewKey = () => host.getView?.() ?? "calendar";
    const taskFor = id => host.practiceTask?.(id) || store.listItems().find(task => String(task.id) === id && !task.deleted && !task.deleted_at);
    const sameOwner = context => !destroyed && context.owner === ownerKey() && context.view === viewKey();
    const current = context => dialog === context && generation === context.generation && sameOwner(context);
    const text = (element, value) => { const next = String(value ?? ""); if (element.textContent !== next) element.textContent = next; };
    const node = (tag, className, value) => {
      const element = doc.createElement(tag);
      if (className) element.className = className;
      if (value !== undefined) element.textContent = value;
      return element;
    };
    const sourceKind = source => source?.dataset?.calendarKind || source?.dataset?.calendarTaskKind || (source?.dataset?.dayList === "due" ? "deadline" : source?.dataset?.dayList === "work" ? "work" : source?.classList?.contains("deadline-chip") ? "deadline" : source?.classList?.contains("calendar-event-block") ? "work" : source?.closest?.("#daily-task-panel,#view-tasks") && source.closest(".daily-task-card,.all-task-row") ? "task" : "");
    const sourceWorkDate = source => source?.dataset?.workOccurrenceDate
      || source?.closest?.("[data-work-occurrence-date]")?.dataset.workOccurrenceDate
      || source?.closest?.("[data-column-date]")?.dataset.columnDate
      || (source?.dataset?.dayList === "work" ? source.dataset.summaryDate : null);
    function daySource(date, kind, phone = false) {
      const root = doc.querySelector("#view-calendar") || doc.querySelector("#planner-calendar");
      const sources = [...(root?.querySelectorAll("[data-day-list]") || [])]
        .filter(element => element.dataset.summaryDate === date && element.dataset.dayList === kind);
      return sources.find(element => Boolean(element.closest("#phone-week-strip")) === phone) || sources[0] || null;
    }
    function sourceFor(context) {
      if (context.source?.isConnected && !context.source.closest?.("[hidden], [inert]")) return context.source;
      if (context.type === "day-list") return daySource(context.date, context.kind, context.phoneSource);
      if (context.returnDayList) {
        const { date, kind, phone } = context.returnDayList;
        const replacement = daySource(date, kind, phone);
        if (replacement) return replacement;
      }
      const root = doc.querySelector(`#view-${context.view}`) || doc.querySelector("#planner-calendar");
      const taskControl = [...(root?.querySelectorAll("[data-edit-task],[data-calendar-preview-task],[data-calendar-drag-task]") || [])]
        .find(element => [element.dataset.editTask, element.dataset.calendarPreviewTask, element.dataset.calendarDragTask].some(id => String(id) === context.id)
          && (!context.kind || sourceKind(element) === context.kind) && (!context.launcherClass || element.classList.contains(context.launcherClass))
          && (!context.workDate || sourceWorkDate(element) === context.workDate) && element.getClientRects().length);
      return taskControl || (context.workStack ? [...(root?.querySelectorAll("[data-calendar-work-stack]") || [])]
        .find(element => element.dataset.calendarWorkStack === context.workStack) : null);
    }
    function expandDayList(context, expanded) {
      if (context.type !== "day-list") return;
      for (const source of new Set([context.source, sourceFor(context)])) {
        if (!source) continue;
        source.setAttribute("aria-expanded", String(expanded));
        if (expanded) source.setAttribute("aria-controls", context.element.id); else source.removeAttribute("aria-controls");
      }
    }
    function retire(context, { restoreFocus = true, afterClose } = {}) {
      if (dialog !== context) return;
      const canRestore = sameOwner(context);
      expandDayList(context, false);
      dialog = null; generation += 1;
      expansion?.settleWithin(context.element);
      motion?.cancel?.(context.element);
      if (context.element.open) context.element.close();
      context.element.remove();
      if (canRestore && restoreFocus) (sourceFor(context) || (context.view !== "calendar" ? doc.querySelector("#open-task-modal") : null) || doc.querySelector("#calendar-today") || doc.querySelector("#planner-calendar"))?.focus({ preventScroll: true });
      if (canRestore) afterClose?.();
      host.onClose?.();
    }
    function close({ immediate = false, restoreFocus = true, afterClose } = {}) {
      const context = dialog;
      if (!context) return;
      if (immediate) { retire(context, { restoreFocus, afterClose }); return; }
      if (context.closing) return;
      context.closing = true; context.element.inert = true;
      const replacement = sourceFor(context);
      if (replacement && replacement !== context.source) context.anchor = motion?.capture?.(replacement) || context.anchor;
      const finish = () => retire(context, { restoreFocus, afterClose });
      if (motion?.close) motion.close(context.element, context.anchor, finish); else finish();
    }
    function workLabel(timing, task) {
      if (!timing.workStart) return "Not scheduled";
      const shortDate = host.formatShortDate || (value => value), time = host.formatTime || (value => value);
      const [startDate, startTime] = timing.workStart.split("T");
      if (model.isAllDayWork(task)) return `${shortDate(startDate)} · All day`;
      if (!timing.workEnd) return `${shortDate(startDate)} · ${time(startTime)} · ${task.durationMinutes || 45} min`;
      const [endDate, endTime] = timing.workEnd.split("T");
      return `${shortDate(startDate)} · ${time(startTime)}–${endDate === startDate ? "" : `${shortDate(endDate)} · `}${time(endTime)}`;
    }
    function render(context, task) {
      const fields = context.fields, info = host.classInfo?.(task) || {};
      const occurrence = context.workDate ? model.workForDate(task, context.workDate) || task : task;
      const timing = model.taskTiming(occurrence);
      context.element.dataset.assignmentKind = ["deadline", "task"].includes(context.kind) ? context.kind : "work";
      if (context.kind === "task") context.element.dataset.taskTone = host.taskStatusTone?.(task, timing) || (task.completed ? "completed" : "neutral");
      context.element.style.setProperty("--course-color", info.color || "#d2a31f");
      text(fields.title, task.title || "Untitled task");
      renderClassBadge(fields.classBadge, info);
      text(fields.meta, `${task.priority || "Medium"} priority${timing.workStart && !model.isAllDayWork(task) ? ` · ${task.durationMinutes || 45} min` : ""}${task.axisMissing ? " · No longer in Axis" : ""}`);
      text(fields.status, context.busy === "completion" ? context.pendingCompleted ? "Marking complete…" : "Marking incomplete…" : task.completed ? "Completed" : "Not completed");
      fields.status.dataset.completed = String(Boolean(task.completed));
      text(fields.workValue, workLabel(timing, occurrence));
      fields.workValue.hidden = !timing.workStart; fields.addWork.hidden = Boolean(timing.workStart);
      fields.series.hidden = !task.workRepeat;
      fields.deleteSchedule.hidden = context.busy !== "schedule" && (!timing.workStart || Boolean(task.workRepeat));
      const storedDeadline = timing.deadlineAt || model.deadlineAt(task);
      const [dueDate, dueTime] = storedDeadline?.split("T") || [];
      text(fields.dueLabel, storedDeadline && !timing.deadlineAt ? "Former due" : "Due");
      fields.dueValue.hidden = !dueDate; fields.addDue.hidden = Boolean(dueDate);
      const linked = host.navigateRelationship && !task.completed && timing.workStart && timing.deadlineAt;
      fields.jumpWork.hidden = !linked || context.kind === "work";
      fields.jumpDue.hidden = !linked || context.kind === "deadline";
      text(fields.dueValue, dueDate ? `${(host.formatLongDate || (value => value))(dueDate)} · ${(host.formatTime || (value => value))(dueTime)}` : "No deadline");
      const warning = [timing.overdue ? "Overdue." : "", timing.plannedAfterDeadline ? "Work ends after the deadline." : ""].filter(Boolean).join(" ");
      text(fields.warning, warning); fields.warning.hidden = !warning;
      text(fields.notes, task.notes || ""); fields.notesSection.hidden = !String(task.notes || "").trim();
      context.study = context.kind === "work" ? host.studyForTask?.(task) : null;
      const directStudyHref = context.study?.directHref;
      fields.study.hidden = !context.study || Boolean(directStudyHref);
      fields.studyLink.hidden = !directStudyHref;
      if (directStudyHref && !context.busy) {
        fields.studyLink.setAttribute("href", directStudyHref);
        fields.studyLink.removeAttribute("aria-disabled");
      } else {
        fields.studyLink.removeAttribute("href");
        fields.studyLink.setAttribute("aria-disabled", "true");
      }
      text(fields.edit, task.workRepeat ? "Edit series" : "Edit");
      text(fields.complete, context.busy === "completion" ? "Saving…" : task.workRepeat
        ? task.completed ? "Reopen series" : "Complete series"
        : task.completed ? "Mark incomplete" : "Mark complete");
      for (const button of [fields.edit, fields.deleteSchedule, fields.keepSchedule, fields.confirmDelete, fields.addWork, fields.addDue, fields.complete, fields.study]) button.disabled = Boolean(context.busy);
      text(fields.confirmDelete, context.busy === "schedule" ? "Deleting…" : "Confirm delete");
      if (context.busy) context.element.setAttribute("aria-busy", "true"); else context.element.removeAttribute("aria-busy");
    }
    function sync() {
      const context = dialog;
      if (!context) return;
      if (!sameOwner(context)) { close({ immediate: true, restoreFocus: false }); return; }
      if (context.type === "day-list") {
        const group = dayGroupFor(context);
        if (!group) { close({ immediate: true }); return; }
        if (!context.closing) { renderDayList(context, group); if (!context.element.dataset.popupMotion) positionDayList(context); }
        return;
      }
      const task = taskFor(context.id);
      if (!task) { close({ immediate: true }); return; }
      if (!context.closing) render(context, task);
    }
    async function complete(context) {
      if (!current(context) || context.busy || context.closing) return;
      const task = taskFor(context.id);
      if (!task) { close({ immediate: true }); return; }
      context.busy = "completion"; context.pendingCompleted = !task.completed;
      context.fields.error.hidden = true; text(context.fields.error, "");
      render(context, task);
      try {
        if (host.practiceTask?.(task.id)) await host.saveTask({ ...task, completed: context.pendingCompleted });
        else await store.toggleComplete(task.id, context.pendingCompleted);
        if (!current(context) || context.closing) return;
        host.showToast?.(task.workRepeat
          ? context.pendingCompleted ? "Work series completed." : "Work series reopened."
          : context.pendingCompleted ? "Task completed." : "Task reopened.");
      } catch (error) {
        if (!current(context) || context.closing) return;
        text(context.fields.error, error.message || "Could not update this task. Try again.");
        context.fields.error.hidden = false;
        host.reportError?.(error);
      } finally {
        if (current(context) && !context.closing) {
          context.busy = false; sync();
          if (current(context)) context.fields.complete.focus({ preventScroll: true });
        }
      }
    }
    function scheduleSignature(task) {
      return task && !task.workRepeat && model.scheduledParts(task)
        ? JSON.stringify([task.scheduledStart, model.scheduledEndAt(task), model.isAllDayWork(task)]) : null;
    }
    function setScheduleConfirmation(context, signature = null) {
      const { confirmation, deleteSchedule, keepSchedule, edit } = context.fields;
      const open = signature !== null;
      context.scheduleConfirmation = signature;
      if (!open && deleteSchedule.hidden && confirmation.contains(doc.activeElement)) edit.focus({ preventScroll: true });
      if (expansion) expansion.setExpanded(confirmation, open, { trigger: deleteSchedule, reveal: true, scrollContainer: context.element });
      else {
        confirmation.hidden = !open;
        deleteSchedule.setAttribute("aria-expanded", String(open));
        if (!open && confirmation.contains(doc.activeElement)) deleteSchedule.focus({ preventScroll: true });
      }
      if (open) keepSchedule.focus({ preventScroll: true });
    }
    async function deleteSchedule(context) {
      if (!current(context) || context.busy || context.closing || !context.scheduleConfirmation) return;
      const task = taskFor(context.id), fields = context.fields;
      if (!task) { close({ immediate: true }); return; }
      if (scheduleSignature(task) !== context.scheduleConfirmation) {
        text(fields.confirmError, "The work schedule changed. Review it before trying again.");
        fields.keepSchedule.focus({ preventScroll: true });
        return;
      }
      context.busy = "schedule";
      text(fields.confirmError, "");
      fields.error.hidden = true;
      render(context, task);
      let saved = false;
      try {
        await host.saveTask({ ...task, scheduledStart: null, scheduledEnd: null, workAllDay: false, workRepeat: null });
        saved = true;
        if (current(context) && !context.closing) host.showToast?.("Schedule deleted.");
      } catch (error) {
        if (!current(context) || context.closing) return;
        if (error.savedTask) {
          saved = true;
          text(fields.error, error.message);
          fields.error.hidden = false;
        } else text(fields.confirmError, error.message || "Could not delete this schedule. Try again.");
      } finally {
        if (current(context) && !context.closing) {
          context.busy = false;
          sync();
          if (current(context) && (saved || fields.deleteSchedule.hidden)) {
            fields.edit.focus({ preventScroll: true });
            setScheduleConfirmation(context);
          } else if (current(context)) fields.keepSchedule.focus({ preventScroll: true });
        }
      }
    }
    function handoff(context, reschedule, addDueDate = false) {
      if (!current(context) || context.busy || context.closing) return;
      if (!taskFor(context.id)) { close({ immediate: true }); return; }
      const source = sourceFor(context) || doc.querySelector("#calendar-today");
      const openingAnchor = motion?.capturePreviewHandoff?.(context.element);
      if (!current(context)) return;
      if (openingAnchor?.visual) expansion?.settleWithin(openingAnchor.visual);
      close({ immediate: true, restoreFocus: false, afterClose: () => {
        if (!taskFor(context.id)) return;
        host.openTask?.({
          id: context.id, source, fromPreview: true, openingAnchor,
          ...(reschedule ? { reschedule: true } : {}),
          ...(addDueDate ? { addDueDate: true, workDate: context.workDate } : {}),
        });
      } });
    }
    function dayGroupFor({ date, kind }) {
      if (!["work", "due"].includes(kind) || typeof date !== "string") return null;
      const parsed = model.fromDateKey(date);
      if (!parsed || model.toDateKey(parsed) !== date) return null;
      const rows = new Map();
      for (const task of host.getCalendarItems?.() || store.listItems()) {
        if (!task || task.completed || task.deleted || task.deleted_at) continue;
        const item = kind === "work" ? model.workForDate(task, date) : model.activeDeadlineDate(task) === date ? task : null;
        if (item) rows.set(String(task.id), item);
      }
      const tasks = [...rows.values()].sort((a, b) => {
        const time = task => kind === "work" ? model.scheduledParts(task).time : model.deadlineAt(task)?.slice(11) || "24:00";
        return time(a).localeCompare(time(b)) || String(a.title).localeCompare(String(b.title)) || String(a.id).localeCompare(String(b.id));
      });
      return { date, kind, tasks };
    }
    function listTime(context, task) {
      const format = host.formatTime || (value => value);
      if (context.kind !== "work") {
        const deadline = model.deadlineAt(task);
        return deadline ? format(deadline.slice(11)) : "Time unavailable";
      }
      if (model.isAllDayWork(task)) return "All day";
      const start = model.scheduledParts(task), end = model.scheduledEndAt(task);
      return `${format(start.time)}–${format(end?.slice(11, 16) || model.scheduledEnd(task))}${end && end.slice(0, 10) > start.date ? " (+1 day)" : ""}`;
    }
    function classBadge() {
      const badge = node("span", "category-tag"), dot = node("span", "course-dot"), label = node("span");
      dot.setAttribute("aria-hidden", "true");
      badge.append(dot, label);
      return { badge, label };
    }
    function renderClassBadge({ badge, label }, info) {
      const name = info?.name || "No class";
      text(label, name);
      badge.style.setProperty("--course-color", /^#[\da-f]{6}$/i.test(info?.color) ? info.color : "var(--muted)");
      return name;
    }
    function renderDayList(context, group) {
      const fields = context.fields, count = group.tasks.length;
      const work = context.kind === "work", noun = work ? "work session" : "deadline";
      const action = "View task details";
      const date = (host.formatLongDate || (value => value))(context.date);
      text(fields.title, `${count} ${noun}${count === 1 ? "" : "s"}`);
      text(fields.meta, date);
      if (group.tasks.some(task => host.practiceTask?.(task.id))) context.element.setAttribute("data-tutorial-practice-preview", "");
      else context.element.removeAttribute("data-tutorial-practice-preview");
      const hasDragRows = !work && group.tasks.some(task => !task.workRepeat);
      const instructions = hasDragRows ? "Drag from a deadline’s right side onto the calendar." : "Select a task to view its details.";
      text(fields.status, count ? instructions : `No remaining ${work ? "work sessions" : "deadlines"} for this day.`);
      const signature = JSON.stringify(group.tasks.map(task => String(task.id)));
      const focusedID = doc.activeElement?.dataset?.deadlinePreviewTask;
      for (const task of group.tasks) {
        const id = String(task.id);
        let row = fields.rows.get(id);
        if (!row) {
          const item = node("li"), button = node("button", "calendar-deadline-group-item"); button.type = "button"; button.dataset.deadlinePreviewTask = id;
          const time = node("time", "calendar-deadline-group-time"), title = node("strong", "calendar-deadline-group-task-title");
          const identity = node("span", "calendar-preview-list-identity"), classLabel = classBadge();
          const handle = node("span", "calendar-due-drag-handle");
          handle.dataset.dueDragHandle = "";
          handle.setAttribute("aria-hidden", "true");
          button.draggable = false;
          identity.append(title, classLabel.badge);
          button.append(time, identity);
          item.append(button);
          row = { item, button, time, title, handle, classBadge: classLabel };
          fields.rows.set(id, row);
        }
        const time = listTime(context, task);
        text(row.title, task.title || "Untitled task"); text(row.time, time);
        if (host.practiceTask?.(id)) row.button.setAttribute("data-tutorial-practice-row", "");
        else row.button.removeAttribute("data-tutorial-practice-row");
        if (!work && !task.workRepeat) {
          row.button.dataset.dragTask = id;
          row.button.dataset.calendarKind = "deadline";
          row.button.dataset.duePointerDrag = "";
          row.button.setAttribute("aria-describedby", "task-scheduling-instructions");
          if (row.handle.parentNode !== row.button) row.button.append(row.handle);
        } else {
          delete row.button.dataset.dragTask;
          delete row.button.dataset.calendarKind;
          delete row.button.dataset.duePointerDrag;
          row.button.removeAttribute("aria-describedby");
          row.handle.remove();
        }
        const className = renderClassBadge(row.classBadge, host.classInfo?.(task));
        const dateTime = work ? model.isAllDayWork(task) ? context.date : task.scheduledStart : model.deadlineAt(task) || context.date;
        row.time.setAttribute("datetime", dateTime);
        row.button.setAttribute("aria-label", `${task.title || "Untitled task"}. ${work ? "Work" : "Deadline"}: ${time}. ${className}. ${action}.`);
        row.button.className = `calendar-deadline-group-item${host.getSelectedTaskId?.() === task.id ? " relationship-selected" : ""}`;
      }
      if (signature !== context.rowSignature) {
        fields.list.textContent = "";
        for (const task of group.tasks) fields.list.append(fields.rows.get(String(task.id)).item);
        const active = new Set(group.tasks.map(task => String(task.id)));
        for (const id of fields.rows.keys()) if (!active.has(id)) fields.rows.delete(id);
        context.rowSignature = signature;
        if (context.element.isConnected) {
          host.setupButtons?.(context.element);
          if (focusedID) (fields.rows.get(focusedID)?.button || fields.dismiss).focus({ preventScroll: true });
        }
      }
      expandDayList(context, true);
    }
    function chooseDayListTask(context, id) {
      if (!current(context) || context.closing) return;
      if (!dayGroupFor(context)?.tasks.some(task => String(task.id) === id)) { sync(); return; }
      host.onSelectTask?.(id);
      if (!current(context)) return;
      if (!dayGroupFor(context)?.tasks.some(task => String(task.id) === id)) { sync(); return; }
      const source = sourceFor(context) || doc.querySelector("#calendar-today");
      openTaskDetails(id, source, context);
    }
    function positionDayList(context) {
      if (context.type !== "day-list") return;
      const viewport = doc.defaultView;
      if (!viewport?.innerWidth || !viewport.innerHeight) return;
      const rect = context.element.getBoundingClientRect(), source = sourceFor(context)?.getBoundingClientRect();
      if (!source) return;
      const margin = 14, gap = 8, width = rect.width, height = rect.height;
      const left = source.left >= width + gap + margin ? source.left - width - gap
        : source.right + width + gap <= viewport.innerWidth - margin ? source.right + gap : source.left;
      Object.assign(context.element.style, { margin: "0", right: "auto", bottom: "auto",
        left: `${Math.max(margin, Math.min(viewport.innerWidth - width - margin, left))}px`,
        top: `${Math.max(margin, Math.min(viewport.innerHeight - height - margin, source.top))}px` });
    }
    function show(context, dismiss, onClick, replace) {
      const element = context.element;
      context.dismiss = dismiss;
      context.onClick = onClick;
      const focus = () => {
        if (!current(context) || context.closing) return;
        const row = context.focusTaskId && context.fields.rows.get(context.focusTaskId)?.button;
        if (row) {
          const list = context.fields.list;
          list.scrollTop += row.getBoundingClientRect().top - list.getBoundingClientRect().top;
        }
        (row || dismiss).focus({ preventScroll: true });
      };
      if (replace) {
        if (motion?.replacePreview) motion.replacePreview(element, replace, focus);
        else { replace(); focus(); }
        return;
      }
      element.addEventListener("cancel", event => {
        event.preventDefault();
        const active = dialog;
        if (active?.element !== element) return;
        if (!active.scheduleConfirmation) close();
        else if (!active.busy) setScheduleConfirmation(active);
      });
      element.addEventListener("close", () => { if (dialog?.element === element && !element.open && !context.passingCalendarDrop) retire(dialog); });
      element.addEventListener("click", event => {
        const active = dialog;
        if (active?.element !== element || !current(active) || active.closing) return;
        const button = event.target.closest?.("button");
        if (button === active.dismiss) close();
        else if (button) return active.onClick(button);
        else if (event.target === element) {
          const bounds = element.getBoundingClientRect();
          if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) close();
        }
      });
      element.addEventListener("keydown", event => {
        const active = dialog;
        if (event.key !== "Tab" || active?.element !== element || !current(active) || active.closing) return;
        const controls = [...element.querySelectorAll("button,[href],[tabindex]")].filter(control => !control.disabled && !control.hidden && !control.closest("[inert]") && control.getClientRects().length);
        const first = controls[0], last = controls.at(-1);
        if (!first) { event.preventDefault(); element.focus(); return; }
        if (event.shiftKey && doc.activeElement === first || !event.shiftKey && doc.activeElement === last || !controls.includes(doc.activeElement)) {
          event.preventDefault(); (event.shiftKey ? last : first).focus();
        }
      });
      doc.body.append(element); host.setupButtons?.(element); element.showModal(); positionDayList(context);
      if (motion?.open) motion.open(element, context.anchor, focus); else focus();
    }
    function openDayList(date, kind, source, { focusTaskId } = {}) {
      if (destroyed) return false;
      const group = dayGroupFor({ date, kind });
      if (!group?.tasks.length) return false;
      if (dialog?.type === "day-list" && current(dialog) && dialog.date === date && dialog.kind === kind && !dialog.closing) { sync(); return true; }
      close({ immediate: true, restoreFocus: false });
      const element = node("dialog", "calendar-task-preview calendar-day-list-preview"); element.id = "calendar-task-preview"; element.tabIndex = -1;
      element.dataset.dayListKind = kind; element.setAttribute("aria-labelledby", "calendar-preview-title"); element.setAttribute("aria-describedby", "calendar-preview-status");
      const card = node("article", "calendar-preview-card"), heading = node("header", "calendar-preview-heading"), headingText = node("div");
      const title = node("h2"); title.id = "calendar-preview-title";
      const meta = node("p", "calendar-preview-meta"), dismiss = node("button", "close-button", "×"); dismiss.type = "button"; dismiss.setAttribute("aria-label", kind === "work" ? "Close work list" : "Close due list");
      headingText.append(node("p", "calendar-preview-kicker", kind === "work" ? "Scheduled work" : "Deadlines"), title, meta); heading.append(headingText, dismiss);
      const status = node("p", "calendar-preview-status"); status.id = "calendar-preview-status"; status.setAttribute("role", "status");
      const list = node("ul", "calendar-deadline-group-list"); card.append(heading, status, list); element.append(card);
      const context = { type: "day-list", date, kind, source, focusTaskId, phoneSource: Boolean(source?.closest?.("#phone-week-strip")), owner: ownerKey(), view: viewKey(), generation: ++generation, element,
        fields: { title, meta, status, list, dismiss, rows: new Map() }, closing: false, anchor: motion?.capture?.(source) || null };
      dialog = context; renderDayList(context, group);
      show(context, dismiss, button => { if (button.dataset.deadlinePreviewTask) chooseDayListTask(context, button.dataset.deadlinePreviewTask); });
      return true;
    }
    function openTaskDetails(taskID, source, previous = null) {
      if (destroyed) return false;
      const id = String(taskID), task = taskFor(id), workDate = sourceWorkDate(source);
      if (!task) return false;
      const kind = previous?.type === "day-list" ? (previous.kind === "work" ? "work" : "deadline") : sourceKind(source);
      if (dialog && current(dialog) && dialog.id === id &&
        dialog.workDate === workDate && dialog.kind === kind && !dialog.closing) { sync(); return true; }
      if (previous) expandDayList(previous, false);
      else close({ immediate: true, restoreFocus: false });
      const element = previous?.element || node("dialog", "calendar-task-preview");
      if (host.practiceTask?.(id)) {
        element.setAttribute("data-tutorial-practice-preview", "");
        element.dataset.tutorialPracticeId = id;
      } else {
        element.removeAttribute("data-tutorial-practice-preview");
        delete element.dataset.tutorialPracticeId;
      }
      element.id = "calendar-task-preview"; element.tabIndex = -1;
      element.setAttribute("aria-labelledby", "calendar-preview-title");
      element.setAttribute("aria-describedby", "calendar-preview-status");
      const card = node("article", "calendar-preview-card"), heading = node("header", "calendar-preview-heading"), headingText = node("div");
      const title = node("h2"); title.id = "calendar-preview-title";
      const meta = node("span"), classLabel = classBadge(), metadata = node("p", "calendar-preview-meta calendar-preview-task-meta");
      const dismiss = node("button", "close-button", "×");
      dismiss.type = "button"; dismiss.setAttribute("aria-label", "Close task preview");
      metadata.append(classLabel.badge, meta);
      const detailsLabel = kind === "work" ? "Work details" : kind === "deadline" ? "Deadline details" : "Task details";
      headingText.append(node("p", "calendar-preview-kicker", detailsLabel), title, metadata); heading.append(headingText, dismiss);
      const status = node("p", "calendar-preview-status"); status.id = "calendar-preview-status"; status.setAttribute("role", "status");
      const series = node("p", "calendar-preview-status", "Repeating work. Edits and completion apply to the series.");
      const dates = node("dl", "calendar-preview-dates"), work = node("dd"), due = node("dd");
      const workValue = node("span"), dueValue = node("span"), addWork = node("button", "secondary-button calendar-preview-add", "Add work time"), addDue = node("button", "secondary-button calendar-preview-add", "Add due date");
      for (const [button, name] of [[addWork, "add-work"], [addDue, "add-due"]]) { button.type = "button"; button.id = `calendar-preview-${name}`; button.dataset.buttonIcon = "plus"; button.dataset.buttonTone = "quiet"; }
      const jumpWork = node("button", "secondary-button calendar-preview-jump", "Show work"), jumpDue = node("button", "secondary-button calendar-preview-jump", "Show due date");
      jumpWork.type = jumpDue.type = "button"; jumpWork.id = "calendar-preview-show-work"; jumpDue.id = "calendar-preview-show-due";
      work.append(workValue, addWork, jumpWork); due.append(dueValue, addDue, jumpDue);
      const dueLabel = node("dt", "", "Due");
      const timingRows = [[node("dt", "", "Work"), work, "work"], [dueLabel, due, "due"]];
      if (kind === "deadline") timingRows.reverse();
      for (const [label, value, timingKind] of timingRows) {
        const row = node("div", `calendar-preview-${timingKind}`);
        row.append(label, value);
        dates.append(row);
      }
      const warning = node("p", "calendar-preview-warning"); warning.setAttribute("role", "status");
      const notesSection = node("section", "calendar-preview-notes"), notes = node("p"); notesSection.append(node("h3", "", "Notes"), notes);
      const error = node("p", "calendar-preview-error"); error.setAttribute("role", "alert"); error.hidden = true;
      const study = node("button", "secondary-button calendar-preview-study ocs-course-button", "OCS study resources");
      study.type = "button"; study.setAttribute("aria-haspopup", "dialog");
      const studyLink = node("a", "secondary-button calendar-preview-study ocs-course-button", "OCS study resources");
      studyLink.setAttribute("target", "_blank");
      studyLink.setAttribute("rel", "noopener noreferrer");
      const studyLinkIcon = node("span", "library-external", "↗");
      studyLinkIcon.setAttribute("aria-hidden", "true");
      studyLink.append(studyLinkIcon, node("span", "library-sr-only", " (opens in a new tab)"));
      const actions = node("footer", "calendar-preview-actions"), edit = node("button", "secondary-button", "Edit"), remove = node("button", "danger-button", "Delete schedule"), completeButton = node("button", "primary-button", "Mark complete");
      const confirmation = node("section", "calendar-preview-confirmation"), confirmTitle = node("h3", "", "Delete this schedule?");
      const confirmError = node("p", "calendar-preview-error"), confirmActions = node("div", "calendar-preview-confirmation-actions");
      const keepSchedule = node("button", "secondary-button", "Cancel"), confirmDelete = node("button", "danger-button", "Confirm delete");
      for (const [button, name] of [[edit, "edit"], [remove, "delete-schedule"], [keepSchedule, "keep-schedule"], [confirmDelete, "confirm-delete"], [completeButton, "complete"]]) { button.type = "button"; button.id = `calendar-preview-${name}`; }
      confirmation.id = "calendar-preview-schedule-confirmation";
      confirmation.hidden = true;
      confirmTitle.id = "calendar-preview-confirm-title";
      confirmation.setAttribute("aria-labelledby", confirmTitle.id);
      confirmError.setAttribute("role", "alert");
      remove.setAttribute("aria-controls", confirmation.id);
      remove.setAttribute("aria-expanded", "false");
      edit.dataset.buttonIcon = "pen";
      remove.dataset.buttonIcon = "trash";
      confirmDelete.dataset.buttonTone = "danger";
      completeButton.dataset.buttonIcon = "check";
      confirmActions.append(keepSchedule, confirmDelete);
      confirmation.append(confirmTitle, node("p", "", "Your task and any due date will stay."), confirmError, confirmActions);
      actions.append(edit, remove, completeButton);
      card.append(heading, status, dates, series, warning, notesSection, error, study, studyLink, actions, confirmation);
      const context = { id, source, workDate: previous?.kind === "work" ? previous.date : workDate, kind, owner: ownerKey(), view: viewKey(), generation: ++generation, element,
        launcherClass: ["task-row-info", "task-select", "task-edit", "schedule-item", "upcoming-item"].find(name => source?.classList?.contains(name)),
        returnDayList: previous?.type === "day-list" ? { date: previous.date, kind: previous.kind, phone: previous.phoneSource } : null,
        workStack: source?.closest?.(".calendar-work-stack-disclosure")?.previousElementSibling?.dataset.calendarWorkStack,
        fields: { title, meta, classBadge: classLabel, status, work, due, workValue, dueValue, dueLabel, addWork, addDue, jumpWork, jumpDue, series, warning, notesSection, notes, error, edit, study, studyLink,
          deleteSchedule: remove, confirmation, confirmError, keepSchedule, confirmDelete, complete: completeButton },
        busy: false, closing: false, anchor: motion?.capture?.(source) || null };
      dialog = context;
      function update() {
        element.className = "calendar-task-preview";
        delete element.dataset.dayListKind;
        for (const property of ["left", "top", "right", "bottom", "margin"]) element.style[property] = "";
        element.textContent = "";
        element.append(card);
        element.scrollTop = 0;
        render(context, task);
        if (previous) host.setupButtons?.(element);
      }
      if (!previous) update();
      show(context, dismiss, button => {
        if (button.disabled || button.hidden) return;
        if (button === study && context.study && current(context)) {
          const source = sourceFor(context);
          const openingAnchor = motion?.capturePreviewHandoff?.(element);
          close({ immediate: true, restoreFocus: false, afterClose: () => host.openStudy?.(context.study, task, source, openingAnchor) });
        } else if (button === edit) handoff(context, false);
        else if (button === addWork) handoff(context, true);
        else if (button === remove) {
          text(confirmError, "");
          setScheduleConfirmation(context, context.scheduleConfirmation ? null : scheduleSignature(taskFor(id)));
        }
        else if (button === keepSchedule) setScheduleConfirmation(context);
        else if (button === confirmDelete) return deleteSchedule(context);
        else if (button === addDue) handoff(context, false, true);
        else if ((button === jumpWork || button === jumpDue) && !button.hidden) {
          const navigate = host.practiceTask?.(id) ? host.navigatePracticeRelationship : host.navigateRelationship;
          navigate?.(id, context.workDate, button === jumpWork ? "work" : "deadline");
        }
        else if (button === completeButton) return complete(context);
      }, previous ? update : null);
      return true;
    }
    function allowCalendarDrop(source) {
      const context = dialog;
      if (context?.type !== "day-list" || context.kind !== "due" || !current(context) || context.closing) return;
      const element = context.element;
      if (!element.contains(source) || !element.open) return;
      const previousFocus = doc.activeElement;
      // The modal's transparent backdrop otherwise catches every calendar
      // drop. Keep the original row connected throughout the native gesture.
      context.passingCalendarDrop = true;
      element.setAttribute("data-pass-calendar-drop", "");
      element.close();
      element.show();
      return dropped => {
        if (!current(context) || context.closing) return;
        if (dropped) { close({ restoreFocus: false }); return; }
        element.close();
        element.showModal();
        context.passingCalendarDrop = false;
        element.removeAttribute("data-pass-calendar-drop");
        previousFocus?.focus({ preventScroll: true });
      };
    }
    return {
      open: openTaskDetails, openDayList, close, sync, allowCalendarDrop,
      get isOpen() { return Boolean(dialog?.element.open); },
      destroy() { destroyed = true; doc.defaultView?.removeEventListener?.("resize", onResize); close({ immediate: true, restoreFocus: false }); },
    };
  }
  return { create };
});
