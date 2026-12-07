const test = require("node:test");
const assert = require("node:assert/strict");
const Library = require("../landing/planner-library.js");

const template = Object.freeze({ id: "template-1", title: "Weekly reading", classId: "class-1", durationMinutes: 35, priority: "High", notes: "Read chapters 1–2", reminderChoice: "60" });

test("OCS resources remain available without classes and stay separate from editable class links", () => {
  const listeners = new Map();
  const target = { innerHTML: "", contains: () => false, querySelector: () => null };
  const document = {
    querySelector: selector => selector === "#class-library" ? target : null,
    addEventListener: (name, listener) => listeners.set(name, listener),
    removeEventListener: name => listeners.delete(name),
  };
  let classes = [];
  const store = {
    mode: "local",
    listClasses: () => classes,
    listItems: () => [],
    listTemplates: () => [],
    listResources: ({ classId } = {}) => classId === "class-1"
      ? [{ id: "saved-link", title: "Saved class handout", url: "https://example.com/handout" }]
      : [],
  };
  const library = Library.create({ store, document });
  const selectResources = () => listeners.get("click")({ target: { closest: () => ({ dataset: { libraryTab: "resources" } }) } });
  assert.doesNotMatch(target.innerHTML, /OCS Learning Site/);
  selectResources();
  assert.match(target.innerHTML, /OCS Learning Site/);
  assert.match(target.innerHTML, /href="https:\/\/ocs-learning-site\.ocs-learning\.workers\.dev\/bc-calculus" target="_blank" rel="noopener noreferrer"/);
  assert.doesNotMatch(target.innerHTML, /data-library-action="(?:new|edit|delete)-resource"/);
  classes = [{ id: "class-1", name: "Math" }];
  library.render();
  assert.match(target.innerHTML, /OCS Learning Site[\s\S]*Class resources[\s\S]*Saved class handout/);
  assert.equal([...target.innerHTML.matchAll(/data-library-action="edit-resource"/g)].length, 1);
  library.destroy();
});

test("each template use creates an independent unscheduled assignment without changing the template", () => {
  let sequence = 0;
  const makeId = () => `new-task-${++sequence}`;
  const first = Library.instantiateTemplate(template, { makeId });
  const second = Library.instantiateTemplate(template, { makeId });
  assert.notEqual(first.id, second.id);
  assert.equal(first.id, "new-task-1");
  assert.equal(first.type, "assignment");
  assert.equal(first.classId, template.classId);
  assert.equal(first.notes, template.notes);
  assert.equal(first.reminderChoice, "60");
  assert.equal(first.durationMinutes, 35);
  assert.equal(first.dueDate, "");
  assert.equal(first.dueTime, "");
  assert.equal(first.scheduledStart, null);
  assert.equal(first.scheduledEnd, null);
  assert.equal(first.completed, false);
  first.title = "A different assignment";
  assert.equal(second.title, template.title);
  assert.equal(template.id, "template-1");
  assert.equal(template.title, "Weekly reading");
});

test("a scheduling draft retains reusable fields but no template identity, deadline or completion state", () => {
  const draft = Library.templateDraft({ ...template, dueDate: "2026-11-12", scheduledStart: "2026-11-12T09:00", completed: true });
  assert.deepEqual(draft, { title: "Weekly reading", classId: "class-1", durationMinutes: 35, priority: "High", notes: "Read chapters 1–2", reminderChoice: "60", type: "assignment" });
});

test("template details include the full saved assignment and every reusable setting", () => {
  const title = "A long assignment title that needs more room than a compact calendar preview";
  const notes = "Read the complete instructions.\nKeep the second line and <literal text>.";
  assert.deepEqual(Library.templateDetails({ ...template, title, notes }, "Biology (archived)"), [
    ["Assignment", title], ["Class", "Biology (archived)"], ["Duration", "35 minutes"],
    ["Priority", "High"], ["Deadline reminder", "1 hour before"], ["Notes", notes],
  ]);
  for (const [reminderChoice, label] of [["default", "Use Settings default"], ["off", "No reminder"], ["15", "15 minutes before"], ["1440", "1 day before"]]) {
    const details = new Map(Library.templateDetails({ ...template, reminderChoice, notes: "" }));
    assert.equal(details.get("Deadline reminder"), label);
    assert.equal(details.get("Notes"), "No notes.");
    assert.equal(details.get("Class"), "No class");
  }
  assert.equal(template.notes, "Read chapters 1–2");
});

test("the contextual New template entry point respects server capability and destroyed views", () => {
  const document = { querySelector: () => null, addEventListener() {}, removeEventListener() {} };
  const store = { mode: "cloud", user: { id: "test" }, supportsOrganization: false, listTemplates: () => [] };
  const library = Library.create({ store, document });
  assert.equal(library.openNewTemplate(), false);
  library.closeTemplateMenu();
  library.destroy();
  store.supportsOrganization = true;
  assert.equal(library.openNewTemplate(), false);
});

test("an immediately scheduled template copy preserves saved settings and adds only its new identity and work time", () => {
  const before = structuredClone(template);
  const task = Library.instantiateScheduledTemplate(template, { date: "2026-11-13", time: "10:30", makeId: () => "scheduled-copy" });
  assert.equal(task.id, "scheduled-copy");
  assert.equal(task.scheduledStart, "2026-11-13T10:30");
  for (const field of ["title", "classId", "durationMinutes", "priority", "notes", "reminderChoice"]) assert.equal(task[field], template[field]);
  assert.equal(task.dueDate, ""); assert.equal(task.dueTime, ""); assert.equal(task.scheduledEnd, null); assert.equal(task.completed, false);
  assert.deepEqual(template, before);
  for (const schedule of [{ date: "2026-02-30", time: "10:30" }, { date: "2026-11-13", time: "25:00" }, { date: "2026-11-13", time: "23:45" }]) assert.throws(() => Library.instantiateScheduledTemplate(template, schedule));
});

test("template copies can start at midnight or finish at midnight without changing reusable settings", () => {
  const before = structuredClone(template);
  for (const time of ["00:00", "03:15", "21:45", "23:25"]) {
    const task = Library.instantiateScheduledTemplate(template, { date: "2026-11-13", time, makeId: () => `copy-${time}` });
    assert.equal(task.scheduledStart, `2026-11-13T${time}`);
    assert.equal(task.durationMinutes, 35);
    assert.equal(task.dueDate, "");
    assert.equal(task.dueTime, "");
    for (const field of ["title", "classId", "priority", "notes", "reminderChoice"]) assert.equal(task[field], template[field]);
  }
  assert.deepEqual(template, before);
  assert.equal(Library.instantiateScheduledTemplate({ ...template, durationMinutes: 5 }, { date: "2026-11-13", time: "23:55" }).scheduledStart, "2026-11-13T23:55");
  assert.equal(Library.instantiateScheduledTemplate({ ...template, durationMinutes: 1440 }, { date: "2026-11-13", time: "00:00" }).durationMinutes, 1440);
  for (const [durationMinutes, time] of [[35, "23:26"], [5, "23:56"], [1440, "00:01"]]) {
    assert.throws(() => Library.instantiateScheduledTemplate({ ...template, durationMinutes }, { date: "2026-11-13", time }), error => error.field === "durationMinutes");
  }
  assert.throws(() => Library.instantiateScheduledTemplate(template, { date: "2026-11-13", time: "24:00" }), error => error.field === "scheduledTime");
});

test("calendar drop saves once immediately, keeps Schedule as an editor action, and permits later independent copies", async () => {
  const calls = [], dialogs = [], listeners = new Map();
  const document = { querySelector: () => null, addEventListener: (name, fn) => listeners.set(name, fn), removeEventListener: name => listeners.delete(name) };
  let finish;
  const store = { mode: "local", listTemplates: () => [template], upsertItem: task => { calls.push(task); return new Promise(resolve => { finish = resolve; }); } };
  const library = Library.create({ store, document, openTask: options => dialogs.push(options) });
  const event = () => ({ target: {}, dataTransfer: { getData: () => template.id }, preventDefault() {}, stopPropagation() {} });
  const first = library.handleTemplateDrop(event(), { date: "2026-11-13", time: "10:30" });
  const duplicate = library.handleTemplateDrop(event(), { date: "2026-11-13", time: "10:30" });
  assert.equal(calls.length, 1); assert.equal(dialogs.length, 0);
  finish(); await Promise.all([first, duplicate]);
  const next = library.handleTemplateDrop(event(), { date: "2026-11-14", time: "11:00" });
  assert.equal(calls.length, 2); assert.notEqual(calls[0].id, calls[1].id);
  assert.equal(calls[1].scheduledStart, "2026-11-14T11:00");
  finish(); await next;
  library.scheduleTemplate(template.id, { date: "2026-11-15", time: "09:00" });
  assert.equal(dialogs.length, 1); assert.equal(dialogs[0].dueDate, ""); assert.equal(calls.length, 2);
  library.destroy();
});

test("a template gesture started under a different owner cannot schedule into the next account", async () => {
  const listeners = new Map();
  const document = { querySelector: () => null, addEventListener: (name, fn) => listeners.set(name, fn), removeEventListener: name => listeners.delete(name) };
  let owner = "A", calls = 0, data = "";
  const store = { mode: "cloud", get user() { return { id: owner }; }, listTemplates: () => [template], upsertItem: async () => { calls += 1; } };
  const library = Library.create({ store, document });
  const block = { dataset: { libraryTemplate: template.id }, closest: selector => selector === "[data-library-template]" ? block : null };
  const transfer = { setData: (type, value) => { data = value; }, getData: () => data };
  const begin = () => listeners.get("dragstart")({ target: block, dataTransfer: transfer, preventDefault() {} });
  const drop = () => library.handleTemplateDrop({ target: {}, dataTransfer: transfer, preventDefault() {}, stopPropagation() {} }, { date: "2026-11-13", time: "10:30" });
  begin(); owner = "B"; library.render(); await drop();
  assert.equal(calls, 0);
  listeners.get("dragend")(); begin(); await drop();
  assert.equal(calls, 1);
  library.destroy();
});

test("template validation rejects missing names, unsupported values and invalid duration boundaries", () => {
  for (const durationMinutes of [0, 4, 1441, 5.5, "no", Infinity]) {
    assert.throws(() => Library.normalizeTemplate({ ...template, durationMinutes }), error => error.field === "durationMinutes");
  }
  for (const durationMinutes of [5, 1440, "35"]) assert.equal(Library.normalizeTemplate({ ...template, durationMinutes }).durationMinutes, Number(durationMinutes));
  assert.throws(() => Library.normalizeTemplate({ title: "   " }), error => error.field === "title");
  assert.throws(() => Library.normalizeTemplate({ ...template, title: "x".repeat(81) }), error => error.field === "title");
  assert.throws(() => Library.normalizeTemplate({ ...template, priority: "urgent" }), error => error.field === "priority");
  assert.throws(() => Library.normalizeTemplate({ ...template, reminderChoice: "5" }), error => error.field === "reminderChoice");
  assert.throws(() => Library.normalizeTemplate({ ...template, notes: "x".repeat(5001) }), error => error.field === "notes");
  assert.deepEqual(Library.normalizeTemplate({ title: "  New work  " }), { title: "New work", classId: null, durationMinutes: 45, priority: "Medium", notes: "", reminderChoice: "default" });
});

test("saved resource links accept absolute HTTP(S) URLs and reject executable, relative or credential links", () => {
  assert.equal(Library.safeResourceUrl(" https://EXAMPLE.com/study?q=1#part "), "https://example.com/study?q=1#part");
  assert.equal(Library.safeResourceUrl("http://example.com"), "http://example.com/");
  for (const url of ["javascript:alert(1)", "data:text/html,test", "file:///tmp/test", "/study", "//example.com", "https://user:password@example.com", "https://example.com/has space", "https://exa\nmple.com", "", "https://example.com/" + "a".repeat(2048)]) {
    assert.equal(Library.safeResourceUrl(url), null, url);
  }
});

test("resource validation requires class ownership and enforces server-compatible limits", () => {
  const resource = { id: "resource-1", classId: "class-1", title: "  Class guide ", url: "https://EXAMPLE.com/guide", description: " Read first ", category: " Handout ", sortOrder: "2" };
  assert.deepEqual(Library.normalizeResource(resource), { id: "resource-1", classId: "class-1", title: "Class guide", url: "https://example.com/guide", description: "Read first", category: "Handout", sortOrder: 2 });
  assert.equal(resource.title, "  Class guide ");
  for (const [field, value] of [["classId", null], ["title", ""], ["title", "x".repeat(121)], ["description", "x".repeat(2001)], ["category", "x".repeat(61)], ["sortOrder", -1], ["sortOrder", 10001], ["sortOrder", 1.5], ["url", "javascript:alert(1)"]]) {
    assert.throws(() => Library.normalizeResource({ ...resource, [field]: value }), error => error.field === field);
  }
});

test("library labels are escaped independently of safe link handling", () => {
  assert.equal(Library.escapeHtml('<img src=x onerror="alert(1)"> & \'title\''), "&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; &#39;title&#39;");
  assert.equal(Library.escapeHtml(null), "");
  const resource = Library.normalizeResource({ classId: "class-1", title: '<b>Study "guide"</b>', url: "https://example.com/?x=1&y=2" });
  assert.equal(resource.title, '<b>Study "guide"</b>');
  assert.equal(Library.escapeHtml(resource.url), "https://example.com/?x=1&amp;y=2");
});

test("an old account's pending template copy cannot report errors or clear the new owner's pending guard", async () => {
  const listeners = new Map();
  const document = { querySelector: () => null, addEventListener: (name, callback) => listeners.set(name, callback), removeEventListener: name => listeners.delete(name) };
  let owner = "A";
  const requests = [];
  const toasts = [];
  const errors = [];
  const store = {
    mode: "cloud", get user() { return { id: owner }; },
    listTemplates: () => [{ ...template, id: "shared-test-id", title: `${owner} private template` }],
    upsertItem: () => new Promise((resolve, reject) => requests.push({ owner, resolve, reject })),
  };
  const library = Library.create({ store, document, showToast: message => toasts.push(message), reportError: error => errors.push(error) });
  const control = { disabled: false, getAttribute: () => null, dataset: { libraryAction: "add-template", libraryId: "shared-test-id" } };
  const click = () => listeners.get("click")({ target: { closest: selector => selector === "[data-library-action]" ? control : null } });
  const settle = () => new Promise(resolve => setImmediate(resolve));
  click();
  assert.equal(requests.length, 1);
  owner = "B";
  library.render();
  click();
  assert.equal(requests.length, 2);
  requests[0].reject(new Error("A private failure"));
  await settle();
  click();
  assert.equal(requests.length, 2, "A's finally must not clear B's pending operation with the same ID");
  assert.equal(errors.length, 0);
  assert.equal(toasts.length, 0);
  requests[1].resolve();
  await settle();
  assert.equal(toasts.length, 1);
  assert.equal(errors.length, 0);
  library.destroy();
});

test("Add to tasks reveals each durable unscheduled copy once and permits another use from the reveal callback", async () => {
  const document = { querySelector: () => null, addEventListener() {}, removeEventListener() {} };
  const requests = [], revealed = [];
  let nextUse;
  const store = {
    mode: "local", listTemplates: () => [template],
    upsertItem: task => new Promise(resolve => requests.push({ task, resolve })),
  };
  const library = Library.create({ store, document, onTaskAdded: task => {
    revealed.push(task);
    if (revealed.length === 1) nextUse = library.addToTasks(template.id);
  } });
  const first = library.addToTasks(template.id);
  await library.addToTasks(template.id);
  assert.equal(requests.length, 1, "Pending repeated clicks must not create another copy");
  assert.equal(revealed.length, 0, "An optimistic task must not be revealed as a successful save");
  requests[0].resolve();
  const saved = await first;
  assert.deepEqual(revealed, [saved]);
  assert.equal(requests.length, 2, "The completed action is usable again before revealing its result");
  assert.notEqual(saved.id, template.id);
  assert.equal(saved.dueDate, ""); assert.equal(saved.dueTime, "");
  assert.equal(saved.scheduledStart, null); assert.equal(saved.scheduledEnd, null);
  for (const field of ["title", "classId", "durationMinutes", "priority", "notes", "reminderChoice"]) assert.equal(saved[field], template[field]);
  requests[1].resolve();
  const second = await nextUse;
  assert.deepEqual(revealed, [saved, second]);
  assert.notEqual(saved.id, second.id);
  assert.deepEqual(template, { id: "template-1", title: "Weekly reading", classId: "class-1", durationMinutes: 35, priority: "High", notes: "Read chapters 1–2", reminderChoice: "60" });
  library.destroy();
});

test("scheduled template drops and failed Add to tasks saves never invoke the unscheduled reveal callback", async () => {
  const document = { querySelector: () => null, addEventListener() {}, removeEventListener() {} };
  const revealed = [], errors = [], saved = [];
  let rejectNext = false;
  const store = {
    mode: "local", listTemplates: () => [template],
    upsertItem: async task => { if (rejectNext) throw new Error("Save failed"); saved.push(task); return task; },
  };
  const library = Library.create({ store, document, onTaskAdded: task => revealed.push(task), reportError: error => errors.push(error) });
  await library.handleTemplateDrop({ target: {}, dataTransfer: { getData: () => template.id }, preventDefault() {}, stopPropagation() {} }, { date: "2026-11-14", time: "10:30" });
  assert.equal(saved.length, 1);
  assert.equal(revealed.length, 0, "Scheduling already has its own calendar destination");
  rejectNext = true;
  await library.addToTasks(template.id);
  assert.equal(saved.length, 1); assert.equal(revealed.length, 0);
  assert.equal(errors.length, 1); assert.equal(errors[0].message, "Save failed");
  rejectNext = false;
  const retried = await library.addToTasks(template.id);
  assert.equal(saved.length, 2);
  assert.deepEqual(revealed, [retried], "A failed save must release its guard so a retry can reveal its saved copy");
  library.destroy();
});

test("a completed Add to tasks operation cannot reveal a previous owner or destroyed library's task", async () => {
  for (const transition of ["switch", "switch-back", "destroy"]) {
    const document = { querySelector: () => null, addEventListener() {}, removeEventListener() {} };
    const revealed = [];
    let owner = "A", finish;
    const store = {
      mode: "cloud", get user() { return { id: owner }; }, listTemplates: () => [template],
      upsertItem: task => new Promise(resolve => { finish = () => resolve(task); }),
    };
    const library = Library.create({ store, document, onTaskAdded: task => revealed.push(task) });
    const operation = library.addToTasks(template.id);
    if (transition === "destroy") library.destroy();
    else {
      owner = "B"; library.render();
      if (transition === "switch-back") { owner = "A"; library.render(); }
    }
    finish(); await operation;
    assert.equal(revealed.length, 0, transition);
    library.destroy();
  }
});
