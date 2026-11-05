import test from 'node:test';
import assert from 'node:assert/strict';
import { clampProgress, districtProgressHtml } from '../src/district-progress-ui';
import { newGame, districtProgress } from '../src/engine';
import { districtNeeds } from '../src/community-needs';
const attr=(h:string,n:string)=>h.match(new RegExp(`${n}="([^"]*)"`))?.[1];
test('progress clamps to 0..100 integers',()=>{
  assert.equal(clampProgress(-5),0);assert.equal(clampProgress(140),100);
  assert.equal(clampProgress(NaN),0);assert.equal(clampProgress(17.6),18);
});
test('renders accessible progressbar with exact edges',()=>{
  for(const [p,scale] of [[0,'0'],[18,'0.18'],[100,'1']] as const){
    const h=districtProgressHtml(p,'الشاطئ');
    assert.equal(attr(h,'role'),'progressbar');
    assert.equal(attr(h,'aria-valuemin'),'0');assert.equal(attr(h,'aria-valuemax'),'100');
    assert.equal(attr(h,'aria-valuenow'),String(p));
    assert.ok(h.includes(`--p:${scale}"`));assert.ok(h.includes(`>${p}%<`));
    assert.equal(h.includes('dp-done'),p===100);
  }
});
test('markup structure is stable across values (patcher keeps nodes)',()=>{
  const shape=(h:string)=>h.replace(/"[^"]*"/g,'""').replace(/>[^<]*</g,'><');
  assert.equal(shape(districtProgressHtml(18)),shape(districtProgressHtml(100)));
  assert.equal(shape(districtProgressHtml(0)),shape(districtProgressHtml(19)));
});
test('gift sits after the track (left/finishing end in RTL) at 0/19/100',()=>{
  for(const p of [0,19,100]){
    const h=districtProgressHtml(p);
    const t=h.indexOf('dp-track'),g=h.indexOf('dp-gift'),v=h.indexOf('dp-val');
    assert.ok(t>0&&g>t&&v>g,'order track<gift<val');
    assert.ok(h.includes('<svg class="dp-gift-svg"'));
    assert.ok(!/<button|claim/i.test(h));
    assert.equal(attr(h,'aria-valuenow'),String(p));
  }
});
test('bar reflects districtProgress only; needs counters independent',()=>{
  const d=newGame(1000).districts[0];
  const before=JSON.stringify(districtNeeds(d));
  const h=districtProgressHtml(districtProgress(d));
  assert.equal(attr(h,'aria-valuenow'),String(clampProgress(districtProgress(d))));
  assert.equal(JSON.stringify(districtNeeds(d)),before);
});
test('all newly generated districts start at true zero without erasing or migrating saves',()=>{
  for(const d of newGame(1000).districts){
    assert.equal(districtProgress(d),0,d.id);
    for(const m of ['housing','jobs','services','food','leisure'] as const)assert.equal(districtNeeds(d)[m].percent,0,m);
  }
});
