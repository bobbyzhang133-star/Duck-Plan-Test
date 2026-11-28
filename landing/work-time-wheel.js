/* Inline work-time picker. The form's existing time fields own the saved values. */
(() => {
  "use strict";

  const form = document.querySelector("#task-form");
  const details = document.querySelector("#task-schedule-options");
  const modal = document.querySelector("#task-modal");
  const motion = window.DuckExpansionMotion;
  if (!form || !details || !modal || !motion) return;

  const format = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
  const hour12 = format.resolvedOptions().hour12;
  const numbers = digits => new Intl.NumberFormat(undefined, { minimumIntegerDigits: digits, useGrouping: false });
  const hours = numbers(hour12 ? 1 : 2);
  const minutes = numbers(2);
  const periods = [0, 12].map(hour =>
    format.formatToParts(new Date(Date.UTC(2000, 0, 1, hour))).find(part => part.type === "dayPeriod")?.value);
  const columnSpecs = {
    hour: { label: "Hour", values: Array.from({ length: hour12 ? 12 : 24 }, (_, i) => hours.format(hour12 ? i + 1 : i)) },
    minute: { label: "Minute", values: Array.from({ length: 60 }, (_, i) => minutes.format(i)) },
    dayPeriod: { label: "AM or PM", values: periods },
  };
  const order = format.formatToParts(new Date(Date.UTC(2000, 0, 1, 12)))
    .map(part => part.type).filter(type => Object.hasOwn(columnSpecs, type));
  let current = null;

  function make(tag, className, content) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (content) element.textContent = content;
    return element;
  }

  function currentIndex(column) {
    const height = column.options[0].offsetHeight;
    return height ? Math.max(0, Math.min(column.options.length - 1, Math.round(column.element.scrollTop / height))) : column.index;
  }

  function paint(column) {
    const index = currentIndex(column);
    column.options[column.index]?.classList.remove("selected");
    column.options[index].classList.add("selected");
    column.index = index;
    column.element.setAttribute("aria-valuenow", String(index % column.count + column.minimum));
    column.element.setAttribute("aria-valuetext", column.options[index].textContent);
  }

  function selectIndex(column, index) {
    const next = Math.max(0, Math.min(column.options.length - 1, index));
    column.element.scrollTo({ top: next * column.options[0].offsetHeight, behavior: "instant" });
    paint(column);
  }

  function createColumn(type) {
    const { label, values } = columnSpecs[type];
    const element = make("div", "work-wheel-column");
    const minimum = type === "hour" && hour12 ? 1 : 0;
    const cyclic = type !== "dayPeriod";
    const options = (cyclic ? [...values, ...values, ...values] : values)
      .map(value => make("div", "work-wheel-option", value));
    const count = values.length;
    const center = cyclic ? count : 0;
    const column = { element, options, minimum, count, center, index: 0 };
    element.tabIndex = 0;
    element.dataset.wheelPart = type;
    element.setAttribute("role", "spinbutton");
    element.setAttribute("aria-label", label);
    element.setAttribute("aria-valuemin", String(minimum));
    element.setAttribute("aria-valuemax", String(values.length - 1 + minimum));
    for (const option of options) option.setAttribute("aria-hidden", "true");
    element.append(...options);
    element.addEventListener("scroll", () => paint(column), { passive: true });
    if (cyclic) element.addEventListener("scrollend", () => {
      if (column.index < center || column.index >= center + count) {
        selectIndex(column, center + column.index % count);
      }
    });
    element.addEventListener("click", event => {
      const index = options.indexOf(event.target);
      if (index !== -1) selectIndex(column, index);
    });
    element.addEventListener("keydown", event => {
      const index = currentIndex(column);
      const steps = { ArrowUp: -1, ArrowDown: 1, PageUp: -5, PageDown: 5 };
      if (Object.hasOwn(steps, event.key)) {
        const next = index + steps[event.key];
        selectIndex(column, cyclic ? center + (next + count) % count : next);
      } else if (event.key === "Home") selectIndex(column, center);
      else if (event.key === "End") selectIndex(column, center + count - 1);
      else return;
      event.preventDefault();
    });
    return column;
  }

  function close({ apply = false, restoreFocus = false } = {}) {
    if (!current) return;
    const { input, panel, trigger, columns } = current;
    current = null;
    if (apply) {
      const hourIndex = currentIndex(columns.hour) % columns.hour.count;
      const hour = hour12 ? (hourIndex + 1) % 12 + currentIndex(columns.dayPeriod) * 12 : hourIndex;
      const minute = currentIndex(columns.minute) % columns.minute.count;
      const time = [hour, minute].map(part => String(part).padStart(2, "0")).join(":");
      if (input.value !== time) {
        input.value = time;
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }
    if (restoreFocus) trigger.focus({ preventScroll: true });
    motion.setExpanded(panel, false, { trigger });
  }

  function open(trigger) {
    if (current?.trigger === trigger) {
      close({ restoreFocus: true });
      return;
    }
    close();
    const panel = document.getElementById(trigger.getAttribute("aria-controls"));
    const input = form.elements[trigger.dataset.timeField];
    const columns = Object.fromEntries(order.map(type => [type, createColumn(type)]));
    const rail = make("div", "work-wheel-rail");
    const actions = make("div", "work-wheel-actions");
    const cancel = make("button", "text-link", "Cancel");
    const done = make("button", "text-link", "Done");
    cancel.type = done.type = "button";
    cancel.addEventListener("click", () => close({ restoreFocus: true }));
    done.addEventListener("click", () => close({ apply: true, restoreFocus: true }));
    rail.append(...order.map(type => columns[type].element));
    actions.append(cancel, done);
    panel.replaceChildren(rail, actions);
    panel.setAttribute("role", "group");
    panel.setAttribute("aria-label", `Choose ${trigger.getAttribute("aria-label").toLowerCase()}`);
    current = { panel, input, trigger, columns };
    const fallback = input.name === "scheduledEndTime" && form.elements.scheduledTime.value
      ? form.elements.scheduledTime.value : "09:00";
    const [hour, minute] = (input.value || fallback).split(":").map(Number);
    motion.setExpanded(panel, true, { trigger });
    selectIndex(columns.hour, columns.hour.center + (hour12 ? (hour % 12 || 12) - 1 : hour));
    selectIndex(columns.minute, columns.minute.center + minute);
    if (hour12) selectIndex(columns.dayPeriod, Math.floor(hour / 12));
    columns.hour.element.focus({ preventScroll: true });
    // Measure after the disclosure reaches full height so the sticky actions
    // don't cover the wheel in short viewports.
    const reveal = () => {
      if (current?.panel === panel && modal.open) panel.scrollIntoView({ block: "nearest", inline: "nearest" });
    };
    Promise.allSettled(panel.getAnimations().map(animation => animation.finished)).then(reveal);
  }

  form.addEventListener("click", event => {
    const trigger = event.target.closest("[data-time-field]");
    if (trigger) open(trigger);
    else if (event.target.closest("[data-clear-work-time]")) close();
  });
  form.addEventListener("input", event => {
    if (event.target.name === "workAllDay" && event.target.checked) close();
  });
  form.addEventListener("submit", () => close({ apply: true }), true);
  form.addEventListener("reset", () => close());
  form.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !current) return;
    event.preventDefault();
    close({ restoreFocus: true });
  });
  details.addEventListener("toggle", () => { if (!details.open) close(); });
  modal.addEventListener("close", () => close());
})();
