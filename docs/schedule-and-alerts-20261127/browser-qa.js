async (page) => {
  const browser = page.context().browser();
  const root = "/Users/bobbyzhang/Documents/ChatGPT/Duck Plan/DuckPlan-original-duck-preview/docs/schedule-and-alerts-20261127/";
  const results = [];
  const check = (pass, message) => { if (!pass) throw new Error(message); };
  const viewports = [
    ["small", 320, 568, true], ["phone", 390, 844, true], ["landscape", 844, 390, true],
    ["tablet", 835, 1112, true], ["desktop", 1280, 900, false], ["dark", 390, 844, true],
    ["account", 390, 844, true],
  ];
  for (const [name, width, height, touch] of viewports) {
    const origin = name === "account" ? "http://127.0.0.1:18815" : "http://127.0.0.1:8798";
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, locale: "en-US",
      reducedMotion: name === "dark" ? "reduce" : "no-preference", serviceWorkers: "block" });
    const p = await context.newPage();
    p.setDefaultTimeout(6500);
    const result = { name, viewport: [width, height], input: touch ? "emulated touch and keyboard" : "mouse and keyboard" };
    const action = control => touch ? control.tap() : control.click();
    const field = name => p.locator(`#task-form [name="${name}"]`);
    const expand = async section => {
      if (!(await section.evaluate(el => window.DuckExpansionMotion.isExpanded(el)))) await action(section.locator(":scope > summary"));
      await p.waitForFunction(id => document.getElementById(id).open && !document.getElementById(id).dataset.uiExpansion, await section.getAttribute("id"));
    };
    const ready = () => p.waitForFunction(() => { try { return workAlertContextReady; } catch { return false; } });
    const editorReady = () => p.waitForFunction(() => document.querySelector("#task-modal").open && !document.querySelector("#task-modal").dataset.popupMotion);
    const errors = [];
    p.on("pageerror", error => errors.push(error.message));
    const snapshot = suffix => p.screenshot({ path: `${root}${name}-${suffix}.png` });
    try {
      if (name === "account") {
        const signup = await context.request.post(origin + "/api/auth/sign-up", { headers: { Origin: origin },
          data: { email: `schedule-${crypto.randomUUID()}@fixture.test`, password: crypto.randomUUID() + "-Fixture" } });
        check(signup.status() === 201, "Local account setup failed");
      }
      await p.goto(origin + "/#calendar");
      await ready();
      if (name === "dark") await p.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
      const today = await p.evaluate(() => nowKey());
      const tomorrow = await p.evaluate(date => Model.addDays(date, 1), today);
      const title = "All-day research and preparation for the group project";
      const add = width <= 850 ? p.locator("#phone-add-task") : p.locator("#open-task-modal");
      if (await add.isVisible()) await action(add);
      else await action(p.locator("#plan-selected-date"));
      await editorReady();
      await field("title").fill(title);
      await expand(p.locator("#task-schedule-options"));
      await field("scheduledDate").fill(today);
      await field("scheduledTime").fill("10:00");
      await field("scheduledEndTime").fill("11:17");
      await field("title").focus();
      await p.mouse.move(0, 0);
      const daySwitch = p.getByRole("switch", { name: "All day" });
      const switchBox = await daySwitch.boundingBox();
      check(switchBox.width === 40 && switchBox.height === 24, "All-day switch dimensions");
      await snapshot("timed");
      await action(daySwitch);
      await p.locator(".work-end-row").waitFor({ state: "hidden" });
      check(await p.getByLabel("All-day date", { exact: true }).inputValue() === today, "All-day date changed");
      await snapshot("all-day");
      await action(daySwitch);
      await p.locator(".work-end-row").waitFor({ state: "visible" });
      check(await field("scheduledEndTime").inputValue() === "11:17", "Toggling lost timed range");
      await action(daySwitch);
      await p.locator(".work-end-row").waitFor({ state: "hidden" });
      await expand(p.locator("#task-deadline-options"));
      await field("dueDate").fill(tomorrow);
      await field("dueTime").fill("16:15");
      await expand(p.locator("#task-alarm-options"));
      check((await field("alarmAt").inputValue()) === "", "All-day work assigned a midnight alarm");
      const addAlert = channel => action(p.locator(`[data-add-alert="${channel}"]`));
      const extra = channel => p.locator(`[data-extra-alerts="${channel}"] input`);
      await addAlert("notification");
      await action(p.locator("#save-task"));
      await p.waitForFunction(() => document.querySelector("#task-alarm-save-error").textContent.includes("each additional"));
      check(await extra("notification").first().getAttribute("aria-invalid") === "true", "Blank alert not marked invalid");
      await extra("notification").first().fill(tomorrow + "T08:30");
      check((await p.locator("#task-alarm-save-error").textContent()) === "", "Correcting alert left a stale error");
      await addAlert("notification");
      await extra("notification").nth(1).fill(tomorrow + "T09:30");
      await addAlert("alarm");
      await extra("alarm").first().fill(tomorrow + "T10:30");
      await addAlert("alarm");
      await extra("alarm").nth(1).fill(tomorrow + "T11:30");
      await p.waitForFunction(() => !document.querySelector(".work-extra-alert[data-ui-expansion]"));
      check(await p.locator("#task-form").evaluate(form => form.scrollWidth <= form.clientWidth + 1), "Alert editor has horizontal overflow");
      await snapshot("alerts");
      if (name === "phone" || name === "account") {
        await extra("notification").last().focus();
        await snapshot("notifications");
      }
      await action(p.locator("#save-task"));
      await p.locator("#task-modal").waitFor({ state: "hidden" });
      await p.reload();
      await ready();
      const task = await p.evaluate(title => store.listItems().find(item => item.title === title), title);
      check(task?.workAllDay && task.durationMinutes === 77 && task.dueTime === "16:15", "All-day save altered deadline or timed draft");
      check(task.workAlerts.extras.alarm.length === 2 && task.workAlerts.extras.notification.length === 2, "Additional alerts lost at reload");
      if (name === "account") {
        const response = await context.request.get(origin + "/api/alarms");
        const records = await response.json();
        check(records.additional_alarms.filter(record => record.item_id === task.id).length === 2, "Both notifications must have distinct delivery records");
        check(!records.alarms.some(record => record.item_id === task.id), "Unexpected primary alert for all-day work");
      }
      const chip = p.locator(`.calendar-all-day-event[data-edit-task="${task.id}"]`);
      await chip.waitFor({ state: "visible" });
      check(await p.locator(`.calendar-event-block[data-edit-task="${task.id}"]`).count() === 0, "All-day work rendered in hourly grid");
      await snapshot("calendar");
      await action(chip);
      await p.waitForFunction(() => document.querySelector("#calendar-task-preview").open && !document.querySelector("#calendar-task-preview").dataset.popupMotion);
      await action(p.locator("#calendar-preview-edit"));
      await editorReady();
      check(await daySwitch.isChecked(), "All-day switch lost after reopen");
      await expand(p.locator("#task-alarm-options"));
      await action(p.getByRole("button", { name: "Remove notification 2", exact: true }));
      await p.waitForFunction(() => document.querySelectorAll("[data-extra-alerts=notification] input").length === 1);
      check(await extra("notification").first().inputValue() === tomorrow + "T09:30", "Removing notification affected sibling");
      await action(p.locator("#save-task"));
      await p.locator("#task-modal").waitFor({ state: "hidden" });
      await p.reload();
      await ready();
      const saved = await p.evaluate(id => store.listItems().find(item => item.id === id), task.id);
      check(saved?.workAlerts.extras.notification.length === 1 && saved.workAlerts.extras.alarm.length === 2, "Removal lost after reload");
      if (name === "account") {
        const response = await context.request.get(origin + "/api/alarms");
        const records = await response.json();
        check(records.additional_alarms.filter(record => record.item_id === task.id).length === 1, "Removed notification delivery still exists");
      }
      check(errors.length === 0, errors.join("; "));
      result.status = "PASS";
    } catch (error) {
      result.status = "FAIL";
      result.error = error.message;
      result.feedback = await p.locator("#task-alarm-save-error").textContent().catch(() => null);
      await snapshot("failure").catch(() => {});
    } finally { await context.close(); }
    results.push(result);
  }
  return { runtime: browser.version(), results };
}
