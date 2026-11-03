/**
 * Optional, dependency-free Chrome verification of the real opening screen.
 * Run after the preview build: node tests/render/boot-runtime.mjs <preview URL>
 * Never changes game saves; Chrome uses a new disposable profile.
 */
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const esbuild = createRequire(require.resolve('vite/package.json'))('esbuild');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const root = resolve(import.meta.dirname, '../..');
const url = process.argv[2];
if (!url) throw new Error('Supply the running game preview URL.');
const output = resolve(root, '../generated-artifacts/boot-review');
const fixture = join(root, '.preview-dist/__boot-review');
const profile = await mkdtemp(join(tmpdir(), 'newgaza-boot-'));
await mkdir(output, { recursive: true });
await mkdir(fixture, { recursive: true });
esbuild.buildSync({ entryPoints: [join(root, 'src/boot-screen.ts')], outfile: join(fixture, 'controller.js'), bundle: true, format: 'esm' });
const source = await readFile(join(root, 'index.html'), 'utf8');
await writeFile(join(fixture, 'index.html'), source.replaceAll('%BASE_URL%', '/')
  .replace(/<script type="module" src="\/src\/entry.ts"><\/script>/, `<script type="module">
    import {startBootScreen} from './controller.js';
    window.bootReview=startBootScreen();window.bootReview.progress(.42);
  </script>`));
const chrome = spawn('chromium', [
  '--headless', '--no-sandbox', '--disable-dev-shm-usage', '--no-first-run',
  '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank',
], { stdio: 'ignore' });
let socket;
try {
  let port;
  for (let i = 0; i < 100; i++) {
    try { port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; break; }
    catch { await sleep(100); }
  }
  assert.ok(port, 'Chrome should start');
  const tabs = await (await fetch(`http://localhost:${port}/json/list`)).json();
  socket = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((done, fail) => { socket.onopen = done; socket.onerror = fail; });
  let id = 0;
  const pending = new Map(), exceptions = [];
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.id) {
      const item = pending.get(message.id); pending.delete(message.id);
      if (message.error) item.reject(new Error(JSON.stringify(message.error)));
      else item.resolve(message.result);
    } else if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params.exceptionDetails);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    pending.set(++id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async expression => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
    return r.result.value;
  };
  const wait = async (expression, timeout = 15000) => {
    const end = Date.now() + timeout;
    while (Date.now() < end) { if (await evaluate(expression)) return; await sleep(150); }
    throw new Error(`Timed out: ${expression}; ${await evaluate('document.body.innerText.slice(0,500)')}`);
  };
  const viewport = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
  await send('Page.enable'); await send('Runtime.enable');
  await viewport(390, 844);
  await send('Page.navigate', { url: new URL('__boot-review/index.html', url).href });
  await wait(`window.bootReview && document.getElementById('boot').classList.contains('boot-art-ready')`);
  const instances = await evaluate(`Array.from(document.querySelectorAll('.boot-art img'),i=>({src:i.currentSrc,ok:i.complete&&i.naturalWidth>0,w:i.naturalWidth,h:i.naturalHeight}))`);
  // Cloth sections may reuse one decoded image; count unique resources rather
  // than treating each clipped DOM instance as a separately decoded asset.
  assert.ok(instances.every(i => i.ok), 'Every visible image instance must decode');
  const art = Array.from(new Map(instances.map(i => [i.src, i])).values());
  assert.ok(art.length >= 9 && art.every(i => i.ok), 'All real art layers must decode');
  assert.ok(art.reduce((sum, i) => sum + i.w * i.h * 4, 0) <= 12 * 1024 * 1024, 'Decoded art budget');
  await sleep(3000); // Isolated fixture only; production never waits for animation.
  const cloth = await evaluate(`(()=>{
    const sections=Array.from(document.querySelectorAll('.bf'));
    if(sections.length!==5)return null;
    const animations=sections.flatMap(s=>s.getAnimations());
    animations.forEach(a=>a.pause());
    const width=document.querySelector('.bl-flag').getBoundingClientRect().width;
    let maxSeam=0,tipMin=Infinity,tipMax=-Infinity;
    for(let sample=0;sample<32;sample++){
      animations.forEach(a=>a.currentTime=sample*2600/32);
      const states=sections.map(s=>{
        const c=getComputedStyle(s);return {m:new DOMMatrix(c.transform==='none'?undefined:c.transform),x:parseFloat(c.transformOrigin)};
      });
      const y=(state,x)=>state.m.b*(x-state.x)+state.m.f;
      [.715,.77,.825,.88].forEach((x,i)=>maxSeam=Math.max(maxSeam,Math.abs(y(states[i],x*width)-y(states[i+1],x*width))));
      const tip=y(states[4],.962*width);tipMin=Math.min(tipMin,tip);tipMax=Math.max(tipMax,tip);
    }
    // Imperative play() would override CSS animation-play-state in later pause
    // checks. Recreate just these sampled animations under CSS ownership.
    sections.forEach(s=>s.style.animationName='none');
    void sections[0].offsetWidth;
    sections.forEach(s=>s.style.removeProperty('animation-name'));
    return {maxSeamPx:maxSeam,flyTravelPx:tipMax-tipMin};
  })()`);
  assert.ok(cloth && cloth.maxSeamPx < .25 && cloth.flyTravelPx > 4, `Continuous, visible cloth wave: ${JSON.stringify(cloth)}`);
  console.log('Flag wave over 32 phases:', cloth);
  await send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const motion = await evaluate(`new Promise(resolve=>{
    const times=[],start=performance.now();let previous=start;
    function frame(now){times.push(now-previous);previous=now;
      if(now-start<1800){requestAnimationFrame(frame);return}
      const sorted=times.slice(1).sort((a,b)=>a-b);
      resolve({frames:times.length,fps:Math.round(times.length*1000/(now-start)),p95FrameMs:sorted[Math.floor(sorted.length*.95)]});
    }requestAnimationFrame(frame);
  })`);
  await send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log('Isolated motion, 4x CPU slowdown:', motion);
  for (const [width, height] of [[320,568],[390,844],[640,360],[844,390],[768,1024],[1440,900]]) {
    await viewport(width, height); await sleep(100);
    const bounds = await evaluate(`Array.from(document.querySelectorAll('.boot-art,#boot-msg,.boot-track,#boot-percent'),e=>{
      const r=e.getBoundingClientRect();return {name:e.id||e.className,x:r.x,y:r.y,right:r.right,bottom:r.bottom,w:r.width,h:r.height};
    })`);
    for (const box of bounds) assert.ok(box.x >= -1 && box.y >= -1 && box.right <= width+1 && box.bottom <= height+1 && box.w>0 && box.h>0, `${width}x${height}: ${JSON.stringify(box)}`);
    console.log(`Layout ${width}x${height}: fits`);
  }
  await viewport(390,844);
  await writeFile(join(output, 'mobile.png'), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data,'base64'));
  assert.equal(await evaluate(`document.getElementById('boot-percent').textContent`), '42٪');
  await evaluate(`document.getElementById('boot').classList.add('boot-paused');true`);
  assert.equal(await evaluate(`document.getAnimations().filter(a=>a.playState==='running').length`), 0);
  await evaluate(`document.getElementById('boot').classList.remove('boot-paused');true`);
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  assert.equal(await evaluate(`document.getAnimations().filter(a=>a.playState==='running').length`), 0);
  await send('Emulation.setEmulatedMedia', { features: [] });
  await evaluate(`window.bootReview.error('تعذر تحميل ملف اختبار. أعد المحاولة.');true`);
  assert.ok(await evaluate(`document.querySelector('#boot-err button') && document.getElementById('boot').classList.contains('boot-error')`));
  assert.equal(await evaluate(`document.getAnimations().filter(a=>a.playState==='running').length`), 0);
  for (const [width,height] of [[640,360],[844,390],[390,844]]) {
    await viewport(width,height); await sleep(100);
    const box = await evaluate(`(()=>{const r=document.querySelector('.boot-card').getBoundingClientRect();return {top:r.top,bottom:r.bottom}})()`);
    assert.ok(box.top >= 0 && box.bottom <= height+1, `Error-state fit ${width}x${height}: ${JSON.stringify(box)}`);
  }
  await evaluate('window.bootReview.finish();true');
  assert.equal(await evaluate(`document.getElementById('boot')===null`), true);
  assert.equal(await evaluate('document.getAnimations().length'), 0);
  console.log('Progress, reduced motion, error, immediate exit: passed');
  // Real cold startup, not the isolated decorative composition.
  await send('Page.navigate', { url });
  await wait(`!document.getElementById('boot') && !!document.querySelector('#world button[data-a="enter"], #hud')`, 90000);
  assert.equal(await evaluate(`!!document.querySelector('#world button[data-a="enter"]:not(:disabled), #hud')`), true);
  assert.equal(exceptions.length, 0, JSON.stringify(exceptions));
  console.log('Real game cold boot: usable map/HUD reached, opening removed, no runtime exceptions');
  await writeFile(join(output, 'report.json'), JSON.stringify({ art, cloth, motion, exceptions, result: 'passed' }, null, 2));
} finally {
  socket?.close();
  chrome.kill('SIGTERM');
  if (!process.argv.includes('--keep-fixture')) await rm(fixture, { recursive: true, force: true });
  // Chrome may need a moment to close its profile files.
  await sleep(300);
  await rm(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
}
