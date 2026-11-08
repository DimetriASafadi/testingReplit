/** Actual app smoke checks in a disposable profile, never the player's save.
 * Software WebGL timings/texture estimates are NOT Android performance measurements. */
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),url=process.argv[2];
if(!url)throw Error('Supply the development preview URL');
const out=resolve('../generated-artifacts/start-choice-review');await mkdir(out,{recursive:true});
const profile=await mkdtemp(join(tmpdir(),'gaza-start-choice-'));
const chrome=spawn('chromium',['--headless','--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'],{stdio:'ignore'});
let socket;
try{
  let port;
  for(let i=0;i<100;i++){try{port=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];break;}catch{await sleep(100);}}
  assert.ok(port);
  const tabs=await(await fetch(`http://localhost:${port}/json/list`)).json();
  socket=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
  await new Promise((yes,no)=>{socket.onopen=yes;socket.onerror=no;});
  let id=0;const pending=new Map(),errors=[];
  socket.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result);}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);};
  const send=(method,params={})=>new Promise((resolve,reject)=>{pending.set(++id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});
  const ev=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
  const wait=async(expression,timeout=120000)=>{const end=Date.now()+timeout;while(Date.now()<end){if(await ev(expression))return;await sleep(200);}throw Error('Timeout '+expression+': '+await ev('document.body.innerText.slice(0,900)'));};
  const viewport=(width,height)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
  const shot=async name=>{const {data}=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await writeFile(join(out,name+'.png'),Buffer.from(data,'base64'));};
  const click=selector=>ev(`document.querySelector(${JSON.stringify(selector)}).click();true`);
  const checkControls=async()=>{
    const result=await ev(`(()=>{const selectors=['.cn-tog','.hud-top [data-a=map]','.sound-toggle','.zoom button','.wheel-fab','.dock button:not(:disabled)'];const controls=selectors.flatMap(s=>Array.from(document.querySelectorAll(s))).filter(n=>n.getClientRects().length);const rect=n=>{const r=n.getBoundingClientRect();return{x:r.x,y:r.y,right:r.right,bottom:r.bottom,w:r.width,h:r.height}};const boxes=controls.map(n=>({name:n.getAttribute('aria-label')||n.textContent.trim(),r:rect(n),clickable:n.contains(document.elementFromPoint(n.getBoundingClientRect().x+n.clientWidth/2,n.getBoundingClientRect().y+n.clientHeight/2))}));const overlaps=[];for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const a=boxes[i].r,b=boxes[j].r;if(Math.min(a.right,b.right)-Math.max(a.x,b.x)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>1)overlaps.push([boxes[i].name,boxes[j].name]);}return{boxes,overlaps}})()`);
    assert.deepEqual(result.overlaps,[],'controls overlap: '+JSON.stringify(result));
    assert.ok(result.boxes.every(b=>b.clickable&&b.r.x>=-1&&b.r.y>=-1&&b.r.right<=awaitWidth+1&&b.r.bottom<=awaitHeight+1),JSON.stringify(result));
  };
  let awaitWidth=390,awaitHeight=844;
  const size=viewport;
  const resize=async(w,h)=>{awaitWidth=w;awaitHeight=h;await size(w,h);};
  await send('Runtime.enable');await send('Page.enable');await viewport(390,844);
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`Object.defineProperty(window,'Phaser',{configurable:true,get(){return this.__reviewPhaser},set(value){this.__reviewPhaser=value;const Game=value.Game;value.Game=new Proxy(Game,{construct(target,args){const game=Reflect.construct(target,args);window.__reviewGame=game;return game;}})}});`});
  await send('Page.navigate',{url});
  await wait(`!!document.querySelector('[data-lang=en]')`);await click('[data-lang=en]');
  await wait(`!!document.querySelector('[data-a=enter]')`);
  for(const [district,cancel] of [['rimal','close'],['karama','escape']]){
    await click(`[data-a=pick-d][data-id="${district}"]`);await click('[data-a=enter]');
    await wait(`!!document.querySelector('[data-a=diff-confirm]')`);
    if(cancel==='close')await click('[data-k=close-dlg]');
    else{await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});}
    await wait(`!!document.querySelector('#world')&&!document.querySelector('dialog[open]')`);
    await sleep(500);
    assert.equal(await ev(`JSON.parse(localStorage.getItem('newgaza2d-save-v1')).campaignStart`),null);
    assert.equal(await ev(`document.querySelectorAll('.ladder .open').length`),12);
  }
  await click('[data-a=pick-d][data-id=karama]');await click('[data-a=enter]');
  await wait(`!!document.querySelector('[data-a=diff-pick]')`);
  await click('[data-a=diff-pick][data-id=easy]');await click('[data-a=diff-confirm]');
  const ready=`window.__reviewGame?.scene?.getScene('city')?.worldReady&&window.__reviewGame.textures.getTextureKeys().length>20&&!!document.querySelector('.dock')&&document.getElementById('city-status').hidden`;
  await wait(ready);
  assert.equal(await ev(`JSON.parse(localStorage.getItem('newgaza2d-save-v1')).campaignStart`),'karama');
  await click('[data-a=dlg][data-id=wheel]');
  await wait(`!!document.querySelector('.wheel-disc .wu')`);
  const labels=await ev(`Array.from(document.querySelectorAll('.wheel-disc .wu'),n=>n.textContent)`);
  assert.ok(labels.length>=8);assert.doesNotMatch(labels.join(' '),/[\u0600-\u06ff]/u);
  console.log('English wheel labels:',labels);await shot('wheel-en');await click('[data-k=close-dlg]');
  await click('[data-a=hide-obj]');
  const sizes=[[320,568],[390,844],[640,360],[844,390],[928,426],[960,360],[768,1024]];
  for(const [width,height] of sizes){
    await resize(width,height);await sleep(350);
    const layout=await ev(`(()=>{const d=document.querySelector('.dock'),r=d.getBoundingClientRect(),rect=n=>{const b=n.getBoundingClientRect();return{x:b.x,y:b.y,w:b.width,h:b.height,right:b.right,bottom:b.bottom}},tog=document.querySelector('.cn-tog'),sound=document.querySelector('.sound-toggle');return{dock:rect(d),scroll:[d.scrollWidth,d.clientWidth,d.scrollHeight,d.clientHeight],buttons:Array.from(d.querySelectorAll('button'),rect),needs:rect(tog),sound:rect(sound),soundBottom:getComputedStyle(sound).bottom,soundVariable:getComputedStyle(sound).getPropertyValue('--sound-city-bottom')}})()`);
    assert.equal(layout.buttons.length,6);
    assert.ok(layout.scroll[0]<=layout.scroll[1]+1&&layout.scroll[2]<=layout.scroll[3]+1,JSON.stringify(layout));
    assert.ok(layout.dock.x>=0&&layout.dock.right<=width+1&&layout.dock.bottom<=height+1);
    assert.ok(layout.dock.y>height*.65,JSON.stringify(layout));
    for(const b of layout.buttons){assert.ok(b.x>=layout.dock.x&&b.right<=layout.dock.right+1&&b.h>=44&&b.w>=44,JSON.stringify(b));}
    assert.ok(layout.needs.bottom<layout.dock.y,'needs must not cover toolbar');
    assert.ok(layout.sound.bottom<layout.dock.y,'sound must not cover toolbar: '+JSON.stringify(layout));
    await checkControls();
    for(let i=0;i<2;i++){
      await click('.cn-tog');await sleep(350);await checkControls();
      if(height<width)await shot(`needs-${i===0?'collapsed':'expanded'}-${width}x${height}`);
    }
    await shot(`toolbar-${width}x${height}`);console.log('Toolbar',width,height,layout);
  }
  await viewport(390,844);await click('[data-a=map]');
  await wait(`!!document.querySelector('#world')`);
  assert.equal(await ev(`document.querySelectorAll('.ladder .open').length`),1);
  await send('Page.reload');await wait(`!!document.querySelector('#world')`);
  assert.equal(await ev(`document.querySelectorAll('.ladder .open').length`),1);
  await click('[data-a=pick-d][data-id=karama]');await click('[data-a=enter]');await wait(ready);
  await ev(`window.__reviewGame.registry.get('hooks').onSelect(0);true`);
  await wait(`document.querySelectorAll('.cat-item').length>40`);
  const ids=await ev(`Array.from(document.querySelectorAll('.cat-item'),n=>n.dataset.id)`);
  await click('[data-a=pickb][data-id=housing_complex]');
  await wait(`!!document.querySelector('.build-detail')`);
  assert.match(await ev(`document.querySelector('.build-detail').innerText`),/20,000/);
  for(const [width,height] of sizes){
    await resize(width,height);await sleep(250);
    const r=await ev(`(()=>{const s=document.querySelector('.sheet').getBoundingClientRect(),d=document.querySelector('.dock').getBoundingClientRect();return{x:s.x,y:s.y,right:s.right,bottom:s.bottom,dockTop:d.y,detail:document.querySelector('.build-detail').clientHeight}})()`);
    assert.ok(r.x>=0&&r.y>=0&&r.right<=width+1&&r.bottom<r.dockTop&&r.detail>40,JSON.stringify(r));
    console.log('Detail',width,height,r);await shot(`detail-${width}x${height}`);
  }
  const s=JSON.parse(await ev(`JSON.stringify(window.__reviewGame.registry.get('hooks').getState())`)),d=s.districts.find(d=>d.id==='karama');
  d.camera=null;
  d.plots.forEach((p,i)=>Object.assign(p,{status:i<12?'building':'built',buildingId:ids[i%ids.length],orientation:i%4,startedAt:s.lastSeen,endsAt:s.lastSeen+(i<12?120000:0),incomeAt:s.lastSeen,incomeFactor:1}));
  d.projects.forEach(p=>Object.assign(p,{status:'complete',gemRewarded:true}));
  // pagehide persists live state: seed that state too, not only localStorage,
  // otherwise the unload handler would silently overwrite this synthetic city.
  await ev(`Object.assign(window.__reviewGame.registry.get('hooks').getState(),${JSON.stringify(s)});localStorage.setItem('newgaza2d-save-v1',${JSON.stringify(JSON.stringify(s))});true`);
  await viewport(844,390);await send('Page.reload');await wait(ready);await sleep(1000);
  assert.equal(await ev(`window.__reviewGame.registry.get('hooks').getState().districts.find(d=>d.id==='karama').plots.filter(p=>p.status==='built'||p.status==='building').length`),d.plots.length);
  await shot('mixed-construction-city');
  await ev(`(()=>{const sc=window.__reviewGame.scene.getScene('city');sc.cameras.main.setZoom(sc.minimumZoom);sc.centerOverview();})()`);
  await sleep(300);await shot('mixed-city-overview');
  const stats=await ev(`(()=>{const tx=window.__reviewGame.textures.getTextureKeys().map(k=>window.__reviewGame.textures.get(k));return{textures:tx.length,rgba:tx.reduce((a,t)=>a+t.source.reduce((v,s)=>v+s.width*s.height*4,0),0),maxEdge:Math.max(...tx.flatMap(t=>t.source.map(s=>Math.max(s.width,s.height))))}})()`);
  assert.ok(stats.rgba<300*1024*1024&&stats.maxEdge<=4096,JSON.stringify(stats));
  console.log('Full city texture estimate (not measured RAM)',stats);
  await click('[data-a=map]');await wait(`!!document.querySelector('[data-a=language]')`);
  await click('[data-a=language]');await click('[data-lang=ar]');
  await wait(`document.documentElement.lang==='ar'&&!!document.querySelector('[data-a=enter]')`);
  await click('[data-a=pick-d][data-id=karama]');await click('[data-a=enter]');await wait(ready);
  for(const [width,height] of sizes){
    await resize(width,height);await sleep(250);
    const result=await ev(`(()=>{const d=document.querySelector('.dock'),r=d.getBoundingClientRect(),s=document.querySelector('.sound-toggle').getBoundingClientRect();return{right:r.right,bottom:r.bottom,top:r.top,soundBottom:s.bottom,scroll:d.scrollWidth-d.clientWidth,buttons:Array.from(d.querySelectorAll('button'),b=>({w:b.clientWidth,scroll:b.scrollWidth,text:b.innerText}))}})()`);
    assert.ok(result.scroll<=1&&result.right<=width+1&&result.bottom<=height+1&&result.soundBottom<result.top,JSON.stringify(result));
    assert.ok(result.buttons.every(b=>b.scroll<=b.w+1),JSON.stringify(result.buttons));
    await checkControls();
    for(let i=0;i<2;i++){await click('.cn-tog');await sleep(350);await checkControls();}
    await shot(`toolbar-ar-${width}x${height}`);console.log('Arabic toolbar',width,height,result);
  }
  assert.equal(errors.length,0,JSON.stringify(errors));
  await writeFile(join(out,'result.json'),JSON.stringify({labels,sizes,stats,errors},null,2));
  console.log('PASS — choice cancellation, first-start persistence, bilingual wheel, six-button toolbar, details, mixed construction city');
}finally{
  socket?.close();chrome.kill('SIGTERM');await new Promise(r=>chrome.once('exit',r));
  await rm(profile,{recursive:true,force:true,maxRetries:4,retryDelay:100});
}
