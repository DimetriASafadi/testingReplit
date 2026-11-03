import test from 'node:test';
import assert from 'node:assert/strict';
import { DISTRICTS } from '../src/catalog';
import { districtEnvironment } from '../src/district-environment';
import { cityLayout } from '../src/city-layout';
import { intersectionLampSpots, LAMP_SETBACK, streetLightsOn } from '../src/street-lighting';

test('lamps cover actual junction corners deterministically, within the city and clear of all door orientations', () => {
  for (const def of DISTRICTS) {
    const layout = cityLayout(def.id);
    const doors: [number, number][] = layout.cells.flatMap(p => [.45, 1.55].flatMap(x => [.45, 1.55].map(y => [p.x + x, p.y + y] as [number, number])));
    const spots = intersectionLampSpots(layout, doors);
    assert.equal(spots.length, layout.roadX.length * layout.roadY.length, def.id);
    assert.deepEqual(spots, intersectionLampSpots(layout, doors));
    assert.equal(new Set(spots.map(p => p.join(','))).size, spots.length);
    for (let row = 0; row < layout.roadY.length; row++) for (let col = 0; col < layout.roadX.length; col++) {
      const p = spots[row * layout.roadX.length + col];
      assert.ok(Math.abs(Math.abs(p[0] - layout.roadX[col]) - LAMP_SETBACK[0]) < 1e-8);
      assert.ok(Math.abs(Math.abs(p[1] - layout.roadY[row]) - LAMP_SETBACK[1]) < 1e-8);
      assert.ok(p.every(v => v >= .04 && v <= layout.extent - .04));
      assert.ok(doors.every(d => Math.hypot(d[0] - p[0], d[1] - p[1]) >= .24));
    }
  }
});

test('streetlights require completed electricity, not construction, readiness or another completed project', () => {
  assert.equal(streetLightsOn([]), false);
  for (const status of ['idle', 'building', 'ready'] as const) {
    assert.equal(streetLightsOn([{id:'power',status}, {id:'water',status:'complete'}]), false);
  }
  assert.equal(streetLightsOn([{id:'power',status:'complete'}]), true);
  const saved = JSON.parse(JSON.stringify([{id:'power',status:'complete'}]));
  assert.equal(streetLightsOn(saved), true);
});

test('every district has a distinct deterministic environment, with sea restricted to coastal identities', () => {
  const coast = new Set(['rimal', 'nasr', 'shati', 'karama', 'tel-al-hawa']);
  const seeds = new Set<number>();
  for (const d of DISTRICTS) {
    const env = districtEnvironment(d.id);
    assert.equal(env.style === 'coastal', coast.has(d.id), d.id);
    assert.ok(env.farmland >= 0 && env.farmland <= 1);
    assert.ok(Number.isSafeInteger(env.seed)); seeds.add(env.seed);
    assert.deepEqual(districtEnvironment(d.id), env);
  }
  assert.equal(seeds.size, DISTRICTS.length);
  assert.throws(() => districtEnvironment('unknown'));
});
test('eastern farmland and central urban surroundings are distinct rather than the same coastal template', () => {
  assert.equal(districtEnvironment('shujaiya').style, 'agricultural');
  assert.ok(districtEnvironment('shujaiya').farmland >= .7);
  assert.equal(districtEnvironment('tuffah').vegetation, 'citrus');
  assert.equal(districtEnvironment('zeitoun').vegetation, 'olive');
  for (const id of ['old-city', 'daraj', 'sabra', 'sheikh-radwan']) {
    assert.equal(districtEnvironment(id).style, 'urban');
  }
  assert.equal(districtEnvironment('old-city').historic, true);
});
