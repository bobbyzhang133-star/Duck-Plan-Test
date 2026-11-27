async(page)=>{
 const browser=page.context().browser(),out='/Users/bobbyzhang/Documents/ChatGPT/Duck Plan/DuckPlan-original-duck-preview/docs/shared-time-headings-20261127/',results=[];
 for(const reduced of [false,true])for(const reference of [true,false]){
  const name=(reduced?'reduced':'desktop')+'-'+(reference?'reference':'current'),origin=reference?'http://127.0.0.1:8799':'http://127.0.0.1:8798',c=await browser.newContext({viewport:reduced?{width:390,height:844}:{width:1280,height:900},hasTouch:reduced,reducedMotion:reduced?'reduce':'no-preference',serviceWorkers:'block'}),p=await c.newPage(),r={name,reduced,reference};p.setDefaultTimeout(10000);const act=e=>reduced?e.tap():e.click();
  try{
   await p.goto(origin+'/#tasks');await p.waitForFunction(()=>{try{return workAlertContextReady}catch{return false}});
   await p.evaluate(async()=>store.upsertItem({id:'motion-reference',title:'Shared date and time headings',scheduledStart:'2030-05-02T23:30',durationMinutes:77,dueDate:'2030-05-05',dueTime:'16:15'}));
   const before=await p.evaluate(()=>JSON.stringify(store.listItems().find(t=>t.id==='motion-reference')));
   await act(p.locator('#all-task-list .task-select[data-edit-task="motion-reference"]'));await p.waitForFunction(()=>document.querySelector('#calendar-task-preview')?.open&&!document.querySelector('#calendar-task-preview').dataset.popupMotion);await act(p.locator('#calendar-preview-edit'));await p.waitForFunction(()=>document.querySelector('#task-modal').open);await p.waitForTimeout(reduced?20:70);await p.screenshot({path:out+name+'-opening.png'});
   await p.waitForFunction(()=>document.querySelector('#task-modal').open&&!document.querySelector('#task-modal').dataset.popupMotion);await p.screenshot({path:out+name+'-settled.png'});await act(p.locator('#close-task-modal'));await p.waitForTimeout(reduced?20:70);
   r.closing=await p.locator('#task-modal').evaluate(e=>({open:e.open,phase:e.dataset.popupMotion||null,contentPresent:!!e.querySelector('#task-work-fields')}));await p.screenshot({path:out+name+'-closing.png'});await p.waitForFunction(()=>!document.querySelector('#task-modal').open);
   if(!reduced&&(!r.closing.open||!r.closing.contentPresent))throw Error('Content removed before close motion finished');
   if(reduced&&r.closing.open)throw Error('Reduced motion close still waiting');
   if(before!==await p.evaluate(()=>JSON.stringify(store.listItems().find(t=>t.id==='motion-reference'))))throw Error('View/close wrote task data');
   r.status='PASS';
  }catch(e){r.status='FAIL';r.error=e.message;}finally{await c.close();}results.push(r);
 }return{runtime:browser.version(),input:'desktop mouse / emulated touch',results};
}
