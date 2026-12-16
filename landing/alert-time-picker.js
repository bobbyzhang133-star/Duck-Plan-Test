/* Bind alert fields to the timing menu, time wheel, and inline calendar. */
(() => {
  "use strict";

  const motion = window.DuckExpansionMotion;
  const calendar = window.DuckTaskDateCalendar;
  if (!motion || !calendar) return;

  const controls = new WeakMap();
  let leadPicker = null;
  const dateFormat = new Intl.DateTimeFormat(undefined, {
    weekday: "short", month: "short", day: "numeric", year: "numeric", calendar: "gregory", timeZone: "UTC",
  });
  const dateTimeFormat = new Intl.DateTimeFormat(undefined, {
    month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", calendar: "gregory", timeZone: "UTC",
  });
  const validWallTime = value => window.DuckWorkAlerts.validWallTime(value);
  const validDate = value => validWallTime(`${value}T00:00`);

  function node(tag, className, text = "") {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = text;
    return element;
  }

  function dateFromInput(input) {
    return validWallTime(input.value) ? input.value.slice(0, 10) : "";
  }

  function draftDate(input) {
    const existing = dateFromInput(input);
    if (existing) return existing;
    const model = window.DuckPlannerModel;
    const today = model.todayKey();
    const scheduled = input.form?.elements?.scheduledDate?.value;
    return validDate(scheduled) && scheduled >= today ? scheduled : model.addDays(today, 1);
  }

  function timeValue(input) {
    if (dateFromInput(input)) return input.value.slice(11);
    const workTime = input.form?.elements?.scheduledTime?.value;
    return !input.form?.elements?.workAllDay?.checked && /^([01]\d|2[0-3]):[0-5]\d$/.test(workTime || "") ? workTime : "09:00";
  }

  function leadLabel(minutes) {
    if (minutes === 0) return "At work start";
    for (const [size, unit] of [[10080, "week"], [1440, "day"], [60, "hour"], [1, "minute"]]) {
      if (minutes % size === 0) {
        const amount = minutes / size;
        return `${amount} ${unit}${amount === 1 ? "" : "s"} before work`;
      }
    }
  }

  function icon(path) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", "alert-timing-icon");
    const drawing = document.createElementNS(svg.namespaceURI, "path");
    drawing.setAttribute("d", path);
    svg.append(drawing);
    return svg;
  }

  function bubbleOutline(width, height, side, tailX, tailY, depth) {
    const start = 10, radius = Math.min(20, width / 2, height / 2);
    const right = start + width;
    const bottom = start + height;
    // Draw clockwise so the tail uses the same curve on every edge.
    function edge(x, y, dx, dy, length, tip) {
      const point = (along, out = 0) => `${x + dx * along + dy * out} ${y + dy * along - dx * out}`;
      const base = Math.min(11, length / 2);
      if (tip === undefined || base < 3) return `L ${point(length)}`;
      const center = Math.max(base, Math.min(length - base, tip));
      return `L ${point(center - base)}
        C ${point(center - base * .55)} ${point(center - base * .27, depth * .75)} ${point(center - 1, depth)}
        Q ${point(center, depth * 1.12)} ${point(center + 1, depth)}
        C ${point(center + base * .27, depth * .75)} ${point(center + base * .55)} ${point(center + base)}
        L ${point(length)}`;
    }
    return `M ${start + radius} ${start}
      ${edge(start + radius, start, 1, 0, width - 2 * radius, side === "below" ? tailX - radius : undefined)}
      Q ${right} ${start} ${right} ${start + radius}
      ${edge(right, start + radius, 0, 1, height - 2 * radius, side === "left" ? tailY - radius : undefined)}
      Q ${right} ${bottom} ${right - radius} ${bottom}
      ${edge(right - radius, bottom, -1, 0, width - 2 * radius, side === "above" ? width - radius - tailX : undefined)}
      Q ${start} ${bottom} ${start} ${bottom - radius}
      ${edge(start, bottom - radius, 0, -1, height - 2 * radius, side === "right" ? height - radius - tailY : undefined)}
      Q ${start} ${start} ${start + radius} ${start} Z`.replace(/\s+/g, " ");
  }

  function paintLead(control) {
    const { lead, leadPanel } = control;
    const rect = leadPanel.getBoundingClientRect();
    const anchor = lead.firstElementChild.getBoundingClientRect();
    const tailX = anchor.left + anchor.width / 2 - rect.left;
    const tailY = anchor.top + anchor.height / 2 - rect.top;
    const side = leadPanel.dataset.side;
    const outline = bubbleOutline(rect.width, rect.height, side, tailX, tailY, 9);
    leadPanel.style.setProperty("--alert-bubble-outline", `path("${outline}")`);
    // Pin the transform to the tip of the same contour the glass and rim use.
    const x = side === "right" ? -9 : side === "left" ? rect.width + 9
      : Math.max(31, Math.min(rect.width - 31, tailX));
    const y = side === "below" ? -9 : side === "above" ? rect.height + 9
      : Math.max(31, Math.min(rect.height - 31, tailY));
    leadPanel.style.transformOrigin = `${x}px ${y}px`;
  }

  const leadOvershoot = 44;
  const collapsedLead = "scale(.06)";

  function leadSpring(panel, from) {
    const viewport = window.visualViewport;
    const left = (viewport?.offsetLeft ?? 0) + 8;
    const top = (viewport?.offsetTop ?? 0) + 8;
    const right = left + (viewport?.width ?? innerWidth) - 16;
    const bottom = top + (viewport?.height ?? innerHeight) - 16;
    const rect = panel.getBoundingClientRect();
    const side = panel.dataset.side;
    const horizontal = side === "right" || side === "left";
    const room = side === "right" ? right - rect.right : side === "left" ? rect.left - left
      : side === "below" ? bottom - rect.bottom : rect.top - top;
    const length = (horizontal ? rect.width : rect.height) + 9;
    const extent = distance => {
      const scale = 1 + (distance > 0 ? Math.max(0, Math.min(distance, room)) : distance) / length;
      return horizontal ? `scale(${scale}, 1)` : `scale(1, ${scale})`;
    };
    return [
      { transform: from, easing: "cubic-bezier(.25,.1,.45,1)" },
      { transform: extent(leadOvershoot), offset: .59, easing: "cubic-bezier(.45,0,.55,1)" },
      { transform: extent(-26), offset: .82, easing: "cubic-bezier(.37,0,.64,1)" },
      { transform: extent(5), offset: .94, easing: "ease-out" },
      { transform: "scale(1)" },
    ];
  }

  function closeLead(restoreFocus = false) {
    if (!leadPicker) return;
    const control = leadPicker;
    const { lead, leadPanel } = control;
    leadPicker = null;
    if (restoreFocus && !lead.disabled) lead.focus({ preventScroll: true });
    if (typeof leadPanel.hidePopover !== "function" || !leadPanel.matches(":popover-open")) {
      motion.setExpanded(leadPanel, false, { trigger: lead });
      return;
    }
    lead.setAttribute("aria-expanded", "false");
    leadPanel.inert = true;
    const conceal = () => {
      leadSize.unobserve(leadPanel);
      leadPanel.hidePopover();
      leadPanel.hidden = true;
    };
    const anchor = lead.firstElementChild;
    if (!anchor.getClientRects().length) {
      motion.settleWithin(leadPanel);
      conceal();
      return;
    }
    motion.overlay(leadPanel, false, conceal, {
      keyframes: [{ transform: getComputedStyle(leadPanel).transform }, { transform: collapsedLead }],
      duration: 220,
    });
  }

  function placeLead(control) {
    const { lead, leadPanel } = control;
    const viewport = window.visualViewport;
    const gutter = 8;
    const left = (viewport?.offsetLeft ?? 0) + gutter;
    const top = (viewport?.offsetTop ?? 0) + gutter;
    const right = left + (viewport?.width ?? innerWidth) - gutter * 2;
    const bottom = top + (viewport?.height ?? innerHeight) - gutter * 2;
    const anchor = lead.firstElementChild.getBoundingClientRect();
    const gap = 10;
    const width = Math.min(244, right - left);
    const anchorY = anchor.top + anchor.height / 2;
    const roomAbove = anchor.top - gap - top;
    const roomBelow = bottom - anchor.bottom - gap;
    leadPanel.style.inlineSize = `${width}px`;
    const side = anchor.right + gap + width <= right ? "right"
      : anchor.left - gap - width >= left ? "left"
      : roomBelow >= roomAbove ? "below" : "above";
    const horizontal = side === "right" || side === "left";
    // Reserve room for the overshoot even when the portrait menu has to scroll.
    const availableHeight = horizontal ? bottom - top : Math.max(roomAbove, roomBelow) - leadOvershoot;
    leadPanel.style.setProperty("--alert-menu-max-body", `${Math.max(0, Math.min(availableHeight, 420) - 2)}px`);
    const height = leadPanel.offsetHeight;
    const x = side === "right" ? anchor.right + gap : side === "left" ? anchor.left - gap - width : anchor.left;
    const y = horizontal ? anchorY - height / 2 : side === "below" ? anchor.bottom + gap : anchor.top - gap - height;
    const panelLeft = Math.max(left, Math.min(x, right - width));
    const panelTop = Math.max(top, Math.min(y, bottom - height));
    leadPanel.style.left = `${panelLeft}px`;
    leadPanel.style.top = `${panelTop}px`;
    leadPanel.dataset.side = side;
    paintLead(control);
  }

  function openLead(control, options) {
    if (leadPicker === control) { closeLead(true); return; }
    if (control.lead.disabled) return;
    closeLead();
    control.lead.form.dispatchEvent(new CustomEvent("duck-wheel-open", { detail: control.lead }));
    const picker = window.DuckAlertOffsetPicker.create({
      ...options,
      onClose() { closeLead(true); },
    });
    const { lead, leadPanel } = control;
    const supportsPopover = typeof leadPanel.showPopover === "function";
    const start = supportsPopover && leadPanel.matches(":popover-open")
      ? getComputedStyle(leadPanel).transform : collapsedLead;
    motion.settleWithin(leadPanel);
    leadPanel.replaceChildren(picker.element);
    leadPicker = control;
    if (supportsPopover) {
      const outline = icon("");
      outline.setAttribute("class", "alert-lead-bubble-rim");
      outline.removeAttribute("viewBox");
      leadPanel.append(outline);
      leadPanel.setAttribute("popover", "manual");
      leadPanel.hidden = leadPanel.inert = false;
      leadPanel.showPopover();
      lead.setAttribute("aria-expanded", "true");
      placeLead(control);
      motion.overlay(leadPanel, true, () => {
        if (leadPicker === control) placeLead(control);
      }, { keyframes: leadSpring(leadPanel, start), duration: 860, easing: "linear", padDroppedFrames: true });
      leadSize.observe(leadPanel);
    } else {
      motion.setExpanded(leadPanel, true, { trigger: lead, reveal: picker.revealTarget });
    }
    picker.focus();
  }

  function createLeadControl(lead, id, labelId) {
    const leadPanel = node("div", "alert-lead-panel");
    leadPanel.hidden = true;
    leadPanel.id = `alert-lead-panel-${id}`;
    leadPanel.setAttribute("role", "dialog");
    leadPanel.setAttribute("aria-labelledby", labelId);
    lead.setAttribute("aria-controls", leadPanel.id);
    lead.setAttribute("aria-haspopup", "dialog");
    lead.setAttribute("aria-expanded", "false");
    const control = { lead, leadPanel };
    return control;
  }

  const addControls = new WeakMap();
  function chooseNotification(lead, { available, relative, exactError, onChoose }) {
    let control = addControls.get(lead);
    if (!control) {
      control = createLeadControl(lead, lead.id, lead.firstElementChild.id);
      lead.after(control.leadPanel);
      addControls.set(lead, control);
    }
    const draft = { form: lead.form, value: "" };
    const suggestedTime = `${draftDate(draft)}T${timeValue(draft)}`;
    function choose(entry) {
      closeLead(true);
      onChoose(entry);
    }
    openLead(control, {
      relative, available,
      onApply: minutesBefore => {
        if (available(minutesBefore)) choose({ at: null, minutesBefore });
      },
      exactChoice: {
        value: exactError(suggestedTime) ? "" : suggestedTime,
        error: exactError,
        apply: at => choose({ at }),
      },
    });
  }

  function sync(input, label, timing) {
    const control = controls.get(input);
    if (!control) return;
    const { trigger, value, lead, leadValue } = control;
    if (timing) {
      control.minutesBefore = timing.minutesBefore;
      control.linkedLabel = timing.linkedLabel;
      lead.hidden = !timing.available;
      trigger.hidden = Boolean(timing.available);
      if (control.source !== input) control.source.hidden = Boolean(timing.available);
      input.toggleAttribute("data-relative-alert", Number.isInteger(control.minutesBefore));
    }
    if (label) {
      trigger.setAttribute("aria-label", `${label} date and time`);
      lead.setAttribute("aria-label", `${label} timing`);
    }
    trigger.disabled = input.disabled;
    lead.disabled = input.disabled;
    if (leadPicker === control && (lead.hidden || lead.disabled)) closeLead();
    for (const [button, description] of [[trigger, value], [lead, leadValue]]) {
      if (input.getAttribute("aria-invalid") === "true") button.setAttribute("aria-invalid", "true");
      else button.removeAttribute("aria-invalid");
      button.setAttribute("aria-describedby", [description.id, input.getAttribute("aria-describedby")].filter(Boolean).join(" "));
    }
    const exactLabel = dateFromInput(input) ? dateTimeFormat.format(new Date(`${input.value}:00Z`)) : "";
    value.textContent = exactLabel || (Number.isInteger(control.minutesBefore) ? "Set a work start time" : "Choose date and time");
    leadValue.textContent = Number.isInteger(control.minutesBefore) ? leadLabel(control.minutesBefore)
      : control.linkedLabel || exactLabel || "Choose time before work";
  }

  function attach(input, label = "Alert") {
    if (!input?.parentElement || input.type !== "datetime-local") return null;
    if (controls.has(input)) {
      sync(input, label);
      return triggerFor(input);
    }
    input.id ||= input.name;
    if (!input.id) return null;
    const trigger = node("button", "alert-time-trigger");
    trigger.type = "button";
    trigger.dataset.timeField = input.id;
    trigger.setAttribute("aria-expanded", "false");
    const panel = node("div", "work-time-wheel alert-time-wheel");
    panel.id = `alert-time-panel-${input.id}`;
    panel.hidden = true;
    trigger.setAttribute("aria-controls", panel.id);
    const value = node("span", "alert-time-value");
    value.id = `alert-time-value-${input.id}`;
    const calendarIcon = icon("M7 3v4m10-4v4M4 9h16M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z");
    trigger.append(value, calendarIcon);
    const lead = node("button", "alert-lead-trigger");
    lead.type = "button";
    lead.hidden = true;
    if (!input.closest(".work-alert-main")) {
      lead.dataset.buttonIcon = input.closest("[data-alert-channel]")?.dataset.alertChannel === "notification" ? "mail" : "bell";
    }
    const leadValue = node("span", "alert-lead-value");
    leadValue.id = `alert-lead-value-${input.id}`;
    lead.append(leadValue);
    const control = createLeadControl(lead, input.id, leadValue.id);
    // Keep the native field in its original form/label while placing the
    // buttons outside labels, which avoids conflicting label activation.
    const source = input.closest("label") || input;
    source.after(lead, control.leadPanel, trigger, panel);
    input.hidden = true;
    Object.assign(control, { source, trigger, value, leadValue });
    controls.set(input, control);
    lead.addEventListener("click", () => openLead(control, {
      value: control.minutesBefore,
      onApply(minutes) {
        input.dispatchEvent(new CustomEvent("duck-alert-offset-change", { bubbles: true, detail: minutes }));
        closeLead(true);
      },
      onExact() {
        closeLead();
        trigger.click();
      },
    }));
    sync(input, label);
    return trigger;
  }

  function triggerFor(input) {
    const control = controls.get(input);
    if (control) return control.lead.hidden ? control.trigger : control.lead;
  }

  function renderDate({ input, date = draftDate(input), panel, onDate, registerCollapse }) {
    const section = node("div", "alert-time-date");
    const trigger = node("button", "task-date-trigger alert-time-date-trigger");
    trigger.type = "button";
    trigger.setAttribute("aria-label", "Date");
    trigger.setAttribute("aria-expanded", "false");
    const value = node("span", "task-date-value");
    value.id = `${panel.id}-date-value`;
    trigger.setAttribute("aria-describedby", value.id);
    trigger.append(value);
    const datePanel = node("div", "task-date-panel alert-time-date-panel");
    datePanel.id = `${panel.id}-date`;
    datePanel.hidden = true;
    datePanel.setAttribute("role", "group");
    datePanel.setAttribute("aria-label", "Choose alert date");
    trigger.setAttribute("aria-controls", datePanel.id);
    section.append(trigger, datePanel);

    function present() {
      value.textContent = dateFormat.format(new Date(`${date}T12:00:00Z`));
    }

    function collapse({ restoreFocus = false } = {}) {
      if (!motion.isExpanded(datePanel)) return false;
      if (restoreFocus) trigger.focus({ preventScroll: true });
      motion.setExpanded(datePanel, false, { trigger });
      return true;
    }

    trigger.addEventListener("click", () => {
      if (collapse({ restoreFocus: true })) return;
      const picker = calendar.create({
        value: date, today: window.DuckPlannerModel.todayKey(),
        onSelect(next) {
          date = next;
          onDate(next);
          present();
          collapse({ restoreFocus: true });
        },
      });
      datePanel.replaceChildren(picker.element);
      const day = picker.element.querySelector(".task-date-day[tabindex='0']");
      motion.setExpanded(datePanel, true, { trigger, reveal: day || true });
      picker.focus();
    });
    registerCollapse(collapse);
    present();
    return section;
  }

  const form = document.getElementById("task-form");
  const section = document.getElementById("task-alarm-options");
  const modal = form.closest("dialog");
  const reposition = () => {
    const panel = leadPicker?.leadPanel;
    if (typeof panel?.hidePopover === "function" && panel.matches(":popover-open") && !panel.dataset.uiExpansion) placeLead(leadPicker);
  };
  const leadSize = new ResizeObserver(entries => {
    for (const { target } of entries) {
      if (target === leadPicker?.leadPanel && !target.dataset.uiExpansion) placeLead(leadPicker);
    }
  });
  window.addEventListener("resize", reposition);
  window.visualViewport?.addEventListener("resize", reposition);
  form.addEventListener("scroll", reposition);
  document.addEventListener("pointerdown", event => {
    if (leadPicker && !leadPicker.lead.contains(event.target) && !leadPicker.leadPanel.contains(event.target)) closeLead();
  });
  function closeWithin(root) { if (leadPicker && root.contains(leadPicker.lead)) closeLead(); }
  form.addEventListener("duck-wheel-open", event => { if (leadPicker?.lead !== event.detail) closeLead(); });
  form.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !leadPicker || event.defaultPrevented) return;
    event.preventDefault();
    closeLead(true);
  });
  modal.addEventListener("cancel", event => {
    if (!leadPicker || event.defaultPrevented) return;
    event.preventDefault();
    closeLead(true);
  }, true);
  for (const event of ["reset", "submit"]) form.addEventListener(event, () => closeLead(), true);
  section.addEventListener("toggle", () => { if (!section.open) closeLead(); });
  modal.addEventListener("close", () => closeLead());
  window.DuckAlertTimePicker = Object.freeze({ attach, sync, triggerFor, timeValue, draftDate, renderDate, closeWithin, chooseNotification });
  attach(form?.elements.alarmAt, "Alarm");
  attach(form?.elements.notificationAt, "Notification");
})();
