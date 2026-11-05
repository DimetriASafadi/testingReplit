/** Optional actual-app layout/localization inspection, in a disposable browser.
 * No real user save is read/modified. Not a physical Android performance claim. */
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const url=process.argv[2];if(!url)throw Error('Supply running preview URL');
const output=resolve('../generated-artifacts/city-mobile-review');await mkdir(output,{recursive:true});
const profile=await mkdtemp(join(tmpdir(),'gaza-city-review-'));
const chrome=spawn('chromium',['--headless','--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'],{stdio:'ignore'});
let socket;
try{
  let port;for(let i=0;i<100;i++){try{port=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];break;}catch{await sleep(100);}}
  assert.ok(port);
  const tabs=await(await fetch(`http://localhost:${port}/json/list`)).json();
  socket=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
  await new Promise((yes,no)=>{socket.onopen=yes;socket.onerror=no;});
  let id=0;const pending=new Map(),errors=[];
  socket.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);if(m.error)p.reject(Error(JSON.stringify(m.error)));else p.resolve(m.result);}
    else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);};
  const send=(method,params={})=>new Promise((resolve,reject)=>{pending.set(++id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});
  const ev=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
  const wait=async(expression,timeout=90000)=>{const end=Date.now()+timeout;while(Date.now()<end){if(await ev(expression))return;await sleep(250);}throw Error(`Timeout ${expression}: ${await ev('document.body.innerText.slice(0,1500)')}`);};
  const shot=async name=>writeFile(join(output,name+'.png'),Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
  const viewport=(width,height)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
  await send('Runtime.enable');await send('Page.enable');await viewport(390,844);
  // Browser-only constructor instrumentation, not a shipped debug/cheat API.
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`Object.defineProperty(window,'Phaser',{configurable:true,get(){return this.__reviewPhaser},set(value){this.__reviewPhaser=value;const Game=value.Game;value.Game=new Proxy(Game,{construct(target,args){const game=Reflect.construct(target,args);window.__reviewGame=game;return game;}})}});`});
  await send('Page.navigate',{url});
  await wait(`!!document.querySelector('[data-lang=en]')`);
  await shot('language');
  await ev(`document.querySelector('[data-lang=en]').click()`);
  await wait(`!!document.querySelector('[data-a=enter]')`);
  await shot('world-en');
  console.log('World English remaining Arabic:',await ev(`document.getElementById('world').innerText.match(/[\\u0600-\\u06ff][\\u0600-\\u06ff\\s]*/g)`));
  await ev(`document.querySelector('[data-a=enter]').click()`);
  await wait(`!!document.querySelector('[data-a=diff-pick]')`);
  console.log('Difficulty text',await ev(`document.querySelector('dialog').innerText`));
  console.log('Buttons',await ev(`Array.from(document.querySelectorAll('dialog button'),e=>({a:e.dataset.a,id:e.dataset.id,text:e.innerText}))`));
  await shot('difficulty-en');
  await ev(`document.querySelector('[data-a=diff-pick][data-id=easy]').click();document.querySelector('[data-a=diff-confirm]').click();true`);
  await wait(`window.__reviewGame?.scene?.getScene('city')?.worldReady&&!!document.querySelector('#hud .dock')&&document.getElementById('city-status').hidden`);
  console.log('Fresh city plots',await ev(`window.__reviewGame.registry.get('hooks').getState().districts[0].plots.length`));
  const stats=()=>ev(`(()=>{const g=window.__reviewGame,tx=g.textures.getTextureKeys().map(k=>g.textures.get(k));return{textures:tx.length,rgba:tx.reduce((n,t)=>n+t.source.reduce((a,s)=>a+s.width*s.height*4,0),0),maxEdge:Math.max(...tx.flatMap(t=>t.source.map(s=>Math.max(s.width,s.height))))}})()`);
  const remaining=()=>ev(`(()=>{const root=document.querySelector('dialog[open]')||document.querySelector('.sheet')||document.querySelector('#hud');return root?.innerText.match(/[\\u0600-\\u06ff][\\u0600-\\u06ff\\s]*/g)})()`);
  await ev(`window.__reviewGame.registry.get('hooks').onSelect(0);true`);
  await wait(`document.querySelectorAll('.cat-item').length>40`);
  console.log('Catalog remaining',await remaining());
  if(process.env.CATALOG_ONLY==='1'){
    await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
    for(const [width,height] of [[320,568],[390,844],[640,360]]){
      await viewport(width,height);await sleep(200);
      await ev(`document.querySelector('.cat-scroll').scrollTop=0`);
      const box=await ev(`(()=>{const s=document.querySelector('.cat-scroll'),r=s.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height,client:s.clientHeight,total:s.scrollHeight,overflow:getComputedStyle(s).overflowY}})()`);
      assert.equal(box.overflow,'auto');assert.ok(box.client>=40,JSON.stringify(box));assert.ok(box.total>box.client);
      console.log('Catalog geometry',width,height,box,await ev(`document.elementFromPoint(${box.x+box.w*.55},${box.y+box.h-10})?.outerHTML.slice(0,240)`));
      let swipes=0;
      for(;swipes<140;swipes++){
        if(await ev(`(()=>{const s=document.querySelector('.cat-scroll');return s.scrollTop+s.clientHeight>=s.scrollHeight-3})()`))break;
        const x=box.x+box.w*.55,from=box.y+box.h-8,to=box.y+8;
        await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:from}]});
        for(let step=1;step<=5;step++){await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:from+(to-from)*step/5}]});await sleep(16);}
        await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await sleep(65);
      }
      await shot(`catalog-touch-progress-${width}x${height}`);
      assert.ok(swipes<140,'Touch gestures must reach the last card: '+await ev(`(()=>{const s=document.querySelector('.cat-scroll');return JSON.stringify({top:s.scrollTop,total:s.scrollHeight,client:s.clientHeight})})()`));
      const last=await ev(`(()=>{const items=document.querySelectorAll('.cat-item'),e=items[items.length-1],r=e.getBoundingClientRect(),s=document.querySelector('.cat-scroll').getBoundingClientRect();return{id:e.dataset.id,top:r.top,bottom:r.bottom,scrollTop:s.top,scrollBottom:s.bottom}})()`);
      assert.ok(last.top>=last.scrollTop-2&&last.bottom<=last.scrollBottom+2,JSON.stringify(last));
      await shot(`catalog-touch-bottom-${width}x${height}`);
      await ev(`(()=>{const cards=document.querySelectorAll('.cat-item');cards[cards.length-1].click()})()`);
      assert.equal(await ev(`!!document.querySelector('.build-detail')`),true);
      console.log('Touch catalog reached last card',width,height,swipes,last.id);
      await ev(`window.__reviewGame.registry.get('hooks').onSelect(0);true`);
      await wait(`document.querySelectorAll('.cat-item').length>40&&!document.querySelector('.has-pick')`);
    }
    assert.deepEqual(errors,[]);console.log('Portrait and landscape touch scrolling passed.');
  }else{
  await ev(`document.querySelector('[data-a=pickb][data-id=school]').click()`);
  console.log('Detail remaining',await remaining());
  for(const [width,height] of [[320,568],[390,844],[640,360],[844,390],[768,1024]]){
    await viewport(width,height);await sleep(160);
    await shot(`detail-${width}x${height}`);
    const layout=await ev(`(()=>{const r=document.querySelector('.sheet').getBoundingClientRect(),b=document.querySelector('.build-detail');return{sheet:[r.x,r.y,r.right,r.bottom],detailHeight:b?.clientHeight,detailScroll:b?.scrollHeight,body:document.querySelector('.sheet-body').getBoundingClientRect().height}})()`);
    console.log('Detail layout',width,height,layout);
    assert.ok(layout.sheet[0]>=-1&&layout.sheet[1]>=-1&&layout.sheet[2]<=width+1&&layout.sheet[3]<=height+1);
  }
  await viewport(390,844);
  await ev(`document.querySelector('[data-a=close-sheet]').click();document.querySelector('[data-id=needs][data-a=dlg]').click();true`);
  console.log('Needs remaining',await remaining());await shot('needs-en');
  await ev(`document.querySelector('[data-a=close-dlg]').click();true`);
  console.log('Initial texture stats',await stats());
  // Seed only this disposable browser with a varied fully populated saved city.
  const saved=await ev(`JSON.stringify(window.__reviewGame.registry.get('hooks').getState())`);
  const s=JSON.parse(saved),d=s.districts[0];
  const catalog=await ev(`Array.from(document.querySelectorAll('.cat-item'),e=>e.dataset.id)`);
  // Get all ids from the previously closed catalog by briefly opening it.
  await ev(`window.__reviewGame.registry.get('hooks').onSelect(0);true`);
  const ids=await ev(`Array.from(document.querySelectorAll('.cat-item'),e=>e.dataset.id)`);
  assert.ok(ids.length>40);
  d.camera=null;
  d.plots.forEach((p,i)=>Object.assign(p,{status:'built',buildingId:ids[i%ids.length],orientation:i%4,startedAt:s.lastSeen-30000,endsAt:s.lastSeen,incomeAt:s.lastSeen,incomeFactor:1}));
  d.projects.forEach(p=>Object.assign(p,{status:'complete',gemRewarded:true}));
  const dense=JSON.stringify(s);
  await ev(`localStorage.setItem('newgaza2d-save-v1',${JSON.stringify(dense)});true`);
  let initialDense;
  for(let run=0;run<3;run++){
    const started=Date.now();await send('Page.reload');
    await wait(`window.__reviewGame?.scene?.getScene('city')?.worldReady&&!!document.querySelector('#hud .dock')&&document.getElementById('city-status').hidden`,120000);
    const textures=await stats();if(!initialDense)initialDense=textures;
    console.log('Dense reload',run,Date.now()-started,textures);
    assert.ok(textures.maxEdge<=4096);
    assert.ok(textures.rgba<300*1024*1024,'bounded full-catalog texture estimate');
    await sleep(700);
  }
  await shot('dense-city-en');
  await ev(`document.querySelector('[data-a=map]').click();true`);
  await wait(`!!document.querySelector('[data-a=language]')`);
  await ev(`document.querySelector('[data-a=language]').click();document.querySelector('[data-lang=ar]').click();true`);
  await wait(`document.documentElement.lang==='ar'&&!!document.querySelector('[data-a=enter]')`);
  console.log('Restored Arabic wallet',await ev(`localStorage.getItem('newgaza2d-save-v1')&&JSON.parse(localStorage.getItem('newgaza2d-save-v1')).coins`));
  await shot('world-ar');
  await writeFile(join(output,'probe.json'),JSON.stringify({errors},null,2));
  assert.equal(errors.length,0,'no uncaught errors');
  console.log('Saved probe to',output);
  }
}finally{socket?.close();chrome.kill('SIGTERM');await new Promise(r=>chrome.once('exit',r));await rm(profile,{recursive:true,force:true,maxRetries:4,retryDelay:100});}
