/* Reveal optional work and deadline sections within the task editor. */
(() => {
  "use strict";
  const form = document.getElementById("task-form");
  const modal = document.getElementById("task-modal");
  const expansion = window.DuckExpansionMotion;
  const sections = [
    { kind: "work", sectionId: "task-schedule-options", fields: ["scheduledDate", "scheduledTime", "scheduledEndDate", "scheduledEndTime"] },
    { kind: "due", sectionId: "task-deadline-options", fields: ["dueDate", "dueTime"] },
  ].map(config => ({
    ...config,
    section: document.getElementById(config.sectionId),
    launcher: form.querySelector(`[data-add-task-timing="${config.kind}"]`),
  }));

  function hasDraft(config) {
    return config.fields.some(name => Boolean(form.elements[name].value))
      || (config.kind === "work" && form.elements.workAllDay.checked);
  }

  function sync() {
    for (const config of sections) {
      const { section, launcher } = config;
      const drafted = hasDraft(config);
      const present = section.open || drafted;
      const restoreFocus = !present && modal.open && !modal.inert && section.contains(document.activeElement);
      launcher.hidden = present;
      section.hidden = !present;
      if (restoreFocus) launcher.focus({ preventScroll: true });
    }
  }

  function prefillFromLinkedTiming(config, workDate) {
    if (hasDraft(config)) return;
    const fields = form.elements;
    const model = window.DuckPlannerModel;
    const source = config.kind === "work"
      ? model.deadlineAt({ dueDate: fields.dueDate.value, dueTime: fields.dueTime.value })
      : fields.scheduledDate.value && `${workDate || fields.scheduledDate.value}T${fields.workAllDay.checked ? model.DEFAULT_DEADLINE_TIME : fields.scheduledTime.value}`;
    const [date, time] = (source || "").split("T");
    if (!date || !time) return;
    fields[config.fields[0]].value = date;
    fields[config.fields[1]].value = time;
    fields[config.fields[0]].dispatchEvent(new Event("input", { bubbles: true }));
  }

  function reveal(config, workDate, prepare = false) {
    if (!config || config.launcher.hidden) return false;
    const { section, launcher, fields } = config;
    prefillFromLinkedTiming(config, workDate);
    launcher.hidden = true;
    section.hidden = false;
    const target = window.DuckTaskDatePicker?.triggerFor(fields[0]) || form.elements[fields[0]];
    if (prepare) section.open = true;
    else {
      expansion.setExpanded(section, true, { reveal: target });
      target.focus({ preventScroll: true });
    }
    return true;
  }

  for (const config of sections) {
    config.launcher.addEventListener("click", () => reveal(config));
    config.section.addEventListener("toggle", sync);
  }
  form.addEventListener("reset", () => queueMicrotask(sync));
  for (const type of ["input", "change"]) form.addEventListener(type, sync);
  window.DuckTaskTimingPanel = Object.freeze({
    sync,
    prepareMissingField(name, workDate) {
      return reveal(sections.find(config => config.fields[0] === name), workDate, true);
    },
    openForMissingField(name, workDate) {
      return reveal(sections.find(config => config.fields[0] === name), workDate);
    },
  });
  sync();
})();
