async(page)=>{
 const out='/Users/bobbyzhang/Documents/ChatGPT/Duck Plan/DuckPlan-original-duck-preview/docs/time-control-affordance-20261127/',browser=page.context().browser(),results=[];
 for(const dark of [false,true]){
  const c=await browser.newContext({viewport:{width:1280,height:900},serviceWorkers:'block'}),p=await c.newPage(),r={theme:dark?'dark':'light'};p.setDefaultTimeout(10000);
  try{
   await p.goto('http://127.0.0.1:8798/#tasks');await p.waitForFunction(()=>{try{return workAlertContextReady}catch{return false}});
   if(dark)await p.evaluate(()=>document.documentElement.dataset.theme='dark');
   const id=await p.evaluate(async()=>{const t=await store.upsertItem({title:'Selectable work date and time',scheduledStart:'2030-05-02T23:30',durationMinutes:77,dueDate:'2030-05-05',dueTime:'16:15'});return t.id;});
   await p.locator('#all-task-list .task-select[data-edit-task="'+id+'"]').click();await p.waitForFunction(()=>document.querySelector('#calendar-task-preview')?.open&&!document.querySelector('#calendar-task-preview').dataset.popupMotion);await p.locator('#calendar-preview-edit').click();await p.waitForFunction(()=>document.querySelector('#task-modal').open&&!document.querySelector('#task-modal').dataset.popupMotion);
   const target=p.locator('.work-endpoint-fields label').first(),field=p.getByLabel('Start date',{exact:true}),materials=()=>target.evaluate(e=>({background:getComputedStyle(e).backgroundColor,boundary:getComputedStyle(e).boxShadow,filter:getComputedStyle(e).filter,section:getComputedStyle(e.closest('.editor-work')).backgroundColor}));
   await p.mouse.move(0,0);await p.waitForTimeout(180);r.rest=await materials();await p.locator('#task-schedule-options').screenshot({path:out+r.theme+'-rest.png'});
   await target.hover();await p.waitForTimeout(180);r.hover=await materials();await p.locator('#task-schedule-options').screenshot({path:out+r.theme+'-hover.png'});
   await p.mouse.down();r.press=await materials();await p.locator('#task-schedule-options').screenshot({path:out+r.theme+'-press.png'});await p.mouse.up();await p.keyboard.press('Escape');
   if(!await p.locator('#task-modal').evaluate(e=>e.open))throw Error('Native picker Escape closed editor');
   await field.focus();r.focus=await field.evaluate(e=>({focused:e===document.activeElement,outline:getComputedStyle(e).outlineStyle,color:getComputedStyle(e).color}));await p.locator('#task-schedule-options').screenshot({path:out+r.theme+'-focus.png'});
   if(r.rest.background===r.rest.section||r.rest.boundary==='none'||r.hover.background===r.rest.background||r.press.filter==='none'||!r.focus.focused||r.focus.outline==='none')throw Error('Missing interaction state');
   await p.locator('[data-clear-work-time]').click();await p.waitForFunction(()=>!document.querySelector('#task-schedule-options').open);await p.locator('#task-schedule-options summary').click();await p.waitForFunction(()=>document.querySelector('#task-schedule-options').open&&!document.querySelector('#task-schedule-options').dataset.uiExpansion);
   await p.mouse.move(0,0);await p.waitForTimeout(180);r.empty=await materials();await p.locator('#task-schedule-options').screenshot({path:out+r.theme+'-empty.png'});if(r.empty.background===r.empty.section||await field.inputValue()!=='')throw Error('Empty field lost resting cue');
   r.status='PASS';
  }catch(e){r.status='FAIL';r.error=e.message;await p.screenshot({path:out+r.theme+'-state-failure.png'}).catch(()=>{});}finally{await c.close();}results.push(r);
 }return{runtime:browser.version(),input:'mouse/keyboard in isolated local browser storage',results};
}
