(() => {
  "use strict";

  const launcher = document.querySelector("#calendar-tutorial-launcher");
  const dialog = document.querySelector("#calendar-tutorial");
  if (!launcher || !dialog || !window.DuckPlannerModel || !window.DuckCalendarRelationships) return;

  const model = window.DuckPlannerModel;
  const motion = window.DuckPopupMotion;
  const motionControl = document.querySelector("#mascot-motion");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const mascotMotionAllowed = () => !reduced.matches && motionControl?.checked !== false;
  const stage = dialog.querySelector(".tutorial-stage");
  const duck = dialog.querySelector(".tutorial-duck");
  const heading = dialog.querySelector("#tutorial-step-title");
  const instruction = dialog.querySelector("#tutorial-instruction");
  const progress = dialog.querySelector("#tutorial-progress");
  const footer = dialog.querySelector(".tutorial-actions");
  const practiceId = "tutorial-assignment";
  const slots = ["15:00", "16:00", "17:00"];
  const steps = [
    ["Meet your planner", "Tasks holds what you need to finish. Calendar shows when you’ll work and when it’s due.", "point"],
    ["Create an assignment", "Open Add task, name the assignment, and give it a deadline. We’ll plan the work next.", "point"],
    ["Schedule time to work", "Drag your task onto a time, or choose a time with a tap or the keyboard.", "carry"],
    ["Find the connection", "Select the blue work block to see how it connects to the red deadline.", "walk"],
    ["Move the deadline", "Drag the deadline from the upper row onto a time, or choose a new time. Check that your work block stays put.", "reach"],
    ["More ways to plan", "Pick a demonstration to see another way to schedule work or add a deadline.", "point"],
    ["You planned an assignment", "The blue block shows when you’ll work. The red diamond shows when it’s due.", "celebrate"],
  ];
  const axisSteps = [
    ["Find your Axis calendar", "Open your school’s Axis calendar. Find its calendar subscription or iCal option and copy the link.", "point"],
    ["Use the subscription link", "Sign in to DuckPlan. In Settings, paste your private calendar link under Axis and choose Connect Axis.", "carry"],
    ["See your assignments", "After connecting, imported assignments appear in DuckPlan. These assignments are examples.", "celebrate"],
  ];
  const demos = [
    {
      title: "Create work from a calendar slot", pose: "point",
      steps: [["Empty Calendar slot", "Choose 3:00 PM", "work"], ["Add task", "Name the assignment"], ["Work time", "Starts at 3:00 PM", "work"]],
    },
    {
      title: "Add a deadline from a work block", pose: "reach",
      steps: [["Work block", "Open the assignment", "work"], ["Add due date", "Choose a date and time"], ["Deadline", "Due at 7:00 PM", "due"]],
    },
    {
      title: "Find an existing deadline", pose: "walk",
      steps: [["Work block", "Select it to see the connection", "work"], ["Show due date", "Choose this when the deadline is offscreen"], ["Deadline", "DuckPlan brings it into view", "due"]],
    },
    {
      title: "Schedule work from a deadline", pose: "carry", prop: "Practice task",
      steps: [["Deadline", "Open the assignment", "due"], ["Add work time", "Choose a time or drag the deadline to a slot"], ["Work block", "Scheduled at 3:00 PM", "work"]],
    },
  ];
  const expressions = {
    stand: "reassuring",
    wave: "welcoming",
    walk: "curious",
    point: "attentive",
    carry: "focused",
    reach: "determined",
    sit: "patient",
    celebrate: "pleased",
  };
  const clock = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
  const day = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" });

  let lesson = "", step = 0, task, draft, editor = false, linked = false, closing = false, anchor;
  let demoIndex = -1, showTimer = 0, demoTarget, animation, propAnimation, drag, resizeFrame = 0;

  function freshTask() {
    return { id: practiceId, title: "", date: model.addDays(model.todayKey(), 1), due: "19:00", work: "" };
  }

  function timeLabel(time) {
    const date = new Date(2000, 0, 1, 0, model.minutesFromTime(time));
    return clock.format(date);
  }

  function dateLabel() {
    return day.format(model.fromDateKey(task.date));
  }

  function button(text, action, primary = false) {
    return `<button type="button" class="${primary ? "primary-button" : "secondary-button"}" data-tutorial-action="${action}">${text}</button>`;
  }

  function cancelPerformance({ keepTarget = false } = {}) {
    clearTimeout(showTimer);
    if (!keepTarget) {
      demoTarget?.classList.remove("tutorial-demo-target");
      demoTarget = null;
    }
    animation?.cancel();
    propAnimation?.cancel();
    animation = propAnimation = null;
    stage.querySelector(".tutorial-demo-map")?.classList.remove("is-playing");
    dialog.querySelector(".tutorial-prop")?.remove();
    duck.style.removeProperty("z-index");
    delete duck.dataset.facing;
  }

  function setPose(pose) {
    duck.dataset.pose = pose;
    duck.dataset.expression = expressions[pose];
  }

  function syncMascotMotion() {
    const allowed = mascotMotionAllowed();
    dialog.dataset.mascotMotion = allowed ? "on" : "off";
    if (!allowed) cancelPerformance({ keepTarget: true });
  }

  function perform(from, to, pose, prop = "", path = null) {
    cancelPerformance();
    setPose(pose);
    if (!from || !to || !mascotMotionAllowed() || !duck.animate) return;
    const art = duck.getBoundingClientRect(), start = from.getBoundingClientRect(), end = to.getBoundingClientRect();
    const left = art.left + art.width / 2, top = art.top + art.height / 2;
    const origin = [start.left + start.width / 2 - left, start.top + start.height / 2 - top];
    const dest = [end.left + end.width / 2 - left, end.top + end.height / 2 - top];
    const nearTarget = dest[0] - Math.sign(dest[0] - origin[0] || 1) * art.width * .5;
    const length = path?.getTotalLength();
    const bounds = path?.ownerSVGElement.getBoundingClientRect();
    const move = (x, y, angle = 0) => `translate(${x}px,${y}px) rotate(${angle}deg)`;
    const trip = length > 1 ? [0, .2, .4, .6, .8, 1].map((point, index) => {
      const position = path.getPointAtLength(point * length);
      return { transform: move(bounds.left + position.x - left, bounds.top + position.y - top - art.height * .35 - (index % 2) * 4), offset: .17 + index * .132 };
    }) : [
      { transform: move(...origin, -5), offset: .17 },
      { transform: move(...origin), offset: .28 },
      { transform: move(origin[0] + (nearTarget - origin[0]) * .24, origin[1] + (dest[1] - origin[1]) * .24 - 6, 5), offset: .4 },
      { transform: move(origin[0] + (nearTarget - origin[0]) * .55, origin[1] + (dest[1] - origin[1]) * .55, -4), offset: .54 },
      { transform: move(origin[0] + (nearTarget - origin[0]) * .77, origin[1] + (dest[1] - origin[1]) * .77 - 5, 4), offset: .65 },
      { transform: move(nearTarget, dest[1]), offset: .78 },
      { transform: move(nearTarget, dest[1]), offset: .85 },
    ];
    duck.dataset.facing = dest[0] < origin[0] ? "left" : "right";
    duck.style.zIndex = "5";
    const timing = { duration: 1500, easing: "linear" };
    animation = duck.animate([{ transform: move(0, 0), easing: "ease-out" }, ...trip, { transform: move(0, 0) }], timing);
    if (prop) {
      const chip = document.createElement("span");
      chip.className = `tutorial-prop ${pose === "reach" ? "tutorial-prop-due" : ""}`;
      chip.textContent = prop;
      chip.setAttribute("aria-hidden", "true");
      dialog.append(chip);
      const frame = dialog.getBoundingClientRect();
      chip.style.left = `${start.left + start.width / 2 - frame.left}px`;
      chip.style.top = `${start.top + start.height / 2 - frame.top}px`;
      propAnimation = chip.animate([
        { opacity: 0, transform: move(0, 3, -7) },
        { opacity: 0, transform: move(0, 0), offset: .17 },
        { opacity: 1, transform: move(0, 0), offset: .28 },
        { opacity: 1, transform: move(dest[0] - origin[0], dest[1] - origin[1]), offset: .78 },
        { opacity: 0, transform: move(dest[0] - origin[0], dest[1] - origin[1]), offset: .85 },
        { opacity: 0, transform: move(dest[0] - origin[0], dest[1] - origin[1]) },
      ], timing);
      propAnimation.finished.then(() => chip.remove(), () => {});
    }
    animation.finished.then(() => {
      duck.style.removeProperty("z-index");
      delete duck.dataset.facing;
    }, () => {});
  }

  function showEditor() {
    editor = true;
    draft ||= { ...task };
    render();
    stage.querySelector("[name=title]").focus();
  }

  function editorMarkup() {
    return `<form class="tutorial-form">
      <h3>Add task</h3>
      <label>Task name<input name="title" placeholder="Read chapter 4" maxlength="120" required></label>
      <fieldset class="tutorial-due-field">
        <legend>Due date</legend>
        <label>Date<input type="date" name="date" required></label>
        <label>Time<input type="time" name="due" required></label>
      </fieldset>
      <p class="tutorial-error" role="alert" hidden></p>
      <div class="tutorial-form-actions">${button("Cancel", "cancel-editor")}<button class="primary-button" type="submit">Add practice task</button></div>
    </form>`;
  }

  function workMarker() {
    return task.work ? `<button type="button" class="tutorial-marker tutorial-work" data-practice-id="${task.id}" data-tutorial-action="show-link" aria-pressed="${linked}">
      <span>Work · ${timeLabel(task.work)} – ${timeLabel(model.timeFromMinutes(model.minutesFromTime(task.work) + 30))}</span><strong data-practice-title></strong></button>` : "";
  }

  function dueMarker() {
    return task.title ? `<button type="button" class="tutorial-marker tutorial-due" data-practice-id="${task.id}" data-tutorial-action="show-link" aria-pressed="${linked}"><i aria-hidden="true"></i>
      <span>Due · ${timeLabel(task.due)}</span><strong data-practice-title></strong></button>` : "";
  }

  function boardMarkup() {
    const scheduling = step === 2, moving = step === 4;
    const targets = scheduling || moving;
    const taskCard = task.title && !task.work
      ? `<button type="button" class="tutorial-task-card" data-drag-kind="work" data-tutorial-action="focus-slot" aria-label="Choose work time for practice task"><strong data-practice-title></strong><span>Due · ${timeLabel(task.due)}</span></button>`
      : task.title ? `<div class="tutorial-task-card is-planned"><strong data-practice-title></strong><span>Scheduled · ${timeLabel(task.work)}</span></div>` : "";
    const upperDue = moving ? `<button type="button" class="tutorial-deadline-source" data-drag-kind="due" data-tutorial-action="focus-slot" aria-label="Choose a new deadline time"><i aria-hidden="true"></i><span>Due · ${timeLabel(task.due)}</span><strong data-practice-title></strong></button>` : "";
    const dueFirst = task.work && model.minutesFromTime(task.due) < model.minutesFromTime(task.work);
    const markers = dueFirst ? dueMarker() + workMarker() : workMarker() + dueMarker();
    const times = slots.map(time => `<button type="button" class="tutorial-slot" data-time="${time}" data-tutorial-action="choose-slot" aria-label="${moving ? "Move deadline" : "Schedule work"} at ${timeLabel(time)}"><span>${timeLabel(time)}</span>${moving ? "Move deadline here" : "Schedule here"}</button>`).join("");
    return `<div class="tutorial-board">
      <section class="tutorial-tasks" aria-label="Practice Tasks">
        <h3>Tasks</h3>${step === 0 || step === 1 ? button("Add task", "add-task") : ""}${taskCard}
      </section>
      <section class="tutorial-calendar" aria-label="Practice Calendar">
        <div class="tutorial-calendar-heading"><h3>Calendar</h3><span>${dateLabel()}</span></div>
        ${upperDue}
        ${targets ? `<div class="tutorial-slots">${times}</div>` : ""}
        <div class="tutorial-timeline">
          ${markers}
          <svg class="calendar-relationship-line tutorial-relationship" data-local aria-hidden="true" hidden><path></path><circle r="4"></circle></svg>
        </div>
      </section>
    </div>`;
  }

  function alternativesMarkup() {
    const demo = demos[demoIndex];
    const choices = demos.map(({ title }, index) =>
      `<button type="button" class="secondary-button" data-tutorial-action="demo-${index}" aria-controls="tutorial-example" aria-pressed="${index === demoIndex}">${title}</button>`).join("");
    return `<div class="tutorial-alternatives">
      <div class="tutorial-demo-choices">${choices}</div>
      <div class="tutorial-demo-board" id="tutorial-example">
        ${demo ? `<ol class="tutorial-demo-map" role="list" aria-label="${demo.title}">${demo.steps.map(([label, detail, kind = ""]) =>
          `<li class="${kind ? `tutorial-${kind}` : ""}"><strong>${kind === "due" ? '<i aria-hidden="true"></i>' : ""}${label}</strong><span>${detail}</span></li>`).join("")}</ol>`
          : "<p>Choose a demonstration to play it.</p>"}
      </div>
    </div>`;
  }

  function axisMarkup() {
    return `<div class="tutorial-axis">
      <section class="tutorial-axis-card"><h3>School calendar</h3><span>Calendar subscription</span>
        <span class="tutorial-example-link${step === 0 ? " tutorial-demo-target" : ""}" data-example="axis-source">Sample iCal link</span>
      </section>
      <section class="tutorial-axis-card"><h3>DuckPlan Settings · Axis</h3>
        ${step < 2 ? `<span>Private Axis calendar link</span><div class="tutorial-example-link" data-example="axis-target">${step === 1 ? "Sample iCal link pasted" : "Subscription link goes here"}</div>` : ""}
        ${step === 1 ? "<span class='tutorial-axis-connect tutorial-demo-target'>Connect Axis</span>" : ""}
        ${step === 2 ? "<div class='tutorial-imports tutorial-demo-target'><strong>Example assignments</strong><span>Read chapter 4</span><span>Submit lab notes</span></div>" : ""}
      </section>
    </div>`;
  }

  function render({ focus = false } = {}) {
    cancelPerformance();
    resetDrag();
    const current = lesson === "calendar" ? steps[step] : lesson === "axis" ? axisSteps[step] : null;
    dialog.dataset.lesson = lesson;
    dialog.dataset.step = step;
    heading.textContent = current?.[0] || "Welcome to DuckPlan";
    instruction.textContent = current?.[1] || "I’ll show you how to plan an assignment. Practice changes are temporary.";
    progress.textContent = current ? `${step + 1} of ${(lesson === "calendar" ? steps : axisSteps).length}` : "";
    setPose(editor ? "sit" : current?.[2] || "wave");
    if (!current) {
      stage.innerHTML = `<div class="tutorial-choices">
        <div><h3>Calendar &amp; Task Planning</h3><p>Add an assignment, schedule work, and move its deadline.</p>${button("Start Calendar lesson", "calendar", true)}</div>
        <div><h3>Axis Integration</h3><p>See where to find and use your school’s calendar link.</p>${button("Start Axis walkthrough", "axis")}</div></div>`;
    } else if (lesson === "axis") {
      stage.innerHTML = axisMarkup();
    } else {
      stage.innerHTML = editor ? editorMarkup() : step === 5 ? alternativesMarkup() : boardMarkup();
    }
    for (const title of stage.querySelectorAll("[data-practice-title]")) title.textContent = task?.title || "Practice assignment";
    if (editor) {
      const form = stage.querySelector("form");
      for (const field of ["title", "date", "due"]) form.elements[field].value = draft[field];
    }
    if (!current) footer.innerHTML = "";
    else {
      const end = step === (lesson === "axis" ? axisSteps.length - 1 : steps.length - 1);
      const manual = lesson === "axis" || [0, 3, 5].includes(step) && !editor;
      footer.innerHTML = button("Back", "back") +
        (lesson === "calendar" && [2, 4].includes(step) ? button("Show me", "show") : "") +
        (end ? button("Replay", "replay") + (lesson === "calendar" ? button("Axis tutorial", "axis") : "") +
          button("Done", "exit", true) : manual ? button(step === 5 ? demoIndex < 0 ? "Skip demos" : "Finish lesson" : "Next", "next", true) : "");
      if (lesson === "calendar" && step === 3) footer.querySelector("[data-tutorial-action=next]").disabled = !linked;
    }
    if (focus) {
      heading.focus({ preventScroll: true });
      dialog.querySelector(".tutorial-scroll").scrollTop = 0;
    }
    refreshLine();
  }

  function refreshLine() {
    const line = stage.querySelector(".tutorial-relationship");
    const work = stage.querySelector(".tutorial-marker.tutorial-work"), due = stage.querySelector(".tutorial-marker.tutorial-due i");
    if (!line) return;
    if (!linked || !work || !due || work.dataset.practiceId !== due.closest("[data-practice-id]").dataset.practiceId) { line.setAttribute("hidden", ""); return; }
    const bounds = line.parentElement.getBoundingClientRect();
    const diamond = due.getBoundingClientRect(), card = due.parentElement.getBoundingClientRect();
    const x = (diamond.left + diamond.right) / 2, y = (diamond.top + diamond.bottom) / 2;
    const endpoint = { left: x, right: card.right, top: card.top, bottom: card.bottom,
      clip: { left: x - 1, right: x + 1, top: y - 1, bottom: y + 1 } };
    const workBounds = work.getBoundingClientRect();
    const cardRoute = window.DuckCalendarRelationships.connectorRoute(workBounds, endpoint, bounds);
    const hitsDiamond = cardRoute && Math.abs(cardRoute.end.x - x) <= 1 && Math.abs(cardRoute.end.y - y) <= 1;
    const route = hitsDiamond ? cardRoute : window.DuckCalendarRelationships.connectorRoute(workBounds, diamond, bounds);
    if (!route) { line.setAttribute("hidden", ""); return; }
    const { start, end, controlA, controlB } = route;
    const point = ({ x, y }) => `${x - bounds.left} ${y - bounds.top}`;
    line.querySelector("path").setAttribute("d", `M ${point(start)} C ${point(controlA)}, ${point(controlB)}, ${point(end)}`);
    line.querySelector("circle").setAttribute("cx", end.x - bounds.left);
    line.querySelector("circle").setAttribute("cy", end.y - bounds.top);
    line.removeAttribute("hidden");
  }

  function go(index) {
    if (lesson === "calendar" && index <= 2) task.work = "";
    step = index;
    editor = false;
    demoIndex = -1;
    linked = lesson === "calendar" && index === 6;
    render({ focus: true });
    if (lesson === "calendar" && index === 0) {
      perform(stage.querySelector(".tutorial-tasks"), stage.querySelector(".tutorial-calendar"), "walk");
    }
    if (lesson === "calendar" && [2, 4].includes(index)) showDrag();
    if (lesson === "axis" && index === 1) {
      perform(stage.querySelector("[data-example=axis-source]"), stage.querySelector("[data-example=axis-target]"), "carry", "Sample iCal link");
    }
  }

  function start(kind) {
    lesson = kind;
    task = freshTask();
    draft = null;
    go(0);
  }

  function open() {
    if (closing || dialog.open || document.querySelector("dialog[open]")) return;
    lesson = "";
    step = 0;
    editor = linked = false;
    task = freshTask();
    draft = null;
    anchor = motion?.capture(launcher, false);
    syncMascotMotion();
    render();
    dialog.showModal();
    launcher.setAttribute("aria-expanded", "true");
    layoutForKeyboard();
    motion?.open(dialog, anchor);
    heading.focus({ preventScroll: true });
  }

  function close({ immediate = false } = {}) {
    if (!dialog.open) return;
    if (closing && !immediate) return;
    closing = true;
    dialog.inert = true;
    cancelPerformance();
    resetDrag();
    const finish = () => {
      dialog.close();
      delete dialog.dataset.keyboardViewport;
      dialog.inert = false;
      closing = false;
      task = draft = null;
      lesson = "";
      stage.replaceChildren();
      launcher.setAttribute("aria-expanded", "false");
      if (launcher.getClientRects().length) launcher.focus({ preventScroll: true });
    };
    if (immediate || !motion) {
      motion?.cancel(dialog);
      finish();
    } else motion.close(dialog, anchor, finish);
  }

  function chooseSlot(time) {
    if (!slots.includes(time)) return;
    if (step === 2) task.work = time;
    else if (step === 4) task.due = time;
    else return;
    go(step + 1);
    setPose("celebrate");
  }

  function showDrag() {
    const origin = stage.querySelector("[data-drag-kind]");
    const target = stage.querySelector(step === 4 ? ".tutorial-slot:last-child" : ".tutorial-slot");
    perform(origin, target, step === 2 ? "carry" : "reach", task.title);
    demoTarget = target;
    demoTarget?.classList.add("tutorial-demo-target");
    showTimer = setTimeout(() => demoTarget?.classList.remove("tutorial-demo-target"), mascotMotionAllowed() ? 1550 : 650);
  }

  function showConnection() {
    if (!task.work || !task.title || ![3, 6].includes(step)) return;
    linked = true;
    for (const marker of stage.querySelectorAll(".tutorial-marker")) marker.setAttribute("aria-pressed", "true");
    const next = footer.querySelector("[data-tutorial-action=next]");
    if (next) next.disabled = false;
    refreshLine();
    instruction.textContent = "The work block and deadline belong to the same assignment. They can have different times.";
    perform(stage.querySelector(".tutorial-marker.tutorial-work"), stage.querySelector(".tutorial-marker.tutorial-due"), "walk", "", stage.querySelector(".tutorial-relationship:not([hidden]) path"));
  }

  function showDemo(index) {
    const demo = demos[index];
    if (!demo) return;
    demoIndex = index;
    render();
    const chosen = stage.querySelector(`[data-tutorial-action="demo-${index}"]`);
    chosen.focus({ preventScroll: true });
    const beats = stage.querySelectorAll(".tutorial-demo-map li");
    perform(beats[0], beats[2], demo.pose, demo.prop);
    beats[0].parentElement.classList.add("is-playing");
    demoTarget = beats[2];
    demoTarget.classList.add("tutorial-demo-target");
  }

  launcher.addEventListener("click", open);
  dialog.addEventListener("cancel", event => { event.preventDefault(); close(); });
  dialog.addEventListener("click", event => {
    const control = event.target.closest("[data-tutorial-action]");
    if (!control || closing) return;
    const action = control.dataset.tutorialAction;
    if (action === "exit") close();
    else if (action === "calendar" || action === "axis") start(action);
    else if (action === "replay") start(lesson);
    else if (action === "back") {
      if (step > 0) go(step - 1);
      else { lesson = ""; render({ focus: true }); }
    } else if (action === "next") go(step + 1);
    else if (action === "show") showDrag();
    else if (action === "add-task") { if (step === 0) go(1); showEditor(); }
    else if (action === "cancel-editor") { editor = false; render(); stage.querySelector("[data-tutorial-action=add-task]").focus(); }
    else if (action === "choose-slot") chooseSlot(control.dataset.time);
    else if (action === "focus-slot") stage.querySelector(".tutorial-slot")?.focus();
    else if (action === "show-link") showConnection();
    else if (action.startsWith("demo-")) showDemo(Number(action.slice(5)));
  });
  stage.addEventListener("invalid", event => {
    if (editor && event.target.form?.matches(".tutorial-form")) setPose("stand");
  }, true);
  stage.addEventListener("input", event => {
    if (!editor || !Object.hasOwn(draft, event.target.name)) return;
    draft[event.target.name] = event.target.value;
    const { title, date, due } = event.target.form.elements;
    if (title.value.trim() && date.validity.valid && due.validity.valid) {
      stage.querySelector(".tutorial-error").hidden = true;
      setPose("sit");
    }
  });
  stage.addEventListener("submit", event => {
    if (!event.target.matches(".tutorial-form")) return;
    event.preventDefault();
    const fields = new FormData(event.target), title = fields.get("title").trim();
    const date = fields.get("date"), due = fields.get("due");
    if (!title || !window.DuckCalendarRelationships.validDate(date) || !/^\d\d:\d\d$/.test(due)) {
      const error = event.target.querySelector(".tutorial-error");
      error.textContent = "Enter a task name, date, and time.";
      error.hidden = false;
      setPose("stand");
      if (!title) event.target.elements.title.focus();
      return;
    }
    task = { ...freshTask(), title, date, due };
    draft = { ...task };
    go(2);
  });

  function resetDrag() {
    const gesture = drag;
    drag = null;
    gesture?.origin.classList.remove("tutorial-dragging");
    gesture?.target?.classList.remove("tutorial-drop-target");
    gesture?.ghost?.remove();
    return gesture;
  }

  function cancelDragGesture() {
    if (resetDrag()?.ghost) setPose(steps[step][2]);
  }

  stage.addEventListener("pointerdown", event => {
    const origin = event.target.closest("[data-drag-kind]");
    if (!origin || !event.isPrimary || event.button !== 0 || ![2, 4].includes(step)) return;
    cancelPerformance();
    drag = { origin, id: event.pointerId, x: event.clientX, y: event.clientY };
    origin.setPointerCapture(event.pointerId);
  });
  stage.addEventListener("pointermove", event => {
    if (drag?.id !== event.pointerId) return;
    if (!drag.ghost && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 7) return;
    if (!drag.ghost) {
      setPose(drag.origin.dataset.dragKind === "work" ? "carry" : "reach");
      drag.origin.classList.add("tutorial-dragging");
      drag.ghost = document.createElement("span");
      drag.ghost.className = `tutorial-drag-ghost tutorial-${drag.origin.dataset.dragKind}`;
      drag.ghost.textContent = task.title;
      drag.ghost.setAttribute("aria-hidden", "true");
      dialog.append(drag.ghost);
    }
    drag.ghost.style.transform = `translate(${event.clientX + 10}px,${event.clientY + 10}px)`;
    drag.target?.classList.remove("tutorial-drop-target");
    drag.target = document.elementFromPoint(event.clientX, event.clientY)?.closest(".tutorial-slot");
    drag.target?.classList.add("tutorial-drop-target");
  });
  stage.addEventListener("pointerup", event => {
    if (drag?.id !== event.pointerId) return;
    const gesture = resetDrag();
    const time = gesture.target?.dataset.time;
    if (time) chooseSlot(time);
    else if (gesture.ghost) setPose("stand");
  });
  stage.addEventListener("pointercancel", cancelDragGesture);
  stage.addEventListener("lostpointercapture", cancelDragGesture);

  function layoutForKeyboard() {
    const viewport = window.visualViewport;
    if (!viewport || document.documentElement.clientHeight - viewport.height < 90) {
      delete dialog.dataset.keyboardViewport;
      return;
    }
    dialog.dataset.keyboardViewport = "";
    dialog.style.setProperty("--tutorial-visible-height", `${viewport.height}px`);
    dialog.style.setProperty("--tutorial-visible-top", `${viewport.offsetTop}px`);
  }

  function fitViewport() {
    if (!dialog.open) return;
    cancelPerformance();
    cancelDragGesture();
    layoutForKeyboard();
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(refreshLine);
  }
  window.addEventListener("resize", fitViewport);
  window.visualViewport?.addEventListener("resize", fitViewport);
  window.visualViewport?.addEventListener("scroll", fitViewport);
  motionControl?.addEventListener("change", syncMascotMotion);
  reduced.addEventListener?.("change", syncMascotMotion);
  window.addEventListener("pagehide", () => close({ immediate: true }));
  window.addEventListener("duckplan:planner-owner-change", () => close({ immediate: true }));
})();
