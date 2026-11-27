async(page)=>{
 const browser=page.context().browser(),out='/Users/bobbyzhang/Documents/ChatGPT/Duck Plan/DuckPlan-original-duck-preview/docs/shared-time-headings-20261127/',results=[],check=(v,m)=>{if(!v)throw Error(m)};
 for(const [name,width,height,touch,dark] of [['small',320,568,true,false],['phone',390,844,true,false],['landscape',844,390,true,false],['ipad',835,1112,true,false],['desktop',1280,900,false,false],['dark',390,844,true,true],['reduced',390,844,true,false]]){
  const r={name,viewport:[width,height],theme:dark?'dark':'light',referenceBuild:'a4d1076',mode:'isolated local storage',sources:{}};
  try{
   for(const reference of [true,false]){
    const key=reference?'reference':'current',origin=reference?'http://127.0.0.1:8799':'http://127.0.0.1:8798',c=await browser.newContext({viewport:{width,height},hasTouch:touch,reducedMotion:name==='reduced'?'reduce':'no-preference',locale:'en-US',serviceWorkers:'block'}),p=await c.newPage();p.setDefaultTimeout(12000);
    const act=e=>touch?e.tap():e.click(),ready=()=>p.waitForFunction(()=>{try{return workAlertContextReady}catch{return false}});
    const open=async()=>{await act(p.locator('#all-task-list .task-select[data-edit-task="compare"]'));await p.waitForFunction(()=>document.querySelector('#calendar-task-preview')?.open&&!document.querySelector('#calendar-task-preview').dataset.popupMotion);await act(p.locator('#calendar-preview-edit'));await p.waitForFunction(()=>document.querySelector('#task-modal').open&&!document.querySelector('#task-modal').dataset.popupMotion);};
    const reload=async()=>{await p.reload();await ready();if(dark)await p.evaluate(()=>document.documentElement.dataset.theme='dark');await open();};
    try{
     await p.goto(origin+'/#tasks');await ready();if(dark)await p.evaluate(()=>document.documentElement.dataset.theme='dark');
     await p.evaluate(async()=>store.upsertItem({id:'compare',title:'Work range with independent deadline and notes',scheduledStart:'2030-05-02T23:30',durationMinutes:77,dueDate:'2030-05-05',dueTime:'16:15',notes:'Preserve these notes'}));await open();await p.mouse.move(0,0);await p.waitForTimeout(180);
     const m=await p.locator('#task-schedule-options').evaluate(e=>{
      const style=(n,props)=>Object.fromEntries(props.map(k=>[k,getComputedStyle(n)[k]])),rect=n=>{const b=n.getBoundingClientRect();return{x:b.x,y:b.y,width:b.width,height:b.height,right:b.right};},type=['fontFamily','fontSize','fontWeight','lineHeight','color'];
      const caption=e.querySelector('.work-column-headings span,.work-endpoint-label');
      return{section:{...style(e,['backgroundColor','borderRadius','borderWidth','boxShadow']),...rect(e)},summary:style(e.querySelector('#task-work-label'),type),icon:style(e.querySelector('.editor-row-icon'),['width','height','color','strokeWidth']),caption:style(caption,type),captions:e.querySelector('.work-column-headings')?[...e.querySelectorAll('.work-column-headings span')].map(n=>n.textContent):[...e.querySelectorAll('.work-endpoint-label')].map(n=>n.textContent),fields:[...e.querySelectorAll('.work-endpoint-fields label')].map(n=>({...style(n,['backgroundColor','borderRadius','boxShadow']),...rect(n),value:n.querySelector('.work-field-value').textContent,typography:style(n.querySelector('.work-field-value'),type),name:n.querySelector('input').getAttribute('aria-label')})),helper:{text:e.querySelector('.field-help').textContent,style:style(e.querySelector('.field-help'),type)},clear:{text:e.querySelector('[data-clear-work-time]').textContent,style:style(e.querySelector('[data-clear-work-time]'),type)},due:style(document.querySelector('#task-deadline-options'),['backgroundColor','borderRadius'])};
     });r.sources[key]=m;await p.screenshot({path:out+name+'-'+key+'-rest.png'});
     if(name==='desktop'||name==='dark'){
      const label=p.locator('.work-endpoint-fields label').first(),mat=()=>label.evaluate(e=>({background:getComputedStyle(e).backgroundColor,filter:getComputedStyle(e).filter,boundary:getComputedStyle(e).boxShadow}));
      await label.hover();await p.waitForTimeout(180);m.hover=await mat();await p.locator('#task-schedule-options').screenshot({path:out+name+'-'+key+'-hover.png'});await p.mouse.down();m.press=await mat();await p.locator('#task-schedule-options').screenshot({path:out+name+'-'+key+'-press.png'});await p.mouse.move(0,0);await p.mouse.up();
      await reload();const input=p.getByLabel('Start date',{exact:true});await input.focus();m.focus=await input.evaluate(e=>({outline:getComputedStyle(e).outlineStyle,outlineColor:getComputedStyle(e).outlineColor,color:getComputedStyle(e).color,value:e.value}));await p.locator('#task-schedule-options').screenshot({path:out+name+'-'+key+'-focus.png'});
      await p.locator('#task-form [name=scheduledTime]').fill('09:00');await p.locator('#task-form [name=scheduledEndTime]').fill('08:00');await act(p.locator('#save-task'));await p.waitForFunction(()=>!document.querySelector('#task-form-error').hidden);m.error=await p.locator('#task-form-error').innerText();await p.screenshot({path:out+name+'-'+key+'-error.png'});
      await reload();await act(p.locator('[data-clear-work-time]'));await p.waitForFunction(()=>!document.querySelector('#task-schedule-options').open&&!document.querySelector('#task-schedule-options').dataset.uiExpansion);await act(p.locator('#task-schedule-options summary'));await p.waitForFunction(()=>document.querySelector('#task-schedule-options').open&&!document.querySelector('#task-schedule-options').dataset.uiExpansion);m.empty=await p.locator('.work-field-value').allTextContents();await p.locator('#task-schedule-options').screenshot({path:out+name+'-'+key+'-empty.png'});
      await reload();await act(p.locator('.work-endpoint-fields label').nth(1));await p.screenshot({path:out+name+'-'+key+'-picker.png'});
     }
    }finally{await c.close();}
   }
   const a=r.sources.reference,b=r.sources.current,same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
   check(same(a.summary,b.summary)&&same(a.icon,b.icon)&&same(a.caption,b.caption),'Summary/icon/caption typography differs from earlier UI');check(same(a.helper,b.helper)&&same(a.clear,b.clear)&&same(a.due,b.due),'Helper/action/Due material changed');
   check(a.section.backgroundColor===b.section.backgroundColor&&a.section.borderRadius===b.section.borderRadius&&a.section.boxShadow===b.section.boxShadow,'Outer material differs');
   check(a.fields.length===4&&b.fields.length===4&&a.fields.every((f,i)=>{const g=b.fields[i];return f.value===g.value&&f.name===g.name&&same(f.typography,g.typography)&&f.backgroundColor===g.backgroundColor&&f.borderRadius===g.borderRadius&&f.boxShadow===g.boxShadow&&Math.abs(f.x-g.x)<1&&Math.abs(f.width-g.width)<1&&f.height===g.height;}),'Field inventory/text/style/width/x differs from restored reference');
   check(a.captions.join(',')==='Start,End'&&b.captions.join(',')==='Date,Time','Incorrect caption replacement');
   if(name==='desktop'||name==='dark'){check(same(a.hover,b.hover)&&same(a.press,b.press)&&same(a.focus,b.focus)&&a.error===b.error&&same(a.empty,b.empty),'Interaction/empty/error state differs');}
   r.approvedDifferences={captions:'Single Date/Time heading replaces Start/End',sectionHeightDelta:b.section.height-a.section.height,row1YDelta:b.fields[0].y-a.fields[0].y,row2YDelta:b.fields[2].y-a.fields[2].y,nativePicker:'Retains current narrow-screen anchor fix'};
   r.status='PASS';
  }catch(e){r.status='FAIL';r.error=e.message;}results.push(r);
 }
 return {runtime:browser.version(),input:'matched viewports; emulated touch or mouse; mouse hover/press and keyboard focus states',results,physicalDevices:'NOT RUN'};
}
