async (page) => {
  const browser = page.context().browser(), origin = "http://127.0.0.1:8798", out = "/Users/bobbyzhang/Documents/ChatGPT/Duck Plan/DuckPlan-original-duck-preview/docs/independent-timing-tints-20261126/", cases = [];
  const check = (ok, message) => { if (!ok) throw Error(message); };
  for (const [name, width, height, touch, dark, reduced] of [["small",320,568,true,false,false],["phone",390,844,true,false,false],["landscape",844,390,true,false,false],["ipad",835,1112,true,false,false],["desktop",1280,900,false,false,false],["dark-reduced",390,844,true,true,true]]) {
    const c = await browser.newContext({viewport:{width,height},hasTouch:touch,serviceWorkers:"block",reducedMotion:reduced?"reduce":"no-preference"}), p = await c.newPage(), r = {name,viewport:[width,height],input:touch?"emulated touch":"mouse/keyboard",theme:dark?"dark":"light",reducedMotion:reduced,mode:"isolated local storage",errors:[]};
    p.setDefaultTimeout(12000); p.on("pageerror", e => r.errors.push(e.message));
    const act = e => touch ? e.tap() : e.click();
    const settled = () => p.waitForFunction(() => { const d = document.querySelector("#calendar-task-preview"); return d?.open && !d.dataset.popupMotion; });
    const source = () => p.locator('#all-task-list .task-select[data-edit-task="tint"]');
    async function open(kind = "task") { await source().evaluate((e, kind) => { e.dataset.calendarKind = kind; }, kind); await act(source()); await settled(); }
    async function close() { await act(p.getByRole("button", {name:"Close task preview",exact:true})); await p.waitForFunction(() => !document.querySelector("#calendar-task-preview")); }
    async function colors() { return p.locator("#calendar-task-preview").evaluate(d => ({kind:d.dataset.assignmentKind,tone:d.dataset.taskTone,outer:getComputedStyle(d).backgroundColor,rows:[...d.querySelectorAll(".calendar-preview-dates>div")].map(e => ({background:getComputedStyle(e).backgroundColor,color:getComputedStyle(e).color,label:getComputedStyle(e.querySelector("dt")).color})),overflow:d.scrollWidth>d.clientWidth+1})); }
    try {
      await c.addInitScript(() => { if (sessionStorage.getItem("tint-seeded")) return; sessionStorage.setItem("tint-seeded","1"); localStorage.setItem("duckplan-demo-tasks-v1", JSON.stringify([{id:"tint",title:"Completed assignment — the Work and Due sections keep their own colors",classId:null,dueDate:"2030-05-03",dueTime:"16:15",scheduledStart:"2030-05-02T09:00",durationMinutes:45,priority:"High",completed:true,schemaVersion:2}])); });
      await p.goto(origin + "/#tasks"); await p.waitForFunction(() => { try { return workAlertContextReady && store.listItems().length === 1; } catch { return false; } });
      if (dark) await p.evaluate(() => document.documentElement.dataset.theme = "dark");
      await act(p.locator("[data-filter=done]"));
      const before = await p.evaluate(() => JSON.stringify(store.listItems()[0]));
      await open(); r.colors = await colors();
      const expected = dark ? ["rgb(36, 58, 86)","rgb(74, 48, 46)"] : ["rgb(232, 240, 254)","rgb(251, 238, 237)"];
      check(r.colors.tone === "completed", "Completed outer task tint lost");
      check(r.colors.rows.every((row,i) => row.background === expected[i] && row.color === row.label), "Independent section background/text missing");
      check(!r.colors.overflow, "Details horizontally clipped");
      await p.screenshot({path:out+name+"-details.png"});
      await close(); check(await p.evaluate(() => JSON.stringify(store.listItems()[0])) === before, "Viewing/closing wrote task data");
      for (const kind of ["work","deadline"]) { await open(kind); const result = await colors(); check(result.rows.every((row,i) => row.background === expected[i]), kind+" outer surface overrode timing sections"); r[kind] = result; await close(); }
      await open(); await act(p.locator("#calendar-preview-edit")); await p.waitForFunction(() => document.querySelector("#task-modal").open && !document.querySelector("#task-modal").dataset.popupMotion);
      r.editor = await p.evaluate(() => ({work:getComputedStyle(document.querySelector(".editor-work")).backgroundColor,due:getComputedStyle(document.querySelector(".task-editor-deadline")).backgroundColor}));
      check(r.editor.work === expected[0] && r.editor.due === expected[1], "Editor section palettes changed");
      await act(p.locator("#close-task-modal")); await p.waitForFunction(() => !document.querySelector("#task-modal").open);
      if (name === "phone") {
        // Capture actual morph frames while content remains mounted in both directions.
        await source().evaluate(e => e.dataset.calendarKind = "task"); await act(source()); await p.waitForTimeout(70); await p.screenshot({path:out+"phone-opening.png"}); await settled();
        await act(p.getByRole("button",{name:"Close task preview",exact:true})); await p.waitForTimeout(70); await p.screenshot({path:out+"phone-closing.png"}); await p.waitForFunction(() => !document.querySelector("#calendar-task-preview"));
        await p.evaluate(async () => { await store.upsertItem({...store.listItems()[0],scheduledStart:null}); }); await open(); check(await p.locator("#calendar-preview-add-work").isVisible(),"Missing Work action hidden"); await act(p.locator("#calendar-preview-add-work")); await p.waitForFunction(() => document.querySelector("#task-modal").open && !document.querySelector("#task-modal").dataset.popupMotion); check(await p.locator('#task-form [name="scheduledDate"]').isVisible(),"Add Work failed to reveal editor"); await act(p.locator("#close-task-modal")); await p.waitForFunction(() => !document.querySelector("#task-modal").open);
        await p.evaluate(async () => { await store.upsertItem({...store.listItems()[0],scheduledStart:"2030-05-02T09:00",dueDate:"",dueTime:""}); }); await open(); check(await p.locator("#calendar-preview-add-due").isVisible(),"Missing Due action hidden"); await p.screenshot({path:out+"phone-add-due.png"}); await act(p.locator("#calendar-preview-add-due")); await p.waitForFunction(() => document.querySelector("#task-modal").open && !document.querySelector("#task-modal").dataset.popupMotion); check(await p.locator('#task-form [name="dueDate"]').isVisible(),"Add Due failed to reveal editor"); await act(p.locator("#close-task-modal")); await p.waitForFunction(() => !document.querySelector("#task-modal").open);
        await open(); await act(p.locator("#calendar-preview-complete")); await p.waitForFunction(() => !store.listItems()[0].completed); await p.keyboard.press("Escape"); await p.waitForFunction(() => !document.querySelector("#calendar-task-preview")); await p.reload(); await p.waitForFunction(() => { try {return workAlertContextReady && !store.listItems()[0].completed;} catch {return false;} }); check(await p.evaluate(() => store.listItems()[0].id) === "tint", "Completion replaced task");
        r.missingComponentActions = "PASS"; r.completeReloadSameIdentity = "PASS";
      }
      check(!r.errors.length,"Browser errors"); r.status = "PASS";
    } catch (error) { r.status="FAIL"; r.error=error.message; await p.screenshot({path:out+name+"-failure.png"}).catch(()=>{}); } finally { await c.close(); }
    cases.push(r);
  }
  return {runtime:browser.version(),origin,cases};
}
