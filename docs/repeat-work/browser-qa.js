async (page) => {
  const browser = page.context().browser();
  const out = "/Users/bobbyzhang/Documents/ChatGPT/Duck Plan/DuckPlan-original-duck-preview/docs/repeat-work/";
  const results = [];
  const expect = (pass, message) => { if (!pass) throw new Error(message); };
  const cases = [
    ["small", 320, 568, true], ["phone", 390, 844, true], ["landscape", 844, 390, true],
    ["tablet", 835, 1112, true], ["desktop", 1280, 900, false], ["dark", 390, 844, true],
    ["account", 390, 844, true],
  ];
  for (const [name, width, height, touch] of cases) {
    const origin = name === "account" ? "http://127.0.0.1:18815" : "http://127.0.0.1:8798";
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, locale: "en-US",
      reducedMotion: name === "dark" ? "reduce" : "no-preference", serviceWorkers: "block" });
    const p = await context.newPage();
    p.setDefaultTimeout(6500);
    const result = { name, viewport: [width, height], input: touch ? "emulated touch and keyboard" : "mouse and keyboard" };
    const errors = [];
    p.on("pageerror", err => errors.push(err.message));
    const act = locator => touch ? locator.tap() : locator.click();
    const snap = suffix => p.screenshot({ path: out + name + "-" + suffix + ".png" });
    const ready = () => p.waitForFunction(() => { try { return workAlertContextReady; } catch { return false; } });
    const field = name => p.locator(`#task-form [name="${name}"]`);
    const preset = field("workRepeatPreset");
    const modal = p.locator("#task-modal");
    const editorReady = () => p.waitForFunction(() => document.querySelector("#task-modal").open && !document.querySelector("#task-modal").dataset.popupMotion);
    const settled = id => p.waitForFunction(id => !document.getElementById(id).dataset.uiExpansion, id);
    async function expand(id) {
      const section = p.locator("#" + id);
      if (!(await section.evaluate(el => window.DuckExpansionMotion.isExpanded(el)))) await act(section.locator(":scope > summary"));
      await settled(id);
    }
    try {
      if (name === "account") {
        const signup = await context.request.post(origin + "/api/auth/sign-up", { headers: { Origin: origin },
          data: { email: `repeat-${crypto.randomUUID()}@fixture.test`, password: crypto.randomUUID() + "-Fixture" } });
        expect(signup.status() === 201, "Fixture signup");
      }
      await p.goto(origin + "/#calendar");
      await ready();
      if (name === "dark") await p.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
      const date = await p.evaluate(() => nowKey());
      const dates = await p.evaluate(anchor => Array.from({ length: 6 }, (_, i) => Model.addDays(anchor, i)), date);
      const title = "Recurring research and preparation for the group project";
      const add = p.locator("#phone-add-task");
      await act(await add.isVisible() ? add : p.locator("#plan-selected-date"));
      await editorReady();
      await field("title").fill(title);
      await expand("task-schedule-options");
      await field("scheduledDate").fill(date);
      if (name === "dark") await act(p.getByRole("switch", { name: "All day" }));
      else {
        await act(p.getByRole("button", { name: "Start time", exact: true }));
        await act(p.locator("#start-time-wheel").getByRole("button", { name: "Done" }));
      }
      expect((await preset.inputValue()) === "", "New tasks should not repeat by default");
      await preset.selectOption("custom");
      await field("workRepeatFrequency").selectOption("weekly");
      await settled("work-repeat-custom");
      await settled("work-repeat-weekdays");
      await field("workRepeatEnd").selectOption("count");
      await settled("work-repeat-count");
      await field("workRepeatCount").focus();
      expect(await p.locator("#task-form").evaluate(el => el.scrollWidth <= el.clientWidth + 1), "Repeat editor overflow");
      await snap("custom");
      await preset.selectOption("");
      await p.locator("#work-repeat-custom").waitFor({ state: "hidden" });
      await preset.selectOption("custom");
      await settled("work-repeat-custom");
      await field("workRepeatFrequency").selectOption("daily");
      await field("workRepeatInterval").fill("2");
      await field("workRepeatEnd").selectOption("until");
      await act(p.locator("#save-task"));
      await p.waitForFunction(() => !document.querySelector("#task-form-error").hidden &&
        document.querySelector("#task-form-error").textContent.includes("repeat end date"));
      if (name === "phone") await snap("error");
      await field("workRepeatEnd").selectOption("count");
      await field("workRepeatCount").fill("3");
      await expand("task-deadline-options");
      await field("dueDate").fill(date);
      await field("dueTime").fill("16:15");
      await act(p.locator("#save-task"));
      await modal.waitFor({ state: "hidden" });
      await p.reload();
      await ready();
      const saved = await p.evaluate(title => store.listItems().filter(task => task.title === title), title);
      expect(saved.length === 1 && saved[0].workRepeat?.interval === 2 && saved[0].workRepeat.count === 3, "Repeat save or duplicate task");
      expect(saved[0].dueDate === date && saved[0].dueTime === "16:15", "Due date changed");
      const id = saved[0].id;
      await act(p.locator('[data-calendar-view="day"]'));
      const occurrence = p.locator(`[data-work-occurrence-date="${dates[2]}"][data-edit-task="${id}"]`);
      await act(p.locator("#calendar-next"));
      await p.waitForFunction(day => selectedDate === day, dates[1]);
      expect(await p.locator(`.timeline-calendar [data-edit-task="${id}"]`).count() === 0, "Unexpected occurrence on intervening date");
      await act(p.locator("#calendar-next"));
      await p.waitForFunction(day => selectedDate === day, dates[2]);
      await occurrence.first().waitFor();
      expect(await p.locator(`[data-calendar-kind=deadline][data-edit-task="${id}"]`).count() === 0, "Deadline repeated");
      await snap("occurrence");
      await act(occurrence.first());
      await p.waitForFunction(() => document.querySelector("#calendar-task-preview")?.open && !document.querySelector("#calendar-task-preview").dataset.popupMotion);
      expect((await p.locator("#calendar-task-preview").textContent()).includes("Edit series"), "Occurrence should open series actions");
      if (name === "phone" || name === "account") {
        await act(p.getByRole("button", { name: "Complete series", exact: true }));
        await p.getByRole("button", { name: "Reopen series", exact: true }).waitFor();
        expect(await p.evaluate(id => store.listItems().find(task => task.id === id).completed, id), "Completing session should complete its task");
        expect(await occurrence.count() === 0, "Completed series still has an active occurrence");
        await act(p.getByRole("button", { name: "Reopen series", exact: true }));
        await occurrence.first().waitFor();
        result.seriesCompletion = true;
      }
      await act(p.getByRole("button", { name: "Edit series", exact: true }));
      await editorReady();
      expect(await field("scheduledDate").inputValue() === date && await field("workRepeatCount").inputValue() === "3", "Editing occurrence should use original series");
      await preset.selectOption("");
      await act(p.locator("#save-task"));
      await modal.waitFor({ state: "hidden" });
      await p.reload();
      await ready();
      const revised = await p.evaluate(id => store.listItems().find(task => task.id === id), id);
      expect(revised && revised.workRepeat == null && revised.dueTime === "16:15" && revised.scheduledStart.startsWith(date), "Removing repeat altered the original task");
      expect(errors.length === 0, errors.join("; "));
      result.status = "PASS";
    } catch (error) {
      result.status = "FAIL";
      result.error = error.message;
      result.formError = await p.locator("#task-form-error").textContent().catch(() => null);
      await snap("failure").catch(() => {});
    } finally { await context.close(); }
    results.push(result);
  }
  return { runtime: browser.version(), results };
}
