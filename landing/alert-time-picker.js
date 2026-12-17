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

  function bubbleOutline({ width, height, radius, depth }, side, tailX, tailY, x, y) {
    const right = x + width;
    const bottom = y + height;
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
    return `M ${x + radius} ${y}
      ${edge(x + radius, y, 1, 0, width - 2 * radius, side === "below" ? tailX - radius : undefined)}
      Q ${right} ${y} ${right} ${y + radius}
      ${edge(right, y + radius, 0, 1, height - 2 * radius, side === "left" ? tailY - radius : undefined)}
      Q ${right} ${bottom} ${right - radius} ${bottom}
      ${edge(right - radius, bottom, -1, 0, width - 2 * radius, side === "above" ? width - radius - tailX : undefined)}
      Q ${x} ${bottom} ${x} ${bottom - radius}
      ${edge(x, bottom - radius, 0, -1, height - 2 * radius, side === "right" ? height - radius - tailY : undefined)}
      Q ${x} ${y} ${x + radius} ${y} Z`.replace(/\s+/g, " ");
  }

  const leadGutter = 8;
  const leadScaleClearance = 8;
  const leadOpenDuration = 360;
  const leadCloseDuration = 200;
  const clampUnit = value => Math.max(0, Math.min(1, value));
  const mix = (from, to, t) => from + (to - from) * t;
  const smooth = value => {
    const t = clampUnit(value);
    return t * t * (3 - 2 * t);
  };

  function measureLead(control) {
    const { lead, leadPanel } = control;
    const rect = leadPanel.getBoundingClientRect();
    const value = lead.firstElementChild;
    const anchor = value.getBoundingClientRect();
    const style = getComputedStyle(value);
    const width = leadPanel.clientWidth, height = leadPanel.clientHeight;
    const anchorX = anchor.left + anchor.width / 2 - rect.left - leadPanel.clientLeft;
    const anchorY = anchor.top + anchor.height / 2 - rect.top - leadPanel.clientTop;
    const side = leadPanel.dataset.side;
    const from = {
      cx: anchorX, cy: anchorY, width: anchor.width, height: anchor.height,
      radius: Math.min(parseFloat(style.borderTopLeftRadius) || 0, anchor.width / 2, anchor.height / 2),
      depth: 0, clarity: 0, material: 0, sourceInk: 1,
    };
    const to = {
      cx: width / 2, cy: height / 2, width, height,
      radius: Math.min(20, width / 2, height / 2), depth: 9, clarity: 1, material: 1, sourceInk: 0,
    };
    const source = leadPanel.querySelector(".alert-lead-source-copy");
    source.textContent = value.textContent;
    for (const name of ["font", "line-height", "letter-spacing", "color", "padding", "text-decoration", "text-underline-offset", "overflow-wrap"]) {
      source.style.setProperty(name, style.getPropertyValue(name));
    }
    source.style.inlineSize = `${anchor.width}px`;
    leadPanel.style.setProperty("--alert-source-fill", style.backgroundColor);
    // The optical surface must cover both the value's painted rectangle and the expanded shell.
    const left = Math.min(-22, anchorX - anchor.width / 2 - 1);
    const top = Math.min(-22, anchorY - anchor.height / 2 - 1);
    const right = Math.max(width + 22, anchorX + anchor.width / 2 + 1);
    const bottom = Math.max(height + 22, anchorY + anchor.height / 2 + 1);
    const viewport = leadViewport(leadGutter);
    const available = Math.min(
      (rect.left - viewport.left) * 2 / width, (viewport.right - rect.right) * 2 / width,
      (rect.top - viewport.top) * 2 / height, (viewport.bottom - rect.bottom) * 2 / height,
    );
    control.geometry = { from, to, side, anchorX, anchorY, left, top, rebound: Math.max(0, Math.min(.042, available)) };
    leadPanel.style.setProperty("--alert-surface-left", `${left}px`);
    leadPanel.style.setProperty("--alert-surface-top", `${top}px`);
    leadPanel.style.setProperty("--alert-surface-width", `${right - left}px`);
    leadPanel.style.setProperty("--alert-surface-height", `${bottom - top}px`);
    for (const [name, value] of Object.entries(leadPoseStyles(control.geometry, to))) leadPanel.style.setProperty(name, value);
  }

  function leadPoseStyles(geometry, pose) {
    const { side, anchorX, anchorY, left, top } = geometry;
    const x = pose.cx - pose.width / 2, y = pose.cy - pose.height / 2;
    const outline = (originX, originY) =>
      `path("${bubbleOutline(pose, side, anchorX - x, anchorY - y, x - originX, y - originY)}")`;
    return {
      "--alert-bubble-outline": outline(left, top),
      "--alert-content-outline": outline(0, 0),
      "--alert-options-opacity": pose.clarity,
      "--alert-options-blur": `${5 * (1 - pose.clarity)}px`,
      "--alert-lead-material": pose.material,
      "--alert-source-ink": pose.sourceInk,
      "--alert-source-x": `${pose.cx}px`,
      "--alert-source-y": `${pose.cy}px`,
    };
  }

  function blendLead(from, to, progress) {
    return Object.fromEntries(Object.keys(to).map(key => [key, mix(from[key], to[key], progress)]));
  }

  function openLeadPose(geometry, ms) {
    const { from, to, side, rebound } = geometry;
    const travel = 1 - (1 - clampUnit(ms / 169)) ** 3;
    const fastGrowth = duration => 1 - (1 - clampUnit(ms / duration)) ** 2;
    const horizontal = side === "left" || side === "right";
    const seconds = Math.max(0, (ms - 169) / 1000);
    const angle = Math.atan(1 / .35), frequency = angle / .058;
    const decay = frequency * .35;
    const amplitude = rebound * Math.exp(decay * .058) / Math.sin(angle);
    const stretch = amplitude * Math.exp(-decay * seconds) * Math.sin(frequency * seconds)
      * (1 - smooth((seconds - .155) / .036));
    const width = mix(from.width, to.width, fastGrowth(horizontal ? 169 : 135)) + to.width * stretch;
    const height = mix(from.height, to.height, fastGrowth(horizontal ? 135 : 169)) + to.height * stretch;
    const radius = mix(from.radius, to.radius * (1 + stretch), smooth(ms / 169));
    return {
      cx: mix(from.cx, to.cx, travel), cy: mix(from.cy, to.cy, travel), width, height, radius,
      depth: to.depth * smooth((ms - 105) / 90),
      clarity: smooth((ms - 38) / 132), material: smooth(ms / 170),
      sourceInk: 1 - smooth((ms - 12) / 78),
    };
  }

  function readLeadPose(control) {
    const { transition, geometry } = control;
    if (transition?.animation?.playState === "paused") {
      // Unregistered path properties switch at the midpoint between samples.
      const index = Math.round(transition.animation.currentTime * transition.steps / transition.duration);
      return transition.poses[Math.min(index, transition.steps)];
    }
    return geometry.to;
  }

  function animateLead(control, open, sample, finish) {
    const duration = open ? leadOpenDuration : leadCloseDuration;
    const steps = Math.ceil(duration / 8);
    const poses = Array.from({ length: steps + 1 }, (_, index) => sample(duration * index / steps));
    motion.overlay(control.leadPanel, open, () => {
      control.transition = null;
      finish();
    }, {
      keyframes: poses.map(pose => leadPoseStyles(control.geometry, pose)),
      duration, easing: "linear", padDroppedFrames: true,
    });
    const animation = control.leadPanel.getAnimations().find(effect => effect.effect.target === control.leadPanel);
    if (animation) control.transition = { animation, poses, duration, steps };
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
    const start = readLeadPose(control);
    measureLead(control);
    animateLead(control, false, ms => blendLead(start, control.geometry.from, smooth(ms / leadCloseDuration)), conceal);
  }

  function leadViewport(gutter) {
    const viewport = window.visualViewport;
    const left = (viewport?.offsetLeft ?? 0) + gutter;
    const top = (viewport?.offsetTop ?? 0) + gutter;
    return {
      left, top,
      right: left + (viewport?.width ?? innerWidth) - gutter * 2,
      bottom: top + (viewport?.height ?? innerHeight) - gutter * 2,
    };
  }

  function placeLead(control) {
    const { lead, leadPanel } = control;
    // Reserve room on all sides so the whole bubble can grow around its center.
    const { left, top, right, bottom } = leadViewport(leadGutter + leadScaleClearance);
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
    const availableHeight = horizontal ? bottom - top : Math.max(roomAbove, roomBelow);
    leadPanel.style.setProperty("--alert-menu-max-body", `${Math.max(0, Math.min(availableHeight, 420) - 2)}px`);
    const height = leadPanel.offsetHeight;
    const x = side === "right" ? anchor.right + gap : side === "left" ? anchor.left - gap - width : anchor.left;
    const y = horizontal ? anchorY - height / 2 : side === "below" ? anchor.bottom + gap : anchor.top - gap - height;
    const panelLeft = Math.max(left, Math.min(x, right - width));
    const panelTop = Math.max(top, Math.min(y, bottom - height));
    leadPanel.style.left = `${panelLeft}px`;
    leadPanel.style.top = `${panelTop}px`;
    leadPanel.dataset.side = side;
    measureLead(control);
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
      ? readLeadPose(control) : null;
    motion.settleWithin(leadPanel);
    leadPanel.replaceChildren(picker.element);
    leadPicker = control;
    if (supportsPopover) {
      const outline = icon("");
      outline.setAttribute("class", "alert-lead-bubble-rim");
      outline.removeAttribute("viewBox");
      const source = node("span", "alert-lead-source-copy");
      source.setAttribute("aria-hidden", "true");
      leadPanel.append(outline, source);
      leadPanel.setAttribute("popover", "manual");
      leadPanel.hidden = leadPanel.inert = false;
      leadPanel.showPopover();
      lead.setAttribute("aria-expanded", "true");
      placeLead(control);
      const geometry = control.geometry;
      animateLead(control, true, ms => {
        if (start && ms < 169) return blendLead(start, geometry.to, smooth(ms / 169));
        return openLeadPose(geometry, ms);
      }, () => {
        if (leadPicker === control) placeLead(control);
      });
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
