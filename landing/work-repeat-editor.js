(() => {
  "use strict";

  function create(form) {
    const fields = form.elements;
    const mode = fields.workRepeatPreset;
    const frequency = fields.workRepeatFrequency;
    const end = fields.workRepeatEnd;
    const date = fields.scheduledDate;
    const optionDays = [...form.querySelectorAll('[name="workRepeatDay"]')];
    const custom = form.querySelector("#work-repeat-custom");
    const days = form.querySelector("#work-repeat-weekdays");
    const until = form.querySelector("#work-repeat-until");
    const count = form.querySelector("#work-repeat-count");
    const help = form.querySelector("#work-repeat-help");
    const motion = window.DuckExpansionMotion;
    const weekdays = [1, 2, 3, 4, 5];

    function display(section, visible, animate) {
      if (animate) motion.setExpanded(section, visible);
      else section.hidden = !visible;
      for (const input of section.querySelectorAll("input,select")) input.disabled = !visible || mode.disabled;
    }

    function render(animate = false) {
      if (!animate) motion.settleWithin(custom);
      const isCustom = mode.value === "custom";
      const wasCustom = motion.isExpanded(custom);
      const sections = [
        [days, frequency.value === "weekly"], [until, end.value === "until"], [count, end.value === "count"],
      ];
      if (isCustom && !wasCustom) {
        // The outer disclosure measures its destination on opening.
        for (const [section, visible] of sections) section.hidden = !visible;
      }
      display(custom, isCustom, animate);
      for (const [section, visible] of sections) {
        // Leave the children in place during the outer closing animation.
        if (!isCustom && wasCustom && animate) continue;
        display(section, isCustom && visible, animate && isCustom && wasCustom);
      }
      fields.workRepeatUntil.min = date.value;
      help.hidden = !mode.value && !mode.disabled;
      help.textContent = mode.disabled ? "Repeat requires an updated server."
        : "Completing the task ends the series. Alerts follow the first session or the dates you set.";
    }

    function startWeekday() {
      return date.value ? new Date(`${date.value}T12:00:00Z`).getUTCDay() : 1;
    }

    function read() {
      if (!mode.value || mode.disabled) return null;
      const rule = { frequency: mode.value, interval: 1 };
      if (mode.value === "weekdays") {
        rule.frequency = "weekly";
        rule.weekdays = weekdays;
      } else if (mode.value === "custom") {
        rule.frequency = frequency.value;
        rule.interval = Number(fields.workRepeatInterval.value);
        if (rule.frequency === "weekly") {
          rule.weekdays = optionDays.filter(input => input.checked).map(input => Number(input.value));
          if (!rule.weekdays.length) throw fieldError("Choose at least one day for weekly repeats.", optionDays[0]);
        }
        if (end.value === "until") {
          rule.until = fields.workRepeatUntil.value;
          if (!rule.until || rule.until < date.value) {
            throw fieldError("Choose a repeat end date on or after the first work date.", fields.workRepeatUntil);
          }
        }
        if (end.value === "count") rule.count = Number(fields.workRepeatCount.value);
      }
      return window.DuckWorkRepeat.normalize(rule, date.value);
    }

    function fieldError(message, control) {
      const error = new Error(message);
      error.control = control;
      return error;
    }

    function reset(rule, available) {
      mode.disabled = !available;
      const preset = rule?.interval === 1 && !rule.until && !rule.count;
      const hasWeekdays = rule?.weekdays?.length > 0;
      mode.value = !rule ? "" : preset && !hasWeekdays ? rule.frequency
        : preset && rule.frequency === "weekly" && String(rule.weekdays) === String(weekdays) ? "weekdays"
        : "custom";
      frequency.value = rule?.frequency || "weekly";
      fields.workRepeatInterval.value = rule?.interval || 1;
      end.value = rule?.until ? "until" : rule?.count ? "count" : "";
      fields.workRepeatUntil.value = rule?.until || "";
      fields.workRepeatCount.value = rule?.count || 10;
      const selected = rule?.weekdays || [startWeekday()];
      for (const input of optionDays) input.checked = selected.includes(Number(input.value));
      render();
    }

    mode.addEventListener("change", () => {
      if (mode.value === "custom") {
        for (const input of optionDays) input.checked ||= Number(input.value) === startWeekday();
      }
      render(true);
    });
    frequency.addEventListener("change", () => render(true));
    end.addEventListener("change", () => render(true));
    date.addEventListener("input", () => {
      fields.workRepeatUntil.min = date.value;
      if (mode.value !== "custom") {
        for (const input of optionDays) input.checked = Number(input.value) === startWeekday();
      }
    });
    form.addEventListener("click", event => {
      if (event.target.closest("[data-clear-work-time]")) reset(null, !mode.disabled);
    });
    return { reset, read };
  }

  window.DuckWorkRepeatEditor = Object.freeze({ create });
})();
