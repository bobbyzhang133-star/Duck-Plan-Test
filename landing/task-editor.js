/* Optional timing sections and summaries for the shared Calendar/Tasks editor. */
(() => {
  "use strict";
  const form = document.querySelector("#task-form"), modal = document.querySelector("#task-modal");
  if (!form || !modal) return;
  const setText = (id, value) => { const node = document.getElementById(id); if (node && node.textContent !== value) node.textContent = value; };
  const work = document.querySelector("#task-schedule-options"), deadline = document.querySelector("#task-deadline-options");
  const expanded = section => window.DuckExpansionMotion?.isExpanded(section) ?? section.open;
  const shortDate = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
  const deadlineFormat = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
  function refresh() {
    const fields = form.elements;
    const date = fields.scheduledDate.value, time = fields.scheduledTime.value;
    const parsed = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T12:00:00`) : null;
    const day = parsed && Number.isFinite(parsed.getTime()) ? shortDate.format(parsed) : date;
    const workTime = /^\d{2}:\d{2}$/.test(time) ? new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(`2000-01-01T${time}:00`)) : "";
    const endDate = fields.scheduledEndDate.value, endTime = fields.scheduledEndTime.value;
    const endDay = /^\d{4}-\d{2}-\d{2}$/.test(endDate) ? shortDate.format(new Date(`${endDate}T12:00:00`)) : endDate;
    const endLabel = /^\d{2}:\d{2}$/.test(endTime) ? new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(`2000-01-01T${endTime}:00`)) : "";
    setText("task-work-summary", fields.workAllDay?.checked
      ? date ? `${day} · All day` : "Choose an all-day date"
      : date && time ? `${day} · ${workTime}${endDate && endLabel ? `–${endDate === date ? "" : `${endDay} · `}${endLabel}` : " · Choose an end time"}` : date ? `${day} · Choose a start time` : time || endDate || endTime ? "Choose a work date" : "Not scheduled");
    setText("task-work-label", date || time || endDate || endTime || expanded(work) ? "Work time" : "Add work time");
    if (!fields.workAllDay?.checked && !date && !time && !endDate && !endTime) setText("task-work-summary", expanded(work) ? "Choose a start and end time" : "Optional");
    setText("task-deadline-label", fields.dueDate.value || fields.dueTime.value || expanded(deadline) ? "Due date" : "Add due date");
    const deadlineTime = fields.dueTime.value || window.DuckPlannerModel.DEFAULT_DEADLINE_TIME;
    setText("task-deadline-summary", fields.dueDate.value ? `${shortDate.format(new Date(`${fields.dueDate.value}T12:00:00`))} · ${deadlineFormat.format(new Date(`2000-01-01T${deadlineTime}Z`))}` : expanded(deadline) ? "Choose a deadline" : "Optional");
    for (const section of [work, deadline]) section.querySelector("summary").setAttribute("aria-expanded", String(expanded(section)));
    const taskClass = fields.classId.selectedOptions[0]?.textContent;
    setText("task-detail-summary", `${taskClass || "No class"} · ${fields.priority.value}`);
    setText("task-time-summary", fields.actualMinutes.value === "" ? "No time logged" : `${fields.actualMinutes.value} min logged`);
    const alarm = fields.alarmEnabled.checked, notification = fields.notificationEnabled.checked;
    const alertDetails = document.getElementById("task-alert-summary")?.dataset;
    const alertSummary = alertDetails?.additionalAlertSummary || (alarm && notification ? "Alarm + notification" : alarm ? "Alarm only" : notification ? "Notification only" : "");
    const alertCount = Number(alertDetails?.alertCount ?? (Number(alarm) + Number(notification)));
    setText("task-alert-summary", alertSummary || "No alerts");
    const repeat = fields.workRepeatPreset?.value ? fields.workRepeatPreset.selectedOptions[0]?.label : "";
    const repeatSummary = document.getElementById("task-work-repeat-summary");
    const clearWork = document.querySelector("[data-clear-work-time]");
    const clearWasFocused = clearWork && document.activeElement === clearWork;
    if (clearWork) clearWork.hidden = !(date || time || endDate || endTime);
    if (clearWasFocused && clearWork.hidden) document.querySelector("#task-more-options > summary")?.focus({ preventScroll: true });
    if (repeatSummary) repeatSummary.hidden = !repeat;
    setText("task-work-repeat-summary", repeat ? `Repeats · ${repeat}` : "");
    const more = document.getElementById("task-more-summary");
    const deviceAlertStorage = document.getElementById("task-alert-storage-help");
    const parts = [deviceAlertStorage && !deviceAlertStorage.hidden && alertCount && "Device-only alerts",
      fields.workRepeatPreset?.disabled && "Repeat unavailable",
      fields.classId.value && taskClass, fields.priority.value !== "Medium" && `${fields.priority.value} priority`,
      alertCount > 1 ? `${alertCount} alerts` : alertSummary,
      fields.actualMinutes.value !== "" && `${fields.actualMinutes.value} min logged`, !date && repeat,
      fields.notes?.value.trim() && "Notes", fields.reminderChoice?.value !== undefined && fields.reminderChoice.value !== "default" && "Deadline reminder",
      (fields.importance?.value || (fields.urgency?.value && fields.urgency.value !== "auto")) && "Matrix settings"].filter(Boolean);
    if (more) {
      more.hidden = !parts.length;
      setText("task-more-summary", parts.join(" · "));
    }
  }
  for (const section of [work, deadline]) section.addEventListener("toggle", refresh);
  form.addEventListener("click", event => {
    if (event.target.closest("[data-clear-due-date]")) {
      clearDueDate();
      window.DuckExpansionMotion.setExpanded(deadline, false);
    } else if (event.target.closest("[data-clear-work-time]")) {
      window.DuckExpansionMotion.setExpanded(work, false);
    }
    refresh();
  });
  function clearDueDate() {
    form.elements.dueDate.value = ""; form.elements.dueTime.value = "";
    form.elements.dueDate.dispatchEvent(new Event("input", { bubbles: true }));
  }
  form.addEventListener("input", refresh);
  form.addEventListener("change", refresh);
  form.addEventListener("reset", () => queueMicrotask(refresh));
  new MutationObserver(refresh).observe(modal, { attributes: true, attributeFilter: ["open"] });
  for (const id of ["alarm-link-status", "notification-link-status"]) {
    const node = document.getElementById(id);
    if (node) new MutationObserver(refresh).observe(node, { childList: true, characterData: true, subtree: true });
  }
  refresh();
  window.DuckTaskEditorSummary = Object.freeze({ refresh });
})();
