(() => {
  "use strict";

  const app = window.DuckCalendarTutorialApp;
  const guide = document.querySelector("#calendar-tutorial");
  const calendarLauncher = document.querySelector("#calendar-tutorial-launcher");
  if (!app || !guide || !calendarLauncher) return;

  const calendar = document.querySelector("#planner-calendar");
  const taskPanel = document.querySelector("#daily-task-panel");
  const taskToolbar = document.querySelector("#calendar-library-toolbar");
  const tasksTab = document.querySelector("#calendar-tasks-tab");
  const axisSettings = document.querySelector("#axis-settings");
  const accountMenu = document.querySelector("#account-menu");
  const editor = document.querySelector("#task-modal");
  const editorError = editor.querySelector("#task-form-error");
  const motionControl = document.querySelector("#mascot-motion");
  const demoDuration = 4200;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const touchInput = matchMedia("(pointer: coarse)");
  const duck = guide.querySelector(".tutorial-duck");
  const coach = guide.querySelector(".tutorial-coach");
  const frameLayer = guide.querySelector(".tutorial-frames");
  const outlines = new Map();
  const heading = guide.querySelector("#tutorial-step-title");
  const instruction = guide.querySelector("#tutorial-instruction");
  const inputMeasure = document.createElement("canvas").getContext("2d");
  const navigation = document.querySelector(".tutorial-navigation");
  const progress = navigation.querySelector("#tutorial-progress");
  const actions = navigation.querySelector(".tutorial-actions");
  const exitButton = navigation.querySelector(".tutorial-exit");

  const mainSteps = [
    ["tasks-panel", "Meet the Tasks panel", "I’m Sigma. The Tasks panel keeps assignments beside your calendar. We’ll use temporary tasks to practice.", "point"],
    ["calendar-panel", "Meet Calendar", "Calendar shows when you plan to work and when assignments are due.", "point"],
    ["new-task", "Create a task", "Add task lets you keep track of an assignment before you’ve set a time to work on it.", "point"],
    ["schedule-task", "Schedule a task", "Dragging a task into Calendar gives it a work time.", "carry"],
    ["calendar-task", "Start from Calendar", "You can select an empty time in Calendar to create a task with that work time already set.", "point"],
    ["add-due", "Add a deadline", "You can add a deadline from a work block’s details.", "reach"],
    ["scheduling-done", "Task scheduling complete", "You can schedule a task from either the Tasks panel or Calendar.", "celebrate"],
    ["due-header", "Find deadlines", "The Due list shows what’s due on that day.", "reach"],
    ["move-due", "Change a deadline", "You can change a deadline in its details and keep the scheduled work in place.", "reach"],
    ["linked-work", "Find the connection", "Selecting a work block shows the line to its deadline.", "walk"],
    ["work-from-due", "Start with a deadline", "You can set aside work time from a deadline’s details.", "point"],
    ["deadlines-done", "Deadline practice complete", "The blue block shows work time. The red marker shows when the same task is due.", "celebrate"],
    ["tasks-page", "Meet the Tasks page", "The Tasks page brings all your assignments together.", "point"],
    ["review-task", "Review an assignment", "Each task opens its details, where you can see its schedule and status.", "point"],
    ["dashboard", "Meet Dashboard", "Dashboard gives you a quick look at your day.", "point"],
    ["dashboard-tasks", "Today’s tasks", "This list shows what you still need to finish today.", "point"],
    ["dashboard-schedule", "Today’s schedule", "This schedule shows the time you’ve set aside for work today.", "point"],
    ["dashboard-upcoming", "Upcoming deadlines", "This list shows which assignments are due soon.", "point"],
    ["dashboard-progress", "Daily progress", "The duck swims farther across the pond as you finish today’s tasks.", "stand"],
    ["dashboard-week", "This week", "The weekly view shows how your work and deadlines are spread across the week.", "point"],
    ["habits", "Meet Goals & habits", "Goals & habits lets you track a routine you want to keep.", "point"],
    ["create-habit", "Create a practice habit", "Add habit sets up a routine you can track by day.", "point"],
    ["check-habit", "Check in today", "A check-in records that you kept up with your habit today.", "point"],
    ["explore-done", "DuckPlan tutorial complete", "You’ve planned work, managed deadlines, and explored Tasks, Dashboard, and Habits.", "celebrate"],
  ];
  const axisSteps = [
    ["axis-link", "Find your Axis calendar link", "In Axis, open Calendar → Feed and copy My Calendars under Entire Calendar.", "point"],
    ["axis-settings", "Connect your calendar", "", "carry"],
    ["axis-imports", "Find imported assignments", "Assignments appear in Tasks and Calendar. Class schedules and school breaks appear in Calendar.", "celebrate"],
  ];
  const dashboardTargets = {
    "dashboard-tasks": "#dashboard-tasks-heading",
    "dashboard-schedule": "#dashboard-schedule-heading",
    "dashboard-upcoming": "#dashboard-upcoming-heading",
    "dashboard-progress": "#progress-pond",
    "dashboard-week": "#dashboard-week-heading",
  };
  const addTargets = "#plan-selected-date, #phone-add-task, #open-task-modal";
  const tasksTargets = "#phone-task-summary, #toggle-task-panel, #calendar-tasks-tab";
  const motionAllowed = () => !reduced.matches && motionControl?.checked !== false;
  const practiceDetails = () => document.querySelector('dialog[open][data-tutorial-practice-preview]');
  const habitEditor = () => document.querySelector('dialog[open][data-tutorial-practice-habit-editor]');
  const moreDialog = () => document.querySelector("#phone-more-dialog[open]");
  // The approved atlas tiles are 160px square. Each gesture keeps its own wing tip and angle.
  const wings = { point: [143, 76, .32], carry: [137, 86, .14], reach: [126, 28, 2.2] };
  let lesson = "", step = 0, active = false, snapshot = null, exploreReady = false;
  let day = "", first = null, second = null, dueOnly = null, edit = null, saved = false;
  let slotReady = false, linked = false, deadlineMoved = false, exploredTask = false, checkedHabit = false;
  let target = null, demonstrated = false, axisDemonstrated = false, prop = null, demo = null, lastDragSource = null;
  let frame = 0, movement, coachMovement, dismissal, targetDescription = "";
  let revealedInSurface = null, placement = null, heldPosition = null, pendingView = null, pendingDemo = null;
  const steps = () => lesson === "axis" ? axisSteps : mainSteps;
  const stepName = () => steps()[step]?.[0];
  const axisLauncher = () => axisSettings.querySelector("#axis-tutorial-launcher");
  const currentTask = () => second;
  const practiceItems = () => [first, second, dueOnly].filter(Boolean);

  function visible(element) {
    return element && !element.closest("[hidden], [inert]") && element.getClientRects().length && getComputedStyle(element).visibility !== "hidden";
  }

  function firstVisible(selector) {
    return [...document.querySelectorAll(selector)].find(visible) || null;
  }

  function practiceControl(kind, task = currentTask()) {
    return task && firstVisible(`#planner-calendar [data-calendar-kind="${kind}"][data-select-task="${task.id}"]`);
  }

  function practiceCard(task = first) {
    return task && firstVisible(`#daily-task-panel [data-drag-task="${task.id}"]`);
  }

  function dueHeader(task = currentTask()) {
    return task?.dueDate && firstVisible(`#view-calendar [data-day-list="due"][data-summary-date="${task.dueDate}"]`);
  }

  function preferredTime(ideal = stepName() === "schedule-task" ? "18:00" : "20:00") {
    const slots = [...calendar.querySelectorAll(`[data-slot-date="${day}"]`)];
    const available = slots.filter(slot => {
      const scheduled = [...slot.parentElement.querySelectorAll(".calendar-event-block, .timed-deadline-marker")];
      return !scheduled.some(event => slot.offsetTop < event.offsetTop + event.offsetHeight
        && slot.offsetTop + slot.offsetHeight > event.offsetTop);
    });
    return (available.length ? available : slots).sort((a, b) =>
      Math.abs(Number(a.dataset.slotTime.slice(0, 2)) - Number(ideal.slice(0, 2)))
      - Math.abs(Number(b.dataset.slotTime.slice(0, 2)) - Number(ideal.slice(0, 2))))[0] || null;
  }

  function navTarget(view) {
    return firstVisible(`.phone-nav-button[data-view="${view}"], .sidebar [data-view="${view}"]`);
  }

  function clearTarget() {
    if (!target) return;
    target.classList.remove("tutorial-target");
    target.removeAttribute("data-tutorial-touch-drag");
    if (targetDescription) target.setAttribute("aria-describedby", targetDescription);
    else target.removeAttribute("aria-describedby");
    target = null;
  }

  function markTarget(node) {
    const canDrag = Boolean(node && stepName() === "schedule-task" && first && !first.scheduledStart && node.dataset.dragTask === first.id);
    if (target === node) { node?.toggleAttribute("data-tutorial-touch-drag", canDrag); return; }
    clearTarget();
    if (!node) return;
    target = node;
    targetDescription = node.getAttribute("aria-describedby") || "";
    node.classList.add("tutorial-target");
    node.toggleAttribute("data-tutorial-touch-drag", canDrag);
    if (!targetDescription.split(" ").includes(instruction.id)) {
      node.setAttribute("aria-describedby", [targetDescription, instruction.id].filter(Boolean).join(" "));
    }
  }

  function targetForStep() {
    if (edit && editor.open) {
      const name = editor.querySelector('[name="title"]');
      if (!name.value.trim()) return name;
      if (edit.kind === "move-due" && editor.querySelector('[name="dueDate"]').value === edit.task.dueDate
        && editor.querySelector('[name="dueTime"]').value === edit.task.dueTime) return firstVisible('#task-modal [data-time-field="dueTime"]');
      if (edit.kind === "add-due" && !editor.querySelector('[name="dueDate"]').value) {
        return firstVisible('#task-modal [data-add-task-timing="due"], #task-modal [data-date-field="dueDate"]');
      }
      if (edit.kind === "work-from-due" && !editor.querySelector('[name="scheduledDate"]').value) {
        return firstVisible('#task-modal [data-add-task-timing="work"], #task-modal [data-date-field="scheduledDate"]');
      }
      return editor.querySelector("#save-task");
    }
    if (habitEditor()) {
      const field = habitEditor().querySelector('[name="title"]');
      return field.value.trim() ? habitEditor().querySelector('[type="submit"]') : field;
    }
    if (moreDialog() && stepName() === "habits") return firstVisible('#phone-more-dialog [data-view="goals"]');
    if (practiceDetails()) {
      const id = stepName() === "work-from-due" ? dueOnly?.id : currentTask()?.id;
      if (practiceDetails().dataset.dayListKind) {
        return firstVisible(`#calendar-task-preview [data-deadline-preview-task="${id}"]`);
      }
      const action = {
        "move-due": "edit", "add-due": "add-due", "linked-work": "show-due",
        "work-from-due": "add-work", "review-task": "complete",
      }[stepName()];
      return action ? firstVisible(`#calendar-preview-${action}`) : null;
    }
    switch (stepName()) {
      case "tasks-panel": return firstVisible(tasksTargets);
      case "calendar-panel": return firstVisible("#calendar-heading");
      case "new-task": return first ? practiceCard() || firstVisible(tasksTargets)
        : firstVisible("#plan-selected-date") || firstVisible(tasksTargets) || firstVisible(addTargets);
      case "schedule-task": return first?.scheduledStart ? practiceControl("work", first)
        : slotReady ? preferredTime() : practiceCard() || firstVisible(tasksTargets);
      case "calendar-task": return second ? practiceControl("work", second) : preferredTime();
      case "add-due": return second?.dueDate && practiceControl("deadline", second) || practiceControl("work", second);
      case "scheduling-done": return practiceControl("work", second) || firstVisible("#calendar-heading");
      case "due-header": return dueHeader() || practiceControl("deadline");
      case "move-due": return practiceControl("deadline") || dueHeader();
      case "linked-work": return practiceControl(linked ? "deadline" : "work");
      case "work-from-due": return practiceControl(dueOnly?.scheduledStart ? "work" : "deadline", dueOnly) || dueHeader(dueOnly);
      case "deadlines-done": return practiceControl("work") || firstVisible("#calendar-heading");
      case "tasks-page": return navTarget("tasks");
      case "review-task": return firstVisible("[data-tutorial-explore-task] .task-select");
      case "dashboard": return navTarget("home");
      case "habits": return navTarget("goals") || firstVisible("#phone-more-button");
      case "create-habit": return firstVisible("#personal-goals-root [data-pg-action=add-habit]");
      case "check-habit": return firstVisible("[data-tutorial-practice-habit] .pg-checkin.is-today");
      case "explore-done": return firstVisible("#personal-goals-root") || navTarget("calendar");
      case "axis-link": return firstVisible(".axis-guide summary") || firstVisible("#axis-heading");
      case "axis-settings": return firstVisible("#axis-form input, #connect-axis, #axis-sync-now") || firstVisible("#axis-heading");
      case "axis-imports": return firstVisible(".axis-import-note") || firstVisible("#axis-heading");
      default: return firstVisible(dashboardTargets[stepName()] || ".tutorial-no-anchor");
    }
  }

  function overlap(a, b) {
    return Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left))
      * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  }

  function intersect(a, b) {
    if (!a || !overlap(a, b)) return null;
    return { left: Math.max(a.left, b.left), right: Math.min(a.right, b.right),
      top: Math.max(a.top, b.top), bottom: Math.min(a.bottom, b.bottom) };
  }

  const clamp = (value, low, high) => Math.max(low, Math.min(value, high));

  function scrollBounds(scroller, anchor) {
    const clip = scroller.getBoundingClientRect().toJSON();
    if (scroller.id === "task-form") {
      const header = scroller.querySelector(".modal-heading"), footer = scroller.querySelector(".modal-actions");
      if (!header.contains(anchor)) clip.top = Math.max(clip.top, header.getBoundingClientRect().bottom);
      if (!footer.contains(anchor)) clip.bottom = Math.min(clip.bottom, footer.getBoundingClientRect().top);
    } else if (scroller === taskPanel && document.body.classList.contains("task-panel-open") && !taskToolbar.contains(anchor)) {
      clip.top = Math.max(clip.top, taskToolbar.getBoundingClientRect().bottom);
    } else if (scroller.classList.contains("calendar-timeline-scroller")) {
      const timeAxis = scroller.querySelector(".time-axis");
      if (timeAxis) clip.left = Math.max(clip.left, timeAxis.getBoundingClientRect().right);
    }
    return clip;
  }

  function visibleTarget(anchor, viewport) {
    if (!anchor) return null;
    const area = intersect(anchor.getBoundingClientRect(), viewport);
    const scroller = anchor.parentElement?.closest(".calendar-timeline-scroller, #task-form, #daily-task-panel, #calendar-task-preview, #account-menu, .pg-dialog-surface, #phone-more-dialog");
    return scroller ? intersect(area, scrollBounds(scroller, anchor)) : area;
  }

  function highlightSections(anchor) {
    if (!anchor) return [];
    const surface = anchor.closest("#axis-settings, #task-modal, #calendar-task-preview, #phone-more-dialog, #personal-goals-dialog");
    if (surface) return [surface];
    const tasksSection = visible(taskPanel) ? taskPanel : firstVisible(tasksTargets);
    if (taskPanel.contains(anchor) || anchor.matches(tasksTargets)) return [tasksSection || anchor];
    if (calendar.contains(anchor) || anchor.id === "calendar-heading" || anchor.matches('[data-day-list]')) {
      return stepName() === "schedule-task" && tasksSection ? [tasksSection, calendar] : [calendar];
    }
    const panel = anchor.closest(".dashboard-layout .panel, .tasks-panel, [data-tutorial-practice-habit]");
    return panel ? [panel] : [];
  }

  function drawOutlines(anchor, viewport, origin) {
    const sections = highlightSections(anchor);
    const targets = new Set(sections);
    if (anchor) targets.add(anchor);
    for (const [node, outline] of outlines) {
      if (!targets.has(node)) { outline.remove(); outlines.delete(node); }
    }
    for (const node of targets) {
      const area = visible(node) && visibleTarget(node, viewport);
      const bounds = node.getBoundingClientRect();
      const slot = node.classList.contains("calendar-slot");
      const inset = slot ? 4 : 1;
      const width = bounds.width - 2 * inset, height = bounds.height - 2 * inset;
      let outline = outlines.get(node);
      if (!area || width <= 0 || height <= 0) {
        if (outline) outline.hidden = true;
        continue;
      }
      if (!outline) {
        outline = document.createElement("div");
        outline.className = "tutorial-frame";
        frameLayer.append(outline);
        outlines.set(node, outline);
      }
      const section = sections.includes(node);
      const left = bounds.left + inset, top = bounds.top + inset;
      const crop = [area.top - top, bounds.right - inset - area.right, bounds.bottom - inset - area.bottom, area.left - left];
      const fallback = slot ? 9 : section ? 10 : 6;
      const style = getComputedStyle(node);
      outline.hidden = false;
      outline.dataset.kind = section ? "section" : "target";
      Object.assign(outline.style, {
        left: `${left - origin.left}px`, top: `${top - origin.top}px`, width: `${width}px`, height: `${height}px`,
        clipPath: crop.some(value => value > 0) ? `inset(${crop.map(value => `${Math.max(0, value)}px`).join(" ")})` : "",
      });
      for (const corner of ["borderTopLeftRadius", "borderTopRightRadius", "borderBottomRightRadius", "borderBottomLeftRadius"]) {
        outline.style[corner] = style[corner].replace(/calc\([^)]*\)|[\d.]+(?:px|%)/g, value =>
          parseFloat(value) === 0 ? `${fallback}px` : `max(1px, calc(${value} - ${inset}px))`);
      }
    }
  }

  function revealInSurface(anchor, scroller) {
    if (!anchor || !scroller) { revealedInSurface = null; return; }
    if (revealedInSurface === anchor) return;
    const item = anchor.getBoundingClientRect(), clip = scrollBounds(scroller, anchor);
    const available = clip.bottom - clip.top - 16;
    if (available <= 0) return;
    revealedInSurface = anchor;
    if (item.top >= clip.top + 8 && item.top + Math.min(item.height, available) <= clip.bottom - 8) return;
    scroller.scrollTop += item.top < clip.top + 8 ? item.top - clip.top - 8
      : item.top + Math.min(item.height, available) - clip.bottom + 8;
  }

  function gestureForTarget() {
    if (stepName() === "dashboard-progress"
      || duck.dataset.pose === "celebrate") return "";
    return Object.hasOwn(wings, duck.dataset.pose) ? duck.dataset.pose : "point";
  }

  function pointingPositions(area, size, preferred, bounded) {
    const positions = [];
    const poses = [...new Set([preferred, "point", "carry", "reach"])].map(pose => [pose, 0]);
    poses.push(["carry", 28]);
    for (const [pose, lean] of poses) {
      const [x, y, rise] = wings[pose];
      const angle = lean * Math.PI / 180, cos = Math.cos(angle), sin = Math.sin(angle);
      const localX = x - 80, localY = y - 80;
      const norm = Math.hypot(1, rise);
      const dy = (sin - rise * cos) / norm;
      for (const facing of [1, -1]) {
        const wingX = size * (.5 + facing * (localX * cos - localY * sin) / 160);
        const wingY = size * (.5 + (localX * sin + localY * cos) / 160);
        const dx = facing * (cos + rise * sin) / norm;
        const edge = facing === 1 ? area.left : area.right;
        const horizontalEdge = dy < 0 ? area.bottom : area.top;
        const entries = [];
        for (const part of [.12, .35, .5, .65, .88]) {
          entries.push([edge, area.top + (area.bottom - area.top) * part],
            [area.left + (area.right - area.left) * part, horizontalEdge]);
        }
        for (const [targetX, targetY] of entries) {
          const gap = 3;
          const sprite = bounded(targetX - dx * gap - wingX, targetY - dy * gap - wingY, size, size);
          const tipX = sprite.left + wingX, tipY = sprite.top + wingY;
          // Sample just ahead of the actual wing contour so the pose aims into the target.
          const touchX = tipX + dx * gap, touchY = tipY + dy * gap;
          const miss = Math.hypot(touchX - clamp(touchX, area.left, area.right),
            touchY - clamp(touchY, area.top, area.bottom));
          const shift = Math.hypot(touchX - targetX, touchY - targetY);
          positions.push({ sprite, pose, facing, lean, aim: miss * 430 + shift * 9 + (pose === preferred ? 0 : 65) + lean * 8 });
        }
      }
    }
    return positions;
  }

  function targetTextBounds(anchor, source) {
    if (anchor.matches('input:is([type="text"], [type="url"], [type="search"], :not([type])), textarea')) {
      const bounds = anchor.getBoundingClientRect(), style = getComputedStyle(anchor);
      const left = bounds.left + (parseFloat(style.paddingLeft) || 0);
      let right = bounds.right - (parseFloat(style.paddingRight) || 0);
      if (inputMeasure && anchor.matches("input") && style.textAlign !== "center" && style.direction !== "rtl") {
        inputMeasure.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        right = Math.min(right, left + inputMeasure.measureText(anchor.value || anchor.placeholder).width - anchor.scrollLeft + 14);
      }
      const content = intersect({ left: left - 6, right,
        top: bounds.top + (parseFloat(style.paddingTop) || 0), bottom: bounds.bottom - (parseFloat(style.paddingBottom) || 0) }, source);
      return content ? [content] : [];
    }
    const range = document.createRange();
    const text = document.createTreeWalker(anchor, NodeFilter.SHOW_TEXT);
    const rects = [...anchor.querySelectorAll("svg")].map(icon => icon.getBoundingClientRect());
    for (let node = text.nextNode(); node; node = text.nextNode()) {
      if (!node.textContent.trim()) continue;
      range.selectNodeContents(node);
      rects.push(...range.getClientRects());
    }
    return rects.map(rect => intersect(rect, source)).filter(Boolean);
  }

  function place() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    if (!active || pendingView && document.body.dataset.view !== pendingView) return;
    const previous = heldPosition || paintedPosition();
    const inEditor = Boolean(edit && editor.open);
    const habit = habitEditor();
    const details = practiceDetails() || habit || (stepName() === "habits" && moreDialog()) || null;
    const inSheet = !inEditor && !details && document.body.dataset.view === "calendar" && document.body.classList.contains("task-panel-open");
    const anchor = targetForStep();
    const host = inEditor ? editor : details || (inSheet ? taskPanel : document.body);
    guide.toggleAttribute("data-in-editor", Boolean(inEditor || details));
    guide.toggleAttribute("data-in-sheet", inSheet);
    guide.toggleAttribute("data-pond-guide", stepName() === "dashboard-progress");
    const habitSide = habit && innerWidth >= 780 && innerHeight <= 500;
    guide.toggleAttribute("data-habit-side", Boolean(habitSide));
    const hostChanged = guide.parentElement !== host;
    if (hostChanged) {
      const focused = guide.contains(document.activeElement) ? document.activeElement : null;
      host.append(guide);
      // A practice preview can detach before its native close event is delivered.
      details?.addEventListener("close", requestPlacement, { once: true });
      focused?.focus({ preventScroll: true });
    }
    markTarget(anchor);
    if (inEditor || habit) {
      const copy = formInstruction(anchor, habit);
      if (instruction.textContent !== copy) instruction.textContent = copy;
    }
    const pickerOpen = inEditor && editor.querySelector('dialog[open], .task-date-trigger[aria-expanded="true"], .timing-time-trigger[aria-expanded="true"], [popover]:popover-open');
    const otherDialog = !inEditor && !details && document.querySelector("dialog[open], #account-menu:popover-open");
    const surfaceMoving = (inEditor ? editor : details)?.hasAttribute("data-popup-motion")
      || (inEditor && editor.querySelector(".task-editor-timing [data-ui-expansion]"))
      || (inSheet && taskPanel.getAnimations().some(animation => animation.playState === "running"));
    // The real dialogs keep their own actions while the tutorial keeps its Exit.
    actions.hidden = Boolean(inEditor || details);
    guide.toggleAttribute("data-picker-open", Boolean(pickerOpen || otherDialog || surfaceMoving));
    if (surfaceMoving) requestPlacement();
    if (pickerOpen || otherDialog || surfaceMoving) {
      heldPosition = previous;
      if (demo) cancelDemo();
      return;
    }

    const scrollSurface = inSheet && taskPanel.contains(anchor) && !taskToolbar.contains(anchor) ? taskPanel
      : inEditor && anchor?.matches("[data-time-field], [data-date-field], [data-add-task-timing]") ? editor.querySelector("#task-form")
      : anchor?.closest("#calendar-task-preview, .pg-dialog-surface");
    revealInSurface(anchor, scrollSurface);

    const viewport = window.visualViewport;
    const phoneNav = document.querySelector(".phone-bottom-nav");
    const sheet = inSheet ? taskPanel.getBoundingClientRect() : null;
    const surface = sheet || (inEditor ? editor.getBoundingClientRect()
      : details?.id !== "phone-more-dialog" && !habitSide ? details?.getBoundingClientRect() : null);
    const viewportLeft = viewport?.offsetLeft || 0, viewportTop = viewport?.offsetTop || 0;
    const left = Math.max(viewportLeft, surface?.left ?? -Infinity) + 10;
    const top = Math.max(viewportTop, surface?.top ?? -Infinity) + 8;
    const right = Math.min(viewportLeft + (viewport?.width || innerWidth), surface?.right ?? Infinity) - 10;
    const viewportBottom = Math.min(viewportTop + (viewport?.height || innerHeight), surface?.bottom ?? Infinity);
    const navEdge = visible(phoneNav) && !surface && !details ? phoneNav.getBoundingClientRect().top : Infinity;
    const phoneNavTop = navEdge - 8;
    const bottom = Math.min(viewportBottom - 10, phoneNav.contains(anchor) ? Infinity : phoneNavTop);
    const quoteBottom = Math.min(bottom, phoneNavTop);
    duck.style.removeProperty("width");
    const size = duck.offsetWidth;
    coach.style.maxWidth = `${Math.max(0, right - left)}px`;
    const width = coach.offsetWidth, height = coach.offsetHeight;
    const box = (x, y, w, h) => ({left: x, top: y, right: x + w, bottom: y + h});
    const bounded = (x, y, w, h) => box(clamp(x, left, right - w), clamp(y, top, bottom - h), w, h);
    const bounds = box(left, top, right - left, bottom - top);
    const viewportBounds = { left: viewportLeft, top: viewportTop, right: viewportLeft + (viewport?.width || innerWidth),
      bottom: Math.min(viewportBottom, phoneNav.contains(anchor) ? Infinity : navEdge) };
    const origin = guide.getBoundingClientRect();
    drawOutlines(anchor, viewportBounds, origin);
    const source = visibleTarget(anchor, viewportBounds);
    const gesture = source && gestureForTarget();
    const targetCopy = gesture ? targetTextBounds(anchor, source) : [];
    const point = source ? {
      x: (source.left + source.right) / 2,
      y: (source.top + source.bottom) / 2,
    } : { x: right - width / 2, y: bottom - height - size };
    const nearby = inEditor ? '#task-modal :is(#save-task, #cancel-task, #close-task-modal, #task-form-error, [name="title"], .task-add-timing, .task-date-trigger, .timing-time-trigger, summary)'
      : details ? `#${details.id} :is(button, input, select, h2, dt, dd, .pg-repeat-days label, .pg-form-error, .pg-dialog-actions)`
        : '.calendar-toolbar :is(button, .calendar-title-copy), #phone-task-summary, [data-close-task-panel], #calendar-library-toolbar, .phone-bottom-nav, #account-menu:popover-open .account-menu-item, #account-menu:popover-open, .timeline-column :is(.calendar-event-block, .timed-deadline-marker), #axis-settings :is(h2, p, .connection-step, button), .sidebar .brand';
    const obstacles = [...document.querySelectorAll(nearby)].filter(node => node !== anchor && !guide.contains(node) && visible(node))
      .map(node => ({ rect: node.getBoundingClientRect(), weight: node.matches("#task-form-error, .pg-form-error") ? 100
        : node.matches("#save-task, .pg-dialog-actions, #personal-goals-dialog [type=submit]") ? 30
          : node.matches(".pg-repeat-days label") ? 125 : node.matches(".calendar-toolbar button") ? 8
        : node.matches("#axis-settings button, .account-menu-item") ? 3 : 1 }))
      .filter(({ rect }) => overlap(rect, bounds));
    const gap = 9;
    const positions = source ? [
      [source.left - size - gap, point.y - size / 2],
      [source.right + gap, point.y - size / 2],
      [point.x - size / 2, source.top - size - gap],
      [point.x - size / 2, source.bottom + gap],
      [source.left, source.top - size - gap],
      [source.right - size, source.top - size - gap],
      [source.left, source.bottom + gap],
      [source.right - size, source.bottom + gap],
      [point.x - size / 2, source.bottom + size + gap],
      [point.x - size / 2, source.top - size * 2 - gap],
    ] : [];
    const habitDays = habit?.querySelector(".pg-repeat-days");
    if (habitDays) {
      const days = habitDays.getBoundingClientRect();
      positions.push([days.left, days.bottom + gap], [days.right - size, days.bottom + gap]);
    }
    positions.push([left, top], [right - size, top], [left, bottom - size], [right - size, bottom - size]);
    const sizes = right - left < 460 || bottom - top < 420 ? [size, Math.max(32, Math.round(size * .72))] : [size];
    const sprites = gesture ? sizes.flatMap(diameter => pointingPositions(source, diameter, gesture, bounded))
      : positions.map(([x, y]) => ({ sprite: bounded(x, y, size, size), aim: 0 }));
    const candidates = sprites.flatMap(({ sprite, pose, facing, lean, aim }) => {
      const diameter = sprite.right - sprite.left;
      const cx = sprite.left + diameter / 2, cy = sprite.top + diameter / 2;
      const ink = box(sprite.left + diameter * .06, sprite.top + diameter * .06, diameter * .88, diameter * .90);
      const textCoverage = targetCopy.reduce((sum, rect) => sum + overlap(ink, rect), 0);
      return [
        [sprite.right + gap, cy - height / 2, "left"],
        [sprite.left - width - gap, cy - height / 2, "right"],
        [sprite.right + gap, sprite.bottom - height, "left"],
        [sprite.left - width - gap, sprite.bottom - height, "right"],
        [cx - width / 2, sprite.top - height - gap, "bottom"],
        [cx - width * .25, sprite.top - height - gap, "bottom"],
        [cx - width * .75, sprite.top - height - gap, "bottom"],
        [cx - width / 2, sprite.bottom + gap, "top"],
        [cx - width * .25, sprite.bottom + gap, "top"],
        [cx - width * .75, sprite.bottom + gap, "top"],
      ].map(([sx, sy, tail]) => {
        const quote = box(clamp(sx, left, right - width), clamp(sy, top, quoteBottom - height), width, height);
        const targetCover = source ? overlap(quote, source) : 0;
        const coverage = 95 * targetCover + (source ? 7 * overlap(sprite, source) : 0);
        const obstruction = obstacles.reduce((sum, { rect, weight }) => sum + weight * (overlap(quote, rect) + overlap(sprite, rect) * .6), 0);
        const tailDistance = tail === "left" ? quote.left - sprite.right : tail === "right" ? sprite.left - quote.right
          : tail === "top" ? quote.top - sprite.bottom : sprite.top - quote.bottom;
        const separation = Math.abs(tailDistance - gap) * 50;
        const distance = Math.hypot(cx - point.x, cy - point.y) * 4;
        const layout = coverage + obstruction * 2 + distance + separation + overlap(sprite, quote) * 125
          + aim + (size - diameter) * 40 + textCoverage * (anchor?.matches("input, textarea") ? 1100 : 30);
        return { sprite, quote, tail, pose, facing, lean, score: layout };
      });
    });
    const { sprite, quote, tail, pose, facing, lean } = candidates.reduce((best, option) => option.score < best.score ? option : best);
    const diameter = sprite.right - sprite.left;
    const destination = [sprite.left, sprite.top, diameter, quote.left, quote.top];
    const reposition = hostChanged || Boolean(heldPosition) || !placement
      || destination.some((point, index) => Math.abs(point - placement[index]) > 1);
    if (reposition) {
      if (demo) cancelDemo();
      stopTravel();
    }
    if (diameter !== size) duck.style.width = `${diameter}px`;
    duck.style.left = `${sprite.left - origin.left}px`;
    duck.style.top = `${sprite.top - origin.top}px`;
    if (pose) duck.dataset.gesture = pose;
    else duck.removeAttribute("data-gesture");
    duck.style.setProperty("--tutorial-facing", facing ?? (source && point.x < sprite.left + size / 2 ? -1 : 1));
    duck.style.setProperty("--tutorial-lean", `${lean || 0}deg`);
    coach.style.left = `${quote.left - origin.left}px`;
    coach.style.top = `${quote.top - origin.top}px`;
    coach.dataset.tail = tail;
    const side = tail === "left" || tail === "right";
    const pointOnEdge = side ? sprite.top + diameter * .45 - quote.top : sprite.left + diameter / 2 - quote.left;
    coach.style.setProperty("--tutorial-tail", `${clamp(pointOnEdge, 12, (side ? height : width) - 12)}px`);
    if (reposition) moveFrom(previous, sprite, quote);
    placement = destination;
    heldPosition = null;
    if (pendingDemo && !movement) playDemo();
  }

  function requestPlacement() {
    if (active && !frame) frame = requestAnimationFrame(place);
  }

  function revealTarget({ focus = false } = {}) {
    const node = targetForStep();
    if (!node) return;
    const scroller = node.closest(".calendar-timeline-scroller");
    if (scroller) {
      const bounds = scroller.getBoundingClientRect(), item = node.getBoundingClientRect();
      const focusPosition = innerHeight < 500 ? .61 : .45;
      scroller.scrollTop += item.top + item.height / 2 - bounds.top - Math.min(bounds.height, innerHeight - bounds.top) * focusPosition;
      if (scroller.scrollWidth > scroller.clientWidth) {
        const visible = scrollBounds(scroller, node);
        const width = Math.min(item.width, Math.max(0, visible.right - visible.left - 16));
        if (item.left < visible.left + 8) scroller.scrollLeft += item.left - visible.left - 8;
        else if (item.left + width > visible.right - 8) scroller.scrollLeft += item.left + width - visible.right + 8;
      }
    } else if (node.closest("#axis-settings, .dashboard-layout, #view-tasks, #view-goals") && !node.closest("dialog")) {
      node.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
    }
    if (focus && node.matches("button,input")) node.focus({ preventScroll: true });
    place();
  }

  function paintedPosition() {
    return placement && !guide.hidden && !guide.hasAttribute("data-picker-open")
      ? { sprite: duck.getBoundingClientRect(), quote: coach.getBoundingClientRect() } : null;
  }

  function stopTravel() {
    movement?.cancel();
    coachMovement?.cancel();
    movement = coachMovement = null;
    duck.removeAttribute("data-travel");
  }

  function moveFrom(previous, next, nextCoach) {
    if (!previous || !motionAllowed() || !duck.animate) return;
    const dx = previous.sprite.left - next.left, dy = previous.sprite.top - next.top;
    const qx = previous.quote.left - nextCoach.left, qy = previous.quote.top - nextCoach.top;
    const distance = Math.hypot(dx, dy);
    const ratio = previous.sprite.width / (next.right - next.left) || 1;
    const longest = Math.max(distance, Math.hypot(qx, qy));
    if (longest < 2 && Math.abs(ratio - 1) < .02) return;
    if (distance > 45) duck.dataset.travel = dx > 0 ? "left" : "right";
    const timing = { duration: clamp(170 + longest * 1.18, 190, 800), easing: "cubic-bezier(.2,.65,.3,1)" };
    const walk = movement = duck.animate([
      { transform: `translate(${dx}px,${dy}px) scale(${ratio})` },
      { transform: "translate(0,0) scale(1)" },
    ], timing);
    coachMovement = coach.animate([
      { transform: `translate(${qx}px,${qy}px)` },
      { transform: "translate(0,0)" },
    ], timing);
    const finish = () => {
      if (movement !== walk) return;
      movement = coachMovement = null;
      duck.removeAttribute("data-travel");
      if (pendingDemo) requestPlacement();
    };
    walk.finished.then(finish, finish);
  }

  function button(label, action, primary = false) {
    const control = document.createElement("button");
    control.type = "button";
    control.className = primary ? "primary-button" : "secondary-button";
    control.dataset.tutorialAction = action;
    control.textContent = label;
    return control;
  }

  function addAction(label, action, primary) {
    actions.append(button(label, action, primary));
  }

  function finishedStep(name) {
    switch (name) {
      case "new-task": return Boolean(first);
      case "schedule-task": return Boolean(first?.scheduledStart);
      case "calendar-task": return Boolean(second);
      case "add-due": return Boolean(second?.dueDate);
      case "move-due": return deadlineMoved;
      case "linked-work": return linked;
      case "review-task": return exploredTask;
      case "create-habit": return app.havePracticeHabit?.();
      case "check-habit": return checkedHabit;
      default: return true;
    }
  }

  function formInstruction(anchor, habit) {
    if (habit) return anchor?.matches('[type="submit"]') ? "Save habit adds the routine to your habit list."
      : "A habit can repeat on the days you choose. Keep today selected to try a check-in.";
    if (anchor?.id === "save-task") return {
      "new-task": "Saving adds the assignment to your Tasks panel.",
      "calendar-task": "Saving adds the task to Calendar at the time you selected.",
      "add-due": "Saving adds the deadline to this assignment.",
      "move-due": "Saving changes the deadline and keeps the work time in place.",
      "work-from-due": "Saving adds the assignment’s work block to Calendar.",
    }[edit.kind];
    return {
      "new-task": "A task needs a name. You can add a schedule later.",
      "calendar-task": "The editor already has the time you selected in Calendar. The task just needs a name.",
      "add-due": "The due date sets the day this task needs to be finished.",
      "move-due": "The due time marks when the assignment needs to be finished.",
      "work-from-due": "Work time reserves a spot on Calendar for this assignment.",
    }[edit.kind];
  }

  function render({ bringIntoView = false, focus = false } = {}) {
    if (!active) return;
    const start = paintedPosition()?.sprite || heldPosition?.sprite;
    const inEditor = Boolean(edit && editor.open);
    const [name, title, words, pose] = steps()[step];
    let copy = words, expression = pose;
    const last = step === steps().length - 1;
    if (!dismissal) guide.hidden = false;
    guide.dataset.motion = motionAllowed() ? "on" : "off";
    guide.dataset.step = name;
    actions.replaceChildren();
    const habit = habitEditor();
    if (inEditor || habit) {
      expression = inEditor && !editorError.hidden ? "stand" : "point";
      copy = formInstruction(targetForStep(), habit);
    } else if (last) {
      addAction("Back", "back");
      addAction("Replay", "replay");
    } else if (lesson === "axis") {
      if (name === "axis-settings") {
        copy = document.querySelector("#axis-form") ? "Paste the overall Axis feed into Calendar link, then choose Link calendar."
          : document.querySelector("#connect-axis") ? "Once you’re signed in, this is where you can connect your private subscription link."
          : "Sync now checks your connected Axis calendar for updates.";
      }
      if (step > 0) addAction("Back", "back");
      if (name === "axis-settings" && motionAllowed() && document.querySelector("#axis-form")) addAction("Watch demo", "watch");
      addAction("Next", "next", true);
    } else {
      if (name === "schedule-task" && !first?.scheduledStart) {
        copy = slotReady ? "The time you select becomes this task’s work time."
          : practiceCard() ? touchInput.matches ? "You can drag a task to a work time, or tap it and select a time."
            : "You can drag a task to a work time, or select the task and then a time."
          : "Your new task is in the Tasks panel, ready to schedule.";
        if (motionAllowed() && (practiceCard() || lastDragSource)) addAction("Watch demo", "watch");
      } else if (name === "new-task" && first) {
        copy = "Your practice assignment is in Tasks and ready to schedule.";
      } else if (name === "schedule-task" && first?.scheduledStart) {
        copy = "Your practice assignment now has a work block on Calendar.";
      } else if (name === "calendar-task" && second) {
        copy = "Calendar saved the new task at the time you chose.";
      } else if (name === "add-due" && second?.dueDate) {
        copy = "Your second assignment now has both a work block and a deadline.";
      } else if (name === "new-task" && !firstVisible("#plan-selected-date") && firstVisible(tasksTargets)) {
        copy = "The Tasks panel contains Add task, where a new assignment begins.";
      } else if (name === "due-header" && practiceDetails()?.dataset.dayListKind) {
        copy = "The handle lets you schedule work for an assignment by dragging it into Calendar.";
      } else if (name === "add-due" && practiceDetails()) {
        copy = "Add due date sets a deadline for this work block’s assignment.";
      } else if (name === "move-due" && practiceDetails()) {
        copy = "Edit lets you move the deadline while keeping the work time.";
      } else if (name === "linked-work" && practiceDetails()) {
        copy = "Show due date jumps to the linked deadline when it’s out of view.";
      } else if (name === "linked-work" && linked) {
        copy = "The line connects this assignment’s work time to its deadline.";
      } else if (name === "review-task" && exploredTask) {
        copy = "Your practice task is marked complete.";
      } else if (name === "review-task" && practiceDetails()) {
        copy = "Mark complete records that an assignment is finished.";
      } else if (name === "habits" && firstVisible("#phone-more-button") && !moreDialog()) {
        copy = "On phones, you can find Goals & habits in More.";
      } else if (name === "work-from-due" && dueOnly?.scheduledStart) {
        copy = "Your assignment now has a work time and keeps its original deadline.";
      } else if (name === "work-from-due" && practiceDetails()) {
        copy = "Add work time puts this assignment on Calendar when you plan to work on it.";
      } else if (name === "check-habit" && checkedHabit) {
        copy = "Today’s check-in now appears in your habit history.";
      }
      if (step > 0) actions.prepend(button("Back", "back"));
      if (["schedule-task", "calendar-task", "add-due", "move-due", "linked-work", "work-from-due", "review-task", "check-habit"].includes(name)) addAction("Show me", "show");
      const needsPage = { "tasks-page": "tasks", dashboard: "home", habits: "goals" }[name];
      if (!needsPage && finishedStep(name)) addAction("Next", "next", true);
    }
    heading.textContent = title;
    instruction.textContent = copy;
    duck.dataset.pose = expression;
    progress.textContent = `${step + 1} of ${steps().length}`;
    exitButton.textContent = last ? "Done" : "Exit";
    exitButton.setAttribute("aria-label", exitButton.textContent === "Done" ? "Finish tutorial" : "Exit tutorial");
    exitButton.classList.toggle("primary-button", exitButton.textContent === "Done");
    exitButton.classList.toggle("secondary-button", exitButton.textContent !== "Done");
    updateDemoControl();
    if (bringIntoView) revealTarget();
    else place();
    if (name === "axis-settings" && !axisDemonstrated && start && target?.matches("#axis-form input")) {
      axisDemonstrated = true;
      pendingDemo = { source: start, task: null };
      requestPlacement();
    }
    if (focus && !inEditor && !habitEditor() && !practiceDetails()) {
      (actions.querySelector(".primary-button:not([hidden] *)") || heading).focus({ preventScroll: true });
    }
  }

  function cancelDemo({ settle = false } = {}) {
    if (settle && demo) heldPosition ||= paintedPosition();
    demo?.cancel();
    demo = pendingDemo = null;
    prop?.remove();
    prop = null;
    duck.removeAttribute("data-demo");
    updateDemoControl();
    if (settle) requestPlacement();
  }

  function updateDemoControl() {
    const control = actions.querySelector('[data-tutorial-action="watch"]');
    if (control) {
      control.textContent = demo ? "Pause demo" : "Watch demo";
      control.hidden = !motionAllowed();
    }
  }

  function revealSlot(node) {
    if (!node) return;
    const scroller = node.closest(".calendar-timeline-scroller");
    const bounds = scroller.getBoundingClientRect(), item = node.getBoundingClientRect();
    scroller.scrollTop += item.top + item.height / 2 - bounds.top - Math.min(bounds.height, innerHeight - bounds.top) * .56;
    if (item.right > bounds.right || item.left < scrollBounds(scroller, node).left) {
      scroller.scrollLeft += item.left - scrollBounds(scroller, node).left - 8;
    }
  }

  function showDrag(source, task) {
    if (!source || !motionAllowed()) return;
    const slot = preferredTime();
    if (!slot) return;
    cancelDemo({ settle: true });
    pendingDemo = { source, task, slot };
    revealSlot(slot);
    requestPlacement();
  }

  function playDemo() {
    const { source, task, slot } = pendingDemo;
    pendingDemo = null;
    if (!motionAllowed() || guide.hasAttribute("data-picker-open")) return;
    const viewport = window.visualViewport;
    const nav = document.querySelector(".phone-bottom-nav");
    const page = { left: viewport?.offsetLeft || 0, top: viewport?.offsetTop || 0,
      right: (viewport?.offsetLeft || 0) + (viewport?.width || innerWidth),
      bottom: Math.min((viewport?.offsetTop || 0) + (viewport?.height || innerHeight), visible(nav) ? nav.getBoundingClientRect().top : Infinity) };
    const end = visibleTarget(slot || target, page);
    if (!end) return;
    const resting = duck.getBoundingClientRect(), size = resting.width;
    const fromX = clamp(source.left + source.width / 2, page.left + 20, page.right - 20);
    const fromY = clamp(source.top + source.height / 2, page.top + 20, page.bottom - 16);
    const toX = (end.left + end.right) / 2, toY = (end.top + end.bottom) / 2;
    const direction = fromX <= toX ? 1 : -1;
    const wingX = size * (direction > 0 ? 137 / 160 : 1 - 137 / 160), wingY = size * 86 / 160;
    const start = `${fromX - resting.left - wingX}px ${fromY - resting.top - wingY}px`;
    const drop = `${toX - resting.left - wingX}px ${toY - resting.top - wingY}px`;
    const home = "translate(0, 0)";
    const ease = "ease-in-out";
    const timing = { duration: demoDuration, iterations: Infinity };
    const chip = prop = document.createElement("span");
    chip.className = task ? "tutorial-carried-task" : "tutorial-carried-task tutorial-link-token";
    chip.textContent = task ? task.title : "Sample iCal link";
    chip.setAttribute("aria-hidden", "true");
    const origin = guide.getBoundingClientRect();
    guide.insertBefore(chip, duck);
    const width = chip.offsetWidth, height = chip.offsetHeight;
    const chipPosition = (x, y) => ({
      left: clamp(direction > 0 ? x + 2 : x - width - 2, page.left + 6, page.right - width - 6),
      top: clamp(y - height - 6, page.top + 6, page.bottom - height - 6),
    });
    const pickup = chipPosition(fromX, fromY), release = chipPosition(toX, toY);
    chip.style.left = `${pickup.left - origin.left}px`;
    chip.style.top = `${pickup.top - origin.top}px`;
    const shift = `translate(${release.left - pickup.left}px, ${release.top - pickup.top}px)`;
    duck.style.setProperty("--tutorial-demo-duration", `${demoDuration}ms`);
    duck.style.setProperty("--tutorial-demo-approach", fromX >= resting.left + size / 2 ? 1 : -1);
    duck.style.setProperty("--tutorial-demo-return", toX <= resting.left + size / 2 ? 1 : -1);
    duck.dataset.demo = direction > 0 ? "right" : "left";
    chip.animate([
      { opacity: 0, transform: home, offset: 0 },
      { opacity: 0, transform: home, offset: .20 },
      { opacity: 1, transform: home, offset: .30, easing: ease },
      { opacity: 1, transform: shift, offset: .59 },
      { opacity: 1, transform: shift, offset: .66 },
      { opacity: 0, transform: shift, offset: .72 },
      { opacity: 0, transform: home, offset: 1 },
    ], timing);
    demo = duck.animate([
      { translate: "0px 0px", offset: 0 },
      { translate: "0px 0px", offset: .05, easing: ease },
      { translate: start, offset: .20 },
      { translate: start, offset: .30, easing: ease },
      { translate: drop, offset: .59 },
      { translate: drop, offset: .72, easing: ease },
      { translate: "0px 0px", offset: .88 },
      { translate: "0px 0px", offset: 1 },
    ], timing);
    updateDemoControl();
  }

  function open(kind) {
    if (active || document.querySelector("dialog[open]")) return;
    dismissal?.cancel();
    dismissal = null;
    clearExitPosition();
    active = true;
    lesson = kind;
    const launcher = kind === "axis" ? axisLauncher() : calendarLauncher;
    launcher?.setAttribute("aria-expanded", "true");
    if (kind === "main") snapshot = app.captureCalendar();
    restart();
    if (!reduced.matches) guide.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
  }

  function syncPractice(time = "", date = day) {
    app.showPractice(practiceItems(), { date, time });
  }

  function clearPractice() {
    first = second = dueOnly = null;
    app.endExplore?.({ immediate: true });
    app.restoreCalendar(snapshot);
  }

  function clearExitPosition() {
    duck.style.removeProperty("transform");
    duck.style.removeProperty("translate");
    coach.style.removeProperty("transform");
  }

  function stop({ restoreFocus = false, immediate = false } = {}) {
    if (!active) return;
    active = false;
    clearTarget();
    revealedInSurface = null;
    const willFade = !immediate && !reduced.matches && !guide.hasAttribute("data-in-editor");
    if (willFade) {
      duck.style.transform = getComputedStyle(duck).transform;
      duck.style.translate = getComputedStyle(duck).translate;
      coach.style.transform = getComputedStyle(coach).transform;
    }
    stopTravel();
    cancelDemo();
    placement = heldPosition = pendingView = null;
    const ending = lesson;
    const focusLauncher = () => {
      if (active || !restoreFocus) return;
      const launcher = ending === "axis" ? axisLauncher() : calendarLauncher;
      if (ending === "axis" && visible(launcher)) launcher.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
      (visible(launcher) ? launcher : navTarget(document.body.dataset.view) || firstVisible("#phone-more-button"))
        ?.focus({ preventScroll: true });
    };
    const waitingForEditor = editor.open && Boolean(edit);
    if (waitingForEditor && restoreFocus) editor.addEventListener("close", focusLauncher, { once: true });
    if (ending === "main") {
      app.dismissPracticeEditor();
      if (document.body.classList.contains("task-panel-open")) app.closeTasks();
      clearPractice();
    }
    lesson = "";
    step = 0;
    edit = null;
    (ending === "axis" ? axisLauncher() : calendarLauncher)?.setAttribute("aria-expanded", "false");
    const hide = () => {
      guide.hidden = true;
      frameLayer.replaceChildren();
      outlines.clear();
      guide.inert = false;
      guide.removeAttribute("data-in-editor");
      guide.removeAttribute("data-in-sheet");
      guide.removeAttribute("data-picker-open");
      document.body.append(guide);
      clearExitPosition();
      dismissal = null;
      if (!waitingForEditor) focusLauncher();
    };
    if (!willFade) hide();
    else {
      guide.inert = true;
      dismissal = guide.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120 });
      dismissal.finished.then(hide, () => { guide.inert = false; });
    }
  }

  function viewForStep(name) {
    if (name === "review-task" || name === "dashboard") return "tasks";
    if (name === "habits" || name in dashboardTargets) return "home";
    if (["create-habit", "check-habit", "explore-done"].includes(name)) return "goals";
    return "calendar";
  }

  function go(index) {
    if (!steps()[index]) return;
    heldPosition ||= paintedPosition();
    cancelDemo();
    step = index;
    const name = stepName();
    const view = lesson === "axis" ? "settings" : viewForStep(name);
    if (name === "tasks-page" && !exploreReady) {
      app.startExplore(second || first);
      exploreReady = true;
    }
    if (name === "create-habit") app.beginHabitPractice();
    if (name !== "schedule-task") slotReady = false;
    if (name === "calendar-panel") app.closeTasks();
    if (name === "due-header" && !dueOnly) {
      day = second.dueDate;
      dueOnly = makeTask("Practice reading", { dueDate: day, dueTime: second.dueTime === "22:15" ? "22:45" : "22:15" });
    }
    if (name === "due-header" || name === "move-due") syncPractice(second.dueTime, second.dueDate);
    if ((name === "linked-work" && !linked || name === "scheduling-done") && second?.scheduledStart) {
      syncPractice(second.scheduledStart.slice(11), second.scheduledStart.slice(0, 10));
    }
    if (name === "work-from-due") syncPractice(dueOnly.dueTime, dueOnly.dueDate);
    if (document.body.dataset.view !== view) {
      pendingView = view;
      app.goToView(view);
      return;
    }
    pendingView = null;
    render({ bringIntoView: true, focus: true });
    if (name === "schedule-task" && !first?.scheduledStart && !demonstrated && !touchInput.matches && practiceCard()) {
      const source = practiceCard().getBoundingClientRect();
      demonstrated = true;
      showDrag(source, first);
    }
  }

  function restart() {
    if (lesson === "main") {
      if (practiceItems().length || exploreReady) clearPractice();
      exploreReady = false;
      day = snapshot.date;
      syncPractice();
    }
    slotReady = linked = deadlineMoved = exploredTask = checkedHabit = demonstrated = axisDemonstrated = false;
    lastDragSource = null;
    go(0);
  }

  function makeTask(title, fields = {}) {
    return { id: `tutorial-${crypto.randomUUID()}`, title, durationMinutes: 60, completed: false, reminderChoice: "off", ...fields };
  }

  function openEditor(kind, source, { openingAnchor, addDueDate, reschedule, workDate, date, time } = {}) {
    if (edit) return;
    const task = kind === "work-from-due" ? dueOnly : kind === "move-due" ? currentTask() : kind === "add-due" ? second : null;
    const draft = task || { durationMinutes: 60, ...(date && time ? { scheduledStart: `${date}T${time}` } : {}) };
    const quick = kind === "new-task" && source.id === "plan-selected-date";
    edit = { kind, task };
    saved = false;
    const report = (message, field) => {
      editorError.textContent = message;
      editorError.hidden = false;
      render();
      field?.focus({ preventScroll: true });
      return false;
    };
    if (!app.openPracticeEditor(source, draft, fields => {
      const title = fields.title.value.trim();
      if (!title) return report("Enter a name for the practice task.", fields.title);
      const record = task || makeTask(title);
      const dueDate = fields.dueDate.value;
      const dueTime = fields.dueTime.value || "23:59";
      const work = fields.scheduledDate.value && fields.scheduledTime.value
        ? `${fields.scheduledDate.value}T${fields.scheduledTime.value}` : null;
      if (kind === "add-due" && !dueDate) return report("Choose a due date for the practice task.", editor.querySelector('[data-date-field="dueDate"]'));
      if (kind === "move-due" && (!dueDate || dueDate === task.dueDate && dueTime === task.dueTime)) {
        return report("Choose a different due date or time.", editor.querySelector('[data-time-field="dueTime"]'));
      }
      if (["calendar-task", "work-from-due"].includes(kind) && (!work || fields.workAllDay.checked)) {
        return report("Choose a date and a start time for practice work.", editor.querySelector('[data-date-field="scheduledDate"]'));
      }
      const end = fields.scheduledEndDate.value && fields.scheduledEndTime.value
        ? `${fields.scheduledEndDate.value}T${fields.scheduledEndTime.value}` : null;
      const schedule = { scheduledStart: work, scheduledEnd: end, durationMinutes: Number(fields.durationMinutes.value) || 60 };
      if (kind === "new-task") {
        first = { ...record, title, notes: quick ? fields.quickDescription.value : fields.notes.value };
      } else if (kind === "calendar-task") {
        second = { ...record, ...schedule, title, notes: fields.notes.value };
      } else if (kind === "work-from-due") {
        dueOnly = { ...task, ...schedule, title };
      } else {
        second = { ...record, dueDate, dueTime };
        if (kind === "move-due") deadlineMoved = true;
      }
      saved = true;
      return true;
    }, { quick, openingAnchor, addDueDate, reschedule, workDate })) {
      edit = null;
      return;
    }
    render();
  }

  new MutationObserver(() => { if (edit && active && editor.open && !saved) render(); })
    .observe(editorError, { attributes: true, attributeFilter: ["hidden"] });
  editor.addEventListener("input", requestPlacement);
  editor.addEventListener("transitionend", requestPlacement);
  new MutationObserver(records => {
    if (records.some(record => !guide.contains(record.target))) requestPlacement();
  }).observe(editor, { subtree: true, attributes: true, attributeFilter: ["open", "aria-expanded", "hidden", "data-popup-motion", "data-ui-expansion"] });
  editor.addEventListener("close", () => {
    if (!active || !edit) return;
    const { kind } = edit;
    edit = null;
    if (!saved) { render({ focus: true }); return; }
    saved = false;
    const time = kind === "move-due" ? second.dueTime : kind === "calendar-task" ? second.scheduledStart.slice(11) : "";
    const date = kind === "move-due" ? second.dueDate : ["calendar-task", "add-due"].includes(kind) ? second.scheduledStart.slice(0, 10) : day;
    syncPractice(time, date);
    if (kind === "work-from-due") render({ bringIntoView: true, focus: true });
    else go(step + 1);
  });

  function prepareSlot(card, { demonstrate = false } = {}) {
    const source = card?.getBoundingClientRect();
    if (source) lastDragSource = source;
    slotReady = true;
    app.closeTasks();
    requestAnimationFrame(() => {
      if (!active || stepName() !== "schedule-task") return;
      render({ bringIntoView: true });
      revealTarget({ focus: true });
      if ((!demonstrated || demonstrate) && source) {
        demonstrated = true;
        showDrag(source, first);
      }
    });
  }

  function placeWork(task, date, time, durationMinutes = task.durationMinutes) {
    const next = { ...task, scheduledStart: `${date}T${time}`, scheduledEnd: null, durationMinutes };
    if (task === first) first = next;
    else if (task === second) second = next;
    else dueOnly = next;
    syncPractice(time, date);
    if (stepName() === "schedule-task") { day = date; go(step + 1); }
    else render({ bringIntoView: true, focus: true });
  }

  calendarLauncher.addEventListener("click", () => active ? stop({ restoreFocus: true }) : open("main"));
  axisSettings.addEventListener("click", event => {
    if (event.target.closest("#axis-tutorial-launcher")) {
      if (active) stop({ restoreFocus: true });
      else open("axis");
    } else if (active && lesson === "axis") requestPlacement();
  });
  new MutationObserver(() => {
    if (active && lesson === "axis") {
      axisLauncher()?.setAttribute("aria-expanded", "true");
      render();
    }
  }).observe(axisSettings, { childList: true, subtree: true });
  axisSettings.addEventListener("toggle", requestPlacement, true);
  accountMenu.addEventListener("toggle", requestPlacement);
  navigation.addEventListener("click", event => {
    const command = event.target.closest("[data-tutorial-action]")?.dataset.tutorialAction;
    if (!command || !active) return;
    if (command === "exit") stop({ restoreFocus: true });
    else if (command === "next") go(step + 1);
    else if (command === "back") go(step - 1);
    else if (command === "replay") restart();
    else if (command === "watch") {
      if (demo || pendingDemo) cancelDemo({ settle: true });
      else if (lesson === "axis") {
        pendingDemo = { source: axisLauncher().getBoundingClientRect(), task: null };
        requestPlacement();
      } else {
        const card = practiceCard();
        if (card && document.body.classList.contains("task-panel-open")) prepareSlot(card, { demonstrate: true });
        else if (card) showDrag(card.getBoundingClientRect(), first);
        else if (lastDragSource) showDrag(lastDragSource, first);
      }
    } else if (command === "show") {
      if (stepName() === "schedule-task" && !slotReady && !practiceCard()) targetForStep()?.click();
      revealTarget({ focus: true });
    }
  });

  document.addEventListener("pointerdown", event => {
    if ((demo || pendingDemo) && !guide.contains(event.target)) cancelDemo({ settle: true });
  }, true);

  document.addEventListener("click", event => {
    if (!active || !(event.target instanceof Element) || guide.contains(event.target)) return;
    const name = stepName();
    const add = event.target.closest(addTargets);
    const card = event.target.closest('[data-tutorial-practice-action="schedule"]');
    const slot = event.target.closest("[data-slot-date][data-slot-time]");
    const item = event.target.closest("[data-calendar-kind][data-select-task]");
    const task = item && practiceItems().find(record => item.dataset.selectTask === record.id);
    if (name === "new-task" && add && !edit) {
      event.stopImmediatePropagation();
      if (!first) openEditor(name, add);
    } else if (name === "schedule-task" && card?.dataset.dragTask === first?.id && !first?.scheduledStart) {
      event.stopImmediatePropagation();
      prepareSlot(card);
    } else if (slot && (name === "schedule-task" && slotReady || name === "calendar-task" && !second)) {
      event.stopImmediatePropagation();
      const { slotDate: date, slotTime: time } = slot.dataset;
      if (name === "schedule-task") placeWork(first, date, time);
      else openEditor(name, slot, { date, time });
    } else if (task) {
      event.stopImmediatePropagation();
      if (name === "linked-work" && item.dataset.calendarKind === "work" && task === currentTask()) {
        const wasLinked = linked;
        app.selectPracticeWork(item, task.id);
        linked = true;
        render({ focus: true });
        const due = practiceControl("deadline", task);
        if (!wasLinked && due && visibleTarget(due, { left: 0, top: 0, right: innerWidth, bottom: innerHeight })) return;
      }
      app.openPracticeDetails(item, task.id);
      requestAnimationFrame(() => render());
    } else if (name === "due-header" || name === "work-from-due" || name === "habits" || name === "create-habit" || name === "review-task") {
      requestAnimationFrame(() => { if (active && name === stepName()) render(); });
    }
  }, true);

  document.addEventListener("duckplan:tutorial-edit", ({ detail }) => {
    if (!active || !practiceItems().some(task => task.id === detail.id)) return;
    const name = stepName();
    if (name === "add-due" && detail.id === second?.id
      || name === "move-due" && detail.id === currentTask()?.id
      || name === "work-from-due" && detail.id === dueOnly?.id) openEditor(name, detail.source, detail);
  });
  document.addEventListener("duckplan:tutorial-work-drop", ({ detail }) => {
    if (!active) return;
    const name = stepName();
    const task = practiceItems().find(record => record.id === detail.id);
    if (task && (name === "schedule-task" && task === first && !first.scheduledStart
      || name === "due-header" && detail.sourceKind === "deadline" || name === "work-from-due" && task === dueOnly)) {
      placeWork(task, detail.date, detail.time, detail.durationMinutes);
    }
  });
  document.addEventListener("duckplan:tutorial-relationship", ({ detail }) => {
    if (active && stepName() === "linked-work" && detail.id === currentTask()?.id && detail.kind === "deadline") {
      linked = true;
      requestAnimationFrame(() => render({ bringIntoView: true, focus: true }));
    }
  });
  document.addEventListener("duckplan:tutorial-task-completed", ({ detail }) => {
    if (active && stepName() === "review-task") { exploredTask = detail.completed; render(); }
  });
  document.addEventListener("duckplan:tutorial-habit-created", () => {
    if (active && stepName() === "create-habit") go(step + 1);
  });
  document.addEventListener("duckplan:tutorial-habit-checked", ({ detail }) => {
    if (active && stepName() === "check-habit") { checkedHabit = detail.completed; render(); }
  });
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !active || event.defaultPrevented || document.querySelector("dialog[open], :popover-open")) return;
    if (document.body.classList.contains("task-panel-open")) return;
    event.preventDefault();
    stop({ restoreFocus: true });
  });
  const observer = new MutationObserver(records => {
    if (!active) return;
    if (records.some(record => record.target === document.body && record.attributeName === "data-view")) {
      const view = document.body.dataset.view;
      pendingView = null;
      const nextView = { "tasks-page": "tasks", dashboard: "home", habits: "goals" }[stepName()];
      if (lesson === "main" && nextView === view) go(step + 1);
      else if (view === (lesson === "axis" ? "settings" : viewForStep(stepName()))) {
        render({ bringIntoView: true, focus: true });
      } else stop({ immediate: true });
    } else if (["new-task", "schedule-task", "tasks-panel"].includes(stepName()) && records.some(record => record.attributeName === "class"
      && (record.oldValue || "").split(" ").includes("task-panel-open") !== document.body.classList.contains("task-panel-open"))) render();
    else requestPlacement();
  });
  observer.observe(document.body, { attributes: true, attributeOldValue: true, attributeFilter: ["class", "data-view"] });
  observer.observe(calendar, { childList: true, subtree: true });
  new MutationObserver(requestPlacement).observe(accountMenu, { attributes: true, attributeFilter: ["hidden", "inert", "data-popup-motion"] });
  taskPanel.addEventListener("transitionend", requestPlacement);
  new MutationObserver(() => {
    if (active && ["new-task", "schedule-task", "tasks-panel"].includes(stepName())) render();
  }).observe(tasksTab, { attributes: true, attributeFilter: ["aria-selected"] });
  document.addEventListener("planner:render", requestPlacement);
  document.addEventListener("input", event => { if (habitEditor()?.contains(event.target)) requestPlacement(); });
  document.addEventListener("scroll", requestPlacement, true);
  window.addEventListener("resize", requestPlacement);
  window.visualViewport?.addEventListener("resize", requestPlacement);
  window.visualViewport?.addEventListener("scroll", requestPlacement);
  const syncMotion = () => {
    if (!active) return;
    guide.dataset.motion = motionAllowed() ? "on" : "off";
    if (!motionAllowed()) { stopTravel(); cancelDemo(); }
    else if (stepName() === "schedule-task" && !first?.scheduledStart && practiceCard()) showDrag(practiceCard().getBoundingClientRect(), first);
    if (lesson === "axis" && stepName() === "axis-settings") render();
    updateDemoControl();
  };
  motionControl?.addEventListener("change", syncMotion);
  reduced.addEventListener?.("change", syncMotion);
  window.addEventListener("pagehide", () => stop({ immediate: true }));
  window.addEventListener("duckplan:planner-owner-change", () => stop({ immediate: true }));
})();
