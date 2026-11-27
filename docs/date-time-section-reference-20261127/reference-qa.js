async(page)=>{
 const browser=page.context().browser(),out='/Users/bobbyzhang/Documents/ChatGPT/Duck Plan/DuckPlan-original-duck-preview/docs/date-time-section-reference-20261127/',results=[];
 for(const [name,width,height,locale] of [['small-reference',320,568,'en-US'],['phone-reference',390,844,'en-US'],['landscape-reference',844,390,'en-US'],['phone-24h',390,844,'en-GB']]){
  const c=await browser.newContext({viewport:{width,height},hasTouch:true,locale,serviceWorkers:'block'}),p=await c.newPage(),r={name,viewport:[width,height],locale};p.setDefaultTimeout(10000);
  try{
   await p.goto('http://127.0.0.1:8798/#tasks');await p.waitForFunction(()=>{try{return workAlertContextReady}catch{return false}});
   const id=await p.evaluate(async()=>{const t=await store.upsertItem({title:'Date/time section reference',scheduledStart:'2026-11-27T11:00',durationMinutes:60,dueDate:'2026-11-28',dueTime:'16:15'});return t.id;});
   await p.locator('#all-task-list .task-select[data-edit-task="'+id+'"]').tap();await p.waitForFunction(()=>document.querySelector('#calendar-task-preview')?.open&&!document.querySelector('#calendar-task-preview').dataset.popupMotion);await p.locator('#calendar-preview-edit').tap();await p.waitForFunction(()=>document.querySelector('#task-modal').open&&!document.querySelector('#task-modal').dataset.popupMotion);
   await p.mouse.move(0,0);await p.waitForTimeout(180);r.labels=await p.locator('.work-field-value').allTextContents();
   if(locale==='en-US'&&r.labels.join('|')!=='Friday, Nov 27|11AM|Friday, Nov 27|12PM')throw Error('Reference date/time text mismatch');
   if(locale==='en-GB'&&(r.labels[1]!=='11:00'||r.labels[3]!=='12:00'))throw Error('24h locale lost minutes');
   await p.screenshot({path:out+name+'.png'});
   await p.getByLabel('Start date',{exact:true}).fill('2030-11-27');await p.getByLabel('Start time',{exact:true}).fill('23:39');await p.locator('#task-form [name=title]').focus();await p.mouse.move(0,0);await p.waitForTimeout(180);
   await p.locator('.work-endpoint').first().scrollIntoViewIfNeeded();await p.screenshot({path:out+name+'-long-date.png'});
   r.textBounds=await p.locator('.work-field-value').evaluateAll(es=>es.map(e=>{const range=document.createRange();range.selectNodeContents(e);const box=e.getBoundingClientRect(),rects=[...range.getClientRects()];return{text:e.textContent,contained:rects.every(r=>r.left>=box.left-1&&r.right<=box.right+1&&r.top>=box.top-1&&r.bottom<=box.bottom+1)};}));
   if(r.textBounds.some(e=>!e.contained))throw Error('Long weekday or minute-exact time clipped');
   await p.getByLabel('End time',{exact:true}).focus();await p.screenshot({path:out+name+'-focus.png'});
   r.status='PASS';
  }catch(e){r.status='FAIL';r.error=e.message;await p.screenshot({path:out+name+'-failure.png'}).catch(()=>{});}finally{await c.close();}results.push(r);
 }return{runtime:browser.version(),mode:'isolated local browser storage; emulated touch and keyboard',results};
}
