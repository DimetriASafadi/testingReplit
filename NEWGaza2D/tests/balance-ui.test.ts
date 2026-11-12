import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setLanguage, t } from '../src/i18n';
import { WHEEL_PRIZES, wheelReward } from '../src/rewards';
import { wheelDiscSvg, wheelHtml, wheelPrizeMeta } from '../src/wheel-art';
import { newGame } from '../src/engine';
import { incomeClock } from '../src/income-clock';

for(const language of ['ar','en'] as const) {
  test(`all new wheel sectors and cement rewards render correctly in ${language}`,()=>{
    setLanguage(language);
    const svg=wheelDiscSvg(undefined);
    assert.equal((svg.match(/<image /g)??[]).length,10);
    assert.ok(svg.includes('art/ui-resources/concrete.webp'));
    assert.ok(svg.includes(language==='en'?'cement units':'وحدة إسمنت'));
    assert.ok(svg.includes(language==='en'?'Better luck next time':'حظ أوفر'));
    if(language==='en')assert.doesNotMatch(svg,/[\u0600-\u06ff]/u);
    const state=newGame(1_800_000_000_000),now=state.lastSeen;
    state.wheel={startedAt:now-5000,nextAt:now+25000,cooldownMs:30000,result:2,prizeVersion:2,prize:wheelReward(WHEEL_PRIZES[2])};
    const html=wheelHtml(state,now);
    assert.ok(html.includes(wheelPrizeMeta(WHEEL_PRIZES[2]).name));
    assert.ok(t(wheelPrizeMeta(WHEEL_PRIZES[2]).name).toLowerCase().includes(language==='en'?'cement':'إسمنت'));
    assert.equal(incomeClock(239000),'03:59');
  });
}
test('income countdown uses the existing patched render loop, an isolated numeric node and no work-test help text',()=>{
  const main=readFileSync('src/main.ts','utf8');
  assert.match(main,/data-income-clock>\$\{incomeClock\(income\.nextAt - incomeNow\)\}/);
  assert.match(main,/<bdi class="num income-clock"/);
  assert.match(main,/income-head-clock" data-income-header/);
  assert.doesNotMatch(main,/dur\(income\.nextAt/);
  assert.doesNotMatch(main,/وضع الاختبار: كل نشاط 30 ثانية/);
  const css=readFileSync('src/style.css','utf8');
  assert.match(css,/\.income-clock\{[^}]*direction:ltr[^}]*tabular-nums/);
  const roads=readFileSync('src/expansion-ui.ts','utf8');
  assert.match(roads,/cost=streetPavingCost\(street\.length,pending\.length\)/);
  assert.doesNotMatch(roads,/المدة الأساسية 8 دقائق/);
});
