async (page) => {
  const browser = page.context().browser();
  const out = "/Users/bobbyzhang/Documents/ChatGPT/Duck Plan/DuckPlan-original-duck-preview/docs/work-time-wheel/";
  const layouts = [
    ["small", 320, 568, true], ["phone", 390, 844, true], ["landscape", 844, 390, true],
    ["tablet", 835, 1112, true], ["desktop", 1280, 900, false], ["dark-24h", 390, 844, true],
    ["account", 390, 844, true],
  ];
  const results = [];
  const check = (value, text) => { if (!value) throw new Error(text); };
  for (const [name, width, height, hasTouch] of layouts) {
    const dark = name === "dark-24h";
    const cloud = name === "account";
    const origin = cloud ? "http://127.0.0.1:18815" : "http://127.0.0.1:8798";
    const context = await browser.newContext({ viewport: { width, height }, hasTouch,
      locale: dark ? "en-GB" : "en-US", reducedMotion: dark ? "reduce" : "no-preference", serviceWorkers: "block" });
    const p = await context.newPage();
    p.setDefaultTimeout(6500);
    const result = { name, viewport: [width, height], input: hasTouch ? "emulated touch and keyboard" : "mouse and keyboard" };
    const action = control => hasTouch ? control.tap() : control.click();
    const input = name => p.locator(`[name="${name}"]`);
    const launch = name => p.getByRole("button", { name, exact: true });
    const active = () => p.locator(".work-time-wheel[role=group]:visible");
    const wheel = name => active().getByRole("spinbutton", { name, exact: true });
    const select = async (name, key) => { await wheel(name).focus(); await p.keyboard.press(key); };
    const snapshot = suffix => p.screenshot({ path: `${out}${name}-${suffix}.png` });
    const ready = () => p.waitForFunction(() => { try { return workAlertContextReady; } catch { return false; } });
    const editor = id => p.locator(`#all-task-list .task-select[data-edit-task="${id}"]`);
    async function openTask(id) {
      await action(editor(id));
      await p.waitForFunction(() => document.querySelector("#calendar-task-preview").open && !document.querySelector("#calendar-task-preview").dataset.popupMotion);
      await action(p.locator("#calendar-preview-edit"));
      await p.waitForFunction(() => document.querySelector("#task-modal").open && !document.querySelector("#task-modal").dataset.popupMotion);
    }
    async function openWheel(label) {
      await action(launch(label));
      await active().waitFor();
      await p.waitForFunction(() => !document.querySelector(".work-time-wheel[data-ui-expansion]"));
    }
    const errors = [];
    p.on("pageerror", error => errors.push(error.message));
    try {
      if (cloud) {
        const response = await context.request.post(origin + "/api/auth/sign-up", { headers: { Origin: origin },
          data: { email: `wheel-${crypto.randomUUID()}@fixture.test`, password: crypto.randomUUID() + "-Fixture" } });
        check(response.status() === 201, "Fixture signup failed");
      }
      await p.goto(origin + "/#tasks");
      await ready();
      if (dark) await p.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
      const date = await p.evaluate(() => nowKey());
      const item = await p.evaluate(async date => store.upsertItem({
        title: "Exact time practice and review with a long task name",
        scheduledStart: date + "T10:38", durationMinutes: 77, dueDate: date, dueTime: "16:15", notes: "Keep the deadline",
      }), date);
      await openTask(item.id);
      await openWheel("Start time");
      check(await wheel("Minute").getAttribute("aria-valuenow") === "38", "Initial minute");
      check(await active().getByRole("spinbutton").count() === (dark ? 2 : 3), "Locale columns");
      check(await p.locator("#task-form").evaluate(el => el.scrollWidth <= el.clientWidth + 1), "Editor overflow");
      await snapshot("open");
      await select("Hour", "ArrowDown");
      await select("Minute", "ArrowDown");
      check(await input("scheduledTime").inputValue() === "10:38", "Draft changed task before confirmation");
      await action(active().getByRole("button", { name: "Done" }));
      await p.locator("#start-time-wheel").waitFor({ state: "hidden" });
      check(await input("scheduledTime").inputValue() === "11:39" && await input("scheduledEndTime").inputValue() === "12:56", "Start adjustment lost precision or duration");
      await openWheel("End time");
      if (!hasTouch) {
        await wheel("Minute").hover();
        await p.mouse.wheel(0, 108);
        await p.waitForFunction(() => document.querySelector("#end-time-wheel [data-wheel-part=minute]").getAttribute("aria-valuenow") !== "56");
        result.mouseWheel = true;
      }
      if (name === "phone") {
        const box = await wheel("Hour").boundingBox();
        const client = await context.newCDPSession(p);
        const point = { x: Math.round(box.x + box.width/2), y: Math.round(box.y + box.height/2) };
        await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
        for (let step = 1; step <= 6; step += 1) {
          await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: point.x, y: point.y - step*12 }] });
        }
        await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await p.waitForFunction(() => document.querySelector("#end-time-wheel [data-wheel-part=hour]").getAttribute("aria-valuetext") !== "12");
        result.touchScroll = true;
      }
      await select("Minute", "Home");
      await p.keyboard.press("Escape");
      await p.locator("#end-time-wheel").waitFor({ state: "hidden" });
      check(await p.locator("#task-modal").evaluate(el => el.open) && await input("scheduledEndTime").inputValue() === "12:56", "Escape closed task or changed time");
      check(await launch("End time").evaluate(el => el === document.activeElement), "Focus not restored");
      await openWheel("End time");
      await select("Hour", "Home");
      if (!dark) await select("AM or PM", "Home");
      await action(active().getByRole("button", { name: "Done" }));
      await action(p.locator("#save-task"));
      await p.waitForFunction(() => document.querySelector("#task-form-error").textContent.includes("after start") && !document.querySelector("#task-form-error").hidden);
      check(await launch("End time").getAttribute("aria-invalid") === "true", "Error missing from visible trigger");
      await snapshot("invalid");
      await openWheel("End time");
      await select("Hour", dark ? "Home" : "End");
      if (dark) for (let i = 0; i < 12; i += 1) await p.keyboard.press("ArrowDown");
      else await select("AM or PM", "End");
      await select("Minute", "End");
      await action(p.locator("#save-task"));
      await p.locator("#task-modal").waitFor({ state: "hidden" });
      await p.reload();
      await ready();
      const saved = await p.evaluate(id => store.listItems().find(item => item.id === id), item.id);
      check(saved?.scheduledStart === date + "T11:39" && saved.durationMinutes === 80 &&
        saved.dueTime === "16:15" && saved.notes === "Keep the deadline", "Save/reload lost work or due values");
      await openTask(item.id);
      await openWheel("Start time");
      await action(p.getByRole("switch", { name: "All day" }));
      await p.locator("#start-time-wheel").waitFor({ state: "hidden" });
      check(!(await launch("Start time").isVisible()), "All-day did not hide time controls");
      await action(p.getByRole("switch", { name: "All day" }));
      await openWheel("Start time");
      await action(active().getByRole("button", { name: "Cancel" }));
      await p.locator("#start-time-wheel").waitFor({ state: "hidden" });
      check(await input("scheduledTime").inputValue() === "11:39", "Cancel lost stored value");
      check(errors.length === 0, errors.join("; "));
      result.status = "PASS";
    } catch (error) {
      result.status = "FAIL";
      result.error = error.message;
      await snapshot("failure").catch(() => {});
    } finally {
      await context.close();
    }
    results.push(result);
  }
  return { runtime: browser.version(), results };
}
