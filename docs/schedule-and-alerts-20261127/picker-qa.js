async(page)=>{
 const browser=page.context().browser(),out='/Users/bobbyzhang/Documents/ChatGPT/Duck Plan/DuckPlan-original-duck-preview/docs/schedule-and-alerts-20261127/',results=[];
 for(const [name,width,height] of [['small',320,568],['phone',390,844],['landscape',844,390]]){
  const c=await browser.newContext({viewport:{width,height},hasTouch:true,locale:'en-US',serviceWorkers:'block'}),p=await c.newPage(),r={name,viewport:[width,height]};p.setDefaultTimeout(10000);
  try{
   await p.goto('http://127.0.0.1:8798/#tasks');await p.waitForFunction(()=>{try{return workAlertContextReady}catch{return false}});
   const id=await p.evaluate(async()=>{const t=await store.upsertItem({title:'Native picker containment',scheduledStart:'2026-11-27T11:00',durationMinutes:60});return t.id;});
   const open=async()=>{await p.locator('#all-task-list .task-select[data-edit-task="'+id+'"]').tap();await p.waitForFunction(()=>document.querySelector('#calendar-task-preview')?.open&&!document.querySelector('#calendar-task-preview').dataset.popupMotion);await p.locator('#calendar-preview-edit').tap();await p.waitForFunction(()=>document.querySelector('#task-modal').open&&!document.querySelector('#task-modal').dataset.popupMotion);};await open();
   r.hits=[];
   for(const label of await p.locator('.work-endpoint-fields label').all()){
    await label.evaluate(el=>el.scrollIntoView({block:"center"}));
    r.hits.push(await label.evaluate(e=>{const b=e.getBoundingClientRect();return {name:e.querySelector('input').name,left:document.elementFromPoint(b.x+5,b.y+b.height/2)?.name,right:document.elementFromPoint(b.right-5,b.y+b.height/2)?.name};}));
   }
   if(r.hits.some(e=>e.name!==e.left||e.name!==e.right))throw Error('Date/time hit areas overlap');
   const time=p.getByLabel('Start time',{exact:true});await p.locator('.work-endpoint-fields label').nth(1).tap();await p.screenshot({path:out+name+'-native-time.png'});
   r.before=await time.inputValue();await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');await p.waitForTimeout(450);r.after=await time.inputValue();r.enterClosedEditor=!await p.locator('#task-modal').evaluate(e=>e.open);
   if(r.after===r.before)throw Error('Native picker did not accept keyboard selection');
   if(await p.locator('#task-modal').evaluate(e=>e.open))await p.locator('#close-task-modal').tap();await p.waitForFunction(()=>!document.querySelector('#task-modal').open);await open();await p.getByLabel('End time',{exact:true}).focus();await p.screenshot({path:out+name+'-native-focus.png'});
   r.status='PASS';
  }catch(e){r.status='FAIL';r.error=e.message;await p.screenshot({path:out+name+'-native-failure.png'}).catch(()=>{});}finally{await c.close();}results.push(r);
 }return {runtime:browser.version(),input:'emulated touch and keyboard; synthetic local data',results};
}
