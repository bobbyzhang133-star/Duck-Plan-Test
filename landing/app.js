const Model = window.DuckPlannerModel;
const PlannerUI = window.DuckPlannerUI;
const CALENDAR_START_HOUR = PlannerUI.TIMELINE_START_HOUR;
const CALENDAR_END_HOUR = PlannerUI.TIMELINE_END_HOUR;
const CALENDAR_HOURS = CALENDAR_END_HOUR - CALENDAR_START_HOUR;
const CALENDAR_COMPACT_BLOCK_HEIGHT = 48;
const ReminderDomain = window.DuckReminderDomain;
const ReminderLedger = window.DuckReminderLedger;
const BrowserNotifications = window.DuckBrowserNotifications;
const PERSONAL_CLASS = { id: "personal", name: "Personal", color: "#d2a31f", code: "★", teacher: "Personal", period: "Anytime" };
const SAMPLE_CLASS = { id: "sample-class", name: "Sample Class", color: "#538fc5", code: "S" };
const PREVIEW_CLASSES = [
  { id: "calculus", name: "Calculus", color: "#538fc5", code: "M", teacher: "Ms. Nguyen", period: "Period 2" },
  { id: "english", name: "English", color: "#8a6a34", code: "E", teacher: "Mr. Ramirez", period: "Period 4" },
  { id: "physics", name: "Physics", color: "#7d6fbd", code: "P", teacher: "Dr. Shah", period: "Period 5" },
  { id: "computer-science", name: "Computer Science", color: "#3e946d", code: "CS", teacher: "Ms. Chen", period: "Period 7" },
  PERSONAL_CLASS,
];
const nowKey = () => Model.todayKey();
function defaultTasks(classes) {
  if (!classes.some(info => info.id === SAMPLE_CLASS.id)) return [];
  const today = nowKey();
  return [
    { id: "sample-review-notes", title: "Review chapter notes", dueDate: today, dueTime: "23:59", scheduledStart: `${today}T14:00` },
    { id: "sample-reading-response", title: "Submit a reading response", dueDate: Model.addDays(today, 1), dueTime: "17:00" },
    { id: "sample-plan-project", title: "Brainstorm a project idea" },
  ].map(task => ({
    classId: SAMPLE_CLASS.id, dueDate: "", dueTime: "", scheduledStart: null, durationMinutes: 30,
    priority: "Medium", completed: false, reminderChoice: "off", ...task,
  }));
}
const completionDemo = window.DuckCompletionDemo?.configure({ location, storage: localStorage, cloud: window.DUCKPLAN_CLOUD || {} });
const store = window.DuckPlannerStore.createPlannerStore({
  storage: completionDemo?.storage || localStorage,
  model: Model,
  defaultClasses: savedTasks => {
    if (completionDemo?.enabled) return PREVIEW_CLASSES;
    const classes = [SAMPLE_CLASS, PERSONAL_CLASS];
    if (savedTasks?.length) {
      const classIds = new Set(savedTasks.map(task => task?.classId));
      const classNames = new Set(savedTasks.map(task => String(task?.className || "").toLowerCase()));
      classes.push(...PREVIEW_CLASSES.filter(info => info.id !== PERSONAL_CLASS.id &&
        (classIds.has(info.id) || classNames.has(info.name.toLowerCase()))));
    }
    return classes;
  },
  defaultTasks: completionDemo?.enabled ? () => [] : defaultTasks,
  config: window.DUCKPLAN_CLOUD || {},
  redirectPath: location.pathname,
});
let tasks = [];
let schoolScheduleEvents = [];
let calendarSubscriptions = [];
let calendarSubscriptionCheckAt = 0;
let calendarSubscriptionRequest = 0;

function linkedCalendarEvents() {
  const unique = new Map();
  for (const event of [...schoolScheduleEvents, ...calendarSubscriptions.flatMap(feed => feed.events)]) {
    const key = JSON.stringify([event.kind || "class", event.title, event.start, event.end]);
    if (!unique.has(key)) unique.set(key, event);
  }
  return [...unique.values()];
}
let tutorialPracticeTasks = [];
let explorePracticeTask = null;
let tutorialTaskEditor = null;
const practiceTaskForId = id => tutorialPracticeTasks.find(task => task.id === id)
  || (explorePracticeTask?.id === id ? explorePracticeTask : null);
const calendarItems = () => tutorialPracticeTasks.length ? [...tasks, ...tutorialPracticeTasks] : tasks;
let renderedPlannerOwner = "local";
let plannerOwnerVersion = 0;
let overdueCompletion = null;
const taskPages = window.DuckTaskPages.create();
const REMINDER_KEY = "duckplan-deadline-reminders-v1";
const reminderSettings = loadReminderSettings();
const reminderLedger = ReminderLedger.createLedger({ storage: localStorage });
const reminderToggle = document.querySelector("#reminders-enabled");
const reminderLead = document.querySelector("#reminder-lead");
const reminderList = document.querySelector("#reminder-list");
const reminderEmpty = document.querySelector("#reminders-empty");
const notificationPermissionStatus = document.querySelector("#notification-permission-status");
const notificationPermissionButton = document.querySelector("#enable-device-notifications");
const notificationPermissionHelp = document.querySelector("#notification-permission-help");
reminderToggle.checked = reminderSettings.enabled;
reminderLead.value = String(reminderSettings.lead);
let selectedDate = nowKey();
const phonePlannerQuery = window.matchMedia("(max-width: 700px), (max-width: 960px) and (max-height: 500px) and (pointer: coarse)");
let calendarView = phonePlannerQuery.matches ? "day" : "week";
let expandedWorkStack = "";
let currentFilter = "all";
let searchTerm = "";
let selectedTaskId = null;
let relationshipOverview = null;
let relationshipNavigation = 0;
let calendarZoom = null;
let calendarPeriodTarget = null;
let editingTaskId = null;
let pendingTaskDraft = null;
let taskLayout = "list";
let axisStatus = { connected: false, lastSyncedAt: null, lastError: null };
let schoolScheduleStatus = null;
let schoolScheduleRequest = 0;
let schoolScheduleNextCheck = 0;
let schoolScheduleBusy = false;
let localImportCount = 0;
let accountStateVersion = 0;
let collapsed = { overdue: false, scheduled: false, backlog: false, unscheduled: false, completed: true };
let taskGrouping = "plan";
const collapsedTaskGroups = new Set();
const taskRowViews = {
  calendar: { root: document.querySelector("#calendar-tasks-panel"), exceptions: new Set() },
  tasks: { root: document.querySelector("#view-tasks"), exceptions: new Set() }
};
let foldCompletedAfterFinish = false;
let toastTimer;
let notificationConstructorFailed = false;
let observedToday = nowKey();
let calendarFocusSlot = { date: selectedDate, time: "09:00" };
let calendarUserScrolled = false;
let calendarProgrammaticScroll = false;
let calendarDrag = null;
let templateDrag = null;
let suppressCalendarEventClickUntil = 0;
let taskAlertPreferences = null;
let additionalAlertDraft = { alarm: [], notification: [] };
let additionalAlertsEdited = false;
let taskAlertEditorVersion = 0;
let taskAlertHydration = Promise.resolve();
let taskAlertHydrationError = null;
let workAlertContextReady = false;
const expandedDeadlineDates = new Set();
const taskAlertTimeChanges = new Set();
const taskAlertTouchedFields = new Set();
const workAlerts = window.DuckWorkAlertController.create({
  store, alarms: window.DuckTaskAlarms, notifications: window.DuckTaskNotifications,
  timeZone: () => ReminderDomain.browserTimeZone(), storage: localStorage,
  onError: reportError,
  onForeground: (task, occurrenceId = "primary") => {
    showToast(`Time to start: ${task.title}`);
    displayBrowserNotification({ title: task.title, options: {
      body: "It's time to start this task.", tag: `work:${store.user?.id || "local"}:${task.id}:${occurrenceId}`,
      data: { taskId: task.id, view: "calendar" },
    } }, task.id).catch(reportError);
  },
});

function saveTaskWithAlerts(task) { return workAlerts.save(task); }

const els = {
  navItems: [...document.querySelectorAll("[data-view]")],
  views: [...document.querySelectorAll(".view")],
  pageTitle: document.querySelector("#page-title"), pageEyebrow: document.querySelector("#page-eyebrow"),
  taskCount: document.querySelector("#task-count"), search: document.querySelector("#global-search"),
  allList: document.querySelector("#all-task-list"), taskEmpty: document.querySelector("#task-empty"),
  classGrid: document.querySelector("#class-grid"), calendar: document.querySelector("#planner-calendar"),
  calendarRange: document.querySelector("#calendar-range"), modal: document.querySelector("#task-modal"),
  phoneWeekStrip: document.querySelector("#phone-week-strip"),
  phoneTaskSummary: document.querySelector("#phone-task-summary"),
  phoneTaskSummaryCopy: document.querySelector("#phone-task-summary-copy"),
  calendarPanel: document.querySelector(".calendar-main-panel"),
  phoneNavigation: document.querySelector(".phone-bottom-nav"),
  form: document.querySelector("#task-form"), modalTitle: document.querySelector("#modal-title"),
  modalKicker: document.querySelector("#modal-kicker"), deleteTask: document.querySelector("#delete-task"),
  saveTask: document.querySelector("#save-task"), toast: document.querySelector("#toast"),
  toastMessage: document.querySelector("#toast-message"), toastAction: document.querySelector("#toast-action"),
  calendarStatus: document.querySelector("#calendar-status"), taskPanel: document.querySelector("#daily-task-panel"),
  taskPanelToggle: document.querySelector("#toggle-task-panel"), taskPanelScrim: document.querySelector(".task-panel-scrim"),
  accountSettings: document.querySelector("#account-settings"), axisSettings: document.querySelector("#axis-settings"),
  axisScheduleSettings: document.querySelector("#axis-schedule-settings"),
  syncCopy: document.querySelector(".sync-copy"), syncInfo: document.querySelector("#sync-info"), resetDemo: document.querySelector("#reset-demo"),
  selectedDayLabel: document.querySelector("#selected-day-label"), selectedDateHeading: document.querySelector("#selected-date-heading"),
  dailyProgressCopy: document.querySelector("#daily-progress-copy"), completionPercent: document.querySelector("#completion-percent"),
  completionRing: document.querySelector("#completion-ring"), dailyEmpty: document.querySelector("#daily-empty"),
  dailyPanelDate: document.querySelector("#daily-panel-date"), dailyPanelProgress: document.querySelector("#daily-panel-progress"),
  lists: {
    overdue: document.querySelector("#overdue-task-list"), scheduled: document.querySelector("#scheduled-task-list"),
    backlog: document.querySelector("#backlog-task-list"),
    unscheduled: document.querySelector("#unscheduled-task-list"), completed: document.querySelector("#completed-task-list"),
  },
  counts: {
    overdue: document.querySelector("#overdue-count"), scheduled: document.querySelector("#scheduled-count"),
    backlog: document.querySelector("#backlog-count"),
    unscheduled: document.querySelector("#unscheduled-count"), completed: document.querySelector("#completed-count"),
  },
};

const workTimeEditor = window.DuckWorkTimeRange.createEditor(els.form);
const workRepeatEditor = window.DuckWorkRepeatEditor.create(els.form);
const calendarViewport = window.DuckCalendarViewport?.create({ calendar: els.calendar });

const calendarDates = window.DuckCalendarDatePresentation.create({
  model: Model, classInfo, safeText, formatTime, formatLongDate, nowKey,
  classForSchoolMeeting: subject => store.listClasses().find(item => item.name.trim().toLowerCase() === subject),
  selectedTaskId: () => selectedTaskId,
});
const calendarTaskPreview = window.DuckCalendarTaskPreview.create({
  store, model: Model, classInfo, taskStatusTone, formatLongDate, formatShortDate, formatTime,
  getOwnerVersion: () => plannerOwnerVersion,
  getView: () => document.body.dataset.view || "calendar",
  onSelectTask: id => { if (selectedTaskId !== id && explorePracticeTask?.id !== id) selectTask(id); },
  getSelectedTaskId: () => selectedTaskId,
  navigateRelationship: (id, date, kind) => showTaskRelationship(id, date, kind, { targetOnly: kind === "work" }),
  navigatePracticeRelationship: (id, date, kind) => {
    showTaskRelationship(id, date, kind, { getItems: calendarItems, openDetails: false, targetOnly: kind === "work" });
    document.dispatchEvent(new CustomEvent("duckplan:tutorial-relationship", { detail: { id, kind } }));
  },
  practiceTask: practiceTaskForId,
  getCalendarItems: calendarItems,
  openTask: options => {
    if (practiceTaskForId(options.id)) document.dispatchEvent(new CustomEvent("duckplan:tutorial-edit", { detail: options }));
    else openModal(options);
  },
  studyForTask: task => practiceTaskForId(task.id) ? null : taskLibrary?.studyForTask(task),
  openStudy: (study, task, source, openingAnchor) => taskLibrary?.openStudy(study, {
    openingAnchor, returnFocus: () => workStudySource(task, source),
  }),
  saveTask: task => {
    if (explorePracticeTask?.id === task.id && task.completed !== explorePracticeTask.completed) return completeExplorePracticeTask(explorePracticeTask, task.completed);
    if (!practiceTaskForId(task.id)) return saveTaskWithAlerts(task);
    return Promise.reject(new Error("Finish this tutorial step first. This task is temporary."));
  }, showToast, reportError,
  setupButtons: setupButtonMaterial, motion: window.DuckPopupMotion,
  onClose: () => requestAnimationFrame(refreshWorkLanesOnResize),
});
const deadlineDisclosure = window.DuckCalendarDeadlineDisclosure.create({
  calendar: els.calendar,
  getGroups: date => calendarDates.timedDeadlineGroups(tasks, date),
  formatTime, formatShortDate, taskClassMarkup, safeText, safeAttribute, setupButtons: setupButtonMaterial,
  openDetails: (id, source) => {
    if (selectedTaskId !== id) selectTask(id);
    calendarTaskPreview.open(id, source);
  },
});
const calendarRelationships = window.DuckCalendarRelationships.create({
  calendar: els.calendar, panel: els.calendarPanel, model: Model,
  syncViewport: () => calendarViewport?.refresh(),
  getView: () => document.body.dataset.view || "calendar",
  isDragging: () => Boolean(calendarDrag || templateDrag),
  navigate: (id, date) => showTaskRelationship(id, date, "deadline", { getItems: calendarItems, openDetails: !practiceTaskForId(id) }),
  revealMember: revealCalendarRelationshipMember,
  openDetails: (id, source) => calendarTaskPreview.open(id, source),
  setupButtons: setupButtonMaterial, motion: window.DuckPopupMotion,
});
window.DuckSelectedRelationship = calendarRelationships;

const taskLibrary = window.DuckPlanLibrary?.create({
  store, getSelectedDate: () => selectedDate, showToast, reportError,
  setupButtons: setupButtonMaterial,
  onTaskAdded: revealAddedTask,
  saveTask: saveTaskWithAlerts,
  openTask: (options) => openModal({ ...options, id: options.id || options.task?.id || null }),
});
const calendarLibraryTabs = window.DuckCalendarLibraryTabs?.create({
  getOwner: () => `${store.mode}:${store.user?.id || "local"}`,
  onChange: () => {
    window.DuckTaskCompletion?.cancel();
    taskLibrary?.closeTemplateMenu?.();
    updatePrimaryAction(document.body.dataset.view || "calendar");
  },
});
const taskMatrix = window.DuckTaskMatrix?.create({
  store, getToday: nowKey, showToast, reportError,
  setupButtons: setupButtonMaterial, openTask: openModal, taskClassMarkup,
});
const personalGoals = window.DuckPersonalGoals?.create({
  store, root: document.querySelector("#personal-goals-root"), getToday: nowKey,
  showToast, reportError, setupButtons: setupButtonMaterial,
});
const personalNotes = window.DuckPersonalNotes?.create({
  store, root: document.querySelector("#personal-notes-root"),
  showToast, reportError, setupButtons: setupButtonMaterial,
});
let classEditor = null;
let activeClassId = null;
let classPageMotion = null;
let classGridScroll = null;

const sidebarToggles = [...document.querySelectorAll("[data-open-navigation]")];
const sidebarScrim = document.querySelector(".sidebar-scrim");
const sidebar = document.querySelector(".sidebar");
const workspace = document.querySelector(".workspace");
const viewTransitions = window.DuckViewTransitions.create({
  window, workspace,
  order: [...sidebar.querySelectorAll(".nav-item[data-view]")].map((item) => item.dataset.view),
  getOwner: () => `${store.mode}:${store.user?.id || "local"}`,
});
const taskListDrag = window.DuckTaskListDrag?.create({
  window, document,
  getOwner: () => `${store.mode}:${store.user?.id || "local"}`,
  getTask: draggableTaskForId,
  getPlacement: (event, task, source) => {
    if (!event.target.closest("#planner-calendar")) return null;
    const work = calendarDropTask(task, source);
    const placement = templateCalendarPlacement(event, work, source);
    return placement ? { ...placement, durationMinutes: work.durationMinutes, pointerX: event.clientX, pointerY: event.clientY,
      sourceKind: source?.dataset.calendarKind === "deadline" ? "deadline" : "task", practice: Boolean(practiceTaskForId(task.id)) } : null;
  },
  showPreview: (task, placement, source) => {
    const work = { ...task, durationMinutes: placement.durationMinutes };
    if (!templateDrag) beginCalendarDropPreview(work, null, source);
    syncCalendarDropPreview(work);
    updateTemplatePreview({ target: placement.source, clientX: placement.pointerX, clientY: placement.pointerY });
  },
  showFreePreview: (task, event, source) => {
    const work = calendarDropTask(task, source);
    if (!templateDrag) beginCalendarDropPreview(work, event, source);
    syncCalendarDropPreview(work);
    updateTemplatePreview(event);
  },
  clearPreview: clearTemplateDrag,
  schedule: scheduleListTask,
  onStart: source => {
    if (source.closest(".calendar-day-list-preview")) return calendarTaskPreview.allowCalendarDrop(source);
    if (practiceTaskForId(source.dataset.dragTask) && source.closest("#daily-task-panel") && document.body.classList.contains("task-panel-open")) {
      setTaskPanel(false, false);
    }
    const disclosure = source.closest(".calendar-deadline-disclosure");
    if (!disclosure) return;
    disclosure.setAttribute("data-pass-calendar-drop", "");
    return dropped => {
      disclosure.removeAttribute("data-pass-calendar-drop");
      if (dropped) deadlineDisclosure.close({ restoreFocus: false });
    };
  },
  openCalendar: () => {
    if (document.body.dataset.view !== "calendar") setView("calendar", true);
    setTaskPanel(false, false);
  },
});
const compactPlannerQuery = window.matchMedia("(max-width: 1000px)");
let taskPanelLauncher = null;

function setSidebar(open, moveFocus = true) {
  viewTransitions.settle();
  const wasOpen = document.body.classList.contains("sidebar-open");
  document.body.classList.toggle("sidebar-open", open);
  sidebar.inert = false;
  sidebar.setAttribute("aria-hidden", "false");
  workspace.inert = false;
  sidebarScrim.hidden = true;
  const profile = sidebar.querySelector(".profile-card");
  profile.inert = false;
  profile.setAttribute("aria-hidden", "false");
  sidebarToggles.forEach((toggle) => toggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation"));
  sidebarScrim.tabIndex = -1;
  const railToggle = sidebar.querySelector(".sidebar-rail-toggle");
  railToggle.title = open ? "Fold navigation" : "Expand navigation";
  railToggle.querySelector("[data-sidebar-glyph]").textContent = open ? "‹" : "›";
  sidebarToggles.forEach((toggle) => toggle.setAttribute("aria-expanded", String(open)));
  if (moveFocus && open) document.querySelector(".sidebar .nav-item.active")?.focus({ preventScroll: true });
  else if (moveFocus && wasOpen) railToggle.focus({ preventScroll: true });
  requestAnimationFrame(() => setupButtonMaterial());
}


function setTaskPanel(open, moveFocus = true, source = null) {
  if (!open) window.DuckTaskCompletion?.cancel();
  const phone = phonePlannerQuery.matches;
  const compact = phone || (compactPlannerQuery.matches && !document.body.classList.contains("motion-preview"));
  const wasOpen = document.body.classList.contains("task-panel-open");
  const nextOpen = compact && open;
  if (!nextOpen) taskLibrary?.closeTemplateMenu?.();
  if (nextOpen && !wasOpen) taskPanelLauncher = source || document.activeElement;
  document.body.classList.toggle("task-panel-open", nextOpen);
  els.taskPanelToggle.setAttribute("aria-expanded", String(nextOpen));
  els.phoneTaskSummary?.setAttribute("aria-expanded", String(nextOpen));
  // Keep the phone backdrop mounted so its opacity can animate in both directions.
  els.taskPanelScrim.hidden = phone ? false : !nextOpen;
  els.taskPanelScrim.inert = !nextOpen;
  els.taskPanelScrim.tabIndex = -1;
  els.taskPanelScrim.setAttribute("aria-hidden", "true");
  if (els.calendarPanel) els.calendarPanel.inert = phone && nextOpen;
  if (els.phoneNavigation) els.phoneNavigation.inert = phone && nextOpen;
  if (phone) {
    els.taskPanel.setAttribute("role", "dialog");
    els.taskPanel.setAttribute("aria-modal", "true");
  } else {
    els.taskPanel.removeAttribute("role");
    els.taskPanel.removeAttribute("aria-modal");
  }
  if (compact) {
    els.taskPanel.inert = !nextOpen;
    els.taskPanel.setAttribute("aria-hidden", String(!nextOpen));
  } else {
    els.taskPanel.inert = false;
    els.taskPanel.removeAttribute("aria-hidden");
  }
  if (moveFocus && compact && nextOpen) document.querySelector("[data-close-task-panel]")?.focus({ preventScroll: true });
  else if (moveFocus && compact && !nextOpen && wasOpen) {
    const fallback = phone ? els.phoneTaskSummary : els.taskPanelToggle;
    const target = taskPanelLauncher?.isConnected ? taskPanelLauncher : fallback;
    target?.focus({ preventScroll: true });
  }
}

function loadReminderSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(REMINDER_KEY));
    return {
      enabled: saved?.enabled === true,
      lead: [15, 60, 1440].includes(saved?.lead) ? saved.lead : 60,
    };
  } catch {
    return { enabled: false, lead: 60 };
  }
}

function saveReminderSettings() {
  localStorage.setItem(REMINDER_KEY, JSON.stringify(reminderSettings));
}

function notificationCapability() {
  return BrowserNotifications.capability(window.Notification, {
    isSecureContext: window.isSecureContext,
    constructorFailed: notificationConstructorFailed,
    serviceWorkerAvailable: Boolean(window.DuckPlanApp?.serviceWorkerSupported),
  });
}

function updateNotificationPermission() {
  const state = notificationCapability();
  const copy = BrowserNotifications.settingsCopy(state);
  notificationPermissionStatus.textContent = copy.label;
  notificationPermissionStatus.dataset.state = state;
  notificationPermissionButton.textContent = copy.action;
  notificationPermissionButton.disabled = copy.disabled;
  notificationPermissionHelp.textContent = state === "granted"
    ? "DuckPlan can submit alerts through the installed app while it remains open or backgrounded. Browser acceptance does not confirm that your device displayed one."
    : state === "granted-unusable"
      ? "Permission is allowed, but this browser cannot use DuckPlan's open-page delivery method. In-app reminders still work."
    : state === "denied"
      ? "Allow notifications for this site in your browser settings, then return to DuckPlan. In-app reminders still work."
      : state === "unsupported"
        ? "This browser cannot create DuckPlan device notifications; in-app reminders still work."
        : "Your browser will ask before DuckPlan can notify you.";
  return state;
}

function focusReminderTask(task) {
  requestAnimationFrame(() => {
    const card = [...document.querySelectorAll("[data-task-card]")]
      .find((item) => item.dataset.taskCard === String(task.id));
    if (!card) {
      els.calendarStatus.textContent = `${task.title} is selected, but its task card is not available in this view.`;
      return;
    }
    card.tabIndex = -1;
    card.scrollIntoView({ block: "center", inline: "nearest" });
    card.focus({ preventScroll: true });
    els.calendarStatus.textContent = `${task.title} selected from a deadline reminder.`;
  });
}

function revealAddedTask(task) {
  if (document.body.dataset.view !== "calendar") return;
  const current = store.listItems().find(item => item.id === task.id && !item.completed);
  if (!current) return;
  tasks = store.listItems();
  selectTask(current.id);
  calendarLibraryTabs?.select("tasks");
  setTaskPanel(true, false);
  const control = [...els.lists.backlog.querySelectorAll(".task-select")]
    .find(item => item.dataset.editTask === String(current.id));
  if (!control) return;
  const panel = els.taskPanel, row = control.getBoundingClientRect(), frame = panel.getBoundingClientRect();
  panel.scrollTop += row.top - frame.top - Math.max(0, (panel.clientHeight - row.height) / 2);
  control.focus({ preventScroll: true });
  els.calendarStatus.textContent = `${current.title} added to Unscheduled.`;
}

function openNotificationTarget(taskId = null, view = "settings") {
  window.focus();
  if (taskId) {
    const target = BrowserNotifications.resolveTaskTarget(tasks, taskId);
    if (target.status === "found") {
      selectedTaskId = target.task.id;
      if (target.date) selectedDate = target.date;
      setView("calendar");
      setTaskPanel(true, false);
      renderAll({ autoScrollCalendar: true });
      focusReminderTask(target.task);
      return;
    }
    setView("settings");
    document.querySelector("#reminders-heading").focus();
    showToast("That reminder's task is no longer available.");
    return;
  }
  setView(view);
  if (view === "settings") document.querySelector("#reminders-heading").focus();
}

async function displayBrowserNotification(payload, taskId = null) {
  if (notificationCapability() !== "granted") return { status: "unavailable" };
  const registration = await window.DuckPlanApp?.ready?.catch(() => null);
  const result = await BrowserNotifications.submitNotification(window.Notification, payload, { registration });
  if (result.status !== "submitted") {
    notificationConstructorFailed = true;
    updateNotificationPermission();
    return result;
  }
  if (result.notification) result.notification.onclick = () => {
    openNotificationTarget(taskId, payload.options?.data?.view || "settings");
    result.notification.close();
  };
  return result;
}

function notifyForTask(task, occurrence) {
  const icon = new URL("./assets/duckplan-sigma-icon-v11-transparent-512.png", location.href).href;
  return displayBrowserNotification(
    BrowserNotifications.taskNotification({ ...task, className: classInfo(task).name }, occurrence, { icon }),
    task.id,
  );
}

window.addEventListener("duckplan:notification-open", (event) => {
  if (event.detail?.scope && event.detail.scope !== (store.user?.id || "local")) return;
  openNotificationTarget(event.detail?.taskId || null, event.detail?.view || "home");
});

const taskReminderChoices = ["default", "off", "15", "60", "1440"];

function taskReminderLead(choice) {
  if (choice === "off") return null;
  if (choice && taskReminderChoices.includes(choice) && choice !== "default") return Number(choice);
  return reminderSettings.enabled ? reminderSettings.lead : null;
}

function reminderOccurrences(now = Date.now()) {
  const timeZone = ReminderDomain.browserTimeZone();
  return tasks.map((task) => {
    const lead = taskReminderLead(task.reminderChoice);
    const occurrence = ReminderDomain.calculateOccurrence({
      taskId: task.id,
      dueDate: Model.activeDeadlineDate(task),
      dueTime: task.dueTime,
      leadMinutes: lead,
      enabled: lead !== null,
      completed: task.completed,
      deleted: task.deleted === true,
      evaluationTime: now,
      timeZone,
    });
    return { task, occurrence };
  }).sort((left, right) => (left.occurrence.deadlineAt || Infinity) - (right.occurrence.deadlineAt || Infinity));
}

async function announceReminders(dueSoon, now) {
  if (!dueSoon.length || els.modal.open) return;
  const claimed = (await Promise.all(dueSoon.map(async (entry) => ({
    ...entry,
    token: await reminderLedger.claim(entry.occurrence.occurrenceId, now, { forceRetry: !document.hidden }),
  })))).filter((entry) => entry.token);
  if (!claimed.length) return;

  if (!document.hidden) {
    showToast(claimed.length === 1
      ? `${claimed[0].occurrence.status === "missed" ? "Missed reminder" : "Due soon"}: ${claimed[0].task.title}`
      : `${claimed.length} deadline reminders are ready. Check Settings for details.`);
    await Promise.all(claimed.map((entry) => reminderLedger.finish(
      entry.occurrence.occurrenceId,
      entry.token,
      "acknowledged",
      { channel: "in-app" },
      now,
    )));
    return;
  }

  await Promise.all(claimed.map(async (entry) => {
    const result = await notifyForTask(entry.task, entry.occurrence);
    if (result.status === "submitted") {
      await reminderLedger.finish(entry.occurrence.occurrenceId, entry.token, "submitted", { channel: "browser" }, now);
    } else {
      await reminderLedger.finish(entry.occurrence.occurrenceId, entry.token, "failed", { channel: "browser", reason: result.reason || result.status }, now);
    }
  }));
}

function refreshReminders({ announce = false, now = Date.now() } = {}) {
  const occurrences = reminderOccurrences(now);
  const activeIds = occurrences
    .filter(({ occurrence }) => ["pending", "due", "missed"].includes(occurrence.status))
    .map(({ occurrence }) => occurrence.occurrenceId);
  reminderLedger.prune(activeIds, now);
  const dueSoon = occurrences.filter(({ occurrence }) => occurrence.eligible);
  reminderLead.disabled = !reminderSettings.enabled;
  reminderEmpty.textContent = dueSoon.length
    ? "Active open-page reminders"
    : "No tasks are currently inside their reminder window.";
  reminderList.replaceChildren(...dueSoon.map(({ task, occurrence }) => {
    const item = document.createElement("li");
    const due = new Date(occurrence.deadlineAt).toLocaleString(undefined, {
      month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
    });
    item.textContent = `${occurrence.status === "missed" ? "Missed reminder · " : ""}${task.title} · Due ${due}`;
    return item;
  }));
  if (announce) void announceReminders(dueSoon, now);
}

function classInfo(task) { return store.classById(task.classId); }
function taskClassMarkup(task, info = classInfo(task)) {
  const color = info.id ? window.DuckCalendarDatePresentation.classAccent(info.name, info.color) : "#d2a31f";
  return `<span class="category-tag" style="--course-color:${color}"><span class="course-dot" aria-hidden="true"></span>${safeText(info.name)}</span>`;
}
function reportError(error) { console.error(error); showToast(error.message || "Something went wrong. Try again."); }
function safeText(value) { const span = document.createElement("span"); span.textContent = value ?? ""; return span.innerHTML; }
function safeAttribute(value) { return safeText(value).replaceAll('"', "&quot;").replaceAll("'", "&#39;"); }
function dateObject(value) { return Model.fromDateKey(value); }
function formatLongDate(value) { return new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(dateObject(value)); }
function formatShortDate(value) { return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(dateObject(value)); }
function formatTime(value) {
  if (!value) return "Anytime";
  const [hour, minute] = value.split(":").map(Number);
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(2020, 0, 1, hour, minute));
}
function dayRelationship(value) {
  if (value === nowKey()) return "Today";
  if (value === Model.addDays(nowKey(), 1)) return "Tomorrow";
  if (value === Model.addDays(nowKey(), -1)) return "Yesterday";
  return new Intl.DateTimeFormat(undefined, { weekday: "long" }).format(dateObject(value));
}
function taskScheduleText(task) {
  if (Model.isAllDayWork(task)) return "All day";
  const parts = Model.scheduledParts(task);
  const end = Model.scheduledEndAt(task);
  return parts ? `${formatTime(parts.time)}–${formatTime(end?.slice(11, 16) || Model.scheduledEnd(task))}${end && end.slice(0, 10) !== parts.date ? ` (${formatShortDate(end.slice(0, 10))})` : ""}` : "Not scheduled";
}

function taskCardDateText(value, { relative = false } = {}) {
  const date = dateObject(value);
  if (!date || !Number.isFinite(date.getTime()) || Model.toDateKey(date) !== value) return "Date unavailable";
  if (relative && value === nowKey()) return "Today";
  return new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", ...(value.slice(0, 4) !== nowKey().slice(0, 4) ? { year: "numeric" } : {}) }).format(date);
}

function taskDateIcon(kind) {
  if (kind === "work") return window.DuckCalendarDatePresentation.workIcon("task-date-icon");
  const drawing = '<rect x="2" y="3.5" width="12" height="10.5" rx="2"/><path d="M5 2v3M11 2v3M2 7h12"/>';
  return `<svg class="task-date-icon" aria-hidden="true" focusable="false" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${drawing}</svg>`;
}

function taskDateMarkup(task, { showDue = true, showUnscheduled = false } = {}) {
  const timing = Model.taskTiming(task);
  const scheduled = Model.scheduledParts(task);
  const dueDate = Model.activeDeadlineDate(task);
  const dueTime = timing.deadlineAt ? formatTime(timing.deadlineAt.slice(11)) : "Time unavailable";
  const due = dueDate ? `${taskCardDateText(dueDate)} · ${dueTime}` : "No deadline";
  const work = scheduled ? `${taskCardDateText(scheduled.date, { relative: true })} · ${taskScheduleText(task)}${task.workRepeat ? " · Repeats" : ""}` : "Not scheduled";
  const showWork = Boolean(scheduled || showUnscheduled || !showDue || !dueDate);
  const warningIcon = '<svg class="task-status-icon" aria-hidden="true" focusable="false" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2 14 13H2L8 2Z"/><path d="M8 6v3M8 11h.01"/></svg>';
  return `<span class="task-date-stack">${showDue ? `<span class="task-date-line task-date-due"${dueDate ? " data-has-deadline" : ""}>${taskDateIcon("due")}<span class="task-date-label">Due</span><span class="task-date-value">${safeText(due)}</span></span>` : ""}${showWork ? `<span class="task-date-line task-date-work">${taskDateIcon("work")}<span class="task-date-label">Work</span><span class="task-date-value">${safeText(work)}</span></span>` : ""}</span>${timing.overdue || timing.plannedAfterDeadline ? `<span class="task-timing-badges">${timing.overdue ? `<span class="task-overdue-label">${warningIcon}Past deadline</span>` : ""}${timing.plannedAfterDeadline ? `<span class="task-plan-warning">${warningIcon}Work after deadline</span>` : ""}</span>` : ""}`;
}

function taskRescheduleMarkup(task) {
  return Model.taskTiming(task).plannedAfterDeadline
    ? `<button class="text-link task-reschedule" type="button" data-button-icon="calendar-plus" data-reschedule-task="${safeAttribute(task.id)}" aria-label="${task.workRepeat ? "Edit work series" : "Reschedule work"} for ${safeAttribute(task.title)}">${task.workRepeat ? "Edit work series" : "Reschedule work"}</button>` : "";
}

function priorityBadge(task) {
  const priority = ["High", "Medium", "Low"].includes(task.priority) ? task.priority : "Medium";
  return `<span class="priority-tag priority-${priority.toLowerCase()}">${priority}</span>`;
}

function taskStatusTone(task, timing = Model.taskTiming(task)) {
  if (task.completed) return "completed";
  if (Model.scheduledParts(task)) return "scheduled";
  if (timing.overdue) return "overdue";
  return Model.activeDeadlineDate(task) === nowKey() ? "due" : "neutral";
}

const completedTaskRowHints = new Set();
let activeTaskRowHint = null;
const taskRowHintObserver = new IntersectionObserver(entries => {
  if (entries.some(entry => entry.target === activeTaskRowHint && entry.intersectionRatio < 1)) {
    delete activeTaskRowHint.dataset.taskRowHintActive;
    activeTaskRowHint = null;
  }
  if (activeTaskRowHint?.isConnected || taskRowHintCompleted()) return;
  for (const { target, intersectionRatio } of entries) {
    if (intersectionRatio < 1 || !target.isConnected || target.closest("[hidden], [inert]") || target.parentElement.getAttribute("aria-expanded") === "true" || !taskRowHintFits(target)) continue;
    activeTaskRowHint = target;
    target.dataset.taskRowHintActive = "";
    break;
  }
}, { threshold: 1 });

function taskRowHintKey() {
  return `duckplan-task-row-hint-v1:${store.user?.id || "guest"}`;
}

function taskRowHintCompleted() {
  const key = taskRowHintKey();
  if (completedTaskRowHints.has(key)) return true;
  try { return localStorage.getItem(key) === "1"; } catch { return false; }
}

function taskRowHintFits(hint) {
  const icon = hint.getBoundingClientRect();
  const range = document.createRange();
  const overlaps = rect => rect.left < icon.right + 2 && rect.right > icon.left - 2
    && rect.top < icon.bottom + 5 && rect.bottom > icon.top - 2;
  return ![...hint.parentElement.querySelectorAll(".task-title, .task-row-cue")].some(label => {
    range.selectNodeContents(label);
    return [...range.getClientRects()].some(overlaps);
  });
}

function refreshTaskRowHints() {
  taskRowHintObserver.disconnect();
  if (activeTaskRowHint?.isConnected) {
    delete activeTaskRowHint.dataset.taskRowHintActive;
    activeTaskRowHint = null;
  }
  if (!taskRowHintCompleted()) {
    document.querySelectorAll("[data-task-row-hint]").forEach(hint => taskRowHintObserver.observe(hint));
  }
}

function finishTaskRowHint() {
  if (taskRowHintCompleted()) return;
  const key = taskRowHintKey();
  completedTaskRowHints.add(key);
  try { localStorage.setItem(key, "1"); } catch {}
  taskRowHintObserver.disconnect();
  if (activeTaskRowHint) {
    const hint = activeTaskRowHint;
    hint.dataset.taskRowHintComplete = "";
    setTimeout(() => hint.remove(), 160);
    activeTaskRowHint = null;
  }
  document.querySelectorAll("[data-task-row-hint]:not([data-task-row-hint-complete])").forEach(hint => hint.remove());
}

window.addEventListener("resize", refreshTaskRowHints);

function taskRowView(name, scope, hasTasks) {
  const view = taskRowViews[name];
  const key = `${plannerOwnerVersion}:${scope}`;
  if (view.scope !== key) {
    view.scope = key;
    view.expanded = false;
    view.exceptions.clear();
  }
  view.root.querySelector(".task-row-commands").hidden = !hasTasks;
}

function taskRowIsOpen(view, id) {
  return view.expanded !== view.exceptions.has(id);
}

function setTaskRowOpen(button, open, { reveal = false } = {}) {
  if (button.getAttribute("aria-expanded") === String(open)) return;
  const details = document.getElementById(button.getAttribute("aria-controls"));
  const calendarPanel = button.closest("#daily-task-panel");
  const scrollContainer = calendarPanel || button.closest(".unified-workspace");
  const scrollInsetTop = reveal && calendarPanel ? calendarPanel.querySelector(".calendar-library-toolbar").offsetHeight : 0;
  window.DuckExpansionMotion.setExpanded(details, open, { trigger: button, reveal, scrollContainer, scrollInsetTop });
}

function taskRowCue(task, timing) {
  const dueDate = Model.activeDeadlineDate(task);
  const work = Model.scheduledParts(task);
  if (timing.overdue) return { tone: "due", text: "Overdue" };
  if (timing.plannedAfterDeadline) return { tone: "due", text: "Work after due" };
  if (dueDate) return { tone: "due", text: `Due ${dueDate === nowKey() ? "today" : formatShortDate(dueDate)}` };
  if (work) return { tone: "work", text: `Work ${work.date === nowKey() ? "today" : formatShortDate(work.date)}` };
  return null;
}

function compactTaskMarkup(task, list) {
  const calendar = list === "calendar";
  const info = classInfo(task);
  const courseColor = info.id ? window.DuckCalendarDatePresentation.classAccent(info.name, info.color) : "#d2a31f";
  const courseSoft = /^#[\da-f]{6}$/i.test(info.soft) ? info.soft : "#fff3bf";
  const timing = Model.taskTiming(task);
  const tone = taskStatusTone(task, timing);
  const occurrence = task.workRepeat && Model.scheduledParts(task)?.date;
  const taskId = safeAttribute(task.id);
  const title = safeAttribute(task.title);
  const open = taskRowIsOpen(taskRowViews[list], task.id);
  const detailsId = `${list}-task-details-${encodeURIComponent(task.id)}`;
  const cue = taskRowCue(task, timing);
  return `<article class="${calendar ? "daily-task-card" : "all-task-row"} compact-task-row${task.completed ? " completed" : ""}${calendar && task.id === selectedTaskId ? " selected" : ""}${timing.overdue ? " is-overdue" : ""}${timing.plannedAfterDeadline ? " is-work-after-deadline" : ""}" style="--course-color:${courseColor};--course-soft:${courseSoft}"${calendar ? ` data-task-card="${taskId}"` : ""} data-task-tone="${tone}"${info.id ? " data-task-class" : ""}${tone === "scheduled" && calendarDates.workClassStripe(task, info) ? " data-work-class" : ""}${occurrence ? ` data-work-occurrence-date="${safeAttribute(occurrence)}"` : ""}>
    <label class="task-row-check-target"><input class="task-check" type="checkbox" data-task-id="${taskId}" ${task.completed ? "checked" : ""} aria-label="Mark ${title} ${task.completed ? "incomplete" : "complete"}" /></label>
    <button class="task-select" type="button" data-task-row-toggle="${taskId}" title="${title}" aria-expanded="${open}" aria-controls="${detailsId}" ${task.completed || task.workRepeat ? "" : `draggable="true" data-drag-task="${taskId}" aria-describedby="task-scheduling-instructions"`}>
      <span class="task-title">${safeText(task.title)}</span>
      ${cue ? `<span class="task-row-cue" data-cue-tone="${cue.tone}">${safeText(cue.text)}</span>` : ""}
      ${!task.completed && !taskRowHintCompleted() ? '<span class="task-row-hint" data-task-row-hint aria-hidden="true"><svg viewBox="0 0 16 12" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="m4 2 4 3 4-3M4 6l4 3 4-3"/></svg></span>' : ""}
    </button>
    <div class="task-row-details" id="${detailsId}" ${open ? "" : "hidden"}><div class="task-row-detail-content">
      <div class="task-meta">${taskClassMarkup(task, info)}${task.axisMissing ? " · No longer in Axis" : ""}${priorityBadge(task)}${Number.isInteger(task.actualMinutes) ? ` · ${task.actualMinutes} min spent` : ""}</div>
      <div class="task-row-timing">${taskDateMarkup(task, { showUnscheduled: true })}${taskRescheduleMarkup(task)}</div>
      <button class="glass-button task-row-open" type="button" data-edit-task="${taskId}" aria-label="Open task: ${title}">Open task</button>
    </div></div>
  </article>`;
}

function taskCardMarkup(task, { practice = false } = {}) {
  const info = classInfo(task);
  const courseColor = info.id ? window.DuckCalendarDatePresentation.classAccent(info.name, info.color) : "#d2a31f";
  const courseSoft = /^#[\da-f]{6}$/i.test(info.soft) ? info.soft : "#fff3bf";
  const timing = Model.taskTiming(task);
  const tone = taskStatusTone(task, timing);
  const occurrence = task.workRepeat && Model.scheduledParts(task)?.date;
  const taskId = safeAttribute(task.id);
  return `<article class="daily-task-card ${task.completed ? "completed" : ""} ${task.id === selectedTaskId ? "selected" : ""}${timing.overdue ? " is-overdue" : ""}${timing.plannedAfterDeadline ? " is-work-after-deadline" : ""}" style="--course-color:${courseColor};--course-soft:${courseSoft}" data-task-card="${taskId}" data-task-tone="${tone}"${info.id ? " data-task-class" : ""}${tone === "scheduled" && calendarDates.workClassStripe(task, info) ? " data-work-class" : ""}${occurrence ? ` data-work-occurrence-date="${safeAttribute(occurrence)}"` : ""}${practice ? ' data-tutorial-practice="task"' : ""}>
    ${practice ? "" : `<input class="task-check" type="checkbox" data-task-id="${taskId}" ${task.completed ? "checked" : ""} aria-label="Mark ${safeAttribute(task.title)} complete" />`}
    <button class="task-select" type="button" ${practice ? 'data-tutorial-practice-action="schedule"' : `data-edit-task="${taskId}"`} ${task.completed || task.workRepeat ? "" : `draggable="true" data-drag-task="${taskId}" aria-describedby="task-scheduling-instructions"`}><span class="task-title">${safeText(task.title)}</span><span class="task-meta">${taskClassMarkup(task, info)}${task.axisMissing ? " · No longer in Axis" : ""}${priorityBadge(task)}${Number.isInteger(task.actualMinutes) ? ` · ${task.actualMinutes} min spent` : ""}${practice ? " · Practice assignment" : ""}</span>${taskDateMarkup(task)}</button>
    ${practice ? "" : `<button class="task-edit" type="button" data-edit-task="${taskId}" aria-label="View details for ${safeAttribute(task.title)}">•••</button>${taskRescheduleMarkup(task)}`}
  </article>`;
}

function unfinishedOverdueTasks() {
  return store.listItems().filter(task => !task.deleted && !task.deleted_at && Model.taskTiming(task).overdue);
}

function renderOverdueActions() {
  const count = unfinishedOverdueTasks().length;
  document.querySelectorAll("[data-complete-overdue]").forEach(button => {
    button.hidden = count === 0 && !overdueCompletion;
    button.disabled = Boolean(overdueCompletion) || count === 0;
    button.textContent = overdueCompletion ? "Completing overdue…" : "Complete all overdue";
    button.setAttribute("aria-busy", String(Boolean(overdueCompletion)));
    button.setAttribute("aria-label", `Complete all ${count} overdue ${count === 1 ? "task" : "tasks"}`);
    button.title = "Complete all unfinished tasks whose deadlines have passed, across all dates and classes.";
  });
}

async function completeAllOverdue(source) {
  if (overdueCompletion) return;
  const ids = [...new Set(unfinishedOverdueTasks().map(task => task.id))];
  if (!ids.length) { renderOverdueActions(); return; }
  const owner = `${store.mode}:${store.user?.id || "local"}`, ownerVersion = plannerOwnerVersion;
  const currentOwner = () => ownerVersion === plannerOwnerVersion && owner === `${store.mode}:${store.user?.id || "local"}`;
  const operation = overdueCompletion = {};
  const restoreSourceFocus = document.activeElement === source;
  let completed = 0;
  renderOverdueActions();
  try {
    ({ completed } = await store.completeOverdue(ids));
    if (currentOwner()) showToast(`Completed ${completed} overdue ${completed === 1 ? "task" : "tasks"}.`, { duration: 5000 });
  } catch (error) {
    completed = error.completed || 0;
    if (currentOwner()) reportError(new Error(`Completed ${completed} overdue ${completed === 1 ? "task" : "tasks"} before stopping. ${error.message || "Could not save the next batch."} Saved tasks stay completed; refresh the planner before retrying.`));
  } finally {
    if (overdueCompletion === operation) overdueCompletion = null;
    renderOverdueActions();
    if (currentOwner() && restoreSourceFocus && source?.isConnected && source.hidden && [source, document.body].includes(document.activeElement)) {
      document.querySelector(source.closest("#daily-task-panel") ? "#plan-selected-date" : '[data-filter="all"]')?.focus({ preventScroll: true });
    }
  }
}

function taskPageMarkup(page, label, position = "top") {
  if (page.count < 2) return "";
  return `<nav class="task-pages" aria-label="${safeAttribute(label)} pages" data-task-page-position="${position}"><span class="task-page-range" role="status">${(page.start + 1).toLocaleString()}–${page.end.toLocaleString()} of ${page.total.toLocaleString()}</span><div><button type="button" class="secondary-button compact-button" data-task-page="${safeAttribute(page.key)}" data-task-page-direction="-1" aria-label="Previous ${safeAttribute(label.toLowerCase())} page" ${page.page === 0 ? "disabled" : ""}>Previous</button><button type="button" class="secondary-button compact-button" data-task-page="${safeAttribute(page.key)}" data-task-page-direction="1" aria-label="Next ${safeAttribute(label.toLowerCase())} page" ${page.page === page.count - 1 ? "disabled" : ""}>Next</button></div></nav>`;
}
function pagedTaskMarkup(rows, key, render, label) {
  const page = taskPages.slice(rows, key);
  return taskPageMarkup(page, label) + page.items.map((task, index) => render(task, page.start + index)).join("") + taskPageMarkup(page, label, "bottom");
}

function renderDailyPlan() {
  window.DuckExpansionMotion?.settleWithin(els.taskPanel);
  renderOverdueActions();
  const groups = Model.groupForDate(tasks, selectedDate, nowKey());
  const todayItems = tasks.filter(task => Model.activeDeadlineDate(task) === selectedDate || Model.isWorkScheduledOn(task, selectedDate));
  const practiceRow = document.querySelector("#calendar-tutorial-practice-task");
  const practiceVisible = tutorialPracticeTasks.filter(task => !task.dueDate || task.dueDate === selectedDate || Model.isWorkScheduledOn(task, selectedDate));
  practiceRow.hidden = !practiceVisible.length;
  const practiceMarkup = practiceVisible.map(task => taskCardMarkup(task, { practice: true })).join("");
  if (practiceRow.innerHTML !== practiceMarkup) practiceRow.innerHTML = practiceMarkup;
  const completed = todayItems.filter((task) => task.completed).length;
  const percent = todayItems.length ? Math.round((completed / todayItems.length) * 100) : 0;
  els.selectedDayLabel.textContent = dayRelationship(selectedDate);
  document.querySelector("#daily-plan-heading").textContent = dayRelationship(selectedDate);
  els.selectedDateHeading.textContent = formatLongDate(selectedDate);
  els.dailyProgressCopy.textContent = todayItems.length ? `${completed} of ${todayItems.length} tasks completed` : "No tasks planned yet";
  els.dailyPanelDate.textContent = formatLongDate(selectedDate);
  els.dailyPanelProgress.textContent = todayItems.length ? `${completed} of ${todayItems.length} completed` : "No tasks planned yet";
  const categoryProgress = document.querySelector("#task-category-progress");
  categoryProgress.setAttribute("aria-valuenow", String(percent));
  categoryProgress.setAttribute("aria-valuetext", `${completed} of ${todayItems.length} tasks completed`);
  categoryProgress.querySelector("span").style.width = `${percent}%`;
  const remaining = new Set([...groups.overdue, ...groups.scheduled, ...groups.unscheduled, ...groups.backlog].map((task) => task.id)).size;
  const overdueCount = [...groups.overdue, ...groups.scheduled, ...groups.unscheduled].filter(task => Model.taskTiming(task).overdue).length;
  if (els.phoneTaskSummaryCopy) els.phoneTaskSummaryCopy.textContent = `${remaining} remaining${overdueCount ? ` · ${overdueCount} overdue` : ""}${groups.backlog.length ? ` · ${groups.backlog.length} unscheduled` : ""}${practiceVisible.length ? ` · ${practiceVisible.length} practice` : ""}`;
  if (els.phoneTaskSummary) els.phoneTaskSummary.setAttribute("aria-label", `Open tasks for ${formatLongDate(selectedDate)}, ${remaining} remaining`);
  els.taskPanelToggle.textContent = phonePlannerQuery.matches ? `Tasks (${remaining})` : "Tasks";
  els.completionPercent.textContent = `${percent}%`;
  els.completionRing.style.setProperty("--completion", `${percent * 3.6}deg`);
  taskRowView("calendar", selectedDate, Object.values(groups).some(group => group.length));
  for (const name of Object.keys(els.lists)) {
    els.counts[name].textContent = groups[name].length;
    if (groups[name].length || !window.DuckTaskCompletion?.preserveBulkList(els.lists[name])) {
      els.lists[name].innerHTML = pagedTaskMarkup(groups[name], `calendar:${selectedDate}:${name}`, task => compactTaskMarkup(task, "calendar"), "Tasks");
    }
    els.lists[name].hidden = collapsed[name] || groups[name].length === 0;
    els.lists[name].closest(".task-section").classList.toggle("is-empty", groups[name].length === 0);
  }
  els.dailyEmpty.hidden = Boolean(practiceVisible.length || groups.overdue.length + todayItems.length + groups.backlog.length > 0);
  document.querySelectorAll("[data-collapse]").forEach((button) => {
    button.setAttribute("aria-expanded", String(!collapsed[button.dataset.collapse]));
    button.closest(".task-section").classList.toggle("collapsed", collapsed[button.dataset.collapse]);
  });
  refreshTaskRowHints();
  document.dispatchEvent(new Event("planner:render"));
}

function allTaskMarkup(task, { practice = false } = {}) {
  const info = classInfo(task);
  const courseColor = info.id ? window.DuckCalendarDatePresentation.classAccent(info.name, info.color) : "#d2a31f";
  const timing = Model.taskTiming(task);
  const tone = taskStatusTone(task, timing);
  const dueDate = Model.activeDeadlineDate(task);
  const occurrence = task.workRepeat && Model.scheduledParts(task)?.date;
  return `<article class="all-task-row ${task.completed ? "completed" : ""}${timing.overdue ? " is-overdue" : ""}${timing.plannedAfterDeadline ? " is-work-after-deadline" : ""}" style="--course-color:${courseColor};--course-soft:${info.soft}" data-task-tone="${tone}"${info.id ? " data-task-class" : ""}${tone === "scheduled" && calendarDates.workClassStripe(task, info) ? " data-work-class" : ""}${occurrence ? ` data-work-occurrence-date="${safeAttribute(occurrence)}"` : ""}${practice ? ' data-tutorial-explore-task' : ""}>
    <input class="task-check" type="checkbox" ${practice ? "data-tutorial-explore-check" : `data-task-id="${safeAttribute(task.id)}"`} ${task.completed ? "checked" : ""} aria-label="Mark ${safeAttribute(task.title)} ${practice && task.completed ? "incomplete" : "complete"}" />
    <button class="task-select" type="button" data-edit-task="${safeAttribute(task.id)}" ${practice || task.completed || task.workRepeat ? "" : `draggable="true" data-drag-task="${safeAttribute(task.id)}" aria-describedby="task-scheduling-instructions"`}><span class="task-title">${safeText(task.title)}</span><span class="task-meta">${taskClassMarkup(task, info)}${task.axisMissing ? " · No longer in Axis" : ""}${priorityBadge(task)}${Number.isInteger(task.actualMinutes) ? ` · ${task.actualMinutes} min spent` : ""}${practice ? " · Practice assignment" : ""}</span>${taskDateMarkup(task, { showDue: false })}</button>
    <span class="task-due"${dueDate ? " data-has-deadline" : ""}><strong>${dueDate ? formatShortDate(dueDate) : "No due date"}</strong><small>${timing.deadlineAt ? formatTime(timing.deadlineAt.slice(11)) : dueDate ? "Time unavailable" : ""}</small></span>
    <button class="task-edit" type="button" data-edit-task="${safeAttribute(task.id)}" aria-label="View details for ${safeAttribute(task.title)}">•••</button>
    ${practice ? "" : taskRescheduleMarkup(task)}
  </article>`;
}
function renderExploreTask() {
  const row = document.querySelector("[data-tutorial-explore-task]");
  if (!explorePracticeTask) { row?.remove(); return; }
  const focus = row?.contains(document.activeElement) ? document.activeElement.className : "";
  const markup = allTaskMarkup(explorePracticeTask, { practice: true });
  if (row) row.outerHTML = markup;
  else document.querySelector("#task-pages-top").insertAdjacentHTML("afterend", markup);
  const replacement = document.querySelector("[data-tutorial-explore-task]");
  setupButtonMaterial(replacement);
  if (focus) [...replacement.querySelectorAll("button,input")].find(control => control.className === focus)?.focus({ preventScroll: true });
}
function completeExplorePracticeTask(task, completed) {
  if (task !== explorePracticeTask) return;
  explorePracticeTask = { ...task, completed };
  renderExploreTask();
  document.dispatchEvent(new CustomEvent("duckplan:tutorial-task-completed", { detail: { id: task.id, completed } }));
}
function renderAllTasks() {
  window.DuckExpansionMotion?.settleWithin(els.allList);
  const dueSortKey = task => Model.activeDeadlineDate(task) ? `${task.dueDate}${task.dueTime || "99"}` : "9999";
  const sorted = [...tasks].sort((a, b) => dueSortKey(a).localeCompare(dueSortKey(b)));
  const searched = sorted.filter(task => !searchTerm || `${task.title} ${classInfo(task).name}`.toLowerCase().includes(searchTerm));
  const matches = (task, filter) => {
    const workDate = Model.scheduledParts(task)?.date, dueDate = Model.activeDeadlineDate(task);
    if (filter === "today") return (dueDate === nowKey() || Model.isWorkScheduledOn(task, nowKey())) && !task.completed;
    if (filter === "upcoming") return (dueDate > nowKey() || workDate > nowKey()) && !task.completed;
    if (filter === "done") return task.completed;
    return !task.completed;
  };
  const filtered = searched.filter(task => matches(task, currentFilter))
    .map(task => currentFilter === "today" && task.workRepeat ? Model.workForDate(task, nowKey()) || task : task);
  document.querySelectorAll("[data-task-filter-count]").forEach(element => {
    element.textContent = searched.filter(task => matches(task, element.dataset.taskFilterCount)).length;
  });
  const listView = taskLayout === "list";
  taskRowView("tasks", JSON.stringify([currentFilter, searchTerm]), listView && filtered.length > 0);
  const pageKey = `tasks:${currentFilter}:${listView ? taskGrouping : "matrix"}:${searchTerm}`;
  const page = listView
    ? taskPages.groups(window.DuckTaskListGroups.groupTasks(filtered, {
      mode: taskGrouping, today: nowKey(), isOverdue: task => Model.taskTiming(task).overdue, classInfo
    }), pageKey)
    : taskPages.slice(filtered, pageKey);
  document.querySelector("#task-pages-top").innerHTML = taskPageMarkup(page, "Tasks");
  document.querySelector("#task-pages-bottom").innerHTML = taskPageMarkup(page, "Tasks", "bottom");
  els.allList.innerHTML = listView ? page.groups.map((group, index) => {
    const key = `${taskGrouping}:${group.key}`, open = !collapsedTaskGroups.has(key), id = `task-browser-group-${index}`;
    return `<section class="task-section task-browser-group" data-category-tone="${group.tone}"><button class="task-section-heading" type="button" data-task-group-toggle="${safeAttribute(key)}" aria-expanded="${open}" aria-controls="${id}"><span><span class="status-dot"></span>${safeText(group.label)}</span><strong>${group.totalCount}</strong></button><div class="daily-task-list" id="${id}" ${open ? "" : "hidden"}>${group.tasks.map(task => compactTaskMarkup(task, "tasks")).join("")}</div></section>`;
  }).join("") : "";
  const groupingLabels = { plan: "plan", class: "class", priority: "priority" };
  document.querySelector("#task-category-summary").textContent = `${filtered.length} ${currentFilter === "done" ? "completed" : "active"} ${filtered.length === 1 ? "task" : "tasks"}${listView ? ` · Grouped by ${groupingLabels[taskGrouping]}` : ""}`;
  document.querySelector("#task-group-control").hidden = !listView;
  els.allList.hidden = !listView;
  els.taskEmpty.hidden = !listView || filtered.length > 0;
  const matrixRoot = document.querySelector("#task-matrix-root");
  matrixRoot.hidden = listView;
  if (!listView) taskMatrix?.render(filtered, { visibleTasks: page.items });
  document.querySelectorAll("[data-task-layout]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.taskLayout === taskLayout)));
  els.taskCount.textContent = tasks.filter((task) => !task.completed).length;
  refreshTaskRowHints();
}

function renderClasses() {
  els.classGrid.innerHTML = store.listClasses({ includeArchived: true }).map((info) => {
    const classTasks = tasks.filter((task) => task.classId === info.id);
    const open = classTasks.filter((task) => !task.completed).length;
    const details = [info.teacher, info.period, info.archived ? "Archived" : ""].filter(Boolean).join(" · ") || (info.axisKey ? "Imported from Axis" : "Class details");
    const color = window.DuckCalendarDatePresentation.classAccent(info.name, info.color);
    return `<article class="class-card" style="--course-color:${color};--course-soft:color-mix(in srgb, ${color} 16%, var(--card))"><div class="class-card-head"><span class="class-card-icon">${safeText(info.code)}</span>${window.DuckPlanLibrary.classPaletteButton(info, color)}</div><h2>${safeText(info.name)}</h2><p>${safeText(details)}</p><div class="class-stats"><div><strong>${open}</strong><span>Open tasks</span></div><div><strong>${classTasks.length}</strong><span>Total items</span></div></div><button class="class-resources-button" type="button" data-open-class="${safeAttribute(info.id)}" aria-label="Open ${safeAttribute(info.name)}">Open class</button></article>`;
  }).join("") || '<button class="secondary-button" type="button" data-open-class="">OCS Learning resources</button>';
}

function renderClassOptions() {
  const select = els.form.elements.classId;
  const current = select.value;
  select.innerHTML = `${store.listClasses({ includeArchived: true }).map((info) => `<option value="${info.id}">${safeText(info.name)}${info.archived ? " (archived)" : ""}</option>`).join("")}<option value="">No class</option>`;
  select.value = current;
  if (els.modal.open) renderTaskClassColor();
}

function renderTaskClassColor() {
  const { color } = store.classById(els.form.elements.classId.value);
  const summary = document.querySelector("#task-detail-summary");
  if (/^#[\da-f]{6}$/i.test(color)) summary.style.setProperty("--task-class-color", color);
  else summary.style.removeProperty("--task-class-color");
}

function relativeSyncTime(value) {
  if (!value) return "Not synced yet";
  const minutes = Math.round((Date.now() - Date.parse(value)) / 60000);
  if (minutes < 1) return "Synced just now";
  if (minutes < 60) return `Synced ${minutes} min ago`;
  return `Synced ${new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(value))}`;
}
function replaceSettings(container, markup) {
  container.innerHTML = markup;
  setupButtonMaterial(container);
}
let accountMode = "sign-in";
let shownRecoveryCode = null;
let accountPanelAnimation = null;
function settleAccountPanelHeight() { accountPanelAnimation?.cancel(); accountPanelAnimation = null; }
window.addEventListener("resize", settleAccountPanelHeight);
matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", settleAccountPanelHeight);
const passwordInput = (name, label, autocomplete) => `<label><span>${label}</span><input name="${name}" type="password" required minlength="8" maxlength="200" autocomplete="${autocomplete}" placeholder="${autocomplete === "new-password" ? "At least 8 characters" : "Your password"}" /></label>`;
const emailInput = `<label><span>Email address</span><input name="email" type="email" required autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="you@school.org" /></label>`;
const connectionFeedback = `<p class="connection-feedback" data-connection-feedback role="alert" hidden></p>`;
const accountPanel = (name, content, active) => `<div class="account-form-panel" data-account-panel="${name}" ${active === name ? "" : "hidden"}>${content}</div>`;
const googleLinkForm = document.querySelector("#google-link-form");
const googleLinkEmail = document.querySelector("#google-link-email");
const googleLinkLoading = document.querySelector("#google-link-loading");
const googleLinkError = document.querySelector("#google-link-error");
const googleLinkBack = document.querySelector("#google-link-back");
let googleLinkVersion = 0;
let googleLinkChallenge = null;

function clearGoogleLink() {
  googleLinkVersion += 1;
  googleLinkChallenge = null;
  googleLinkForm.reset();
  googleLinkForm.hidden = true;
  googleLinkForm.elements.username.value = "";
  googleLinkForm.elements.password.removeAttribute("aria-invalid");
  googleLinkEmail.textContent = "";
  googleLinkLoading.hidden = true;
  googleLinkError.hidden = true;
  googleLinkError.textContent = "";
}

function showGoogleLinkError(error) {
  googleLinkError.textContent = error.message || "Couldn’t confirm the Google link. Try again.";
  googleLinkError.hidden = false;
}

async function loadGoogleLink() {
  if (document.body.dataset.view !== "link-google") return;
  clearGoogleLink();
  const version = googleLinkVersion;
  googleLinkLoading.hidden = false;
  try {
    const challenge = await store.pendingGoogleLink();
    if (version !== googleLinkVersion) return;
    if (!challenge.email || !challenge.confirmationId) throw new Error("Start again with Sign in with Google.");
    googleLinkChallenge = challenge;
    googleLinkEmail.textContent = challenge.email;
    googleLinkForm.elements.username.value = challenge.email;
    googleLinkForm.hidden = false;
  } catch (error) {
    if (version === googleLinkVersion) showGoogleLinkError(error);
  } finally {
    if (version === googleLinkVersion) googleLinkLoading.hidden = true;
  }
}

async function runGoogleLinkAction(button, action) {
  if (button.disabled) return;
  const version = googleLinkVersion;
  const controls = [...googleLinkForm.querySelectorAll("button"), googleLinkBack];
  controls.forEach(control => { control.disabled = true; });
  button.setAttribute("aria-busy", "true");
  googleLinkError.hidden = true;
  googleLinkError.textContent = "";
  try {
    await action(() => version === googleLinkVersion);
  } catch (error) {
    if (version !== googleLinkVersion) return;
    if ([409, 410].includes(error.status)) {
      clearGoogleLink();
      requestAnimationFrame(() => { if (document.body.dataset.view === "link-google" && googleLinkForm.hidden) googleLinkBack.focus(); });
    } else if (error.status === 401 && button.type === "submit") {
      const password = googleLinkForm.elements.password;
      password.setAttribute("aria-invalid", "true");
      password.focus();
      password.select();
    }
    showGoogleLinkError(error);
  } finally {
    controls.forEach(control => { control.disabled = false; });
    button.removeAttribute("aria-busy");
  }
}

function returnFromGoogleLink(button, mode) {
  const challenge = googleLinkChallenge;
  runGoogleLinkAction(button, async current => {
    if (challenge) await store.cancelGoogleLink(challenge.confirmationId);
    if (!current()) return;
    navigateView("settings", false, button);
    setAccountMode(mode, { focus: false });
    const email = els.accountSettings.querySelector(`[data-account-panel="${mode}"] input[name=email]`);
    if (email) {
      if (challenge) email.value = challenge.email;
      email.focus();
    }
  });
}

function accountHeading(title, copy, signedIn = false) {
  return `<header class="connection-card-heading"><span class="connection-card-symbol account-symbol" aria-hidden="true"><img src="./assets/duckplan-sigma-head-v11-transparent.png" alt="" /></span><div><p class="connection-eyebrow">Your DuckPlan account</p><h2 id="account-heading">${title}</h2><p>${copy}</p></div>${signedIn ? '<span class="connection-badge">Signed in</span>' : ""}</header>`;
}
function signedOutAccount() {
  const mode = ["sign-up", "recover"].includes(accountMode) ? accountMode : "sign-in";
  const googleReady = store.configured && store.providers.google;
  const githubReady = store.configured && store.providers.github;
  const githubHelp = !store.configured ? "Sign-in is available in the online planner." : githubReady ? "Uses your GitHub identity and verified email. No repository access." : "GitHub sign-in isn’t connected on this preview yet.";
  const googleHelp = !store.configured ? "Sign-in is available in the online planner." : googleReady ? "Use your Google account, or continue with email." : "Google sign-in isn’t available on this preview yet. You can use email below.";
  const signIn = `<form class="settings-form account-form" id="sign-in-form">${emailInput}${passwordInput("password", "Password", "current-password")}<div class="account-form-tools"><button type="button" class="connection-text-button" id="show-recover">Forgot password?</button></div><button type="submit" class="secondary-button connection-primary" data-action="sign-in" data-button-icon="login" data-pending-label="Signing in…">Sign in</button></form>`;
  const signUp = `<form class="settings-form account-form" id="sign-up-form">${emailInput}${passwordInput("password", "Create a password", "new-password")}<p class="connection-note">Use at least 8 characters. You’ll receive a recovery code to save after creating your account.</p><button type="submit" class="secondary-button connection-primary" data-action="sign-up" data-button-icon="plus" data-pending-label="Creating account…">Create account</button></form>`;
  const recover = `<form class="settings-form account-form" id="recover-form"><div class="account-form-intro"><h3>Reset your password</h3><p>Enter the recovery code you saved when you created your account.</p></div>${emailInput}<label><span>Recovery code</span><input name="recoveryCode" type="text" required autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXXX-XXXXX-XXXXX-XXXXX" /></label>${passwordInput("newPassword", "New password", "new-password")}<button type="submit" class="secondary-button connection-primary" data-button-icon="check" data-pending-label="Resetting password…">Reset password</button><button type="button" class="connection-text-button" id="show-sign-in">Back to sign in</button></form>`;
  return `${accountHeading("Welcome to DuckPlan", "Keep your tasks, calendar and classes together across your devices.")}
    ${!store.configured ? `<p class="connection-local-note">Your planner is currently saved on this device. <a href="https://duckplan-latest.ocs-learning.workers.dev/#settings" target="_blank" rel="noopener noreferrer">Open online DuckPlan<span class="sr-only"> (opens in a new tab)</span></a> to sign in and sync.</p>` : ""}
    <button type="button" class="google-signin-button" id="google-sign-in" aria-label="Sign in with Google" aria-describedby="google-sign-in-help" ${googleReady ? "" : "disabled"}><img src="./assets/google-signin.svg" alt="" width="180" height="40" /></button>
    <p class="connection-provider-help" id="google-sign-in-help">${googleHelp}</p>
    <button type="button" class="github-signin-button" id="github-sign-in" aria-describedby="github-sign-in-help" ${githubReady ? "" : "disabled"}><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .9a11.1 11.1 0 0 0-3.5 21.6c.55.1.75-.24.75-.53v-2.07c-3.1.67-3.75-1.31-3.75-1.31-.5-1.28-1.23-1.62-1.23-1.62-1.01-.69.08-.68.08-.68 1.12.08 1.7 1.14 1.7 1.14 1 .17 1.78.12 2.4-.45.1-.72.4-1.21.72-1.49-2.48-.28-5.09-1.24-5.09-5.5 0-1.21.44-2.2 1.14-2.97-.12-.28-.5-1.41.11-2.94 0 0 .94-.3 3.05 1.14a10.6 10.6 0 0 1 5.55 0c2.12-1.44 3.05-1.14 3.05-1.14.61 1.53.23 2.66.11 2.94.71.77 1.14 1.76 1.14 2.97 0 4.27-2.61 5.21-5.1 5.49.4.35.75 1.02.75 2.06v3.43c0 .3.2.64.77.53A11.1 11.1 0 0 0 12 .9Z"/></svg><span>Sign in with GitHub</span></button>
    <p class="connection-provider-help" id="github-sign-in-help">${githubHelp}</p>
    <div class="account-method-divider"><span>or use email</span></div>
    <div class="account-mode-switch" role="group" aria-label="Account action"><button type="button" data-account-mode="sign-in" aria-pressed="${mode === "sign-in"}">Sign in</button><button type="button" data-account-mode="sign-up" aria-pressed="${mode === "sign-up"}">Create account</button></div>
    <fieldset class="account-fields" ${store.configured ? "" : "disabled"}><legend class="sr-only">Email account</legend><div class="account-form-stage">${accountPanel("sign-in", signIn, mode)}${accountPanel("sign-up", signUp, mode)}${accountPanel("recover", recover, mode)}</div></fieldset>${connectionFeedback}`;
}
function signedInAccount(user) {
  const { name, initials } = PlannerUI.accountIdentity(user);
  const mode = ["change-password", "recovery-code"].includes(accountMode) ? accountMode : "summary";
  const googleConnection = user.hasGoogle
    ? '<span class="connection-badge">Google connected</span>'
    : store.providers.googleLink
      ? '<button type="button" class="secondary-button" id="connect-google" data-button-icon="link" data-pending-label="Connecting…">Connect Google</button>'
      : "";
  const githubConnection = user.hasGitHub
    ? '<span class="connection-badge">GitHub connected</span>'
    : store.providers.github
      ? '<button type="button" class="secondary-button" id="connect-github" data-button-icon="link" data-pending-label="Connecting…">Connect GitHub</button>'
      : "";
  const connections = googleConnection || githubConnection
    ? `<div class="settings-actions account-provider-actions" role="group" aria-label="Sign-in methods">${googleConnection}${githubConnection}</div>`
    : "";
  const summary = `<div class="account-identity-summary"><span class="account-identity-avatar" aria-hidden="true">${safeText(initials)}</span><div><strong>${safeText(name)}</strong><span>${safeText(user.email || "")}</span></div></div>
    <p class="connection-note">Your planner is linked to this account. You can connect your Axis calendar alongside it.</p>
    ${connections}
    <div class="settings-actions account-management-actions">
      <button type="button" class="secondary-button" id="show-change-password" data-button-icon="pen">${user.hasPassword ? "Change password" : "Add a password"}</button>
      ${user.hasPassword ? `<button type="button" class="secondary-button" id="show-recovery-code" data-button-icon="plus">New recovery code</button>` : ""}
      <button type="button" class="secondary-button" id="sign-out" data-button-icon="logout" data-button-tone="quiet">Sign out</button>
      ${store.supportsAccountDeletion ? '<button type="button" class="connection-text-button account-delete-link" id="open-account-deletion" aria-haspopup="dialog">Delete account</button>' : ""}
    </div>`;
  const password = `<form class="settings-form account-form" id="password-form"><h3>${user.hasPassword ? "Change password" : "Add a password"}</h3>${user.hasPassword ? passwordInput("currentPassword", "Current password", "current-password") : ""}${passwordInput("newPassword", "New password", "new-password")}<button type="submit" class="secondary-button connection-primary" data-button-icon="check">Save password</button><button type="button" class="connection-text-button" id="cancel-account-form" data-account-cancel>Cancel</button></form>`;
  const recovery = `<form class="settings-form account-form" id="recovery-code-form"><h3>Make a new recovery code</h3><p class="connection-note">Your previous recovery code will stop working.</p>${passwordInput("password", "Current password", "current-password")}<button type="submit" class="secondary-button connection-primary" data-button-icon="check">Make a new code</button><button type="button" class="connection-text-button" data-account-cancel>Cancel</button></form>`;
  return `${accountHeading("Your planner, everywhere.", "Tasks and classes sync when this device is online.", true)}<div class="account-form-stage">${accountPanel("summary", summary, mode)}${accountPanel("change-password", password, mode)}${user.hasPassword ? accountPanel("recovery-code", recovery, mode) : ""}</div>${connectionFeedback}`;
}
function renderAccountIdentity() {
  const identity = PlannerUI.accountIdentity(store.user);
  document.querySelector("#profile-name").textContent = identity.signedIn ? identity.name : "Account";
  document.querySelector("#profile-initials").textContent = identity.initials;
  document.querySelector("#profile-status").textContent = identity.signedIn ? "Account and settings" : "Settings and sign in";
  const card = document.querySelector(".profile-card");
  const label = identity.signedIn ? `Open ${identity.name}'s account menu` : "Account and settings";
  card.setAttribute("aria-label", label);
  card.title = label;
  document.querySelectorAll("[data-open-account-menu]").forEach(button => {
    button.dataset.signedIn = String(identity.signedIn);
    button.setAttribute("aria-label", label);
    button.title = label;
    const name = button.querySelector("[data-account-label]");
    const initials = button.querySelector("[data-account-initials]");
    if (name) name.textContent = identity.signedIn ? identity.name : "Account";
    if (initials) initials.textContent = identity.initials;
  });
  document.querySelector("#account-menu-name").textContent = identity.signedIn ? identity.name : "Your DuckPlan";
  document.querySelector("#account-menu-status").textContent = identity.signedIn ? store.user.email || "Signed in" : "Sign in to sync your planner";
  document.querySelector("#account-menu-sign-in-label").textContent = identity.signedIn ? "Your account" : "Sign in";
  const accountTitle = document.querySelector("#account-dialog-title");
  if (accountTitle) accountTitle.textContent = identity.signedIn ? "Your DuckPlan account" : "Sign in to DuckPlan";
}
function renderAccount() {
  renderAccountIdentity();
  const user = store.user;
  const restoreDeleteFocus = document.activeElement?.id === "open-account-deletion";
  accountPanelAnimation?.cancel();
  accountPanelAnimation = null;
  window.DuckExpansionMotion?.settleWithin(els.accountSettings);
  const body = user ? signedInAccount(user) : signedOutAccount();
  const recovery = user && shownRecoveryCode ? `<div class="settings-row recovery-row" id="recovery-row"><div><h2>Save your recovery code</h2><p>This code is the only way to reset a forgotten password. Store it in a password manager.</p><p class="recovery-code"><code>${safeText(shownRecoveryCode)}</code></p></div><div class="settings-actions"><button type="button" class="secondary-button" id="copy-recovery" data-button-icon="copy">Copy code</button><button type="button" class="secondary-button" id="dismiss-recovery" data-button-icon="check" data-button-tone="quiet">I saved it</button></div></div>` : "";
  const offer = localImportCount ? `<div class="settings-row account-local-import"><div><h2>Bring your local planner</h2><p>Copy this browser's saved tasks, templates, class resources, goals, habits, notes and preferences into your account?</p></div><div class="settings-actions"><button type="button" class="secondary-button" id="import-local" data-button-icon="upload">Import local planner</button><button type="button" class="secondary-button" id="dismiss-import" data-button-tone="quiet">Not now</button></div></div>` : "";
  replaceSettings(els.accountSettings, `<section class="connection-card account-card" aria-labelledby="account-heading">${body}<footer class="account-privacy"><a href="./privacy.html">Privacy policy</a></footer></section>${recovery}${offer}`);
  if (restoreDeleteFocus) els.accountSettings.querySelector("#open-account-deletion")?.focus({ preventScroll: true });
  els.resetDemo.closest(".settings-row").hidden = store.mode === "cloud";
}
function setAccountMode(mode, { focus = true } = {}) {
  accountMode = mode;
  const activeMode = store.user ? mode || "summary" : mode || "sign-in";
  const to = els.accountSettings.querySelector(`[data-account-panel="${activeMode}"]`);
  const stage = to?.parentElement;
  if (!to || !stage) { renderAccount(); return; }
  const oldHeight = stage.getBoundingClientRect().height;
  accountPanelAnimation?.cancel();
  window.DuckExpansionMotion?.settleWithin(stage);
  const from = stage.querySelector(":scope > [data-account-panel]:not([hidden])");
  if (!from) { renderAccount(); return; }
  const email = from.querySelector("input[name=email]")?.value;
  if (email && to.querySelector("input[name=email]") && !to.querySelector("input[name=email]").value) to.querySelector("input[name=email]").value = email;
  const apply = () => {
    [...stage.children].forEach(panel => { panel.hidden = panel !== to; panel.inert = panel !== to; });
    els.accountSettings.querySelectorAll("[data-account-mode]").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.accountMode === activeMode)));
    const feedback = els.accountSettings.querySelector("[data-connection-feedback]");
    if (feedback) { feedback.hidden = true; feedback.textContent = ""; }
  };
  if (from !== to) {
    if (window.DuckExpansionMotion) window.DuckExpansionMotion.swapPanels(from, to, apply); else apply();
    const newHeight = to.getBoundingClientRect().height;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches && stage.animate && oldHeight && newHeight) {
      const animation = stage.animate([{ height: `${oldHeight}px` }, { height: `${newHeight}px` }], { duration: window.DuckMotion?.duration.control || 240, easing: window.DuckMotion?.easing || "ease-out" });
      accountPanelAnimation = animation;
      animation.finished.catch(() => {}).finally(() => { if (accountPanelAnimation === animation) accountPanelAnimation = null; });
    }
  }
  if (focus) requestAnimationFrame(() => { if (!to.hidden) (to.querySelector("input,button") || els.accountSettings.querySelector("[data-account-mode]"))?.focus({ preventScroll: true }); });
}

function openAccountDeletion(source) {
  const user = store.user;
  if (!user || !store.supportsAccountDeletion || document.querySelector("#account-deletion-dialog")) return;
  const dialog = document.createElement("dialog");
  dialog.id = "account-deletion-dialog";
  dialog.className = "personal-note-dialog account-deletion-dialog";
  dialog.tabIndex = -1;
  dialog.setAttribute("aria-labelledby", "account-deletion-heading");
  dialog.setAttribute("aria-describedby", "account-deletion-description");
  dialog.innerHTML = `
    <form method="post">
      <div>
        <h2 id="account-deletion-heading">Delete your account?</h2>
        <p id="account-deletion-description">This permanently deletes your synced planner, stops Axis imports, and signs out your devices. Guest data stays in this browser.</p>
      </div>
      <label>Confirm your email <strong>${safeText(user.email)}</strong>
        <input type="email" name="email" required maxlength="320" autocomplete="off" autocapitalize="none" spellcheck="false" />
      </label>
      ${user.hasPassword ? passwordInput("password", "Current password", "current-password") : ""}
      ${connectionFeedback}
      <div class="personal-note-dialog-actions">
        <button type="button" class="secondary-button" data-button-tone="quiet" autofocus>Cancel</button>
        <button type="submit" class="account-delete-confirm" data-pending-label="Deleting…">Delete account</button>
      </div>
    </form>`;
  const form = dialog.querySelector("form");
  const cancel = form.querySelector('[type="button"]');
  const submit = form.querySelector('[type="submit"]');
  const feedback = form.querySelector("[data-connection-feedback]");
  const anchor = DuckPopupMotion.capture(source);
  let pending = false, closing = false;

  function close({ deleted = false } = {}) {
    if (closing || pending) return;
    closing = true;
    dialog.inert = true;
    DuckPopupMotion.close(dialog, anchor, () => {
      dialog.close();
      dialog.remove();
      const target = deleted ? els.accountSettings.querySelector("#sign-in-form input") :
        (source.isConnected ? source : els.accountSettings.querySelector("#open-account-deletion"));
      target?.focus({ preventScroll: true });
    });
  }
  cancel.addEventListener("click", () => close());
  dialog.addEventListener("cancel", event => { event.preventDefault(); close(); });
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close();
  });
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (pending || closing) return;
    if (store.user?.id !== user.id) { close(); return; }
    pending = true;
    feedback.hidden = true;
    cancel.disabled = submit.disabled = true;
    submit.setAttribute("aria-busy", "true");
    try {
      await store.deleteAccount(form.elements.email.value, form.elements.password?.value);
    } catch (error) {
      pending = false;
      cancel.disabled = submit.disabled = false;
      submit.removeAttribute("aria-busy");
      feedback.textContent = error.message || "Account deletion couldn't be confirmed. Try again.";
      feedback.hidden = false;
      submit.focus();
      return;
    }
    pending = false;
    close({ deleted: true });
    showToast("Account deleted. Showing local tasks.");
  });
  document.body.append(dialog);
  setupButtonMaterial(dialog);
  dialog.showModal();
  DuckPopupMotion.open(dialog, anchor);
}
let nativeAccountSyncState = null;
let nativeSyncStatusRequest = 0;
let nativeSnapshotRefresh = null;
function renderAccountSyncStatus() {
  const row = document.querySelector("#account-sync-settings");
  if (!row) return;
  row.hidden = store.mode !== "cloud";
  const pending = store.listItems().some(task => task.workAlertsDeviceOnly || task.taskDetailsDeviceOnly);
  document.querySelector("#account-sync-copy").textContent = store.settingsSyncError
    ? "Some settings could not finish syncing. Your device copy is preserved. Refresh while online to retry."
    : !store.supportsWorkAlerts || !store.supportsTaskDetails
      ? "Tasks sync, but some alarm and reminder settings stay on this device until the account server is updated."
      : pending ? "Some older settings are waiting to upload. Keep this device online while they finish syncing."
        : "Task details, alarm settings, logged time and reminder choices are shared with devices signed into this account. Alarm and notification access is allowed separately on each device.";
  const native = document.querySelector("#native-background-sync-status");
  native.hidden = !window.DuckNativeSync;
  native.textContent = nativeAccountSyncState
    ? `${nativeAccountSyncState.reason || (nativeAccountSyncState.enabled && nativeAccountSyncState.registered ? "Background updates are enabled; iOS controls their delivery." : "Background updates are not active on this device.")}${Number.isFinite(nativeAccountSyncState.lastSyncAt) ? ` Last account refresh: ${new Date(nativeAccountSyncState.lastSyncAt).toLocaleString()}.` : ""}`
    : "Checking this device's background sync…";
}
async function readNativeAccountSyncStatus(action = "status") {
  if (!window.DuckNativeSync) return;
  const ownerVersion = plannerOwnerVersion, request = ++nativeSyncStatusRequest;
  try {
    const result = await window.DuckNativeSync.request({ action });
    if (ownerVersion !== plannerOwnerVersion || request !== nativeSyncStatusRequest) return;
    nativeAccountSyncState = result;
  } catch {
    if (ownerVersion !== plannerOwnerVersion || request !== nativeSyncStatusRequest) return;
    nativeAccountSyncState = { reason: "This device could not check background sync. Open DuckPlan while online to retry." };
  }
  renderAccountSyncStatus();
}
document.querySelector("#refresh-account-sync").addEventListener("click", event => runAction(event.currentTarget, async () => {
  const ownerVersion = plannerOwnerVersion;
  if (window.DuckNativeSync) await readNativeAccountSyncStatus("refresh");
  if (ownerVersion !== plannerOwnerVersion) return;
  await store.refresh();
  if (ownerVersion !== plannerOwnerVersion) return;
  await workAlerts.reconcile({ refresh: true });
  if (ownerVersion === plannerOwnerVersion) { renderAccountSyncStatus(); showToast("Checked for account updates."); }
}));
window.addEventListener("duckplan:native-sync-updated", () => {
  if (!window.DuckNativeSync || document.hidden || nativeSnapshotRefresh) return;
  const ownerVersion = plannerOwnerVersion;
  nativeSnapshotRefresh = (async () => {
    await store.refresh();
    if (ownerVersion === plannerOwnerVersion) await readNativeAccountSyncStatus();
  })().catch(reportError).finally(() => { nativeSnapshotRefresh = null; });
});
window.addEventListener("duckplan:native-sync-status", () => { readNativeAccountSyncStatus(); });
function axisFeedGuide() {
  const steps = [
    ["oaks-open-calendar", "Select Calendar in Axis.", 1470, 745],
    ["oaks-open-feed", "Select the RSS-shaped Feed button at the top right.", 1470, 745],
    ["oaks-overall-feed", "Under Entire Calendar, right-click or press and hold My Calendars, then choose Copy Link Address.", 900, 1020],
  ];
  const pictures = steps.map(([file, step, width, height]) => {
    const path = `./assets/axis-screens/${file}.webp`;
    return `<li><p>${step}</p><a class="axis-guide-screen" href="${path}" target="_blank" rel="noopener" aria-label="Open screenshot in a new tab. ${step}"><img src="${path}" width="${width}" height="${height}" loading="lazy" decoding="async" alt="Screenshot with the control highlighted. ${step}" /></a></li>`;
  }).join("");
  return `<details class="axis-guide">
    <summary>Find the overall Axis calendar link</summary>
    <div>
      <p class="axis-guide-note"><a href="https://oakschristian.myschoolapp.com/app/student?svcid=edu#studentmyday/progress" target="_blank" rel="noopener">Open Oaks Christian Axis</a>. Select any screenshot to enlarge it.</p>
      <ol>${pictures}<li>Paste the link in Link calendars. If your school publishes breaks separately, copy that feed under School Calendars and add it here too.</li></ol>
    </div>
  </details>`;
}
function renderAxis() {
  const signedIn = store.mode === "cloud", connected = signedIn && axisStatus.connected;
  const heading = `<header class="connection-card-heading"><span class="connection-card-symbol axis-symbol" aria-hidden="true">${taskDateIcon("due")}</span><div><h2 id="axis-heading">Link calendars</h2><p>Axis syncs assignments, class schedules and school breaks by default.</p></div></header>`;
  const form = signedIn
    ? `<form class="settings-form account-form axis-connect-form" id="axis-form">
        <label><span>Calendar link</span><input name="icalUrl" type="url" required autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="https://… or webcal://…" /></label>
        <label><span>Feed type</span><select name="feedType"><option value="overall">Axis · Entire calendar</option><option value="assignments">Axis · Assignments only</option><option value="schedule">Axis · Class schedule only</option><option value="breaks">Axis · School breaks only</option><option value="external">Google Calendar, Outlook or iCloud</option></select></label>
        <div class="settings-actions calendar-link-actions">
          <button type="submit" name="action" value="link" class="secondary-button connection-primary" data-button-icon="link">Link calendar</button>
          <button type="submit" name="action" value="preview" class="secondary-button">Preview</button>
        </div>
        <p class="axis-last-sync" id="calendar-link-preview" role="status" hidden></p>
      </form>`
    : `<button type="button" class="secondary-button connection-primary" id="connect-axis" data-button-icon="login" ${store.configured ? "" : "disabled"}>Sign in to link calendars</button>`;
  const assignments = connected ? `<div class="axis-connected-state"><strong>Assignments</strong><p class="axis-last-sync">${safeText(relativeSyncTime(axisStatus.lastSyncedAt))}</p>${axisStatus.lastError ? `<p class="connection-feedback" role="alert">${safeText(axisStatus.lastError)}</p>` : ""}<div class="settings-actions axis-connected-actions"><button type="button" class="secondary-button" id="axis-sync-now">Sync assignments</button><button type="button" class="connection-text-button" id="axis-disconnect">Disconnect assignments</button></div></div>` : "";
  const formState = els.axisSettings.querySelector("#axis-form");
  const savedInput = formState?.elements.icalUrl;
  const editing = formState?.contains(document.activeElement);
  const activeField = editing ? document.activeElement.name : "";
  els.axisScheduleSettings.remove();
  replaceSettings(els.axisSettings, `<section class="connection-card axis-card" aria-labelledby="axis-heading">${heading}${form}${connectionFeedback}${axisFeedGuide()}<button type="button" class="connection-text-button" id="axis-tutorial-launcher" aria-expanded="false">Axis tutorial</button>${assignments}<div id="calendar-subscription-list"></div><div id="axis-schedule-slot"></div></section>`);
  document.querySelector("#axis-schedule-slot").append(els.axisScheduleSettings);
  renderCalendarSubscriptions();
  const currentForm = els.axisSettings.querySelector("#axis-form");
  if (currentForm && savedInput) {
    currentForm.elements.icalUrl.value = savedInput.value;
    currentForm.elements.feedType.value = formState.elements.feedType.value;
    if (activeField) currentForm.elements[activeField]?.focus({ preventScroll: true });
  }
  els.syncCopy.textContent = !signedIn ? "Not signed in" : connected ? (axisStatus.lastError ? "Needs attention" : relativeSyncTime(axisStatus.lastSyncedAt)) : "Not connected";
  els.syncInfo.setAttribute("aria-label", connected ? "Sync Axis now" : "Set up Axis sync");
}
function renderSchoolSchedule() {
  const status = schoolScheduleStatus;
  const controls = status?.unavailable
    ? `<p class="connection-feedback" role="status">${safeText(status.lastError)}</p><button type="button" class="secondary-button" id="axis-schedule-retry">Try again</button>`
    : status?.connected ? `<strong>Class schedule and breaks</strong>
      <p class="axis-last-sync" role="status">${safeText(relativeSyncTime(status.lastSyncedAt))}</p>
      ${status.lastError ? `<p class="connection-feedback" role="status">${safeText(status.lastError)}</p>` : ""}
      <div class="settings-actions axis-connected-actions"><button type="button" class="secondary-button" id="axis-schedule-sync">Sync schedule</button><button type="button" class="connection-text-button" id="axis-schedule-disconnect">Disconnect schedule</button></div>` : "";
  replaceSettings(els.axisScheduleSettings, controls ? `<div class="axis-connected-state">${controls}${connectionFeedback}</div>` : "");

}

function renderCalendarSubscriptions() {
  const list = document.querySelector("#calendar-subscription-list");
  if (!list) return;
  const markup = calendarSubscriptions.map((feed, index) => {
    const label = feed.type === "breaks" ? "School breaks" : `Subscribed calendar ${index + 1}`;
    return `<div class="axis-connected-state"><strong>${label}</strong>
      <p class="axis-last-sync">${safeText(relativeSyncTime(feed.lastSyncedAt))}</p>
      ${feed.lastError ? `<p class="connection-feedback" role="status">${safeText(feed.lastError)}</p>` : ""}
      <div class="settings-actions axis-connected-actions"><button class="secondary-button" type="button" data-sync-calendar-feed="${safeAttribute(feed.id)}">Sync now</button>
      <button class="connection-text-button" type="button" data-remove-calendar-feed="${safeAttribute(feed.id)}" aria-label="Disconnect ${label.toLowerCase()}">Disconnect</button></div></div>`;
  }).join("");
  replaceSettings(list, markup);
}

async function updateCalendarSubscriptions(method = "GET", body) {
  const request = ++calendarSubscriptionRequest;
  const owner = plannerOwnerVersion;
  calendarSubscriptionCheckAt = Date.now() + 10 * 60_000;
  const feeds = await store.calendarSubscriptions(method, body);
  if (request !== calendarSubscriptionRequest || owner !== plannerOwnerVersion) return;
  const changed = JSON.stringify(calendarSubscriptions) !== JSON.stringify(feeds);
  calendarSubscriptions = feeds;
  if (!changed) return;
  renderCalendarSubscriptions();
  renderCalendar({ autoScroll: !calendarUserScrolled });
}

function refreshCalendarSubscriptions() {
  if (store.mode !== "cloud" || Date.now() < calendarSubscriptionCheckAt) return;
  calendarSubscriptionCheckAt = Date.now() + 10 * 60_000;
  updateCalendarSubscriptions().catch(error => { if (error.status !== 404 && error.status !== 503) console.error(error); });
}

function applySchoolSchedule(status) {
  const events = Array.isArray(status.events) ? status.events : [];
  const changed = JSON.stringify(schoolScheduleEvents) !== JSON.stringify(events);
  const stateChanged = schoolScheduleStatus?.connected !== status.connected || schoolScheduleStatus?.unavailable !== status.unavailable
    || schoolScheduleStatus?.lastSyncedAt !== status.lastSyncedAt || schoolScheduleStatus?.lastError !== status.lastError;
  schoolScheduleStatus = status;
  schoolScheduleEvents = events;
  if (stateChanged || changed) renderSchoolSchedule();
  if (changed) renderCalendar({ autoScroll: !calendarUserScrolled });
}

async function refreshSchoolSchedule({ force = false } = {}) {
  if (store.mode !== "cloud" || schoolScheduleBusy || (!force && (Date.now() < schoolScheduleNextCheck
    || (schoolScheduleStatus && els.axisScheduleSettings.contains(document.activeElement))))) return;
  const request = ++schoolScheduleRequest;
  schoolScheduleNextCheck = Date.now() + 10 * 60_000;
  try {
    const status = await store.axisSchedule();
    if (request === schoolScheduleRequest) applySchoolSchedule(status);
  } catch (error) {
    if (request !== schoolScheduleRequest) return;
    if (force) throw error;
    if (schoolScheduleStatus) return;
    const lastError = error.status === 404 ? "Class schedule sync needs an updated DuckPlan server." : error.message;
    applySchoolSchedule({ connected: false, unavailable: true, lastError });
  }
}

async function changeSchoolSchedule(method, body, button) {
  if (schoolScheduleBusy || store.mode !== "cloud") return;
  schoolScheduleBusy = true;
  const request = ++schoolScheduleRequest;
  const owner = plannerOwnerVersion;
  const card = els.axisScheduleSettings;
  const controls = [...card.querySelectorAll("button")].filter(control => control !== button && !control.disabled);
  controls.forEach(control => { control.disabled = true; });
  try {
    const status = await store.axisSchedule(method, body);
    if (request !== schoolScheduleRequest || owner !== plannerOwnerVersion) return;
    const focused = card.contains(document.activeElement);
    schoolScheduleNextCheck = Date.now() + 10 * 60_000;
    applySchoolSchedule(status);
    if (focused && !button.isConnected) (card.querySelector("#axis-schedule-sync") || card.querySelector("input") || card.querySelector("h2"))?.focus({ preventScroll: true });
    showToast(method === "DELETE" ? "Class schedule disconnected." : body.mode === "connect" ? "Class schedule connected." : "Class schedule synced.");
  } finally {
    if (owner === plannerOwnerVersion) schoolScheduleBusy = false;
    controls.forEach(control => { if (control.isConnected) control.disabled = false; });
  }
}
async function refreshAccountState() {
  const version = ++accountStateVersion;
  try {
    const next = await Promise.all([store.axisStatus(), store.localImportOffer()]);
    if (version !== accountStateVersion) return;
    [axisStatus, localImportCount] = next;
  } catch (error) {
    if (version !== accountStateVersion) return;
    console.error(error);
  }
  renderAccount(); renderAxis();
}
async function runAction(button, action, { inlineError = false } = {}) {
  const ownerVersion = plannerOwnerVersion;
  const authForm = button.closest("#sign-in-form, #sign-up-form, #recover-form");
  const signingInAs = authForm?.elements.email.value.trim().toLowerCase();
  const feedback = button.closest("#account-settings, #axis-settings, #axis-schedule-settings")?.querySelector("[data-connection-feedback]");
  if (feedback) { feedback.hidden = true; feedback.textContent = ""; }
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  try { await action(); }
  catch (error) {
    if (ownerVersion === plannerOwnerVersion || (signingInAs && store.user?.email?.toLowerCase() === signingInAs)) {
      const hasFeedback = feedback?.isConnected;
      if (hasFeedback) { feedback.textContent = error.message || "Something went wrong. Please try again."; feedback.hidden = false; }
      if (inlineError && hasFeedback) console.error(error);
      else reportError(error);
    }
  }
  finally { if (button.isConnected) { button.disabled = false; button.removeAttribute("aria-busy"); } }
}
function axisCompletionNotice(result) {
  const count = result.autoCompleted;
  return Number.isSafeInteger(count) && count > 0 ? ` ${count} overdue assignment${count === 1 ? "" : "s"} marked complete.` : "";
}
async function syncAxisNow() {
  const result = await store.syncAxisNow();
  showToast(`Axis synced: ${result.added} new, ${result.updated} updated.${axisCompletionNotice(result)}`);
  await refreshAccountState();
}
function showRecoveryCode(code) {
  if (!code) return;
  shownRecoveryCode = code;
  accountMode = null;
  renderAccount();
  els.accountSettings.querySelector("#recovery-row")?.scrollIntoView({ block: "nearest" });
}

function rangeLabel(dates) {
  if (calendarView === "month") return new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(dateObject(selectedDate));
  if (dates.length === 1) return formatLongDate(dates[0]);
  const first = formatShortDate(dates[0]);
  const lastDate = dateObject(dates.at(-1));
  const last = new Intl.DateTimeFormat(undefined, { month: dateObject(dates[0]).getMonth() === lastDate.getMonth() ? undefined : "short", day: "numeric", year: dates[0].slice(0, 4) === dates.at(-1).slice(0, 4) ? undefined : "numeric" }).format(lastDate);
  return `${first}–${last}`;
}
function deadlinePinAtClick(event) {
  const pressedPin = event.target.closest("#planner-calendar .timed-deadline-diamond");
  if (!pressedPin || !event.detail) return event.target;
  const column = pressedPin.closest(".timeline-column");
  let nearestPin = pressedPin;
  let nearestDistance = Infinity;
  // Nearby deadlines can share pixels. Use the closest time among the pin
  // shapes under the pointer while leaving text and keyboard clicks alone.
  for (const hit of document.elementsFromPoint(event.clientX, event.clientY)) {
    const pin = hit.closest(".timed-deadline-diamond");
    if (!pin || pin.closest(".timeline-column") !== column) continue;
    const { top, height } = pin.getBoundingClientRect();
    const distance = Math.abs(event.clientY - (top + height / 2));
    if (distance < nearestDistance) {
      nearestPin = pin;
      nearestDistance = distance;
    }
  }
  return nearestPin;
}
function workLaneCapacity(calendarWidth, dayCount) {
  // Week columns can scroll horizontally. Reserve the time gutter and card
  // insets before counting the number of readable title and time lanes.
  const gridWidth = Math.max(calendarWidth || Infinity, dayCount > 1 ? 650 : 0);
  return Math.max(1, Math.floor(((gridWidth - 80) / dayCount - 6) / 80));
}
function calendarWorkDuration(task, slot = Model.workSlotKey(task)) {
  return slot ? (Date.parse(`${slot.split("/")[1]}Z`) - Date.parse(`${task.scheduledStart}Z`)) / 60000 : Number(task.durationMinutes || 45);
}
function layoutEvents(dayTasks, { hourHeight = 62, laneCapacity = Infinity, separateTaskIds, schoolMeetings = [], date } = {}) {
  const events = dayTasks.map(task => {
    const { minutes: start } = Model.scheduledParts(task);
    const slot = Model.workSlotKey(task);
    const duration = calendarWorkDuration(task, slot);
    return { task, slot, members: [task], start, end: start + duration,
      top: start * hourHeight / 60, height: Math.max(30, duration * hourHeight / 60) };
  });
  for (const school of schoolMeetings) {
    const start = school.start.slice(0, 10) < date ? 0 : Model.minutesFromTime(school.start.slice(11));
    const end = school.end.slice(0, 10) > date ? 1440 : Model.minutesFromTime(school.end.slice(11));
    events.push({ school, start, end, top: start * hourHeight / 60, height: (end - start) * hourHeight / 60 });
  }
  events.sort((a, b) => a.start - b.start || b.end - a.end || String(a.task?.id ?? a.school.id).localeCompare(String(b.task?.id ?? b.school.id)));
  const clusters = [];
  for (const event of events) {
    let cluster = clusters.at(-1);
    if (!cluster || event.top >= cluster.bottom) {
      cluster = { bottom: event.top + event.height, events: [] };
      clusters.push(cluster);
    }
    cluster.events.push(event);
    cluster.bottom = Math.max(cluster.bottom, event.top + event.height);
  }
  function assignLanes(entries) {
    const active = [];
    let lanes = 1, crowdedHeadings = false;
    for (const event of entries) {
      for (let index = active.length - 1; index >= 0; index -= 1) if (active[index].top + active[index].height <= event.top) active.splice(index, 1);
      // Keep the title and start time exposed before layering the next block.
      crowdedHeadings ||= active.some(other => event.school || other.school || event.top - other.top < (other.height < CALENDAR_COMPACT_BLOCK_HEIGHT ? 30 : 42));
      const used = new Set(active.map(item => item.lane));
      event.lane = 0;
      while (used.has(event.lane)) event.lane += 1;
      active.push(event);
      lanes = Math.max(lanes, event.lane + 1);
    }
    return { lanes, crowdedHeadings };
  }
  return clusters.flatMap(cluster => {
    const slots = new Map();
    for (const event of cluster.events) {
      if (!event.slot || separateTaskIds?.has(event.task.id)) continue;
      if (!slots.has(event.slot)) slots.set(event.slot, []);
      slots.get(event.slot).push(event);
    }
    let breakpoint = 0;
    if ([...slots.values()].some(group => group.length > 1)) {
      // Measure peak overlap before allocating lanes so a dense exact slot
      // does not do lane calculations for every member it will collapse.
      const bottoms = cluster.events.map(event => event.top + event.height).sort((a, b) => a - b);
      let ended = 0;
      cluster.events.forEach((event, index) => {
        while (bottoms[ended] <= event.top) ended += 1;
        breakpoint = Math.max(breakpoint, index + 1 - ended);
      });
    }
    if (breakpoint > laneCapacity) {
      cluster.events = cluster.events.filter(event => {
        const group = slots.get(event.slot);
        if (!group || group.length < 2 || separateTaskIds?.has(event.task.id)) return true;
        if (event !== group[0]) return false;
        event.members = group.map(member => member.task);
        return true;
      });
    }
    const { lanes, crowdedHeadings } = assignLanes(cluster.events);
    cluster.events.forEach((event, index) => {
      event.lanes = lanes;
      event.overlapping = cluster.events.length > 1;
      event.sideBySide = crowdedHeadings;
      event.laneBreakpoint = breakpoint;
      // Nearby headings get independent hit areas. Spaced headings can retain
      // a small inset because the later block does not hide the earlier title.
      event.left = crowdedHeadings ? event.lane * 100 / lanes : Math.min(index * 5, 40);
      event.width = crowdedHeadings ? Math.min(100 - event.left, 100 / lanes) : 100 - event.left;
    });
    return cluster.events;
  });
}
function renderWorkStack({ members, slot, top, height, left, width, overlapping, sideBySide }, date) {
  const count = members.length;
  const start = formatTime(Model.scheduledParts(members[0]).time), endAt = Model.scheduledEndAt(members[0]);
  const end = formatTime(endAt.slice(11)), time = `${start}–${end}`;
  const label = `Show ${count} work sessions on ${formatLongDate(date)}, ${time}${endAt.slice(0, 10) > date ? " the next day" : ""}`;
  const memberIds = safeAttribute(JSON.stringify(members.map(task => String(task.id))));
  const disclosureId = `work-stack-${slot.replace(/\D/g, "-")}`;
  return `<div class="calendar-work-stack-group" data-work-lane="${sideBySide}" style="--work-lane-width:${width}%;top:${top}px;left:${left}%;width:${width}%">
    <button type="button" class="calendar-event-block calendar-work-stack${height < CALENDAR_COMPACT_BLOCK_HEIGHT ? " is-short" : ""}" data-calendar-work-stack="${safeAttribute(slot)}" data-work-stack-date="${date}" data-work-occurrence-date="${date}" data-relationship-kind="work" data-relationship-members="${memberIds}" data-overlapping-work="${overlapping}" aria-expanded="false" aria-controls="${disclosureId}" aria-label="${safeAttribute(label)}" style="height:${height}px"><strong>${count} work</strong><small>${safeText(start)}</small></button>
    <div class="calendar-work-stack-disclosure" id="${disclosureId}" hidden></div>
  </div>`;
}
function workStackControl(key = expandedWorkStack) {
  if (!key) return null;
  return [...els.calendar.querySelectorAll("[data-calendar-work-stack]")].find(control => control.dataset.calendarWorkStack === key);
}
function sizeWorkStackDisclosure(trigger, scroller = calendarScrollElement()) {
  const list = trigger.nextElementSibling;
  const bounds = scroller.getBoundingClientRect(), anchor = trigger.getBoundingClientRect();
  const left = Math.max(bounds.left, scroller.querySelector(".time-axis").getBoundingClientRect().right);
  const right = bounds.left + scroller.clientWidth;
  const width = Math.max(0, Math.min(right - left, Math.max(anchor.width, 220)));
  list.style.width = `${width}px`;
  list.style.marginLeft = `${Math.min(right - width, Math.max(left, anchor.left)) - anchor.left}px`;
  const roomWithTrigger = scroller.clientHeight - trigger.offsetHeight - 8;
  const listHeight = roomWithTrigger >= 56 ? roomWithTrigger : scroller.clientHeight - 14;
  list.style.setProperty("--work-stack-scroll-height", `${Math.max(56, Math.min(228, listHeight))}px`);
}
function renderWorkStackDisclosure(trigger, focusTaskId) {
  const list = trigger.nextElementSibling;
  const date = trigger.dataset.workStackDate;
  const members = new Set(JSON.parse(trigger.dataset.relationshipMembers));
  const rows = tasks.filter(task => members.has(String(task.id)));
  const index = focusTaskId ? rows.findIndex(task => String(task.id) === focusTaskId) : -1;
  const page = taskPages.slice(rows, `work-stack:${trigger.dataset.calendarWorkStack}`, { index });
  list.innerHTML = `<div class="calendar-work-stack-scroll">${taskPageMarkup(page, "Work sessions")}${page.items.map(task => {
    const stripe = calendarDates.workClassStripe(task);
    return `<button type="button" class="calendar-work-stack-task"${stripe ? ` data-work-class style="--course-color:${stripe}"` : ""} data-calendar-preview-task="${safeAttribute(task.id)}" data-calendar-kind="work" data-work-occurrence-date="${date}" aria-haspopup="dialog"><strong>${safeText(task.title)}</strong>${taskClassMarkup(task)}</button>`;
  }).join("")}</div>`;
  sizeWorkStackDisclosure(trigger);
  setupButtonMaterial(list);
  return list;
}
function toggleWorkStack(trigger, { focusTaskId } = {}) {
  const previous = workStackControl();
  if (previous && (previous !== trigger || !focusTaskId)) window.DuckExpansionMotion.setExpanded(previous.nextElementSibling, false, { trigger: previous });
  expandedWorkStack = previous === trigger && !focusTaskId ? "" : trigger.dataset.calendarWorkStack;
  if (!expandedWorkStack) return;
  const list = trigger.nextElementSibling, scroller = calendarScrollElement();
  if (focusTaskId || list.hidden || !list.firstElementChild) renderWorkStackDisclosure(trigger, focusTaskId);
  else sizeWorkStackDisclosure(trigger, scroller);
  window.DuckExpansionMotion.setExpanded(list, true, { trigger, reveal: true, scrollContainer: scroller });
  return list;
}
function revealCalendarRelationshipMember(trigger, id, time) {
  if (trigger.dataset.timedDeadlineGroup) {
    const linkedWork = calendarRelationships.endpoints().work[0];
    return deadlineDisclosure.toggle(trigger, Model.minutesFromTime(time), { focusTaskId: id, linkedWork });
  }
  if (!trigger.dataset.calendarWorkStack) {
    if (trigger.matches(".calendar-all-day-group")) calendarTaskPreview.openDayList(trigger.dataset.summaryDate, "work", trigger, { focusTaskId: id });
    return null;
  }
  const list = toggleWorkStack(trigger, { focusTaskId: id });
  const row = [...list.querySelectorAll("[data-calendar-preview-task]")].find(button => button.dataset.calendarPreviewTask === id);
  const scroller = row?.parentElement;
  if (scroller) scroller.scrollTop += row.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
  return row;
}
function renderTimeline(dates, calendarWidth = Infinity, deadlineCardGroups, practiceTasks = []) {
  const startHour = CALENDAR_START_HOUR;
  const endHour = CALENDAR_END_HOUR;
  const hourHeight = 62;
  const laneCapacity = workLaneCapacity(calendarWidth, dates.length);
  const laneBreakpoints = new Set();
  const items = practiceTasks.length ? [...tasks, ...practiceTasks] : tasks;
  const practiceIds = new Set(practiceTasks.map(task => task.id));
  const linkedEvents = linkedCalendarEvents();
  if (!dates.includes(calendarFocusSlot.date)) calendarFocusSlot = { date: selectedDate, time: calendarFocusSlot.time || "09:00" };
  const headers = dates.map(date => {
    const day = dateObject(date), today = date === nowKey(), selected = date === selectedDate;
    const summary = calendarDates.daySummary(items, date, { practiceIds });
    const label = `<span>${new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(day)}</span><strong>${day.getDate()}</strong>`;
    const dateControl = dates.length > 1
      ? `<button type="button" class="week-date-button" data-date="${date}" aria-label="${safeText(`Select ${formatLongDate(date)}`).replaceAll('"', "&quot;")}" aria-pressed="${selected}"${today ? ' aria-current="date"' : ""}>${label}</button>`
      : label;
    return `<div role="group" class="calendar-date-button calendar-day-heading ${[0, 6].includes(day.getDay()) ? "weekend" : ""} ${selected ? "selected" : ""} ${today ? "today" : ""}" data-date="${date}" aria-label="${safeText(summary.label).replaceAll('"', "&quot;")}"${today ? ' aria-current="date"' : ""}>${dateControl}${summary.markup}</div>`;
  }).join("");
  const timeLabels = Array.from({ length: endHour - startHour }, (_, index) => `<span><span class="time-axis-label">${formatTime(`${String(startHour + index).padStart(2, "0")}:00`)}</span></span>`).join("");
  let hasTimedDeadlineWorkOverlap = false;
  const columns = dates.map((date) => {
    const current = new Date();
    const currentMinutes = current.getHours() * 60 + current.getMinutes();
    const currentTimeLine = date === nowKey() && currentMinutes >= startHour * 60 && currentMinutes < endHour * 60
      ? `<div class="current-time-line" style="top:${((currentMinutes - startHour * 60) / 60) * hourHeight}px" aria-hidden="true"><span></span></div>`
      : "";
    const scheduled = items.filter(task => !task.completed && !Model.isAllDayWork(task))
      .map(task => Model.workForDate(task, date)).filter(Boolean);
    const deadlineGroups = calendarDates.timedDeadlineGroups(tasks, date, { hourHeight });
    for (const task of practiceTasks) deadlineGroups.push(...calendarDates.timedDeadlineGroups([task], date, { hourHeight }));
    const schoolMeetings = calendarDates.schoolMeetingsForDate(linkedEvents, date).filter(event => !event.allDay);
    const workEvents = layoutEvents(scheduled, { hourHeight, laneCapacity, separateTaskIds: practiceIds, schoolMeetings, date });
    const overlapsDeadline = (event, group) => event.top < group.bottom + 2 && event.top + event.height > group.top - 2;
    const events = workEvents.map(event => {
      if (event.laneBreakpoint) laneBreakpoints.add(event.laneBreakpoint);
      if (event.school) return calendarDates.schoolEntry(event.school, "timeline", event);
      if (event.members.length > 1) return renderWorkStack(event, date);
      const { task, slot, top, height, left, width, overlapping, sideBySide } = event;
      const info = classInfo(task);
      const timing = Model.taskTiming(task);
      const dueTime = timing.deadlineAt ? ` · ${formatTime(timing.deadlineAt.slice(11))}` : "";
      const workAttributes = (practiceIds.has(task.id) ? `data-tutorial-practice="work"`
        : task.workRepeat
        ? `data-work-occurrence-date="${date}"`
        : `data-calendar-drag-task="${task.id}" aria-describedby="calendar-drag-instructions"`) + (height >= 72 && Model.activeDeadlineDate(task) ? ` data-counterpart-hint="${safeAttribute(`⚑ Due ${formatShortDate(task.dueDate)}${dueTime}`)}"` : "");
      const stripe = calendarDates.workClassStripe(task, info);
      const workLabel = task.workRepeat ? "Repeating work session" : "Work session";
      return `<button type="button" class="calendar-event-block ${height < CALENDAR_COMPACT_BLOCK_HEIGHT ? "is-short " : ""}${task.id === selectedTaskId ? "selected" : ""}" data-select-task="${task.id}" data-edit-task="${task.id}" data-calendar-kind="work"${stripe ? " data-work-class" : ""} ${workAttributes} data-overlapping-work="${overlapping}" data-work-lane="${sideBySide}"${event.laneBreakpoint && slot ? ` data-work-slot="${safeAttribute(slot)}"` : ""} aria-label="${safeAttribute(`${workLabel}: ${task.title}. ${info.name}. ${taskScheduleText(task)}${timing.plannedAfterDeadline ? ". Work ends after deadline" : ""}`)}" style="--course-color:${stripe || info.color};--work-lane-width:${width}%;top:${top}px;height:${height}px;left:${left}%;width:${width}%"><strong>${safeText(task.title)}</strong><small>${formatTime(Model.scheduledParts(task).time)}<span class="calendar-entry-class">${safeText(info.name)}</span></small>${timing.plannedAfterDeadline ? '<span class="calendar-work-warning" aria-hidden="true">!</span>' : ""}</button>`;
    }).join("");
    const timedDeadlines = deadlineGroups.map(group => {
      const overlapsWork = workEvents.some(event => overlapsDeadline(event, group));
      hasTimedDeadlineWorkOverlap ||= overlapsWork;
      const canFitCards = Boolean(deadlineCardGroups) && group.entries.length > 1 && group.minutes === group.lastMinutes;
      if (canFitCards) deadlineCardGroups.set(group.key, group);
      return calendarDates.timedDeadlineMarker(group, { overlapsWork, canFitCards });
    }).join("");
    const slots = Array.from({ length: endHour - startHour }, (_, index) => {
      const time = `${String(startHour + index).padStart(2, "0")}:00`;
      const isFocusSlot = calendarFocusSlot.date === date && calendarFocusSlot.time === time;
      return `<button type="button" class="calendar-slot" tabindex="${isFocusSlot ? "0" : "-1"}" data-slot-date="${date}" data-slot-time="${time}" aria-label="Plan work on ${formatLongDate(date)} at ${formatTime(time)}"></button>`;
    }).join("");
    return `<div class="timeline-column ${[0, 6].includes(dateObject(date).getDay()) ? "weekend" : ""} ${date === selectedDate ? "selected-day" : ""}" data-column-date="${date}" style="--timeline-height:${(endHour - startHour) * hourHeight}px">${slots}${currentTimeLine}<div class="calendar-work-layer">${events}</div>${timedDeadlines}</div>`;
  }).join("");
  const allDay = calendarDates.allDayRow(items, dates, linkedEvents.filter(event => event.allDay));
  return `<div class="timeline-calendar${hasTimedDeadlineWorkOverlap ? " has-timed-deadline-work-overlap" : ""}"${laneBreakpoints.size ? ` data-work-lane-breakpoints="${[...laneBreakpoints].join(",")}" data-work-lane-capacity="${laneCapacity}"` : ""} style="--day-count:${dates.length};--hour-count:${endHour - startHour};--hour-height:${hourHeight}px"><div class="calendar-header-viewport"><div class="calendar-header-grid"><div class="timeline-corner" aria-hidden="true"></div><div class="timeline-days">${headers}</div>${allDay}</div></div><div class="calendar-timeline-scroller" role="region" aria-label="Hourly schedule" tabindex="0"><div class="calendar-body-grid"><div class="time-axis">${timeLabels}</div><div class="timeline-columns">${columns}</div></div></div></div>`;
}
function refreshWorkLanesOnResize() {
  if (document.body.dataset.view !== "calendar" || calendarDrag || templateDrag || document.querySelector("dialog[open]")) return;
  if (calendarDates.fitTimedDeadlineCards(els.calendar)) {
    deadlineDisclosure.sync(deadlineDisclosure.captureFocus());
    setupButtonMaterial(els.calendar);
    calendarRelationships.update(calendarItems(), selectedTaskId);
  }
  const timeline = els.calendar.querySelector("[data-work-lane-breakpoints]");
  const width = els.calendar.clientWidth;
  if (!timeline || !width) return;
  const oldCapacity = Number(timeline.dataset.workLaneCapacity);
  const newCapacity = workLaneCapacity(width, Number(timeline.style.getPropertyValue("--day-count")));
  const layoutChanges = timeline.dataset.workLaneBreakpoints.split(",").some(value =>
    (Number(value) > oldCapacity) !== (Number(value) > newCapacity));
  const stack = workStackControl();
  if (!layoutChanges) {
    if (stack) sizeWorkStackDisclosure(stack);
    return;
  }
  const focused = els.calendar.contains(document.activeElement) ? document.activeElement : null;
  const focusedScroller = focused === calendarScrollElement();
  const focusedColumn = focused?.closest("[data-column-date]")?.dataset.columnDate;
  const focusedSlot = focused?.dataset.workSlot || focused?.dataset.calendarWorkStack
    || focused?.closest(".calendar-work-stack-group")?.firstElementChild.dataset.calendarWorkStack;
  const focusedWorkTask = focused?.dataset.calendarKind === "work"
    ? focused.dataset.selectTask || focused.dataset.calendarPreviewTask : null;
  const focusAttributes = ["data-select-task", "data-calendar-kind", "data-calendar-preview-task", "data-work-occurrence-date", "data-school-event-id",
    "data-calendar-work-stack", "data-timed-deadline-group", "data-day-list", "data-summary-date", "data-slot-date", "data-slot-time", "data-date"]
    .filter(name => focused?.hasAttribute(name));
  renderCalendar();
  setupButtonMaterial(els.calendar);
  if (focusedScroller) {
    calendarScrollElement().focus({ preventScroll: true });
  } else if (focused) {
    const scope = focusedColumn ? els.calendar.querySelector(`[data-column-date="${focusedColumn}"]`) : els.calendar;
    const buttons = [...(scope?.querySelectorAll("button,[data-school-event-id]") || [])];
    const replacement = focusAttributes.length
      ? buttons.find(button => focusAttributes.every(name => button.getAttribute(name) === focused.getAttribute(name)))
      : null;
    const sameTask = focusedWorkTask && buttons.find(button => button.dataset.calendarKind === "work"
      && (button.dataset.selectTask === focusedWorkTask || button.dataset.calendarPreviewTask === focusedWorkTask));
    const sameSlot = focusedSlot && buttons.find(button =>
      button.dataset.workSlot === focusedSlot || button.dataset.calendarWorkStack === focusedSlot);
    (replacement || sameTask || sameSlot)?.focus({ preventScroll: true });
  }
}
function renderMonth(dates) {
  return calendarDates.month(calendarItems(), dates, selectedDate, linkedCalendarEvents());
}
function renderRelationshipOverview() {
  const context = relationshipOverview, task = calendarItems().find(item => item.id === context?.id);
  if (!task || task.completed || context.owner !== plannerOwnerVersion) { relationshipOverview = null; return renderMonth(Model.datesForView("month", selectedDate)); }
  const work = Model.workForDate(task, context.workDate) || task, start = Model.scheduledParts(work);
  const months = [...new Set([context.workDate.slice(0, 7), task.dueDate.slice(0, 7)])];
  const mini = months.map(month => {
    const date = `${month}-01`, dates = Model.datesForView("month", date);
    const cells = dates.map(day => `<span class="${day.slice(0, 7) !== month ? "outside " : ""}${day === context.workDate ? "work-date " : ""}${day === task.dueDate ? "due-date" : ""}">${Number(day.slice(8))}</span>`).join("");
    return `<section class="relationship-month" aria-label="${safeText(month)}"><h4>${safeText(new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(dateObject(date)))}</h4><div class="relationship-month-grid" aria-hidden="true">${["S","M","T","W","T","F","S"].map(day => `<span>${day}</span>`).join("")}${cells}</div></section>`;
  }).join("");
  const id = safeText(task.id).replaceAll('"', "&quot;");
  const endpoint = (kind, date, time) => `<button type="button" class="relationship-endpoint selected" data-select-task="${id}" data-edit-task="${id}" data-calendar-kind="${kind}" data-work-occurrence-date="${context.workDate}"><strong>${kind === "work" ? "Work" : "Due"}</strong><span>${safeText(new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(dateObject(date)))}</span><small>${safeText(time)}</small></button>`;
  const due = Model.deadlineAt(task);
  return `<section class="calendar-relationship-overview"><h3>${safeText(task.title)}</h3><p>Work → Due · ${safeText(formatShortDate(context.workDate))} – ${safeText(formatShortDate(task.dueDate))}</p><div class="relationship-endpoints">${endpoint("work", context.workDate, Model.isAllDayWork(work) ? "All day" : formatTime(start.time))}${endpoint("deadline", task.dueDate, due ? formatTime(due.slice(11)) : "Time unavailable")}</div><div class="relationship-months">${mini}</div></section>`;
}
function animateCalendarZoom(update, direction = "out", { period = false } = {}) {
  const root = document.documentElement;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  calendarZoom?.cancel();
  if (!period) calendarPeriodTarget = null;
  if (motion.matches || document.hidden) { update(); return; }

  const animateLive = () => {
    if (!update() || !els.calendar.animate) return;
    const scale = direction === "in" ? .975 : 1.025;
    const from = period
      ? { opacity: .65, transform: `translateX(${direction === "next" ? 24 : -24}px)` }
      : { opacity: .78, transform: `scale(${scale})` };
    const tasksPanel = document.querySelector("#calendar-tasks-panel:not([hidden])");
    const targets = period
      ? [els.calendar, els.calendarRange, els.phoneWeekStrip, phonePlannerQuery.matches ? els.phoneTaskSummaryCopy : tasksPanel]
      : [els.calendar];
    const animations = targets.filter(node => node?.animate && node.getClientRects().length)
      .map(node => node.animate([from, { opacity: 1, transform: "none" }], {
        duration: window.DuckMotion.duration.popupOpen,
        easing: window.DuckMotion.easing,
      }));
    const active = { cancel: () => { animations.forEach(animation => animation.cancel()); cleanup(); } };
    const cleanup = () => {
      motion.removeEventListener("change", active.cancel);
      if (calendarZoom === active) calendarZoom = null;
    };
    calendarZoom = active;
    motion.addEventListener("change", active.cancel, { once: true });
    Promise.allSettled(animations.map(animation => animation.finished)).then(cleanup);
  };
  if (!document.startViewTransition || root.dataset.pageTransition) { animateLive(); return; }

  const effect = period ? "calendarSlide" : "calendarZoom";
  root.dataset[effect] = direction;
  let transition;
  try { transition = document.startViewTransition(() => { update(); }); }
  catch { delete root.dataset[effect]; animateLive(); return; }
  const controller = new AbortController();
  const active = { cancel: () => { transition.skipTransition(); cleanup(); } };
  const cleanup = () => {
    controller.abort();
    if (calendarZoom !== active) return;
    calendarZoom = null;
    delete root.dataset[effect];
  };
  calendarZoom = active;
  const options = { once: true, capture: true, signal: controller.signal };
  if (!period) {
    document.addEventListener("pointerdown", active.cancel, options);
    document.addEventListener("keydown", active.cancel, options);
  }
  window.addEventListener("resize", active.cancel, options);
  motion.addEventListener("change", active.cancel, options);
  transition.ready.catch(() => {});
  transition.finished.then(cleanup, cleanup);
}

function changeCalendarView(nextView) {
  const request = ++relationshipNavigation, owner = plannerOwnerVersion;
  if (nextView === calendarView) { calendarZoom?.cancel(); return; }
  const order = ["day", "week", "month", "overview"];
  const direction = order.indexOf(nextView) > order.indexOf(calendarView) ? "out" : "in";
  animateCalendarZoom(() => {
    if (request !== relationshipNavigation || owner !== plannerOwnerVersion || document.body.dataset.view !== "calendar") return false;
    relationshipOverview = null;
    calendarView = nextView;
    renderCalendar({ autoScroll: true, immediateScroll: true });
    setupButtonMaterial();
    return true;
  }, direction);
}

function showTaskRelationship(id, occurrenceDate, targetKind = "deadline", { targetOnly = false, getItems = () => tasks, openDetails = true } = {}) {
  const original = getItems().find(item => item.id === id);
  if (!original || original.completed) return;
  const work = Model.scheduledParts(occurrenceDate && Model.workForDate(original, occurrenceDate) || original);
  const dueDate = Model.activeDeadlineDate(original), dueTime = Model.activeDeadlineAt(original)?.slice(11);
  if (!work || !dueDate || (targetOnly && targetKind === "deadline" && !dueTime)) return;
  const workDate = work.date;
  const target = targetKind === "work" ? work : { date: dueDate, time: dueTime };
  const owner = plannerOwnerVersion, request = ++relationshipNavigation;
  const signature = task => JSON.stringify(task);
  const before = signature(original), fromView = document.body.dataset.view || "calendar";
  const valid = view => request === relationshipNavigation && owner === plannerOwnerVersion && view === (document.body.dataset.view || "calendar") && signature(getItems().find(item => item.id === id)) === before;
  const finish = candidate => {
    calendarRelationships.focus(targetKind, { reveal: targetOnly, openMember: openDetails && (targetOnly || Boolean(dueTime)), time: target.time });
    calendarRelationships.refresh();
    if (targetOnly && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      els.calendar.animate([{ opacity: .65, transform: "scale(.985)" }, { opacity: 1, transform: "scale(1)" }], {
        duration: window.DuckMotion.duration.control,
        easing: window.DuckMotion.easing,
      });
    }
    els.calendarStatus.textContent = targetOnly
      ? `${targetKind === "work" ? "Work" : "Deadline"} for ${original.title}. ${formatLongDate(target.date)}.`
      : `${candidate.view === "overview" ? "Overview" : candidate.view} view. Work ${formatLongDate(workDate)} connected to due ${formatLongDate(dueDate)}. ${original.title}`;
  };
  const commit = () => {
    if (!valid(fromView)) return false;
    if (fromView !== "calendar") applyView("calendar");
    const views = targetOnly ? [{ view: "day", date: target.date }]
      : window.DuckCalendarRelationships.candidates(Model, workDate, dueDate, { phone: phonePlannerQuery.matches, selectedDate });
    for (const candidate of views) {
      selectedTaskId = id; selectedDate = candidate.date;
      relationshipOverview = candidate.view === "overview" ? { id, workDate, owner } : null;
      calendarView = candidate.view; calendarFocusSlot = targetOnly ? { date: target.date, time: `${target.time.slice(0, 2)}:00` } : { date: workDate, time: work.time };
      renderCalendar();
      calendarRelationships.setOccurrenceDate(workDate);
      if (candidate.view === "overview") calendarScrollElement().scrollTop = 0;
      if (!targetOnly && !calendarRelationships.reveal() && candidate !== views.at(-1)) continue;
      renderDailyPlan();
      setupButtonMaterial();
      finish(candidate);
      return true;
    }
    return false;
  };
  const begin = () => {
    if (!valid(fromView)) return;
    if (targetOnly || fromView !== "calendar") { commit(); return; }

    selectedTaskId = id;
    calendarRelationships.update(getItems(), selectedTaskId);
    calendarRelationships.setOccurrenceDate(workDate);
    const { work: workControls, due: dueControls } = calendarRelationships.endpoints();
    const scrollers = new Set([els.calendar, calendarScrollElement(), ...[...workControls, ...dueControls].map(control => control.closest(".deadline-chip-list")).filter(Boolean)]);
    const positions = [...scrollers].map(scroller => ({ scroller, top: scroller.scrollTop, left: scroller.scrollLeft }));
    if (calendarRelationships.reveal()) {
      renderDailyPlan();
      setupButtonMaterial();
      finish({ view: calendarView });
      return;
    }
    for (const { scroller, top, left } of positions) {
      scroller.scrollTop = top;
      scroller.scrollLeft = left;
    }
    calendarViewport?.refresh();
    // Measure prospective layouts in one update so only the chosen calendar
    // paints. Day/Week probes never appear as interim destinations.
    animateCalendarZoom(commit);
  };
  calendarRelationships.hidePopout();
  if (calendarTaskPreview.isOpen) calendarTaskPreview.close({ restoreFocus: false, afterClose: begin }); else begin();
}
function relevantCalendarMinutes(dates) {
  const work = [];
  for (const task of tasks) {
    if (task.completed || Model.isAllDayWork(task)) continue;
    const start = Model.scheduledParts(task);
    if (!start) continue;
    for (const date of dates) {
      if (Model.isWorkScheduledOn(task, date)) work.push({ date, minutes: start.minutes });
    }
  }
  const deadlines = dates.flatMap(date => calendarDates.timedDeadlineGroups(tasks, date)
    .flatMap(group => group.entries.map(entry => ({ date, minutes: entry.minutes }))));
  const school = dates.flatMap(date => calendarDates.schoolMeetingsForDate(linkedCalendarEvents(), date).map(event =>
    ({ date, minutes: event.start.slice(0, 10) < date ? 0 : Model.minutesFromTime(event.start.slice(11)) })));
  const scheduled = [...work, ...deadlines, ...school].sort((a, b) => a.date.localeCompare(b.date) || a.minutes - b.minutes);
  const selected = scheduled.filter((parts) => parts.date === selectedDate);
  const candidates = selected.length ? selected : scheduled;
  if (candidates.length) {
    if (selectedDate === nowKey() && completionDemo?.mode !== "class-colors") {
      const now = new Date();
      const nowMinutes = now.getHours() * 60 + now.getMinutes();
      return (candidates.find((parts) => parts.minutes >= nowMinutes - 30) || candidates[0]).minutes;
    }
    return candidates[0].minutes;
  }
  if (selectedDate === nowKey()) {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  }
  return 9 * 60;
}

function calendarScrollElement() {
  return window.DuckCalendarViewport?.scroller(els.calendar) || els.calendar;
}

function scrollCalendarToRelevant(dates, immediate = false) {
  if (calendarView === "month" || calendarUserScrolled) return;
  const scroll = () => {
    const column = els.calendar.querySelector("[data-column-date]");
    const headerOffset = column ? column.getBoundingClientRect().top - calendarScrollElement().getBoundingClientRect().top + calendarScrollElement().scrollTop - calendarScrollElement().clientTop : 114;
    calendarProgrammaticScroll = true;
    calendarScrollElement().scrollTop = PlannerUI.timelineScrollTop({
      targetMinutes: relevantCalendarMinutes(dates),
      headerOffset,
      viewportHeight: calendarScrollElement().clientHeight,
      scrollHeight: calendarScrollElement().scrollHeight,
    });
    requestAnimationFrame(() => { calendarProgrammaticScroll = false; });
  };
  if (immediate) scroll(); else requestAnimationFrame(scroll);
}

function renderPhoneWeekStrip(dates) {
  const strip = els.phoneWeekStrip;
  if (!strip) return;
  strip.hidden = !phonePlannerQuery.matches || calendarView !== "week";
  if (strip.hidden) return;
  const week = dates.join(",");
  if (strip.dataset.week !== week) {
    strip.innerHTML = dates.map((date) => `<div class="phone-week-day" role="group" data-phone-date="${date}"><button type="button" class="phone-week-date" data-date="${date}" aria-label="${safeAttribute(`Select ${formatLongDate(date)}`)}"><span>${new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(dateObject(date))}</span><strong>${dateObject(date).getDate()}</strong></button><span class="calendar-day-counts"></span></div>`).join("");
    strip.dataset.week = week;
  }
  const practiceIds = new Set(tutorialPracticeTasks.map(task => task.id));
  strip.querySelectorAll(".phone-week-day").forEach((button) => {
    const date = button.dataset.phoneDate;
    const summary = calendarDates.daySummary(calendarItems(), date, { practiceIds });
    button.setAttribute("aria-label", summary.label);
    const counts = button.querySelector(".calendar-day-counts");
    const key = JSON.stringify([summary.workCount, summary.dueCount, summary.dueDragTaskId, summary.practiceDueIds]);
    if (counts && counts.dataset.counts !== key) {
      counts.outerHTML = summary.markup.replace('<span class="calendar-day-counts', () => `<span data-counts="${safeAttribute(key)}" class="calendar-day-counts`);
    }
    button.classList.toggle("selected", date === selectedDate);
    const dateButton = button.querySelector(".phone-week-date");
    dateButton.setAttribute("aria-pressed", String(date === selectedDate));
    if (date === nowKey()) dateButton.setAttribute("aria-current", "date");
    else dateButton.removeAttribute("aria-current");
  });
}

function renderCalendar({ autoScroll = false, immediateScroll = false } = {}) {
  if (relationshipOverview) {
    const task = calendarItems().find(item => item.id === relationshipOverview.id);
    if (!task || task.completed || !Model.activeDeadlineDate(task) || !Model.scheduledParts(task)) { relationshipOverview = null; calendarView = "month"; selectedTaskId = null; }
  }
  const previousScroll = calendarScrollElement();
  const position = { top: previousScroll.scrollTop, left: previousScroll.scrollLeft };
  const deadlineFocus = deadlineDisclosure.captureFocus();
  window.DuckExpansionMotion.settleWithin(els.calendar);
  const dates = Model.datesForView(calendarView, selectedDate);
  const singleDayWeek = phonePlannerQuery.matches && calendarView === "week";
  const visibleDates = singleDayWeek ? [selectedDate] : dates;
  els.calendarRange.textContent = phonePlannerQuery.matches && calendarView === "day"
    ? new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(dateObject(selectedDate))
    : rangeLabel(dates);
  els.calendar.className = `planner-calendar ${calendarView}-view${singleDayWeek ? " phone-single-day" : ""}`;
  const deadlineCardGroups = new Map();
  els.calendar.innerHTML = calendarView === "overview" ? renderRelationshipOverview() : calendarView === "month" ? renderMonth(dates) : renderTimeline(visibleDates, els.calendar.clientWidth, deadlineCardGroups, tutorialPracticeTasks);
  if (calendarView === "overview") els.calendarRange.textContent = "Work and due date overview";
  renderPhoneWeekStrip(dates);
  calendarScrollElement().scrollLeft = position.left;
  const expandedStack = workStackControl();
  if (expandedStack) {
    const disclosure = renderWorkStackDisclosure(expandedStack);
    disclosure.hidden = false;
    expandedStack.setAttribute("aria-expanded", "true");
  } else expandedWorkStack = "";
  calendarScrollElement().scrollTop = position.top;
  calendarDates.fitTimedDeadlineCards(els.calendar, deadlineCardGroups);
  deadlineDisclosure.sync(deadlineFocus);
  calendarViewport?.refresh();
  calendarRelationships.update(calendarItems(), selectedTaskId);
  document.querySelectorAll("[data-calendar-view]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.calendarView === calendarView)));
  els.calendarStatus.textContent = `${calendarView[0].toUpperCase()}${calendarView.slice(1)} view, ${els.calendarRange.textContent}`;
  if (autoScroll) {
    calendarUserScrolled = false;
    if (calendarView === "month") {
      calendarScrollElement().scrollTop = 0;
      calendarScrollElement().scrollLeft = 0;
    }
    scrollCalendarToRelevant(visibleDates, immediateScroll);
  }
}

// Native labels remain sharp; lightweight CSS glass replaces live fur canvases.
function setupButtonMaterial(root = document) {
  const contentControls = ".class-color-swatch,.sidebar-scrim,.task-panel-scrim,.calendar-slot,[data-day-list],.calendar-event-block,.calendar-work-stack-task,.calendar-all-day-event,.deadline-chip,.deadline-overflow,.deadline-row-toggle,.deadline-day-summary,.timed-deadline-marker,.timed-deadline-group-trigger,.calendar-deadline-disclosure button,.month-day,.month-date-button,.month-entry,.month-overflow,.calendar-agenda-item,.phone-week-date,.week-date-button,.task-select,.task-section-heading";
  root.querySelectorAll("button, a.secondary-button, a.nav-open-button").forEach(button => {
    button.classList.toggle("glass-button", !button.matches(contentControls));
  });
}
function renderAll({ autoScrollCalendar = false } = {}) {
  const unfinishedBefore = new Set(tasks.filter(task => !task.completed).map(task => task.id));
  tasks = store.listItems();
  if (tasks.some(task => task.completed && unfinishedBefore.has(task.id))) foldCompletedAfterFinish = true;
  if (window.DuckTaskCompletion?.deferRender(() => renderAll({ autoScrollCalendar }))) return;
  const restoreCompletionFocus = window.DuckTaskCompletion?.preserveFocus();
  if (foldCompletedAfterFinish) {
    collapsed.completed = true;
    const dashboardCompleted = document.querySelector(".dashboard-completed");
    if (window.DuckExpansionMotion) window.DuckExpansionMotion.setExpanded(dashboardCompleted, false);
    else dashboardCompleted.open = false;
    foldCompletedAfterFinish = false;
  }
  renderAccountIdentity(); renderDailyPlan(); renderAllTasks(); renderClasses(); renderClassOptions();
  renderCalendar({ autoScroll: autoScrollCalendar });
  taskLibrary?.render();
  calendarLibraryTabs?.render();
  personalGoals?.render(); personalNotes?.render();
  calendarTaskPreview.sync();
  renderAccountSyncStatus();
  updatePrimaryAction(document.body.dataset.view || "calendar");
  if (els.modal.open) taskLibrary?.renderTaskResources(els.form.elements.classId.value);
  refreshReminders();
  requestAnimationFrame(() => setupButtonMaterial());
  restoreCompletionFocus?.();
}

function updatePrimaryAction(view) {
  const button = document.querySelector("#open-task-modal");
  const labels = { goals: "Add goal / habit", notes: "Add note", classes: "Add class" };
  if (view === "calendar" && calendarLibraryTabs?.selected === "templates") labels.calendar = "New template";
  button.textContent = labels[view] || "Add task";
  button.hidden = view === "settings" || view === "class-detail";
  button.disabled = (["goals", "notes"].includes(view) && store.supportsPersonal === false)
    || (view === "calendar" && calendarLibraryTabs?.selected === "templates" && (store.supportsTemplates ?? store.supportsOrganization) === false);
  button.setAttribute("aria-haspopup", "dialog");
  els.search.closest(".search-box").hidden = !["calendar", "home", "tasks"].includes(view);
}

function openPrimaryAction(source) {
  const view = document.body.dataset.view;
  if (view === "goals") personalGoals?.openAddChooser({ source });
  else if (view === "calendar" && calendarLibraryTabs?.selected === "templates") taskLibrary?.openNewTemplate?.({ source });
  else if (view === "notes") personalNotes?.openNote({ source });
  else if (view === "classes") openClassEditor(source);
  else if (view !== "settings") openModal({ source, quick: view === "tasks" });
}

const classColorOptions = [
  ["Orange", "#e88a16"], ["Gold", "#dfb21e"], ["Lime", "#87a912"],
  ["Green", "#26a653"], ["Emerald", "#00845d"], ["Teal", "#009787"],
  ["Cyan", "#059ab9"], ["Sky blue", "#3f9be0"], ["Blue", "#426bd6"],
  ["Indigo", "#5d53c9"], ["Purple", "#8a56cd"], ["Orchid", "#ae55bb"],
];

function openClassEditor(source, existingClass = null) {
  viewTransitions.settle();
  if (classEditor) { classEditor.querySelector("input")?.focus(); return; }
  const dialog = document.createElement("dialog");
  dialog.className = "personal-note-dialog";
  dialog.tabIndex = -1;
  dialog.setAttribute("aria-labelledby", "class-editor-heading");
  const presentation = window.DuckCalendarDatePresentation;
  const usedColors = () => {
    const colors = new Map();
    for (const item of store.listClasses({ includeArchived: true })) {
      if (item.id === existingClass?.id) continue;
      const color = presentation.classAccent(item.name, item.color).toLowerCase();
      const owners = colors.get(color) || [];
      owners.push(item.name);
      colors.set(color, owners);
    }
    return colors;
  };
  const occupied = usedColors();
  const options = new Map(classColorOptions.map(([name, color]) => [color, name]));
  const initialColor = existingClass
    ? presentation.classAccent(existingClass.name, existingClass.color).toLowerCase()
    : (["#426bd6", ...options.keys()].find(color => !occupied.has(color)) || "#426bd6");
  for (const color of [initialColor, ...occupied.keys()]) {
    if (!options.has(color)) options.set(color, color.toUpperCase());
  }
  dialog.innerHTML = `<form novalidate>
    <div class="personal-note-dialog-heading"><h2 id="class-editor-heading">${existingClass ? `Class color · ${safeText(existingClass.name)}` : "New class"}</h2><button type="button" class="close-button" data-close-class aria-label="Close class editor">×</button></div>
    <p class="personal-note-error" role="alert" hidden></p>
    ${existingClass ? "" : '<label>Class name<input name="name" required maxlength="120" placeholder="e.g. Biology" /></label><label>Short code<input name="code" maxlength="4" placeholder="e.g. BIO" /></label><label>Teacher<input name="teacher" maxlength="120" /></label><label>Period<input name="period" maxlength="60" /></label>'}
    <fieldset class="class-color-palette"><legend>Color</legend><div class="class-color-options">${[...options].map(([color, name]) =>
      `<button type="button" class="class-color-swatch" data-class-swatch="${color}" style="--swatch:${color}" aria-pressed="false"><span class="class-color-dot" aria-hidden="true"></span>${name}<small data-color-owner hidden></small></button>`
    ).join("")}</div></fieldset>
    <label class="class-color-custom">Custom color<input name="color" type="color" value="${initialColor}" aria-describedby="class-color-status" /></label><p id="class-color-status" role="status" hidden></p>
    <div class="personal-note-dialog-actions"><button type="button" class="secondary-button" data-close-class data-button-tone="quiet">Cancel</button><button type="submit" class="primary-button" data-button-icon="check">${existingClass ? "Save color" : "Save class"}</button></div>
  </form>`;
  const colorInput = dialog.querySelector('[name="color"]');
  const swatches = [...dialog.querySelectorAll("[data-class-swatch]")];
  const errorBox = dialog.querySelector(".personal-note-error");
  const status = dialog.querySelector("#class-color-status");
  const submit = dialog.querySelector('button[type="submit"]');
  const updateSwatches = (clearError = true) => {
    const colors = usedColors();
    for (const swatch of swatches) {
      const color = swatch.dataset.classSwatch;
      const owners = colors.get(color);
      const ownerLabel = swatch.querySelector("[data-color-owner]");
      swatch.disabled = Boolean(owners);
      swatch.setAttribute("aria-pressed", String(!owners && color === colorInput.value));
      ownerLabel.hidden = !owners;
      ownerLabel.textContent = owners ? owners.join(", ") : "";
    }
    const owners = colors.get(colorInput.value);
    status.hidden = !owners;
    status.textContent = owners ? `Already used by ${owners.join(", ")}. Choose another color.` : "";
    colorInput.setAttribute("aria-invalid", String(Boolean(owners)));
    submit.disabled = Boolean(owners);
    if (clearError) errorBox.hidden = true;
    return Boolean(owners);
  };
  updateSwatches();
  colorInput.addEventListener("input", updateSwatches);
  for (const swatch of swatches) swatch.addEventListener("click", () => {
    colorInput.value = swatch.dataset.classSwatch;
    updateSwatches();
  });
  classEditor = dialog;
  const ownerVersion = plannerOwnerVersion;
  const anchor = DuckPopupMotion.capture(source);
  let busy = false, closing = false;
  const current = () => classEditor === dialog && ownerVersion === plannerOwnerVersion;
  const close = () => {
    if (!current() || busy || closing) return;
    closing = true; dialog.inert = true;
    DuckPopupMotion.close(dialog, anchor, () => {
      if (!current()) return;
      dialog.close(); dialog.remove(); classEditor = null;
      const replacement = existingClass && document.querySelector(`.view.active [data-edit-class-color="${CSS.escape(existingClass.id)}"]`);
      (source?.isConnected ? source : replacement || document.querySelector("#open-task-modal"))?.focus({ preventScroll: true });
    });
  };
  dialog.addEventListener("cancel", event => { event.preventDefault(); close(); });
  dialog.addEventListener("click", event => {
    if (event.target.closest("[data-close-class]")) close();
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close();
  });
  dialog.addEventListener("keydown", event => {
    if (event.key !== "Tab") return;
    const controls = [...dialog.querySelectorAll("button,input")].filter(control => !control.disabled);
    const first = controls[0], last = controls.at(-1);
    if (!first) { event.preventDefault(); dialog.focus(); return; }
    if (event.shiftKey && document.activeElement === first || !event.shiftKey && document.activeElement === last || !controls.includes(document.activeElement)) {
      event.preventDefault(); (event.shiftKey ? last : first).focus();
    }
  });
  dialog.querySelector("form").addEventListener("submit", async event => {
    event.preventDefault();
    if (!current() || busy || closing) return;
    if (updateSwatches()) { colorInput.focus(); return; }
    const data = Object.fromEntries(new FormData(event.currentTarget));
    if (!presentation.safeClassAccent(data.color)) {
      errorBox.textContent = "Red is reserved for deadlines. Choose another color.";
      errorBox.hidden = false;
      colorInput.focus();
      return;
    }
    if (!existingClass && !data.name.trim()) { errorBox.textContent = "Give your class a name."; errorBox.hidden = false; dialog.querySelector('[name="name"]').focus(); return; }
    busy = true; dialog.setAttribute("aria-busy", "true"); errorBox.hidden = true;
    dialog.querySelectorAll("input,button").forEach(control => { control.disabled = true; });
    try {
      const item = existingClass
        ? { ...store.classById(existingClass.id), color: data.color }
        : { ...data, name: data.name.trim(), code: data.code.trim() || data.name.trim().slice(0, 4).toUpperCase() };
      if (existingClass && !item.id) throw new Error("This class is no longer available.");
      await store.upsertClass(item);
      if (!current()) return;
      busy = false; close(); showToast(existingClass ? "Class color saved." : "Class saved.");
    } catch (error) {
      if (!current()) return;
      errorBox.textContent = error.message || "Could not save your class. Please try again."; errorBox.hidden = false;
    } finally {
      if (current()) {
        busy = false; dialog.removeAttribute("aria-busy");
        dialog.querySelectorAll("input,button").forEach(control => { control.disabled = false; });
        if (!closing) {
          const occupied = updateSwatches(false);
          (occupied ? colorInput : submit).focus();
        }
      }
    }
  });
  document.body.append(dialog); setupButtonMaterial(dialog); dialog.showModal();
  DuckPopupMotion.open(dialog, anchor, () => { if (current() && !closing) (existingClass ? swatches.find(button => button.getAttribute("aria-pressed") === "true") || colorInput : dialog.querySelector('[name="name"]')).focus(); });
}

function applyView(name, preserveDrawer = false) {
  classPageMotion?.();
  window.DuckTaskCompletion?.cancel();
  const requested = name === "today" ? "home" : name === "class-detail" && activeClassId === null ? "classes" : name;
  const next = els.views.find((view) => view.id === `view-${requested}`) || document.querySelector("#view-calendar");
  const normalized = next.id.replace("view-", "");
  if (document.body.dataset.view !== normalized) taskLibrary?.closeStudy({ immediate: true, restoreFocus: false });
  if (document.body.dataset.view === "link-google" && normalized !== "link-google") clearGoogleLink();
  if (normalized !== "calendar") {
    calendarPeriodTarget = null;
    calendarZoom?.cancel();
    calendarTaskPreview.close({ immediate: true, restoreFocus: false });
    deadlineDisclosure.close({ immediate: true, restoreFocus: false });
  }
  document.body.dataset.view = normalized;
  els.views.forEach((view) => view.classList.toggle("active", view === next));
  els.navItems.forEach((item) => { const active = item.dataset.view === (normalized === "class-detail" ? "classes" : normalized); item.classList.toggle("active", active); active ? item.setAttribute("aria-current", "page") : item.removeAttribute("aria-current"); });
  els.pageTitle.textContent = next.dataset.pageTitle;
  els.pageEyebrow.textContent = next.dataset.eyebrow;
  updatePrimaryAction(normalized);
  history.replaceState(null, "", `#${normalized}`);
  if (normalized !== "calendar") setTaskPanel(false, false);
  if (!preserveDrawer && phonePlannerQuery.matches) setSidebar(false);
  workspace.scrollTo({ top: 0, left: 0, behavior: "instant" });
  window.scrollTo({ top: 0, behavior: "instant" });
  // Routing reuses already-normalized controls; only renders need a new scan.
  if (normalized === "link-google") document.querySelector("#google-link-heading").focus({ preventScroll: true });
}

function setView(name, preserveDrawer = false) {
  viewTransitions.cancel();
  applyView(name, preserveDrawer);
}

function navigateView(name, preserveDrawer = false, source = null, destination = null) {
  const previous = document.body.dataset.view;
  const moveFocus = els.views.find((view) => view.id === `view-${previous}`)?.contains(document.activeElement);
  const requested = name === "today" ? "home" : name === "class-detail" && activeClassId === null ? "classes" : name;
  const next = els.views.find((view) => view.id === `view-${requested}`) || document.querySelector("#view-calendar");
  const current = next.id.replace("view-", "");
  if (current !== "calendar") {
    relationshipNavigation += 1;
    calendarZoom?.cancel();
  }
  viewTransitions.navigate({ from: previous, to: current, source, update: () => {
    applyView(current, preserveDrawer);
    if (destination) {
      if (current !== "class-detail") destination.scrollIntoView({ block: "start", behavior: "instant" });
      destination.focus({ preventScroll: true });
    } else if (previous !== current && moveFocus) workspace.focus({ preventScroll: true });
  } });
}
function transitionClassPage(launcher, opening) {
  const detail = document.querySelector("#class-library > .library-section");
  const card = launcher?.closest(".class-card");
  const outgoing = opening ? card : detail;
  const source = outgoing?.getBoundingClientRect();
  const runningFlight = document.querySelector(".class-page-flight");
  const interrupted = runningFlight?.getBoundingClientRect();
  const outgoingRadius = outgoing && getComputedStyle(runningFlight || outgoing).borderRadius;
  const from = interrupted || source;
  if (opening) classGridScroll = { workspace: workspace.scrollTop, page: window.scrollY };
  setView(opening ? "class-detail" : "classes");
  if (!opening && classGridScroll) {
    workspace.scrollTop = classGridScroll.workspace;
    window.scrollTo({ top: classGridScroll.page, behavior: "instant" });
  }
  const target = opening ? detail : card;
  const focus = opening ? detail?.querySelector("h2") : launcher;
  focus?.focus({ preventScroll: true });
  const to = target?.getBoundingClientRect();
  if (!card || !from?.width || !to?.width || matchMedia("(prefers-reduced-motion: reduce)").matches || !target.animate) return;

  // Move a single card surface between measured bounds so the live views can
  // keep their own layout, scroll position and accessible controls.
  const flight = document.createElement("div");
  flight.className = "class-page-flight";
  flight.inert = true;
  flight.setAttribute("aria-hidden", "true");
  const cardCopy = card.cloneNode(true);
  const detailCopy = !opening && detail.cloneNode(true);
  if (detailCopy) {
    detailCopy.removeAttribute("aria-labelledby");
    detailCopy.querySelectorAll("[id]").forEach(node => node.removeAttribute("id"));
    flight.append(detailCopy);
  }
  flight.append(cardCopy);
  document.body.append(flight);
  const bounds = (box, radius) => ({
    left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`,
    borderRadius: radius,
  });
  const cardRadius = getComputedStyle(card).borderRadius;
  const detailRadius = getComputedStyle(detail).borderRadius;
  const duration = 260;
  const movement = flight.animate([
    bounds(from, outgoingRadius),
    bounds(to, opening ? detailRadius : cardRadius),
  ], { duration, easing: "cubic-bezier(.22,.65,.32,1)", fill: "both" });
  const copyFade = cardCopy.animate(opening ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }], {
    duration: 145, delay: opening ? 0 : 95, fill: "both",
  });
  const detailFade = detailCopy && detailCopy.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: "both" });
  const surfaceFade = opening && flight.animate([{ opacity: 1 }, { opacity: 1, offset: .58 }, { opacity: 0 }], { duration, fill: "both" });
  const reveal = target.animate(opening
    ? [{ opacity: 0 }, { opacity: 0, offset: .55 }, { opacity: 1 }]
    : [{ opacity: 0 }, { opacity: 0, offset: .94 }, { opacity: 1 }],
    { duration, fill: "both" });
  const cleanup = () => {
    flight.remove();
    movement.cancel(); copyFade.cancel(); reveal.cancel();
    detailFade?.cancel?.(); surfaceFade?.cancel?.();
    if (classPageMotion === cleanup) classPageMotion = null;
  };
  classPageMotion = cleanup;
  movement.finished.then(cleanup, cleanup);
}

function hideToast() {
  clearTimeout(toastTimer);
  els.toast.classList.remove("show");
  // Keep the action in layout while the toast exits.
  els.toastAction.inert = true;
  els.toastAction.onclick = null;
}
function showToast(message, { actionLabel = "", onAction = null, duration = 2600, compact = Boolean(actionLabel) } = {}) {
  clearTimeout(toastTimer);
  els.toast.classList.toggle("toast-compact", compact);
  els.toastMessage.textContent = message;
  els.toastAction.hidden = !actionLabel;
  els.toastAction.inert = !actionLabel;
  els.toastAction.textContent = actionLabel;
  els.toastAction.onclick = actionLabel && onAction ? () => { hideToast(); onAction(); } : null;
  els.toast.classList.add("show");
  toastTimer = setTimeout(hideToast, duration);
}
function selectDate(date, { autoScroll = true, period = false } = {}) {
  calendarPeriodTarget = null;
  if (!period && document.documentElement.dataset.calendarSlide) calendarZoom?.cancel();
  relationshipNavigation += 1;
  relationshipOverview = null;
  if (date !== selectedDate) expandedWorkStack = "";
  if (calendarView === "overview") calendarView = "month";
  window.DuckTaskCompletion?.cancel();
  calendarTaskPreview.close({ immediate: true, restoreFocus: false });
  selectedDate = date;
  selectedTaskId = null;
  calendarFocusSlot = { date, time: calendarFocusSlot.time };
  renderDailyPlan();
  renderCalendar({ autoScroll, immediateScroll: period });
  requestAnimationFrame(() => setupButtonMaterial());
}

function navigateCalendarPeriod(direction) {
  const from = calendarPeriodTarget?.date ?? selectedDate;
  const target = { date: Model.shiftView(calendarView, from, direction) };
  const owner = plannerOwnerVersion;
  calendarPeriodTarget = target;
  animateCalendarZoom(() => {
    if (calendarPeriodTarget !== target) return false;
    calendarPeriodTarget = null;
    if (document.body.dataset.view !== "calendar" || owner !== plannerOwnerVersion) return false;
    selectDate(target.date, { period: true });
    return true;
  }, direction > 0 ? "next" : "previous", { period: true });
}

function selectCalendarTab(control) {
  const { date } = control.dataset;
  if (date === selectedDate) return;
  const phoneWeek = control.matches(".phone-week-date");
  const changeMonth = calendarView === "month" && date.slice(0, 7) !== selectedDate.slice(0, 7);
  const hadFocus = document.activeElement === control;
  selectDate(date, { autoScroll: phoneWeek });
  els.calendarStatus.textContent = `Tasks for ${formatLongDate(date)}`;
  if ((!hadFocus || control.isConnected) && !changeMonth) return;
  const selectedTab = els.calendar.querySelector('button[data-date][aria-pressed="true"]');
  if (changeMonth) selectedTab?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
  if (hadFocus) selectedTab?.focus({ preventScroll: true });
}
function selectTask(id) {
  window.DuckTaskCompletion?.cancel();
  selectedTaskId = selectedTaskId === id ? null : id;
  renderDailyPlan();
  // Keep the launcher attached so popup motion and focus use its real calendar bounds.
  els.calendar.querySelectorAll("[data-select-task]").forEach((control) => {
    control.classList.toggle("selected", control.dataset.selectTask === selectedTaskId);
  });
  setupButtonMaterial();
  window.DuckSelectedRelationship?.update(calendarItems(), selectedTaskId);
}

function workStudySource(task, fallback) {
  const usable = element => element?.isConnected && !element.closest("[hidden],[inert]") && element.getClientRects().length;
  if (document.body.dataset.view === "calendar" && !els.calendarPanel.inert) {
    const block = [...els.calendar.querySelectorAll('[data-calendar-kind="work"][data-select-task]')]
      .find(control => control.dataset.selectTask === task.id && usable(control));
    if (block) return block;
  }
  if (usable(fallback)) return fallback;
  return document.querySelector(".view.active button:not([hidden]):not(:disabled)");
}

function focusMovedCalendarTask(taskId) {
  requestAnimationFrame(() => {
    const task = tasks.find(item => item.id === taskId);
    const slot = task && Model.workSlotKey(task);
    const target = [...els.calendar.querySelectorAll("[data-calendar-drag-task]")]
      .find(item => item.dataset.calendarDragTask === taskId)
      || (slot && [...els.calendar.querySelectorAll("[data-calendar-work-stack]")]
        .find(item => item.dataset.calendarWorkStack === slot));
    target?.focus({ preventScroll: true });
  });
}

function moveCalendarTask(task, drop, { focus = false } = {}) {
  if (task.workRepeat) { showToast("Open the task to edit its work series."); return false; }
  if (Model.isAllDayWork(task)) return false;
  const owner = `${store.mode}:${store.user?.id || "local"}`;
  const ownerVersion = plannerOwnerVersion;
  const currentOwner = () => ownerVersion === plannerOwnerVersion && owner === `${store.mode}:${store.user?.id || "local"}`;
  const previousStart = task.scheduledStart;
  const previousSelectedDate = selectedDate;
  const nextStart = `${drop.date}T${drop.time}`;
  if (nextStart === previousStart) {
    if (focus) focusMovedCalendarTask(task.id);
    return false;
  }
  selectedDate = drop.date;
  selectedTaskId = task.id;
  saveTaskWithAlerts({ ...task, scheduledStart: nextStart, scheduledEnd: null }).catch(error => { if (currentOwner()) reportError(error); });
  const destination = `${formatLongDate(drop.date)} at ${formatTime(drop.time)}`;
  els.calendarStatus.textContent = `${task.title} moved to ${destination}.`;
  showToast("Work moved", {
    actionLabel: "Undo",
    duration: 5000,
    onAction: () => {
      if (!currentOwner()) return;
      const current = store.listItems().find(item => item.id === task.id);
      if (!current || current.scheduledStart !== nextStart || current.workRepeat) { showToast("This task has changed since it was moved."); return; }
      selectedDate = previousStart?.slice(0, 10) || previousSelectedDate;
      selectedTaskId = task.id;
      saveTaskWithAlerts({ ...current, scheduledStart: previousStart, scheduledEnd: null }).catch(error => { if (currentOwner()) reportError(error); });
      els.calendarStatus.textContent = `${task.title} returned to its previous time.`;
      showToast("Move undone", { compact: true });
      if (focus) focusMovedCalendarTask(task.id);
    },
  });
  if (focus) focusMovedCalendarTask(task.id);
  return true;
}

async function scheduleListTask(task, drop) {
  if (drop.practice) {
    if (practiceTaskForId(task.id)) document.dispatchEvent(new CustomEvent("duckplan:tutorial-work-drop", {
      detail: { id: task.id, date: drop.date, time: drop.time, durationMinutes: drop.durationMinutes, sourceKind: drop.sourceKind },
    }));
    return;
  }
  if (task.workRepeat) { showToast("Open the task to edit its work series."); return; }
  const owner = `${store.mode}:${store.user?.id || "local"}`;
  const ownerVersion = plannerOwnerVersion;
  const currentOwner = () => ownerVersion === plannerOwnerVersion && owner === `${store.mode}:${store.user?.id || "local"}`;
  const previousStart = task.scheduledStart || null, previousEnd = task.scheduledEnd || null;
  const durationMinutes = drop.durationMinutes ?? task.durationMinutes;
  const scheduledStart = `${drop.date}T${drop.time}`;
  if (previousStart === scheduledStart && !task.workAllDay) return;
  selectedDate = drop.date; selectedTaskId = task.id;
  try {
    await saveTaskWithAlerts({ ...task, scheduledStart, scheduledEnd: null, durationMinutes, workAllDay: false });
    if (!currentOwner()) return;
    const destination = `${formatLongDate(drop.date)} at ${formatTime(drop.time)}`;
    els.calendarStatus.textContent = `${task.title} scheduled for ${destination}.`;
    showToast("Work scheduled", {
      actionLabel: "Undo", duration: 5000,
      onAction: async () => {
        if (!currentOwner()) return;
        const current = store.listItems().find(item => item.id === task.id);
        if (!current || current.scheduledStart !== scheduledStart || current.durationMinutes !== durationMinutes || current.workAllDay || current.workRepeat) {
          showToast("This task has changed since it was scheduled."); return;
        }
        try {
          await saveTaskWithAlerts({ ...current, scheduledStart: previousStart, scheduledEnd: previousEnd, durationMinutes: task.durationMinutes, workAllDay: task.workAllDay === true });
          if (currentOwner()) showToast("Scheduling undone", { compact: true });
        } catch (error) { if (currentOwner()) reportError(error); }
      },
    });
  } catch (error) { if (currentOwner()) reportError(error); }
}

function calendarColumnAt(clientX) {
  return [...els.calendar.querySelectorAll(".timeline-column")].find((column) => {
    const rect = column.getBoundingClientRect();
    return clientX >= rect.left && clientX <= rect.right;
  }) || null;
}

function updateCalendarDragPosition(clientX, clientY) {
  if (!calendarDrag?.started) return;
  calendarDrag.lastPointer = { x: clientX, y: clientY };
  const viewport = calendarScrollElement().getBoundingClientRect();
  const outsideTouchGrid = calendarDrag.touchId !== undefined &&
    (clientY < viewport.top || clientY >= viewport.bottom || clientX < viewport.left || clientX >= viewport.right);
  const column = outsideTouchGrid ? null : calendarColumnAt(clientX);
  calendarDrag.targetColumn?.classList.remove("calendar-drop-target");
  calendarDrag.targetColumn = column;
  if (!column) {
    calendarDrag.drop = null;
    calendarDrag.ghost.hidden = true;
    calendarDrag.scrollVelocity = 0;
    return;
  }
  const rect = column.getBoundingClientRect();
  const durationMinutes = Number(calendarDrag.task.durationMinutes || 45);
  const hourHeight = rect.height / CALENDAR_HOURS;
  const drop = PlannerUI.snapCalendarDrop({
    date: column.dataset.columnDate,
    pointerY: clientY - calendarDrag.offsetY,
    columnTop: rect.top,
    hourHeight,
    durationMinutes,
  });
  const top = rect.top + ((drop.minutes - CALENDAR_START_HOUR * 60) / 60) * hourHeight;
  calendarDrag.drop = drop;
  column.classList.add("calendar-drop-target");
  calendarDrag.ghost.hidden = false;
  const layer = column.querySelector(".calendar-work-layer");
  if (layer && calendarDrag.ghost.parentElement !== layer) layer.append(calendarDrag.ghost);
  const layerRect = layer?.getBoundingClientRect();
  calendarDrag.ghost.style.left = layer ? "0px" : `${rect.left + 3}px`;
  calendarDrag.ghost.style.top = `${top - (layerRect?.top || 0)}px`;
  calendarDrag.ghost.style.width = `${layerRect?.width || Math.max(32, rect.width - 6)}px`;
  calendarDrag.ghost.querySelector("small").textContent = formatTime(drop.time);
  const edge = 52;
  calendarDrag.scrollVelocity = clientY < viewport.top + edge ? -12 : clientY > viewport.bottom - edge ? 12 : 0;
}

function runCalendarDragAutoscroll() {
  if (!calendarDrag?.started) return;
  if (!currentCalendarDrag()) return;
  if (calendarDrag.scrollVelocity) {
    const before = calendarScrollElement().scrollTop;
    calendarScrollElement().scrollTop += calendarDrag.scrollVelocity;
    if (calendarScrollElement().scrollTop !== before) {
      updateCalendarDragPosition(calendarDrag.lastPointer.x, calendarDrag.lastPointer.y);
    }
  }
  calendarDrag.raf = requestAnimationFrame(runCalendarDragAutoscroll);
}

function startCalendarDragPreview() {
  const ghost = calendarDrag.source.cloneNode(true);
  ghost.classList.add("calendar-drag-ghost");
  ghost.classList.remove("selected", "interaction-pressed", "interaction-released");
  ghost.removeAttribute("data-select-task");
  ghost.removeAttribute("data-edit-task");
  ghost.removeAttribute("data-calendar-drag-task");
  ghost.removeAttribute("aria-describedby");
  ghost.setAttribute("aria-hidden", "true");
  ghost.tabIndex = -1;
  ghost.style.height = `${calendarDrag.sourceRect.height}px`;
  document.body.append(ghost);
  calendarDrag.ghost = ghost;
  calendarDrag.started = true;
  calendarDrag.source.classList.add("is-drag-source");
  document.body.classList.add("is-calendar-dragging");
  calendarDrag.raf = requestAnimationFrame(runCalendarDragAutoscroll);
}

function clearCalendarDrag() {
  if (!calendarDrag) return;
  clearTimeout(calendarDrag.holdTimer);
  cancelAnimationFrame(calendarDrag.raf);
  calendarDrag.targetColumn?.classList.remove("calendar-drop-target");
  calendarDrag.source?.classList.remove("is-drag-source");
  calendarDrag.ghost?.remove();
  document.body.classList.remove("is-calendar-dragging");
  calendarDrag = null;
  calendarRelationships.refresh();
}

function cancelCalendarDrag({ announce = false } = {}) {
  if (!calendarDrag?.started) {
    clearTimeout(calendarDrag?.holdTimer);
    calendarDrag = null;
    return;
  }
  suppressCalendarEventClickUntil = performance.now() + 650;
  clearCalendarDrag();
  if (announce) showToast("Calendar move cancelled.");
}

function currentCalendarDrag() {
  if (!calendarDrag) return false;
  if (calendarDrag.owner !== `${store.mode}:${store.user?.id || "local"}` || calendarDrag.source.isConnected === false) {
    cancelCalendarDrag(); return false;
  }
  return true;
}

let modalAnchor = null;
let modalClosing = false;
let cancelModalFocus = () => {};
function openTaskEditorWithFocus(focusField, editorVersion, ownerVersion, workDate, openingAnchor = modalAnchor) {
  cancelModalFocus();
  let cancelled = false, interacted = false, armed = false;
  const focusTarget = () => globalThis.DuckTaskDatePicker?.triggerFor(focusField) || els.form.elements[focusField] || els.form.elements.title;
  const revealTarget = (target) => {
    const form = els.form, bounds = form.getBoundingClientRect?.(), field = target.getBoundingClientRect?.();
    if (!bounds || !field || !(form.clientHeight > 0)) return;
    const viewportTop = bounds.top + (form.clientTop || 0), viewportBottom = viewportTop + form.clientHeight;
    const heading = form.querySelector(".modal-heading")?.getBoundingClientRect();
    const actions = form.querySelector(".modal-actions")?.getBoundingClientRect();
    const top = Math.max(viewportTop, heading?.bottom ?? viewportTop);
    const bottom = Math.min(viewportBottom, actions?.top ?? viewportBottom);
    if (bottom <= top) return;
    const inset = Math.min(8, Math.max(0, (bottom - top - (field.bottom - field.top)) / 2));
    const delta = field.top < top + inset ? field.top - top - inset : field.bottom > bottom - inset ? field.bottom - bottom + inset : 0;
    const next = Math.max(0, Math.min(form.scrollHeight - form.clientHeight, form.scrollTop + delta));
    if (delta && next !== form.scrollTop) form.scrollTop = next;
  };
  const intent = () => { interacted = true; };
  const focused = () => { if (armed) interacted = true; };
  const cleanup = () => {
    if (cancelled) return;
    cancelled = true;
    for (const type of ["pointerdown", "keydown", "input"]) els.modal.removeEventListener(type, intent, true);
    els.modal.removeEventListener("focusin", focused, true);
    if (cancelModalFocus === cleanup) cancelModalFocus = () => {};
  };
  for (const type of ["pointerdown", "keydown", "input"]) els.modal.addEventListener(type, intent, true);
  els.modal.addEventListener("focusin", focused, true);
  cancelModalFocus = cleanup;
  DuckPopupMotion.open(els.modal, openingAnchor, () => {
    if (cancelled) return;
    const untouched = !interacted;
    cleanup();
    if (!untouched || modalClosing || !els.modal.open || editorVersion !== taskAlertEditorVersion || ownerVersion !== plannerOwnerVersion) return;
    const active = document.activeElement;
    if (!els.modal.contains(active) || active === els.modal || active === els.form || active === els.form.elements.title || active?.id === "close-task-modal") {
      if (globalThis.DuckTaskTimingPanel?.openForMissingField(focusField, workDate)) return;
      const target = focusTarget();
      target.focus({ preventScroll: true });
      if (modalClosing || !els.modal.open || editorVersion !== taskAlertEditorVersion || ownerVersion !== plannerOwnerVersion || document.activeElement !== target) return;
      revealTarget(target);
    }
  }, openingAnchor?.handoff && focusField !== "title" ? () => revealTarget(focusTarget()) : undefined);
  // showModal focuses a native default control synchronously. Later focus changes
  // represent a user's chosen control and must survive the animation finishing.
  armed = true;
}
const DEFAULT_ALERT_LEAD = 30;
function newTaskWorkAlerts() {
  const domain = window.DuckWorkAlerts;
  const prefs = domain.setEnabled(workAlerts.preferences({}), "alarm", false);
  return store.supportsBeforeWorkAlerts ? domain.setBeforeWork(prefs, "notification", DEFAULT_ALERT_LEAD) : prefs;
}

function taskAlertDraft() {
  const form = els.form.elements;
  return { ...(tasks.find(task => task.id === editingTaskId) || pendingTaskDraft || {}),
    scheduledStart: form.scheduledDate.value && form.scheduledTime.value ? `${form.scheduledDate.value}T${form.scheduledTime.value}` : null,
    workAllDay: form.workAllDay.checked,
    workAlerts: taskAlertPreferences };
}
function updateAdditionalAlertControls() {
  const supported = store.supportsAdditionalWorkAlerts !== false;
  const limit = window.DuckWorkAlerts.MAX_EXTRA_ALERTS;
  const counts = [];
  for (const channel of ["alarm", "notification"]) {
    const entries = additionalAlertDraft[channel];
    const list = document.querySelector(`[data-extra-alerts="${channel}"]`);
    entries.forEach((entry, index) => {
      const row = list.querySelector(`[data-alert-id="${CSS.escape(entry.id)}"]`);
      const number = index + 1 + Number(taskAlertPreferences[channel].enabled || channel === "notification");
      const label = `${channel === "alarm" ? "Alarm" : "Notification"} ${number}`;
      row.querySelector("label > span").textContent = label;
      row.querySelector("[data-remove-alert]").setAttribute("aria-label", `Remove ${label.toLowerCase()}`);
      const input = row.querySelector("input");
      if (Number.isInteger(entry.minutesBefore)) {
        input.value = window.DuckWorkAlerts.beforeWorkAt(taskAlertDraft(), entry.minutesBefore, taskAlertPreferences.timeZone) || "";
      }
      window.DuckAlertTimePicker?.sync(input, label, {
        minutesBefore: entry.minutesBefore, available: store.supportsBeforeWorkAlerts && supported,
      });
    });
    const firstAlarm = channel === "alarm" && !taskAlertPreferences.alarm.enabled;
    document.querySelector(`[data-add-alert="${channel}"]`).disabled = !firstAlarm && (!supported || entries.length >= limit);
    const count = entries.length + Number(taskAlertPreferences[channel].enabled);
    if (count) counts.push(`${count} ${channel}${count === 1 ? "" : "s"}`);
  }
  const summary = document.querySelector("#task-alert-summary");
  if (additionalAlertDraft.alarm.length || additionalAlertDraft.notification.length) {
    summary.dataset.additionalAlertSummary = counts.join(" · ");
    summary.textContent = summary.dataset.additionalAlertSummary;
  } else {
    delete summary.dataset.additionalAlertSummary;
    const { alarm, notification } = taskAlertPreferences;
    summary.textContent = alarm.enabled && notification.enabled ? "Alarm and notification"
      : alarm.enabled ? "Alarm only" : notification.enabled ? "Notification only" : "Off";
  }
  const note = document.querySelector("#task-extra-alert-help");
  note.hidden = supported;
  note.textContent = "Extra alerts need a server update.";
  const alarms = window.DuckTaskAlarms;
  const alarmHelp = document.querySelector("#task-alarm-help");
  alarmHelp.textContent = !alarms.native ? "iPhone app only"
    : additionalAlertDraft.alarm.length ? "Extra alarms need an iPhone app update."
      : !alarms.available ? "Enable ringing alarms in Settings." : "";
  alarmHelp.hidden = !alarmHelp.textContent;
}
function appendAdditionalAlert(channel, entry) {
  const row = document.querySelector("#work-extra-alert-template").content.firstElementChild.cloneNode(true);
  row.dataset.alertId = entry.id;
  const main = row.querySelector(".work-alert-main");
  const icon = document.querySelector(`[data-alert-channel="${channel}"] .editor-row-icon`);
  main.prepend(icon.cloneNode(true));
  const input = row.querySelector("input");
  input.id = `${channel}At:${entry.id}`;
  input.value = entry.at;
  row.querySelector("label").htmlFor = input.id;
  const clearError = () => {
    if (input.getAttribute("aria-invalid") === "true") document.querySelector("#task-alarm-save-error").textContent = "";
    input.removeAttribute("aria-invalid");
    window.DuckAlertTimePicker?.sync(input);
  };
  input.addEventListener("input", () => {
    entry.at = input.value;
    delete entry.minutesBefore;
    additionalAlertsEdited = true;
    clearError();
  });
  input.addEventListener("duck-alert-offset-change", event => {
    entry.at = null;
    entry.minutesBefore = event.detail;
    additionalAlertsEdited = true;
    clearError();
    updateAdditionalAlertControls();
  });
  row.querySelector("[data-remove-alert]").addEventListener("click", () => {
    clearError();
    window.DuckTimeWheel?.closeWithin(row);
    window.DuckAlertTimePicker?.closeWithin(row);
    additionalAlertDraft[channel] = additionalAlertDraft[channel].filter(item => item.id !== entry.id);
    additionalAlertsEdited = true;
    updateAdditionalAlertControls();
    document.querySelector(`[data-add-alert="${channel}"]`).focus({ preventScroll: true });
    window.DuckExpansionMotion.setExpanded(row, false);
    Promise.allSettled(row.getAnimations().map(animation => animation.finished)).then(() => row.remove());
  });
  document.querySelector(`[data-extra-alerts="${channel}"]`).append(row);
  const trigger = window.DuckAlertTimePicker?.attach(input, channel === "alarm" ? "Alarm" : "Notification");
  if (trigger) row.querySelector("label").htmlFor = trigger.id;
  return row;
}
function resetAdditionalAlertDraft() {
  additionalAlertDraft = { alarm: [], notification: [] };
  for (const channel of ["alarm", "notification"]) {
    const list = document.querySelector(`[data-extra-alerts="${channel}"]`);
    window.DuckTimeWheel?.closeWithin(list);
    window.DuckAlertTimePicker?.closeWithin(list);
    list.replaceChildren();
    for (const entry of taskAlertPreferences.extras?.[channel] || []) {
      const draft = { ...entry };
      additionalAlertDraft[channel].push(draft);
      appendAdditionalAlert(channel, draft).hidden = false;
    }
  }
}
function renderWorkTimingMode(animate = false) {
  const allDay = els.form.elements.workAllDay.checked;
  const end = els.form.querySelector(".work-end-row");
  els.form.elements.scheduledTime.closest(".work-time-control").inert = allDay;
  els.form.elements.scheduledDate.setAttribute("aria-label", allDay ? "All-day date" : "Start date");
  if (animate) window.DuckExpansionMotion.setExpanded(end, !allDay);
  else end.hidden = allDay;
  window.DuckTaskDatePicker?.sync();
}
document.querySelector("#task-schedule-options").addEventListener("toggle", event => {
  if (!event.target.open) renderWorkTimingMode();
});

function notificationTimeUsed({ at, minutesBefore }) {
  const domain = window.DuckWorkAlerts;
  const draft = taskAlertDraft(), prefs = taskAlertPreferences;
  const primary = prefs.notification.mode === "alarm" ? prefs.alarm : prefs.notification;
  const primaryLead = primary.mode === "before-work" ? primary.minutesBefore : primary.mode === "work" ? 0 : undefined;
  const timeOf = entry => Number.isInteger(entry.minutesBefore)
    ? domain.beforeWorkAt(draft, entry.minutesBefore, prefs.timeZone) : entry.at;
  const time = timeOf({ at, minutesBefore });
  if (Number.isInteger(minutesBefore) && primaryLead === minutesBefore) return true;
  if (time && domain.resolve(draft, prefs).notificationAt === time) return true;
  return additionalAlertDraft.notification.some(entry =>
    (Number.isInteger(minutesBefore) && entry.minutesBefore === minutesBefore) || (time && timeOf(entry) === time));
}

function addAdditionalAlert(channel, timing) {
  const entry = { id: crypto.randomUUID(), ...timing };
  additionalAlertDraft[channel].push(entry);
  additionalAlertsEdited = true;
  const row = appendAdditionalAlert(channel, entry);
  updateAdditionalAlertControls();
  const input = row.querySelector("input");
  const target = window.DuckAlertTimePicker?.triggerFor(input) || input;
  window.DuckExpansionMotion.setExpanded(row, true, { reveal: target });
  target.focus({ preventScroll: true });
}

els.form.addEventListener("click", event => {
  const button = event.target.closest("[data-add-alert]");
  if (!button || button.disabled || !taskAlertPreferences) return;
  const channel = button.dataset.addAlert;
  if (channel === "notification") {
    window.DuckAlertTimePicker.chooseNotification(button, {
      relative: store.supportsBeforeWorkAlerts,
      available: minutesBefore => !notificationTimeUsed({ minutesBefore }),
      exactError: at => !window.DuckWorkAlerts.validWallTime(at) ? "Choose a date and time."
        : notificationTimeUsed({ at }) ? "A notification is already set for that time." : "",
      onChoose: timing => {
        if (!button.disabled && !notificationTimeUsed(timing)) addAdditionalAlert(channel, timing);
      },
    });
    return;
  }
  if (channel === "alarm" && !taskAlertPreferences.alarm.enabled) {
    const domain = window.DuckWorkAlerts;
    taskAlertPreferences = domain.setEnabled(taskAlertPreferences, "alarm", true);
    if (store.supportsBeforeWorkAlerts && taskAlertPreferences.alarm.mode === "work") {
      taskAlertPreferences = domain.setBeforeWork(taskAlertPreferences, "alarm", DEFAULT_ALERT_LEAD);
    }
    taskAlertTimeChanges.add("alarm");
    for (const key of ["enabled", "mode", "at", "minutesBefore"]) taskAlertTouchedFields.add(`alarm.${key}`);
    renderTaskAlertFields();
    window.DuckAlertTimePicker?.triggerFor(els.form.elements.alarmAt)?.focus({ preventScroll: true });
    return;
  }
  addAdditionalAlert(channel, store.supportsBeforeWorkAlerts
    ? { at: null, minutesBefore: DEFAULT_ALERT_LEAD } : { at: "" });
});
function renderTaskAlertFields() {
  if (!taskAlertPreferences) return;
  const domain = window.DuckWorkAlerts, draft = taskAlertDraft(), times = domain.resolve(draft, taskAlertPreferences);
  const canOffset = store.supportsBeforeWorkAlerts;
  const alarmRow = document.getElementById("task-primary-alarm");
  const alarmEnabled = taskAlertPreferences.alarm.enabled;
  const expansion = window.DuckExpansionMotion;
  const alarmActive = alarmRow.contains(document.activeElement);
  if (!alarmEnabled && alarmActive) {
    const addAlarm = document.querySelector('[data-add-alert="alarm"]');
    addAlarm.disabled = false;
    addAlarm.focus({ preventScroll: true });
  }
  if (els.modal.open && document.getElementById("task-alarm-options").open) {
    expansion.setExpanded(alarmRow, alarmEnabled, { reveal: true });
  } else {
    alarmRow.hidden = !alarmEnabled;
  }
  for (const channel of ["alarm", "notification"]) {
    const pref = taskAlertPreferences[channel], field = els.form.elements[`${channel}At`];
    els.form.elements[`${channel}Enabled`].checked = pref.enabled;
    field.value = times[`${channel}At`] || "";
    field.disabled = !pref.enabled;
    const beforeWork = pref.mode === "before-work";
    const linkedLabel = pref.mode === "work" ? "At work start" : pref.mode === "alarm" ? "At alarm time" : "";
    window.DuckAlertTimePicker?.sync(field, null, {
      minutesBefore: beforeWork ? pref.minutesBefore : undefined, available: canOffset, linkedLabel,
    });
    const status = document.querySelector(`#${channel}-link-status`);
    status.textContent = !canOffset && pref.enabled && field.value ? linkedLabel : "";
    status.hidden = !status.textContent;
    const follow = document.querySelector(`[data-follow-alert="${channel}"]`);
    follow.hidden = !pref.enabled || (canOffset ? pref.mode !== "manual" : !beforeWork && pref.mode !== "manual");
    follow.parentElement.hidden = status.hidden && follow.hidden;
  }
  els.form.elements.alarmSound.value = taskAlertPreferences.alarm.sound;
  els.form.elements.alarmSnooze.value = String(taskAlertPreferences.alarm.snoozeMinutes);
  const current = tasks.find(task => task.id === editingTaskId);
  document.querySelector("#task-alert-storage-help").hidden = !(store.mode === "cloud" && (store.supportsWorkAlerts === false || current?.workAlertsDeviceOnly));
  document.querySelector("#task-alert-offset-help").hidden = store.supportsBeforeWorkAlerts !== false;
  const timeHelp = document.querySelector("#task-actual-time-help");
  timeHelp.hidden = store.mode === "cloud" && store.supportsTaskDetails && !current?.taskDetailsDeviceOnly;
  timeHelp.textContent = timeHelp.hidden ? "" : "Saved on this device.";
  updateAdditionalAlertControls();
  window.DuckTaskEditorSummary?.refresh();
}
function validateEditedTaskAlerts(task) {
  const prefs = window.DuckWorkAlerts.normalize(task.workAlerts);
  const alarmChanged = taskAlertTimeChanges.has("alarm"), notificationChanged = taskAlertTimeChanges.has("notification");
  if (!alarmChanged) {
    prefs.alarm.enabled = false;
    prefs.alarm.mode = "work";
    prefs.alarm.at = null;
    delete prefs.alarm.minutesBefore;
    if (prefs.notification.mode === "alarm") prefs.notification.enabled = false;
  }
  if (!notificationChanged && !(alarmChanged && prefs.notification.mode === "alarm")) prefs.notification.enabled = false;
  window.DuckWorkAlerts.validate({ ...task, workAlerts: prefs }, { previous: taskAlertPreferences });
}
function hydrateTaskAlertEditor(values, editorVersion, ownerVersion) {
  return workAlerts.refresh().then(() => {
    if (editorVersion !== taskAlertEditorVersion || ownerVersion !== plannerOwnerVersion || !els.modal.open || modalClosing) return;
    const hydrated = workAlerts.preferences({ ...values, scheduledStart: taskAlertDraft().scheduledStart });
    for (const field of taskAlertTouchedFields) {
      const [channel, key] = field.split(".");
      if (Object.hasOwn(taskAlertPreferences[channel], key)) hydrated[channel][key] = taskAlertPreferences[channel][key];
      else delete hydrated[channel][key];
    }
    taskAlertPreferences = hydrated;
    if (!additionalAlertsEdited) resetAdditionalAlertDraft();
    renderTaskAlertFields();
  });
}
els.form.addEventListener("input", event => {
  if (["scheduledDate", "scheduledTime"].includes(event.target.name)) renderTaskAlertFields();
});
els.form.addEventListener("duck-alert-offset-change", event => {
  const channel = ({ alarmAt: "alarm", notificationAt: "notification" })[event.target.name];
  if (!channel || !taskAlertPreferences || !store.supportsBeforeWorkAlerts) return;
  const field = event.target;
  if (field.getAttribute("aria-invalid") === "true") {
    field.removeAttribute("aria-invalid");
    document.querySelector("#task-alarm-save-error").textContent = "";
  }
  taskAlertPreferences = window.DuckWorkAlerts.setBeforeWork(taskAlertPreferences, channel, event.detail);
  for (const key of ["mode", "at", "minutesBefore"]) taskAlertTouchedFields.add(`${channel}.${key}`);
  taskAlertTimeChanges.add(channel);
  renderTaskAlertFields();
});
els.form.addEventListener("change", event => {
  if (!taskAlertPreferences) return;
  const name = event.target.name;
  if (name === "workAllDay") renderWorkTimingMode(true);
  for (const channel of ["alarm", "notification"]) {
    if (name === `${channel}At`) {
      if (event.target.getAttribute("aria-invalid") === "true") {
        event.target.removeAttribute("aria-invalid");
        document.querySelector("#task-alarm-save-error").textContent = "";
      }
      taskAlertPreferences = window.DuckWorkAlerts.editTime(taskAlertPreferences, channel, event.target.value);
      taskAlertTouchedFields.add(`${channel}.mode`); taskAlertTouchedFields.add(`${channel}.at`);
      taskAlertTouchedFields.add(`${channel}.minutesBefore`);
      if (!event.target.value) taskAlertTouchedFields.add(`${channel}.enabled`);
      taskAlertTimeChanges.add(channel);
    }
    if (name === `${channel}Enabled`) {
      const previous = taskAlertPreferences[channel];
      const field = els.form.elements[`${channel}At`];
      if (!event.target.checked && field.getAttribute("aria-invalid") === "true") {
        field.removeAttribute("aria-invalid");
        document.querySelector("#task-alarm-save-error").textContent = "";
      }
      taskAlertPreferences = window.DuckWorkAlerts.setEnabled(taskAlertPreferences, channel, event.target.checked);
      taskAlertTouchedFields.add(`${channel}.enabled`);
      if (event.target.checked && previous.mode === "manual" && previous.at === null) {
        taskAlertTouchedFields.add(`${channel}.mode`); taskAlertTouchedFields.add(`${channel}.at`);
      }
      if (event.target.checked) taskAlertTimeChanges.add(channel); else taskAlertTimeChanges.delete(channel);
    }
  }
  if (name === "alarmSound") { taskAlertPreferences.alarm.sound = event.target.value; taskAlertTouchedFields.add("alarm.sound"); }
  if (name === "alarmSnooze") { taskAlertPreferences.alarm.snoozeMinutes = Number(event.target.value); taskAlertTouchedFields.add("alarm.snoozeMinutes"); }
  renderTaskAlertFields();
  window.DuckTimeWheel?.sync();
});
els.form.addEventListener("click", event => {
  const button = event.target.closest("[data-follow-alert]");
  if (!button || button.hidden || !taskAlertPreferences) return;
  window.DuckTimeWheel?.closeWithin(button.closest("fieldset"));
  window.DuckAlertTimePicker?.closeWithin(button.closest("fieldset"));
  taskAlertTouchedFields.add(`${button.dataset.followAlert}.mode`); taskAlertTouchedFields.add(`${button.dataset.followAlert}.at`);
  taskAlertTouchedFields.add(`${button.dataset.followAlert}.minutesBefore`);
  taskAlertPreferences = window.DuckWorkAlerts.follow(taskAlertPreferences, button.dataset.followAlert);
  taskAlertTimeChanges.add(button.dataset.followAlert);
  if (document.activeElement === button) {
    const field = els.form.elements[`${button.dataset.followAlert}At`];
    (window.DuckAlertTimePicker?.triggerFor(field) || field).focus({ preventScroll: true });
  }
  renderTaskAlertFields();
});
function openModal(prefill = {}) {
  const expandQuick = prefill.expandQuick === true;
  const previousForm = expandQuick ? els.form.getBoundingClientRect() : null;
  const previousFill = expandQuick ? getComputedStyle(els.form).backgroundColor : null;
  cancelModalFocus();
  if (!expandQuick) {
    calendarTaskPreview.close({ immediate: true, restoreFocus: false });
    viewTransitions.settle();
    const source = prefill.source || (document.activeElement?.matches("button,[role='button'],a")
      ? document.activeElement : document.querySelector("#open-task-modal"));
    modalAnchor = DuckPopupMotion.capture(source);
  }
  modalClosing = false;
  tutorialTaskEditor = prefill.tutorial ?? null;
  els.modal.toggleAttribute("data-tutorial-editor", Boolean(tutorialTaskEditor));
  els.modal.inert = false;
  editingTaskId = prefill.id || null;
  const { id: ignoredDraftId, ...draft } = prefill.draft || {};
  pendingTaskDraft = editingTaskId ? null : draft;
  if (expandQuick && !tutorialTaskEditor) pendingTaskDraft.id = ignoredDraftId;
  els.form.reset();
  els.modal.toggleAttribute("data-quick-entry", prefill.quick === true);
  document.querySelector("#task-quick-full").hidden = !prefill.quick || Boolean(tutorialTaskEditor);
  document.querySelector("#task-form-error").hidden = true;
  document.querySelector("#task-alarm-save-error").textContent = "";
  const editorVersion = ++taskAlertEditorVersion;
  const ownerVersion = plannerOwnerVersion;
  if (prefill.quick) {
    if (tutorialTaskEditor) {
      els.form.elements.title.value = pendingTaskDraft.title || "";
      els.form.elements.quickDescription.value = pendingTaskDraft.notes || "";
    } else pendingTaskDraft.id = crypto.randomUUID();
    els.modalTitle.textContent = "Add task";
    els.saveTask.textContent = "Add task";
    els.saveTask.disabled = false;
    els.deleteTask.hidden = true;
    DuckPopupMotion.mark(modalAnchor, "fields");
    openTaskEditorWithFocus("title", editorVersion, ownerVersion);
    return;
  }
  for (const name of ["alarmAt", "notificationAt"]) els.form.elements[name].removeAttribute("aria-invalid");
  const task = editingTaskId ? tasks.find((item) => item.id === editingTaskId) : null;
  const values = task || pendingTaskDraft || {};
  const scheduled = Model.scheduledParts(values);
  const practiceEdit = tutorialTaskEditor && practiceTaskForId(prefill.draft?.id);
  els.modalTitle.textContent = task || practiceEdit ? "Edit task" : "Add task";
  els.modalKicker.textContent = task || practiceEdit ? "Task details" : "Plan your work";
  els.saveTask.textContent = task || practiceEdit ? "Save changes" : "Add to DuckPlan";
  els.saveTask.disabled = false;
  els.deleteTask.hidden = !task;
  els.form.elements.title.value = values.title || "";
  els.form.elements.classId.value = values.classId !== undefined ? values.classId || "" : store.listClasses()[0]?.id || "";
  renderTaskClassColor();
  els.form.elements.priority.value = values.priority || "Medium";
  els.form.elements.dueDate.value = task ? task.dueDate || "" : prefill.dueDate ?? values.dueDate ?? "";
  els.form.elements.dueTime.value = values.dueTime || prefill.dueTime || "";
  els.form.elements.notes.value = values.notes || "";
  els.form.elements.importance.value = values.importance || "";
  els.form.elements.urgency.value = values.urgency || "auto";
  const workDuration = task && !scheduled ? 60 : values.durationMinutes || prefill.durationMinutes || (task ? 45 : 60);
  workTimeEditor.reset(scheduled?.date || prefill.scheduledDate || "", scheduled?.time || prefill.scheduledTime || "", workDuration, Model.scheduledEndAt(values), values.workAllDay);
  renderWorkTimingMode();
  workRepeatEditor.reset(values.workRepeat, store.supportsWorkRepeat !== false);
  window.DuckTaskDatePicker?.sync();
  const choice = values.reminderChoice;
  els.form.elements.reminderChoice.value = taskReminderChoices.includes(choice) ? choice : "default";
  els.form.elements.actualMinutes.value = task?.actualMinutes ?? "";
  taskAlertHydrationError = null;
  taskAlertTimeChanges.clear();
  taskAlertTouchedFields.clear();
  additionalAlertsEdited = false;
  const alertValues = !editingTaskId && !values.workAlerts ? { ...values, workAlerts: newTaskWorkAlerts() } : values;
  taskAlertPreferences = workAlerts.preferences({ ...alertValues, scheduledStart: els.form.elements.scheduledDate.value && els.form.elements.scheduledTime.value ? `${els.form.elements.scheduledDate.value}T${els.form.elements.scheduledTime.value}` : null });
  resetAdditionalAlertDraft();
  renderTaskAlertFields();
  taskAlertHydration = !tutorialTaskEditor && workAlertContextReady ? hydrateTaskAlertEditor(alertValues, editorVersion, ownerVersion).catch(error => {
    if (editorVersion !== taskAlertEditorVersion || ownerVersion !== plannerOwnerVersion || !els.modal.open || modalClosing) return;
    taskAlertHydrationError = error;
    reportError(error);
  }) : Promise.resolve();
  window.DuckExpansionMotion?.settleWithin(els.modal);
  for (const id of ["task-more-options", "task-alarm-options", "task-detail-options", "actual-time-options"]) {
    const section = document.getElementById(id);
    section.open = false;
    section.querySelector("summary").setAttribute("aria-expanded", "false");
  }
  document.querySelector("#task-schedule-options").open = Boolean(els.form.elements.scheduledDate.value) && (Boolean(prefill.reschedule) || !editingTaskId);
  document.querySelector("#task-deadline-options").open = Boolean(prefill.addDueDate && els.form.elements.dueDate.value);
  window.DuckTaskTimingPanel?.sync();
  window.DuckTaskEditorSummary?.refresh();
  taskLibrary?.renderTaskResources(els.form.elements.classId.value);
  if (expandQuick) {
    const nextHeight = els.form.getBoundingClientRect().height;
    els.form.elements.title.focus({ preventScroll: true });
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      els.form.animate([
        { height: `${previousForm.height}px`, backgroundColor: previousFill },
        { height: `${nextHeight}px`, backgroundColor: getComputedStyle(els.form).backgroundColor },
      ], { duration: window.DuckMotion.duration.control, easing: window.DuckMotion.easing });
    }
    return;
  }
  DuckPopupMotion.mark(modalAnchor, "fields");
  const occurrence = (task || practiceEdit) && prefill.addDueDate && prefill.workDate ? Model.workForDate(values, prefill.workDate) : null;
  const workDate = occurrence && prefill.workDate;
  const focusField = prefill.addDueDate ? "dueDate" : prefill.reschedule ? "scheduledDate" : "title";
  if (prefill.fromPreview) window.DuckTaskTimingPanel?.prepareMissingField(focusField, workDate);
  openTaskEditorWithFocus(focusField, editorVersion, ownerVersion, workDate, prefill.openingAnchor || modalAnchor);
}
function closeModal({ immediate = false, restoreFocus = true } = {}) {
  if (!els.modal.open || modalClosing) return;
  const practiceEditor = Boolean(tutorialTaskEditor);
  cancelModalFocus();
  modalClosing = true;
  els.modal.inert = true;
  const finish = () => {
    els.modal.close();
    els.modal.inert = false;
    modalClosing = false;
    const returnTarget = modalAnchor?.element?.isConnected ? modalAnchor.element : document.querySelector(".view.active button");
    if (restoreFocus) returnTarget?.focus({ preventScroll: true });
    if (!practiceEditor) refreshReminders({ announce: true });
  };
  if (immediate) { DuckPopupMotion.cancel(els.modal); finish(); }
  else DuckPopupMotion.close(els.modal, modalAnchor, finish);
}
els.modal.addEventListener("cancel", (event) => {
  if (event.target !== els.modal || event.defaultPrevented) return;
  event.preventDefault();
  closeModal();
});
els.modal.addEventListener("close", () => {
  if (els.modal.open) return;
  cancelModalFocus();
  DuckPopupMotion.reset(els.modal);
  editingTaskId = null;
  pendingTaskDraft = null;
  tutorialTaskEditor = null;
  els.modal.removeAttribute("data-tutorial-editor");
});
DuckPopupMotion.schedulePrepare(els.modal);

document.addEventListener("click", (event) => {
  const rowControl = event.target.closest("[data-task-row-toggle], [data-task-rows]");
  if (rowControl) {
    const view = rowControl.closest("#calendar-tasks-panel") ? taskRowViews.calendar : taskRowViews.tasks;
    if (rowControl.hasAttribute("data-task-rows")) {
      view.expanded = rowControl.dataset.taskRows === "expand";
      view.exceptions.clear();
      view.root.querySelectorAll("[data-task-row-toggle]").forEach(button => setTaskRowOpen(button, view.expanded));
      refreshTaskRowHints();
    } else {
      const id = rowControl.dataset.taskRowToggle;
      if (!view.exceptions.delete(id)) view.exceptions.add(id);
      const open = taskRowIsOpen(view, id);
      setTaskRowOpen(rowControl, open, { reveal: open });
      if (open) finishTaskRowHint();
    }
    return;
  }
  const taskPage = event.target.closest("[data-task-page]");
  if (taskPage) {
    window.DuckTaskCompletion?.cancel();
    taskListDrag?.cancel();
    const key = taskPage.dataset.taskPage, direction = Number(taskPage.dataset.taskPageDirection);
    if (!taskPages.move(key, direction)) return;
    if (key.startsWith("work-stack:")) {
      const stack = workStackControl();
      if (stack) renderWorkStackDisclosure(stack);
    } else if (key.startsWith("calendar:")) renderDailyPlan();
    else if (key.startsWith("dashboard:")) { document.dispatchEvent(new Event("planner:render")); }
    else renderAllTasks();
    setupButtonMaterial();
    const controls = [...document.querySelectorAll('[data-task-page-position="top"] [data-task-page]')].filter(button => button.dataset.taskPage === key && !button.disabled);
    const target = controls.find(button => Number(button.dataset.taskPageDirection) === direction) || controls[0];
    target?.scrollIntoView({ block: "nearest" });
    target?.focus({ preventScroll: true });
    return;
  }
  if (performance.now() < suppressCalendarEventClickUntil && event.target.closest(".calendar-event-block")) {
    suppressCalendarEventClickUntil = 0;
    event.preventDefault();
    return;
  }
  const drawerDismiss = event.target.closest(".drawer-close,.sidebar-scrim"); if (drawerDismiss) setSidebar(false);
  const viewButton = event.target.closest(".nav-item[data-view]"); if (viewButton?.matches("button")) navigateView(viewButton.dataset.view, sidebar.contains(viewButton), viewButton);
  const goButton = event.target.closest("[data-go]"); if (goButton) { event.preventDefault(); navigateView(goButton.dataset.go, sidebar.contains(goButton), goButton); }
  const completeOverdue = event.target.closest("[data-complete-overdue]");
  if (completeOverdue) { void completeAllOverdue(completeOverdue); return; }
  const dayList = event.target.closest("#view-calendar [data-day-list]");
  if (dayList) { calendarTaskPreview.openDayList(dayList.dataset.summaryDate, dayList.dataset.dayList, dayList); return; }
  const workStack = event.target.closest("#planner-calendar [data-calendar-work-stack]");
  if (workStack) {
    toggleWorkStack(workStack);
    return;
  }
  const stackTask = event.target.closest("#planner-calendar .calendar-work-stack-task");
  if (stackTask) {
    const id = stackTask.dataset.calendarPreviewTask;
    if (selectedTaskId !== id) selectTask(id);
    calendarTaskPreview.open(id, stackTask);
    return;
  }
  const calendarClick = deadlinePinAtClick(event);
  const deadlineGroup = calendarClick.closest("#planner-calendar [data-timed-deadline-group]");
  if (deadlineGroup) {
    const minute = event.detail ? calendarClick.closest("[data-deadline-minute]")?.dataset.deadlineMinute : null;
    deadlineDisclosure.toggle(deadlineGroup, minute);
    return;
  }
  const calendarItem = calendarClick.closest("#planner-calendar [data-select-task]");
  if (calendarItem) {
    const taskId = calendarItem.dataset.selectTask;
    if (selectedTaskId !== taskId) selectTask(taskId);
    if (calendarItem.dataset.calendarKind === "work") calendarRelationships.select(calendarItem);
    else calendarTaskPreview.open(taskId, calendarItem);
    return;
  }
  const overflow = event.target.closest("[data-deadline-overflow]");
  if (overflow) {
    const date = overflow.dataset.deadlineOverflow;
    if (expandedDeadlineDates.has(date)) expandedDeadlineDates.delete(date); else expandedDeadlineDates.add(date);
    renderCalendar({ autoScroll: false }); setupButtonMaterial(els.calendar);
    [...els.calendar.querySelectorAll("[data-deadline-overflow]")].find(control => control.dataset.deadlineOverflow === date)?.focus({ preventScroll: true });
    return;
  }
  const openDay = event.target.closest("[data-calendar-open-day]");
  if (openDay) { calendarView = "day"; selectDate(openDay.dataset.calendarOpenDay); return; }
  const reschedule = event.target.closest("[data-reschedule-task]");
  if (reschedule) { openModal({ id: reschedule.dataset.rescheduleTask, source: reschedule, reschedule: true }); return; }
  const dateTab = event.target.closest("#view-calendar :is(.week-date-button,.phone-week-date,.month-date-button,.month-day)[data-date]");
  if (dateTab) { selectCalendarTab(dateTab); return; }
  const slot = event.target.closest("[data-slot-date]"); if (slot) { calendarFocusSlot = { date: slot.dataset.slotDate, time: slot.dataset.slotTime }; openModal({ source: slot, scheduledDate: slot.dataset.slotDate, scheduledTime: slot.dataset.slotTime, dueDate: "" }); }
  const select = event.target.closest("[data-select-task]"); if (select) selectTask(select.dataset.selectTask);
  const edit = event.target.closest("[data-edit-task]"); if (edit) calendarTaskPreview.open(edit.dataset.editTask, edit);
  const classColorButton = event.target.closest("[data-edit-class-color]");
  if (classColorButton) {
    const item = store.classById(classColorButton.dataset.editClassColor);
    if (item.id) openClassEditor(classColorButton, item);
    return;
  }
  const classButton = event.target.closest("[data-open-class]") || event.target.closest("#class-grid .class-card")?.querySelector("[data-open-class]");
  if (classButton) {
    activeClassId = classButton.dataset.openClass;
    taskLibrary?.selectClass(activeClassId, activeClassId ? "assignments" : "resources");
    transitionClassPage(classButton, true);
    return;
  }
  const classBack = event.target.closest("[data-close-class-detail]");
  if (classBack) {
    const launcher = els.classGrid.querySelector(`[data-open-class="${CSS.escape(activeClassId || "")}"]`);
    transitionClassPage(launcher, false);
    return;
  }
  const collapse = event.target.closest("[data-collapse]");
  if (collapse) {
    const name = collapse.dataset.collapse;
    window.DuckTaskCompletion?.cancel();
    collapsed[name] = !collapsed[name];
    const button = document.querySelector(`[data-collapse="${name}"]`);
    button.closest(".task-section").classList.toggle("collapsed", collapsed[name]);
    window.DuckExpansionMotion.setExpanded(els.lists[name], !collapsed[name], { trigger: button });
  }
  const groupToggle = event.target.closest("[data-task-group-toggle]");
  if (groupToggle) {
    const key = groupToggle.dataset.taskGroupToggle;
    window.DuckTaskCompletion?.cancel();
    const button = [...els.allList.querySelectorAll("[data-task-group-toggle]")].find(element => element.dataset.taskGroupToggle === key);
    if (!button) return;
    const open = button.getAttribute("aria-expanded") !== "true";
    if (open) collapsedTaskGroups.delete(key); else collapsedTaskGroups.add(key);
    window.DuckExpansionMotion.setExpanded(document.getElementById(button.getAttribute("aria-controls")), open, { trigger: button });
  }
});
document.addEventListener("change", (event) => {
  const practiceCheck = event.target.closest("[data-tutorial-explore-check]");
  if (practiceCheck && explorePracticeTask) {
    completeExplorePracticeTask(explorePracticeTask, practiceCheck.checked);
    return;
  }
  const checkbox = event.target.closest("[data-task-id]");
  if (!checkbox) return;
  const task = tasks.find((item) => item.id === checkbox.dataset.taskId); if (!task) return;
  const completed = checkbox.checked, owner = plannerOwnerVersion;
  const feedback = window.DuckTaskCompletion?.forCheckbox(checkbox);
  store.toggleComplete(task.id, completed).then(() => {
    if (owner !== plannerOwnerVersion || feedback?.saved() === false) return;
    showToast(completed ? "Task completed. Nice work!" : "Task returned to your plan.");
  }, error => {
    feedback?.failed();
    if (owner === plannerOwnerVersion) reportError(error);
  });
});
document.querySelectorAll(".filter-chip").forEach((chip) => chip.addEventListener("click", () => {
  window.DuckTaskCompletion?.cancel();
  document.querySelectorAll(".filter-chip").forEach((item) => { item.classList.toggle("active", item === chip); item.setAttribute("aria-pressed", String(item === chip)); });
  currentFilter = chip.dataset.filter; renderAllTasks(); setupButtonMaterial();
}));
document.querySelector("#task-grouping").addEventListener("change", event => {
  window.DuckTaskCompletion?.cancel();
  taskGrouping = ["plan", "class", "priority"].includes(event.target.value) ? event.target.value : "plan";
  renderAllTasks(); setupButtonMaterial();
});
document.querySelectorAll("[data-task-layout]").forEach((button) => button.addEventListener("click", () => {
  window.DuckTaskCompletion?.cancel();
  taskLayout = button.dataset.taskLayout;
  renderAllTasks(); setupButtonMaterial();
}));
els.form.elements.classId.addEventListener("change", () => {
  renderTaskClassColor();
  taskLibrary?.renderTaskResources(els.form.elements.classId.value);
});

function calendarDropTask(task, source) {
  if (source?.dataset.calendarKind !== "deadline") return task;
  return { ...task, durationMinutes: task.scheduledStart ? calendarWorkDuration(task) : 60 };
}

function draggableTaskForId(id) {
  const task = practiceTaskForId(id) || store.listItems().find(item => String(item.id) === id);
  return task && !task.completed && !task.workRepeat && !task.deleted && !task.deleted_at ? task : null;
}

function templateCalendarPlacement(event, template, source = null) {
  const dueDrag = source?.hasAttribute("data-due-pointer-drag");
  let column = event.target.closest("[data-column-date]");
  if (dueDrag && !column) {
    // The hour labels belong to the timetable. Use the first visible day
    // beside the gutter, including after a horizontal scroll in Week.
    const axis = event.target.closest(".calendar-timeline-scroller .time-axis");
    if (axis) column = calendarColumnAt(axis.getBoundingClientRect().right + 1);
    if (!column) return null;
  }
  const target = dueDrag ? column : event.target.closest("[data-slot-date], [data-date], [data-deadline-date]");
  const date = target?.dataset.slotDate || target?.dataset.date || target?.dataset.deadlineDate || column?.dataset.columnDate;
  if (!date || !template) return null;
  const rect = column?.getBoundingClientRect();
  const hourHeight = rect ? rect.height / CALENDAR_HOURS : 62;
  const drop = PlannerUI.snapTemplateDrop({ date, pointerY: rect ? event.clientY : (9 - CALENDAR_START_HOUR) * hourHeight, columnTop: rect?.top ?? 0, hourHeight, durationMinutes: template.durationMinutes });
  return drop ? { ...drop, column, rect, hourHeight, source: target || column } : null;
}

function hideTemplatePreview() {
  if (!templateDrag) return;
  templateDrag.preview.hidden = true;
  clearTemplateTarget();
}

function clearTemplateTarget() {
  if (!templateDrag) return;
  templateDrag.target?.classList.remove("calendar-drop-target");
  templateDrag.column = null; templateDrag.target = null; templateDrag.velocity = 0;
}

function clearTemplateDrag() {
  if (!templateDrag) return;
  hideTemplatePreview(); cancelAnimationFrame(templateDrag.raf);
  templateDrag.preview.remove(); templateDrag.nativeImage?.remove(); templateDrag = null;
}

function syncCalendarDropPreview(item) {
  if (!templateDrag) return;
  templateDrag.template = item;
  const stripe = calendarDates.workClassStripe(item);
  templateDrag.preview.toggleAttribute("data-work-class", Boolean(stripe));
  if (stripe) templateDrag.preview.style.setProperty("--course-color", stripe);
  else templateDrag.preview.style.removeProperty("--course-color");
  const title = templateDrag.preview.querySelector("strong");
  if (title.textContent !== item.title) title.textContent = item.title;
}

function refreshCalendarDropItem() {
  if (!templateDrag) return false;
  if (templateDrag.owner !== `${store.mode}:${store.user?.id || "local"}`) { clearTemplateDrag(); return false; }
  const item = templateDrag.libraryId ? taskLibrary?.draftForTemplate(templateDrag.libraryId)
    : draggableTaskForId(templateDrag.template.id);
  if (!item) { clearTemplateDrag(); return false; }
  syncCalendarDropPreview(calendarDropTask(item, templateDrag.source));
  return true;
}

function showFreeCalendarPreview(clientX, clientY, time = null) {
  if (!templateDrag || !Number.isFinite(clientX) || !Number.isFinite(clientY)) return;
  clearTemplateTarget();
  const preview = templateDrag.preview;
  if (preview.parentElement !== document.body) document.body.append(preview);
  const columnRect = els.calendar.querySelector(".timeline-column")?.getBoundingClientRect();
  const width = Math.min(180, Math.max(88, columnRect?.width > 6 ? columnRect.width - 6 : 148));
  const height = Math.min(156, Math.max(30, Number(templateDrag.template.durationMinutes || 45) * 62 / 60));
  const left = Math.max(4, Math.min(window.innerWidth - width - 4, clientX + 12));
  const top = Math.max(4, Math.min(window.innerHeight - height - 4, clientY + 12));
  Object.assign(preview.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px`, clipPath: "none" });
  preview.classList.toggle("is-short", height < CALENDAR_COMPACT_BLOCK_HEIGHT);
  preview.dataset.dragPlacement = "free";
  preview.querySelector("small").textContent = `${time ? `${formatTime(time)} · ` : ""}${templateDrag.template.durationMinutes} min`;
  preview.hidden = false;
}

function fitCalendarDropPreview({ left, top, width, height }, mode) {
  const preview = templateDrag.preview, viewport = calendarScrollElement().getBoundingClientRect();
  const layer = mode === "timeline" ? templateDrag.column?.querySelector(".calendar-work-layer") : null;
  const parent = layer || document.body;
  if (preview.parentElement !== parent) parent.append(preview);
  const layerRect = layer?.getBoundingClientRect();
  Object.assign(preview.style, {
    left: layer ? "0px" : `${left}px`, top: `${top - (layerRect?.top || 0)}px`, width: `${layerRect?.width || width}px`, height: `${height}px`,
    clipPath: layer ? "none" : `inset(${Math.max(0, viewport.top - top)}px ${Math.max(0, left + width - viewport.right)}px ${Math.max(0, top + height - viewport.bottom)}px ${Math.max(0, viewport.left - left)}px)`,
  });
  preview.dataset.dragPlacement = mode;
  preview.classList.toggle("is-short", height < CALENDAR_COMPACT_BLOCK_HEIGHT);
  preview.hidden = false;
}

function updateTemplatePreview(event) {
  if (!templateDrag) return null;
  if (templateDrag.owner !== `${store.mode}:${store.user?.id || "local"}`) { clearTemplateDrag(); return null; }
  templateDrag.pointer = { x: event.clientX, y: event.clientY };
  const placement = event.target.closest("#planner-calendar") && templateCalendarPlacement(event, templateDrag.template, templateDrag.source);
  clearTemplateTarget();
  if (!placement) { showFreeCalendarPreview(event.clientX, event.clientY); return null; }
  const { minutes, time } = placement;
  const preview = templateDrag.preview;
  preview.querySelector("small").textContent = `${formatTime(time)} · ${templateDrag.template.durationMinutes} min`;
  const monthDay = placement.source.closest(".month-day");
  if (monthDay) {
    const rect = monthDay.getBoundingClientRect(), top = rect.top + 34;
    monthDay.classList.add("calendar-drop-target"); templateDrag.target = monthDay;
    fitCalendarDropPreview({ left: rect.left + 5, top, width: Math.max(24, rect.width - 10), height: Math.max(24, Math.min(46, rect.bottom - top - 5)) }, "month");
    return placement;
  }
  const column = placement.column || [...els.calendar.querySelectorAll(".timeline-column")].find(item => item.dataset.columnDate === placement.date);
  if (!column) { showFreeCalendarPreview(event.clientX, event.clientY, time); return placement; }
  const rect = column.getBoundingClientRect(), hourHeight = rect.height / CALENDAR_HOURS;
  const top = rect.top + (minutes - CALENDAR_START_HOUR * 60) * hourHeight / 60;
  const height = Math.max(30, templateDrag.template.durationMinutes * hourHeight / 60);
  const viewport = calendarScrollElement().getBoundingClientRect();
  // Date/deadline headers keep their existing 09:00 default. If that time is
  // offscreen, show an honest labeled block by the pointer rather than a false slot.
  if (!placement.column && (top + height <= viewport.top || top >= viewport.bottom)) {
    showFreeCalendarPreview(event.clientX, event.clientY, time); return placement;
  }
  column.classList.add("calendar-drop-target"); templateDrag.column = column; templateDrag.target = column;
  fitCalendarDropPreview({ left: rect.left + 3, top, width: Math.max(32, rect.width - 6), height }, "timeline");
  if (placement.column) templateDrag.velocity = event.clientY < viewport.top + 52 ? -12 : event.clientY > viewport.bottom - 52 ? 12 : 0;
  return placement;
}

function scrollTemplatePreview() {
  if (!templateDrag) return;
  if (templateDrag.owner !== `${store.mode}:${store.user?.id || "local"}` || templateDrag.source?.isConnected === false) {
    const movingTask = !templateDrag.libraryId;
    clearTemplateDrag();
    if (movingTask) taskListDrag?.cancel();
    return;
  }
  if (templateDrag.velocity) {
    const previous = calendarScrollElement().scrollTop;
    calendarScrollElement().scrollTop += templateDrag.velocity;
    if (previous !== calendarScrollElement().scrollTop) {
      const { x, y } = templateDrag.pointer;
      const target = document.elementFromPoint(x, y);
      if (target) updateTemplatePreview({ target, clientX: x, clientY: y });
    }
  }
  if (templateDrag) templateDrag.raf = requestAnimationFrame(scrollTemplatePreview);
}

function beginCalendarDropPreview(template, event = null, source = null) {
  clearTemplateDrag();
  const preview = document.createElement("div");
  preview.className = "calendar-event-block calendar-drag-ghost template-drop-preview";
  preview.setAttribute("aria-hidden", "true"); preview.hidden = true;
  preview.innerHTML = `<strong>${safeText(template.title)}</strong><small></small>`;
  document.body.append(preview);
  // The browser's immutable source bitmap would otherwise be a second, larger
  // drag image. Keep a transparent bitmap attached for the whole native gesture.
  let nativeImage = null;
  if (typeof event?.dataTransfer?.setDragImage === "function") {
    nativeImage = document.createElement("canvas"); nativeImage.width = 1; nativeImage.height = 1;
    nativeImage.className = "calendar-native-drag-image"; nativeImage.setAttribute("aria-hidden", "true");
    document.body.append(nativeImage);
    try { event.dataTransfer.setDragImage(nativeImage, 0, 0); } catch { nativeImage.remove(); nativeImage = null; }
  }
  const dragSource = source || event?.target?.closest?.('[draggable="true"]') || event?.target || null;
  templateDrag = { template, preview, nativeImage, source: dragSource, owner: `${store.mode}:${store.user?.id || "local"}`,
    target: null, column: null, velocity: 0, pointer: null, raf: requestAnimationFrame(scrollTemplatePreview) };
  syncCalendarDropPreview(template);
  if (event) showFreeCalendarPreview(event.clientX, event.clientY);
}
document.addEventListener("dragstart", event => {
  const id = taskLibrary?.readTemplateDrop(event.dataTransfer);
  const template = id && taskLibrary.draftForTemplate(id);
  if (!template || event.defaultPrevented) return;
  beginCalendarDropPreview(template, event);
  templateDrag.libraryId = id;
});
document.addEventListener("dragend", clearTemplateDrag);
window.addEventListener("blur", clearTemplateDrag);
window.addEventListener("pagehide", clearTemplateDrag);

function updateNativeTemplateDrag(event) {
  if (![...(event.dataTransfer?.types || [])].includes(window.DuckPlanLibrary?.TEMPLATE_MIME)) return;
  if (!refreshCalendarDropItem()) return;
  const placement = updateTemplatePreview(event);
  if (event.target.closest("#planner-calendar, #all-task-list, #daily-task-panel") && !event.target.closest("#calendar-assignment-templates")) {
    event.preventDefault();
    event.dataTransfer.dropEffect = templateDrag && event.target.closest("#planner-calendar") && !placement ? "none" : "copy";
  }
}
document.addEventListener("dragenter", updateNativeTemplateDrag);
document.addEventListener("dragover", updateNativeTemplateDrag);
document.addEventListener("drag", event => {
  if (!templateDrag || (!event.clientX && !event.clientY)) return;
  if (!refreshCalendarDropItem()) return;
  const target = document.elementFromPoint(event.clientX, event.clientY);
  if (target) updateTemplatePreview({ target, clientX: event.clientX, clientY: event.clientY });
});
document.addEventListener("drop", (event) => {
  const templateId = taskLibrary?.readTemplateDrop(event.dataTransfer);
  if (!templateId) { clearTemplateDrag(); return; }
  if (!templateDrag || templateDrag.libraryId !== templateId || templateDrag.owner !== `${store.mode}:${store.user?.id || "local"}`) {
    event.preventDefault(); clearTemplateDrag(); return;
  }
  const calendar = event.target.closest("#planner-calendar");
  if (calendar) {
    event.preventDefault();
    const template = taskLibrary.draftForTemplate(taskLibrary.readTemplateDrop(event.dataTransfer));
    const placement = templateCalendarPlacement(event, template);
    if (placement) taskLibrary.handleTemplateDrop(event, placement);
    else if (template) showToast(template.durationMinutes > CALENDAR_HOURS * 60 ? "This template does not fit the visible day. Choose Schedule to set a work time." : "Drop onto a calendar day or time to schedule this template.");
  } else if (event.target.closest("#all-task-list, #daily-task-panel") && !event.target.closest("#calendar-assignment-templates")) {
    event.preventDefault();
    taskLibrary.addToTasks(taskLibrary.readTemplateDrop(event.dataTransfer));
  }
  clearTemplateDrag();
});
document.querySelectorAll("[data-calendar-view]").forEach((button) => button.addEventListener("click", () => changeCalendarView(button.dataset.calendarView)));
sidebarToggles.forEach((toggle) => toggle.addEventListener("click", event => { event.preventDefault(); const nextOpen = !document.body.classList.contains("sidebar-open"); setTaskPanel(false, false); setSidebar(nextOpen); }));
els.taskPanelToggle.addEventListener("click", (event) => setTaskPanel(!document.body.classList.contains("task-panel-open"), true, event.currentTarget));
els.phoneTaskSummary?.addEventListener("click", (event) => setTaskPanel(!document.body.classList.contains("task-panel-open"), true, event.currentTarget));
document.querySelectorAll("[data-close-task-panel]").forEach((button) => button.addEventListener("click", () => setTaskPanel(false)));
compactPlannerQuery.addEventListener("change", () => setTaskPanel(false, false));
phonePlannerQuery.addEventListener("change", () => {
  const wasOpen = document.body.classList.contains("task-panel-open");
  setTaskPanel(false, false);
  if (wasOpen && !phonePlannerQuery.matches) document.querySelector(calendarLibraryTabs?.selected === "templates" ? "#calendar-templates-tab" : "#plan-selected-date").focus({ preventScroll: true });
  renderDailyPlan();
  renderCalendar({ autoScroll: true });
  setupButtonMaterial();
});
document.addEventListener("keydown", (event) => {
  if (els.modal.open || document.querySelector("dialog[open]")) return;
  if (event.key === "Tab" && phonePlannerQuery.matches && document.body.classList.contains("task-panel-open")) {
    const controls = [...els.taskPanel.querySelectorAll("button,input,select,textarea,a[href],[tabindex='0']")]
      .filter((control) => !control.disabled && control.tabIndex >= 0 && !control.closest("[hidden], [inert]") && control.getClientRects().length);
    const first = controls[0];
    const last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  }
  if (event.key !== "Escape") return;
  if (templateDrag) { clearTemplateDrag(); return; }
  if (calendarDrag?.started) cancelCalendarDrag({ announce: true });
  else if (document.body.classList.contains("task-panel-open")) setTaskPanel(false);
  else if (deadlineDisclosure.isOpen) { event.preventDefault(); deadlineDisclosure.close(); }
  else if (document.body.dataset.view === "calendar" && expandedWorkStack) {
    const stack = workStackControl();
    if (stack) {
      toggleWorkStack(stack);
      stack.focus({ preventScroll: true });
      const scroller = calendarScrollElement(), top = scroller.getBoundingClientRect().top;
      const anchor = stack.getBoundingClientRect();
      if (anchor.top < top) scroller.scrollBy({ top: anchor.top - top, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    }
  } else if (sidebar.contains(document.activeElement) && document.body.classList.contains("sidebar-open")) {
    event.preventDefault();
    setSidebar(false);
  }
});
let observedWorkWidth = 0, workWidthTimer = null;
const workWidthObserver = window.ResizeObserver && new ResizeObserver(() => {
  const width = els.calendar.clientWidth;
  if (width === observedWorkWidth) return;
  observedWorkWidth = width;
  clearTimeout(workWidthTimer);
  // Let an animating sidebar or deadline tray finish changing the available
  // width before replacing work controls and restoring focus.
  workWidthTimer = setTimeout(refreshWorkLanesOnResize, 120);
});
workWidthObserver?.observe(els.calendar);
document.addEventListener("close", event => {
  if (event.target.matches?.("dialog")) refreshWorkLanesOnResize();
}, true);
window.addEventListener("resize", () => {
  if (!workWidthObserver) refreshWorkLanesOnResize();
  else if (expandedWorkStack && document.body.dataset.view === "calendar") {
    const stack = workStackControl();
    if (stack) sizeWorkStackDisclosure(stack);
  }
});
window.addEventListener("hashchange", () => {
  const route = location.hash.slice(1);
  if (route === "link-google" && document.body.dataset.view !== route) {
    setView(route);
    plannerReady.then(loadGoogleLink, loadGoogleLink);
  } else if (document.body.dataset.view === "link-google" && route !== "link-google" && (route === "" || els.views.some(view => view.id === `view-${route}`))) {
    setView(route);
  } else if (route === "planner-sidebar" && document.body.dataset.view !== "link-google") setSidebar(true);
});
document.querySelector("#calendar-previous").addEventListener("click", () => navigateCalendarPeriod(-1));
document.querySelector("#calendar-next").addEventListener("click", () => navigateCalendarPeriod(1));
document.querySelector("#calendar-today").addEventListener("click", () => selectDate(nowKey()));
const calendarSwipe = window.DuckCalendarSwipe?.create({
  roots: [els.calendar, els.phoneWeekStrip], getScroller: calendarScrollElement,
  enabled: () => window.matchMedia("(any-pointer: coarse)").matches && document.body.dataset.view === "calendar"
    && !document.querySelector("dialog[open]") && !document.body.classList.contains("task-panel-open") && !calendarDrag?.started && !templateDrag,
  getContext: () => `${store.mode}:${store.user?.id || "local"}:${calendarView}:${selectedDate}:${phonePlannerQuery.matches}`,
  ignoreTarget: target => Boolean(target.closest("input,select,textarea,a,[contenteditable],.calendar-deadline-disclosure,[data-due-pointer-drag]")
    || (!phonePlannerQuery.matches && target.closest("[data-calendar-drag-task]"))),
  navigate: navigateCalendarPeriod,
});
window.addEventListener("blur", () => calendarSwipe?.cancel());
window.addEventListener("pagehide", () => calendarSwipe?.cancel());
els.calendar.addEventListener("scroll", event => {
  if (event.target === calendarScrollElement() && !calendarProgrammaticScroll) calendarUserScrolled = true;
}, { passive: true, capture: true });
function prepareCalendarDrag(source, { clientX, clientY }, input) {
  if (!source || calendarDrag || templateDrag || calendarView === "month") return null;
  const task = tasks.find((item) => item.id === source.dataset.calendarDragTask);
  if (!task) return null;
  const sourceRect = source.getBoundingClientRect();
  calendarDrag = {
    owner: `${store.mode}:${store.user?.id || "local"}`,
    ...input,
    source,
    sourceRect,
    task,
    startX: clientX,
    startY: clientY,
    offsetY: clientY - sourceRect.top,
    lastPointer: { x: clientX, y: clientY },
    scrollVelocity: 0,
    started: false,
    drop: null,
    ghost: null,
    targetColumn: null,
    raf: 0,
  };
  return calendarDrag;
}

function finishCalendarDrag() {
  const { drop, task: dragged } = calendarDrag;
  const task = store.listItems().find(item => item.id === dragged.id && !item.completed);
  suppressCalendarEventClickUntil = performance.now() + 650;
  clearCalendarDrag();
  if (drop && task) moveCalendarTask(task, drop);
}

els.calendar.addEventListener("touchstart", (event) => {
  if (event.touches.length !== 1) {
    if (calendarDrag?.touchId !== undefined) cancelCalendarDrag();
    return;
  }
  const finger = event.touches[0];
  const source = event.target.closest("[data-calendar-drag-task]");
  const drag = prepareCalendarDrag(source, finger, { touchId: finger.identifier });
  if (!drag) return;
  drag.holdTimer = setTimeout(() => {
    if (calendarDrag !== drag || !currentCalendarDrag()) return;
    calendarSwipe?.cancel();
    startCalendarDragPreview();
    updateCalendarDragPosition(drag.startX, drag.startY);
    drag.drop = null;
    drag.scrollVelocity = 0;
    calendarRelationships.refresh();
  }, 320);
}, { passive: true });

els.calendar.addEventListener("touchmove", (event) => {
  if (calendarDrag?.touchId === undefined || !currentCalendarDrag()) return;
  const finger = event.touches[0];
  if (event.touches.length !== 1 || finger.identifier !== calendarDrag.touchId || !event.cancelable) {
    cancelCalendarDrag();
    return;
  }
  if (!calendarDrag.started) {
    if (Math.hypot(finger.clientX - calendarDrag.startX, finger.clientY - calendarDrag.startY) >= 8) cancelCalendarDrag();
    return;
  }
  event.preventDefault();
  updateCalendarDragPosition(finger.clientX, finger.clientY);
}, { passive: false, capture: true });

els.calendar.addEventListener("touchend", (event) => {
  const drag = calendarDrag;
  if (drag?.touchId === undefined || !currentCalendarDrag()) return;
  const finger = [...event.changedTouches].find(touch => touch.identifier === drag.touchId);
  if (!finger) return;
  if (!drag.started) { cancelCalendarDrag(); return; }
  if (event.cancelable) event.preventDefault();
  if (finger.clientX !== drag.lastPointer.x || finger.clientY !== drag.lastPointer.y) {
    updateCalendarDragPosition(finger.clientX, finger.clientY);
  }
  finishCalendarDrag();
}, { passive: false });

els.calendar.addEventListener("touchcancel", () => {
  if (calendarDrag?.touchId !== undefined) cancelCalendarDrag();
});
els.calendar.addEventListener("contextmenu", (event) => {
  if (calendarDrag?.touchId !== undefined) event.preventDefault();
});
window.addEventListener("blur", () => cancelCalendarDrag());
window.addEventListener("pagehide", () => cancelCalendarDrag());

els.calendar.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || event.isPrimary === false || event.pointerType === "touch") return;
  const source = event.target.closest("[data-calendar-drag-task]");
  if (prepareCalendarDrag(source, event, { pointerId: event.pointerId })) source.setPointerCapture?.(event.pointerId);
});
els.calendar.addEventListener("pointermove", (event) => {
  if (!calendarDrag || event.pointerId !== calendarDrag.pointerId) return;
  if (!currentCalendarDrag()) return;
  const distance = Math.hypot(event.clientX - calendarDrag.startX, event.clientY - calendarDrag.startY);
  if (!calendarDrag.started && distance < 5) return;
  event.preventDefault();
  if (!calendarDrag.started) { startCalendarDragPreview(); calendarRelationships.refresh(); }
  updateCalendarDragPosition(event.clientX, event.clientY);
});
els.calendar.addEventListener("pointerup", (event) => {
  if (!calendarDrag || event.pointerId !== calendarDrag.pointerId) return;
  if (!currentCalendarDrag()) return;
  if (!calendarDrag.started) { calendarDrag = null; return; }
  event.preventDefault();
  finishCalendarDrag();
});
els.calendar.addEventListener("pointercancel", (event) => {
  if (calendarDrag && event.pointerId === calendarDrag.pointerId) cancelCalendarDrag();
});
els.calendar.addEventListener("keydown", (event) => {
  const scheduledEvent = event.target.closest("[data-calendar-drag-task]");
  if (scheduledEvent && event.altKey && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) {
    const task = tasks.find((item) => item.id === scheduledEvent.dataset.calendarDragTask);
    const parts = task && Model.scheduledParts(task);
    if (!task || !parts) return;
    event.preventDefault();
    const duration = Number(task.durationMinutes || 45);
    const minimum = CALENDAR_START_HOUR * 60;
    const maximum = CALENDAR_END_HOUR * 60 - duration;
    let date = parts.date;
    let minutes = parts.minutes;
    if (event.key === "ArrowUp") minutes -= 15;
    if (event.key === "ArrowDown") minutes += 15;
    if (event.key === "ArrowLeft") date = Model.addDays(date, -1);
    if (event.key === "ArrowRight") date = Model.addDays(date, 1);
    minutes = Math.max(minimum, Math.min(maximum, minutes));
    moveCalendarTask(task, { date, minutes, time: Model.timeFromMinutes(minutes) }, { focus: true });
    return;
  }
  const slot = event.target.closest(".calendar-slot");
  if (!slot || !["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) return;
  event.preventDefault();
  const dates = phonePlannerQuery.matches && calendarView === "week" ? [selectedDate] : Model.datesForView(calendarView, selectedDate);
  const next = PlannerUI.nextSlot({ date: slot.dataset.slotDate, time: slot.dataset.slotTime }, event.key, dates);
  const target = els.calendar.querySelector(`[data-slot-date="${next.date}"][data-slot-time="${next.time}"]`);
  if (!target) return;
  slot.tabIndex = -1;
  target.tabIndex = 0;
  calendarFocusSlot = next;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: "nearest", inline: "nearest" });
});
document.querySelector("#plan-selected-date").addEventListener("click", event => openModal({ source: event.currentTarget, quick: true }));
document.querySelector("#task-quick-full").addEventListener("click", () => {
  if (!els.modal.hasAttribute("data-quick-entry") || modalClosing || els.saveTask.disabled) return;
  const { title, quickDescription } = els.form.elements;
  openModal({ expandQuick: true, draft: { id: pendingTaskDraft.id, title: title.value, notes: quickDescription.value, classId: null } });
});
document.querySelector("#phone-add-task")?.addEventListener("click", event => openModal({ source: event.currentTarget }));
document.querySelector("#open-task-modal").addEventListener("click", event => openPrimaryAction(event.currentTarget));
document.querySelector("#close-task-modal").addEventListener("click", closeModal);
document.querySelector("#cancel-task").addEventListener("click", closeModal);
els.modal.addEventListener("click", event => {
  if (event.target !== els.modal) return;
  const box=els.modal.getBoundingClientRect();
  if(event.clientX<box.left || event.clientX>box.right || event.clientY<box.top || event.clientY>box.bottom)closeModal();
});
els.search.addEventListener("input", () => { window.DuckTaskCompletion?.cancel(); searchTerm = els.search.value.trim().toLowerCase(); if (searchTerm) setView("tasks"); renderAllTasks(); });
els.form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (els.saveTask.disabled) return;
  if (els.modal.hasAttribute("data-tutorial-editor")) {
    if (tutorialTaskEditor?.save(els.form.elements)) closeModal();
    return;
  }
  const hydrationEditorVersion = taskAlertEditorVersion, hydrationOwnerVersion = plannerOwnerVersion;
  const currentHydration = () => hydrationEditorVersion === taskAlertEditorVersion && hydrationOwnerVersion === plannerOwnerVersion && els.modal.open && !modalClosing;
  els.saveTask.disabled = true;
  if (els.modal.hasAttribute("data-quick-entry")) {
    try {
      await store.upsertItem({ id: pendingTaskDraft.id, title: els.form.elements.title.value.trim(),
        notes: els.form.elements.quickDescription.value, classId: null, priority: "Medium",
        dueDate: "", dueTime: "", scheduledStart: null, durationMinutes: 60, workAlerts: newTaskWorkAlerts() });
      if (!currentHydration()) return;
      closeModal();
      showToast("Task added.");
    } catch (error) {
      if (!currentHydration()) return;
      const message = document.querySelector("#task-form-error");
      message.textContent = error.message || "Couldn't save this task. Please try again.";
      message.hidden = false;
    } finally {
      if (currentHydration()) els.saveTask.disabled = false;
    }
    return;
  }
  await taskAlertHydration;
  if (!currentHydration()) return;
  els.saveTask.disabled = false;
  if (taskAlertHydrationError) {
    document.querySelector("#task-alarm-save-error").textContent = "Couldn't load your saved alert settings. Close this editor and try again.";
    return;
  }
  const form = new FormData(els.form); const title = form.get("title").trim(); if (!title) return;
  const wasEditing = Boolean(editingTaskId);
  let workRange;
  try {
    workRange = workTimeEditor.read();
    const repeat = workRepeatEditor.read();
    if (store.supportsWorkRepeat !== false) workRange.workRepeat = repeat;
  }
  catch (error) {
    if (error.control?.name !== "scheduledDate" || !window.DuckTaskTimingPanel?.openForMissingField("scheduledDate")) {
      window.DuckExpansionMotion.setExpanded(document.querySelector("#task-schedule-options"), true);
    }
    if (workRepeatEditor.revealError?.(error)) return;
    const message = document.querySelector("#task-form-error"); message.hidden = false; message.textContent = error.message;
    const target = window.DuckTaskDatePicker?.triggerFor(error.control?.name || error.field) || error.control || (error.field ? els.form.querySelector(`[data-time-field="${error.field}"]`) || els.form.elements[error.field]
      : els.form.querySelector('[data-repeat-field="workRepeatPreset"]:not([hidden])') || els.form.elements.workRepeatPreset);
    target?.focus();
    return;
  }
  const existing = editingTaskId ? tasks.find((task) => task.id === editingTaskId) : null;
  const next = { ...pendingTaskDraft, ...existing, ...workRange, title, classId: form.get("classId") || null, priority: form.get("priority"), dueDate: form.get("dueDate"), dueTime: form.get("dueDate") ? form.get("dueTime") : "", scheduledEnd: null, notes: String(form.get("notes") || ""), importance: form.get("importance") || null, urgency: form.get("urgency") || "auto", schemaVersion: 2 };
  const reminderChoice = form.get("reminderChoice");
  next.reminderChoice = taskReminderChoices.includes(reminderChoice) ? reminderChoice : "default";
  const loggedMinutes = form.get("actualMinutes");
  next.actualMinutes = loggedMinutes === "" ? null : Number(loggedMinutes);
  try {
    for (const channel of ["alarm", "notification"]) {
      for (const entry of additionalAlertDraft[channel]) {
        if (Number.isInteger(entry.minutesBefore) || window.DuckWorkAlerts.validWallTime(entry.at)) continue;
        const error = new Error(`Choose when each additional ${channel} should go off.`);
        error.field = `${channel}At:${entry.id}`;
        throw error;
      }
    }
    next.workAlerts = window.DuckWorkAlerts.normalize({ ...taskAlertPreferences, extras: additionalAlertDraft });
    validateEditedTaskAlerts(next);
  } catch (error) {
    document.querySelector("#task-alarm-save-error").textContent = error.message;
    window.DuckExpansionMotion.setExpanded(document.querySelector("#task-alarm-options"), true);
    const field = document.getElementById(error.field) || els.form.elements[error.field];
    field?.setAttribute("aria-invalid", "true");
    const picker = field && window.DuckAlertTimePicker;
    picker?.sync(field);
    (picker?.triggerFor(field) || field)?.focus();
    return;
  }
  els.saveTask.disabled=true;
  const saveOwnerVersion = plannerOwnerVersion, saveEditorVersion = taskAlertEditorVersion;
  const currentSave = () => saveOwnerVersion === plannerOwnerVersion && saveEditorVersion === taskAlertEditorVersion && els.modal.open && !modalClosing;
  let taskWasSaved = false;
  try {
    const saved=await saveTaskWithAlerts(next);
    if (!currentSave()) return;
    taskWasSaved = true;
    editingTaskId=saved.id;
    closeModal();
    showToast(wasEditing ? "Task and alert settings updated." : "Task and alert settings saved.");
  } catch(error) {
    if (!currentSave()) return;
    if (error.savedTask) { editingTaskId = error.savedTask.id; pendingTaskDraft = null; }
    if (taskWasSaved || error.savedTask || error.taskSaved) document.querySelector('#task-alarm-save-error').textContent = error.message;
    else {
      const message = document.querySelector("#task-form-error");
      message.hidden = false; message.textContent = error.message || "Couldn't save this task. Please try again.";
    }
  } finally { if (currentSave()) els.saveTask.disabled=false; }
});
els.deleteTask.addEventListener("click", () => {
  if (!editingTaskId) return;
  const deletedTask = tasks.find((task) => task.id === editingTaskId);
  if (!deletedTask) return;
  closeModal();
  store.deleteItem(deletedTask.id).then(() => showToast("Task deleted."), reportError);
});
document.querySelector("#notification-button").addEventListener("click", () => {
  setView("settings");
  refreshReminders();
  document.querySelector("#reminders-heading").focus();
});
notificationPermissionButton.addEventListener("click", async () => {
  const state = notificationCapability();
  if (state === "granted") {
    const icon = new URL("./assets/duckplan-sigma-icon-v11-transparent-512.png", location.href).href;
    const result = await displayBrowserNotification(BrowserNotifications.testNotification({ icon }));
    showToast(result.status === "submitted"
      ? "Test submitted to your browser; device display is not confirmed."
      : "The browser could not submit the test. In-app reminders still work.");
    return;
  }
  if (state !== "default") return;
  notificationPermissionButton.disabled = true;
  try {
    await window.Notification.requestPermission();
  } catch {
    showToast("The browser could not open notification permission settings.");
  } finally {
    const nextState = updateNotificationPermission();
    if (nextState !== "default") {
      showToast(nextState === "granted"
        ? "Device notifications enabled."
        : "Device notifications were not enabled. In-app reminders will still work.");
    }
  }
});
reminderToggle.addEventListener("change", () => {
  reminderSettings.enabled = reminderToggle.checked;
  saveReminderSettings();
  refreshReminders({ announce: true });
});
reminderLead.addEventListener("change", () => {
  reminderSettings.lead = Number(reminderLead.value);
  saveReminderSettings();
  refreshReminders({ announce: true });
});
googleLinkForm.addEventListener("submit", event => {
  event.preventDefault();
  const challenge = googleLinkChallenge;
  if (!challenge) return;
  const button = event.submitter || googleLinkForm.querySelector('[type="submit"]');
  runGoogleLinkAction(button, async current => {
    const next = await store.confirmGoogleLink(googleLinkForm.elements.password.value, challenge.confirmationId);
    if (!current()) return;
    const destination = new URL(next || "/", location.href);
    const route = destination.origin === location.origin && destination.hash !== "#link-google" ? destination.hash.slice(1) : "calendar";
    navigateView(route, false, button);
    showToast("Google linked. You’re signed in.");
  });
});
googleLinkForm.elements.password.addEventListener("input", event => event.target.removeAttribute("aria-invalid"));
document.querySelector("#google-link-recover").addEventListener("click", event => returnFromGoogleLink(event.currentTarget, "recover"));
googleLinkBack.addEventListener("click", event => returnFromGoogleLink(event.currentTarget, "sign-in"));

els.accountSettings.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.target;
  const submitter = event.submitter || form.querySelector('button[type="submit"]');
  if (!submitter || submitter.disabled) return;
  const data = new FormData(form);
  const value = (name) => String(data.get(name) || "");
  if (form.id === "sign-in-form" || form.id === "sign-up-form") {
    const email = value("email").trim();
    if (form.id === "sign-up-form") runAction(submitter, async () => { accountMode = null; showRecoveryCode(await store.signUp(email, value("password"))); showToast("Account created. Save your recovery code."); });
    else runAction(submitter, async () => { accountMode = null; await store.signIn(email, value("password")); showToast(`Signed in as ${email}.`); });
  }
  if (form.id === "recover-form") runAction(submitter, async () => { accountMode = null; showRecoveryCode(await store.recoverAccount(value("email").trim(), value("recoveryCode"), value("newPassword"))); showToast("Password reset. Save your new recovery code."); });
  const ownerVersion = plannerOwnerVersion;
  if (form.id === "password-form") runAction(submitter, async () => {
    const code = await store.changePassword(value("currentPassword"), value("newPassword"));
    if (ownerVersion !== plannerOwnerVersion) return;
    setAccountMode(null, { focus: false }); showRecoveryCode(code); showToast("Password saved.");
  });
  if (form.id === "recovery-code-form") runAction(submitter, async () => {
    const code = await store.newRecoveryCode(value("password"));
    if (ownerVersion !== plannerOwnerVersion) return;
    showRecoveryCode(code); showToast("New recovery code created.");
  });
});
els.accountSettings.addEventListener("click", (event) => {
  const button = event.target.closest("button"); if (!button) return;
  if (button.id === "google-sign-in") runAction(button, () => store.signInWithGoogle());
  if (button.id === "github-sign-in") runAction(button, () => store.signInWithGitHub());
  if (button.id === "connect-google") runAction(button, () => store.connectGoogle());
  if (button.id === "connect-github") runAction(button, () => store.connectGitHub());
  if (button.dataset.accountMode) setAccountMode(button.dataset.accountMode);
  if (button.id === "show-recover") setAccountMode("recover");
  if (button.id === "show-sign-in") setAccountMode("sign-in");
  if (button.id === "show-change-password") setAccountMode("change-password");
  if (button.id === "show-recovery-code") setAccountMode("recovery-code");
  if (button.id === "open-account-deletion") openAccountDeletion(button);
  if (button.hasAttribute("data-account-cancel")) { setAccountMode(null, { focus: false }); els.accountSettings.querySelector("#show-change-password")?.focus(); }
  if (button.id === "copy-recovery") runAction(button, async () => { await navigator.clipboard.writeText(shownRecoveryCode); showToast("Recovery code copied."); });
  if (button.id === "dismiss-recovery") { shownRecoveryCode = null; renderAccount(); }
  if (button.id === "sign-out") runAction(button, async () => {
    let notificationsDetached = true;
    try { await workAlerts.detach(); }
    catch (error) { notificationsDetached = false; console.warn("Alert cleanup during sign-out failed", error); }
    let result;
    try { result = await store.signOut(); }
    catch (error) { throw new Error("DuckPlan couldn’t sign you out. Try again.", { cause: error }); }
    shownRecoveryCode = null;
    accountMode = "sign-in";
    if (result?.sessionRevoked === false) {
      showToast("Signed out in this browser. DuckPlan’s database limit prevented it from closing the server session.", { duration: 7000 });
    } else if (!notificationsDetached) {
      showToast("Signed out. Notification cleanup couldn’t be confirmed.", { duration: 6000 });
    } else {
      showToast("Signed out. Showing local tasks.");
    }
  }, { inlineError: true });
  if (button.id === "dismiss-import") { store.dismissLocalImport(); refreshAccountState(); }
  if (button.id === "import-local") runAction(button, async () => { await store.importLocalTasks(); showToast("Local planner data imported."); await refreshAccountState(); });
});
function calendarLinkCount(count, noun) { return `${count} ${noun}${count === 1 ? "" : "s"}`; }
els.axisSettings.addEventListener("input", event => {
  if (event.target.closest("#axis-form")) document.querySelector("#calendar-link-preview").hidden = true;
});
els.axisSettings.addEventListener("submit", (event) => {
  if (event.target.id !== "axis-form") return;
  event.preventDefault();
  const submitter = event.submitter || event.target.querySelector('button[type="submit"]');
  if (!submitter || submitter.disabled) return;
  const input = event.target.elements.icalUrl;
  let link;
  const entered = input.value.trim();
  input.removeAttribute("aria-invalid");
  const feedType = event.target.elements.feedType.value;
  try { link = feedType === "external" ? input.value.trim() : window.DuckAxisIcal.normalizeFeedUrl(input.value); }
  catch (error) {
    const feedback = els.axisSettings.querySelector("[data-connection-feedback]");
    feedback.textContent = error.message; feedback.hidden = false;
    input.setAttribute("aria-invalid", "true");
    showToast(error.message); input.focus(); return;
  }
  const preview = event.target.querySelector("#calendar-link-preview");
  preview.hidden = true;
  runAction(submitter, async () => {
    const timeZone = ReminderDomain.browserTimeZone();
    if (submitter.value === "preview") {
      const counts = await store.previewCalendarLink({ icalUrl: link, timeZone, feedType });
      if (!preview.isConnected || input.value.trim() !== entered || event.target.elements.feedType.value !== feedType) return;
      const labels = [];
      if (counts.assignments !== undefined) labels.push(calendarLinkCount(counts.assignments, "assignment"));
      if (counts.events !== undefined) labels.push(calendarLinkCount(counts.events, feedType === "external" ? "event" : feedType === "breaks" ? "break" : "class meeting"));
      if (counts.breaks !== undefined) labels.push(calendarLinkCount(counts.breaks, "break"));
      preview.textContent = labels.join(" · ");
      preview.hidden = false;
      return;
    }
    if (feedType === "external" || feedType === "breaks") {
      await updateCalendarSubscriptions("POST", { mode: "connect", icalUrl: link, feedType, timeZone });
      showToast("Calendar linked.");
    } else if (feedType === "schedule") {
      await changeSchoolSchedule("POST", { mode: "connect", icalUrl: link, timeZone, feedType }, submitter);
    } else {
      const result = await store.connectAxis(link, { feedType, timeZone });
      await refreshAccountState();
      if (feedType === "overall") await refreshSchoolSchedule({ force: true });
      showToast(`Calendar linked. ${result.added} assignments added.`);
    }
    const currentInput = els.axisSettings.querySelector('input[name="icalUrl"]');
    if (currentInput) { currentInput.value = ""; currentInput.focus({ preventScroll: true }); }
  }, { inlineError: true });
});
els.axisSettings.addEventListener("click", (event) => {
  const button = event.target.closest("button"); if (!button) return;
  if (button.id === "connect-axis") { setAccountMode("sign-in"); els.accountSettings.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }); }
  const feedId = button.dataset.syncCalendarFeed || button.dataset.removeCalendarFeed;
  if (feedId) {
    const remove = Boolean(button.dataset.removeCalendarFeed);
    runAction(button, async () => {
      await updateCalendarSubscriptions(remove ? "DELETE" : "POST", { mode: "sync", id: feedId });
      if (!button.isConnected) els.axisSettings.querySelector('input[name="icalUrl"]')?.focus({ preventScroll: true });
    }, { inlineError: true });
  }
  if (button.id === "axis-sync-now") runAction(button, syncAxisNow);
  if (button.id === "axis-disconnect") runAction(button, async () => { await store.disconnectAxis(); showToast("Axis disconnected. Imported assignments remain."); await refreshAccountState(); });
});
els.axisScheduleSettings.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.id === "axis-schedule-sync") runAction(button, () => changeSchoolSchedule("POST", { mode: "sync" }, button), { inlineError: true });
  if (button.id === "axis-schedule-disconnect") runAction(button, () => changeSchoolSchedule("DELETE", undefined, button), { inlineError: true });
  if (button.id === "axis-schedule-retry") runAction(button, () => refreshSchoolSchedule({ force: true }), { inlineError: true });
});
document.querySelector("#calendar-axis-link").addEventListener("click", event => {
  navigateView("settings", false, event.currentTarget, els.axisSettings);
});
els.syncInfo.addEventListener("click", () => {
  if (store.mode === "cloud" && axisStatus.connected) runAction(els.syncInfo, syncAxisNow);
  else { setView("settings"); showToast(store.mode === "cloud" ? "Paste your Axis feed link to connect." : "Sign in to connect Axis."); }
});
els.resetDemo.addEventListener("click", () => { store.resetLocalDemo().then(() => { selectedDate = nowKey(); showToast("Demo tasks reset."); }, reportError); });

function refreshDateBoundary() {
  const nextToday = nowKey();
  if (nextToday === observedToday) return;
  if (selectedDate === observedToday) selectedDate = nextToday;
  observedToday = nextToday; renderAll({ autoScrollCalendar: true });
}
function refreshPlannerClock() {
  refreshDateBoundary();
  refreshReminders({ announce: true });
  if (!document.hidden) { refreshSchoolSchedule(); refreshCalendarSubscriptions(); }
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshPlannerClock(); });
window.addEventListener("focus", () => { updateNotificationPermission(); refreshPlannerClock(); });
window.addEventListener("duckplan:work-alert-capability", () => {
  if (workAlertContextReady) workAlerts.reconcile({ refresh: true }).catch(reportError);
});
setInterval(refreshPlannerClock, 60000);

const requestedView = location.hash.replace("#", "");
renderAll({ autoScrollCalendar: true });
renderAccount();
renderAxis();
renderSchoolSchedule();
setView(requestedView);
setSidebar(!phonePlannerQuery.matches, false);
window.DuckOcsLink?.create({ root: document.querySelector("#ocs-link-settings"), store, setupButtons: setupButtonMaterial });
setTaskPanel(false, false);

refreshReminders({ announce: true });
updateNotificationPermission();


store.subscribe(({ reason }) => {
  if (reason === "context") taskPages.clear();
  if (reason === "context") window.DuckExpansionMotion?.settleWithin();
  if (["context", "error"].includes(reason)) window.DuckTaskCompletion?.cancel({ flush: false });
  if (reason === "context") { taskListDrag?.cancel(); cancelCalendarDrag(); clearTemplateDrag(); hideToast(); taskLibrary?.closeStudy({ immediate: true, restoreFocus: false }); calendarTaskPreview.close({ immediate: true, restoreFocus: false }); deadlineDisclosure.close({ immediate: true, restoreFocus: false }); expandedDeadlineDates.clear(); expandedWorkStack = ""; }
  const owner = store.user?.id || "local";
  if (owner !== renderedPlannerOwner) {
    deadlineDisclosure.close({ immediate: true, restoreFocus: false });
    relationshipNavigation += 1; relationshipOverview = null; selectedTaskId = null;
    expandedWorkStack = "";
    if (calendarView === "overview") calendarView = "month";
    calendarTaskPreview.close({ immediate: true, restoreFocus: false }); expandedDeadlineDates.clear();
    viewTransitions.cancel();
    activeClassId = null;
    if (document.body.dataset.view === "class-detail") setView("classes");
    renderedPlannerOwner = owner;
    nativeAccountSyncState = null; nativeSyncStatusRequest += 1;
    taskListDrag?.cancel();
    clearTemplateDrag();
    plannerOwnerVersion += 1;
    window.dispatchEvent(new Event("duckplan:planner-owner-change"));
    accountStateVersion += 1;
    shownRecoveryCode = null;
    accountMode = store.user ? null : "sign-in";
    axisStatus = { connected: false, lastSyncedAt: null, lastError: null };
    schoolScheduleRequest += 1;
    schoolScheduleNextCheck = 0;
    schoolScheduleBusy = false;
    schoolScheduleStatus = null;
    schoolScheduleEvents = [];
    calendarSubscriptions = [];
    els.axisSettings.querySelector("#axis-form")?.reset();
    calendarSubscriptionRequest += 1;
    calendarSubscriptionCheckAt = 0;
    refreshCalendarSubscriptions();
    localImportCount = 0;
    if (classEditor) { DuckPopupMotion.cancel(classEditor); classEditor.close(); classEditor.remove(); classEditor = null; }
    if (els.modal.open) els.modal.close();
    els.form.reset();
    editingTaskId = null; pendingTaskDraft = null;
    renderAccount();
    renderAxis();
    renderSchoolSchedule();
  }
  if (reason === "bulk-completed" && window.DuckTaskCompletion?.forBulkCompletion) window.DuckTaskCompletion.forBulkCompletion(() => renderAll());
  else renderAll();
  if (["load", "auth"].includes(reason)) workAlertContextReady = true;
  if (workAlertContextReady && ["load", "auth", "remote", "persisted", "bulk-completed", "context"].includes(reason)) workAlerts.reconcile({ refresh: ["load", "auth"].includes(reason) }).catch(reportError);
  if (reason === "load" || reason === "auth") { refreshAccountState(); refreshSchoolSchedule(); }
  if (["load", "auth", "context"].includes(reason)) readNativeAccountSyncStatus();
});
const plannerReady = store.init();
window.DuckCalendarTutorialApp = {
  captureCalendar() {
    const scroll = calendarScrollElement();
    return { date: selectedDate, view: calendarView, task: selectedTaskId, relation: relationshipOverview, stack: expandedWorkStack,
      slot: { ...calendarFocusSlot }, scrolled: calendarUserScrolled, top: scroll.scrollTop, left: scroll.scrollLeft,
      libraryTab: calendarLibraryTabs?.selected, taskPanelTop: els.taskPanel.scrollTop, owner: plannerOwnerVersion };
  },
  showPractice(records, placement = {}) {
    tutorialPracticeTasks = Array.isArray(records) ? records : records ? [records] : [];
    const { date = tutorialPracticeTasks[0]?.dueDate, time } = typeof placement === "string" ? { time: placement } : placement;
    if (date) {
      calendarZoom?.cancel();
      if (!["day", "week"].includes(calendarView)) calendarView = "day";
      selectedDate = date;
      relationshipNavigation += 1;
      relationshipOverview = null;
      selectedTaskId = null;
      expandedWorkStack = "";
      calendarFocusSlot = { date, time: time || calendarFocusSlot.time };
    }
    renderDailyPlan();
    renderCalendar();
    setupButtonMaterial(els.calendarPanel);
  },
  restoreCalendar(snapshot) {
    if (tutorialPracticeTasks.length) calendarTaskPreview.close({ immediate: true, restoreFocus: false });
    tutorialPracticeTasks = [];
    if (!snapshot) { renderDailyPlan(); renderCalendar(); return; }
    calendarZoom?.cancel();
    selectedDate = snapshot.date;
    calendarView = snapshot.view;
    selectedTaskId = snapshot.owner === plannerOwnerVersion ? snapshot.task : null;
    relationshipOverview = snapshot.owner === plannerOwnerVersion ? snapshot.relation : null;
    expandedWorkStack = snapshot.owner === plannerOwnerVersion ? snapshot.stack : "";
    if (calendarView === "overview" && !relationshipOverview) calendarView = "month";
    calendarFocusSlot = snapshot.slot;
    calendarUserScrolled = snapshot.scrolled;
    renderDailyPlan();
    renderCalendar();
    const scroll = calendarScrollElement();
    scroll.scrollTop = snapshot.top;
    scroll.scrollLeft = snapshot.left;
    if (snapshot.owner === plannerOwnerVersion) {
      calendarLibraryTabs?.select(snapshot.libraryTab);
      els.taskPanel.scrollTop = snapshot.taskPanelTop;
    }
    setupButtonMaterial(els.calendarPanel);
  },
  openPracticeEditor(source, draft, save, { quick = false, openingAnchor, addDueDate = false, reschedule = false, workDate } = {}) {
    if (document.querySelector("dialog[open]")) return false;
    openModal({ source, draft, quick, openingAnchor, fromPreview: Boolean(openingAnchor || addDueDate || reschedule),
      addDueDate, reschedule, workDate, tutorial: { save } });
    return true;
  },
  dismissPracticeEditor() { if (tutorialTaskEditor && els.modal.open) closeModal(); },
  openPracticeDetails(source, id = source?.dataset.selectTask || source?.dataset.calendarPreviewTask || source?.dataset.editTask || tutorialPracticeTasks[0]?.id) {
    if (practiceTaskForId(id)) calendarTaskPreview.open(id, source);
  },
  closePracticeDetails({ immediate = false, restoreFocus = false } = {}) {
    if (document.querySelector("dialog[open][data-tutorial-practice-preview]")) calendarTaskPreview.close({ immediate, restoreFocus });
  },
  closeTasks() { setTaskPanel(false, false); },
  selectPracticeWork(source, id = source?.dataset.selectTask || tutorialPracticeTasks[0]?.id) {
    if (!practiceTaskForId(id)) return;
    if (selectedTaskId !== id) selectTask(id);
    calendarRelationships.select(source);
  },
  startExplore(task) {
    const draft = task ? { ...task } : { title: "Review chapter notes", priority: "Medium", durationMinutes: 30 };
    explorePracticeTask = { ...draft, id: `tutorial-explore-${crypto.randomUUID()}`, completed: false };
    renderExploreTask();
    return explorePracticeTask.id;
  },
  endExplore({ immediate = false } = {}) {
    const details = document.querySelector("dialog[open][data-tutorial-practice-id]");
    if (details && details.dataset.tutorialPracticeId === explorePracticeTask?.id) {
      calendarTaskPreview.close({ immediate, restoreFocus: false });
    }
    explorePracticeTask = null;
    renderExploreTask();
    personalGoals?.endHabitPractice({ immediate });
  },
  currentView() { return document.body.dataset.view; },
  goToView(view, source) { navigateView(view, false, source); },
  beginHabitPractice() { personalGoals?.beginHabitPractice(); },
  havePracticeHabit() { return personalGoals?.havePracticeHabit(); },
};
if (requestedView === "link-google") plannerReady.then(loadGoogleLink, loadGoogleLink);
plannerReady.then(async () => {
  const sampleCount = await window.DuckCompletionDemo?.seed({ demo: completionDemo, store, model: Model, alerts: window.DuckWorkAlerts });
  if (completionDemo?.enabled) {
    const sampleSchedule = window.DuckCompletionDemo.classColorSchedule(completionDemo);
    if (sampleSchedule) {
      schoolScheduleEvents = sampleSchedule.events;
      calendarView = "day";
    }
    selectDate(sampleSchedule?.date || nowKey());
    if (completionDemo.mode === "completion" && document.body.dataset.view === "calendar") setTaskPanel(true, false);
    if (sampleCount) showToast(`${sampleCount} sample tasks added.`);
  }
  workAlertContextReady = true;
  workAlerts.reconcile({ refresh: true }).catch(reportError);
  const alarmTarget=new URL(location.href).searchParams.get('alarmTask');
  if(alarmTarget) { openNotificationTarget(alarmTarget,'home'); const url=new URL(location.href); url.searchParams.delete('alarmTask'); history.replaceState(null,'',url); }
  const problem = store.takeAuthError();
  if (problem) showToast(problem, { duration: 6000 });
}).catch(reportError);
