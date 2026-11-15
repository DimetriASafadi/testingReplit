import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const directory = mkdtempSync(join(tmpdir(), 'newgaza-tests-'));
try {
  execFileSync(process.execPath, [require.resolve('typescript/bin/tsc'), 'tests/district-restart.test.ts', '--target', 'ES2022', '--module', 'commonjs',
    '--moduleResolution', 'node', '--resolveJsonModule', '--esModuleInterop', '--skipLibCheck', '--strict', '--outDir', directory, 'tests/android-clean-start.test.ts',
    'tests/balance-timing.test.ts','tests/i18n.test.ts','tests/boot-screen.test.ts','tests/community-needs.test.ts','tests/district-progress.test.ts','tests/industrial-layout.test.ts','tests/road-coat-tiles.test.ts', 'tests/performance-samples.test.ts', 'tests/performance-diagnostics.test.ts',
    'tests/shared-fleet.test.ts', 'tests/artwork-face.test.ts', 'tests/render-work.test.ts', 'tests/road-surface-cache.test.ts', 'tests/render-quality.test.ts', 'tests/rewarded-ads.test.ts', 'tests/reconstruction.test.ts', 'tests/expansion.test.ts', 'tests/number-format.test.ts', 'tests/engine.test.ts', 'tests/minute-timers.test.ts', 'tests/collect-all-income.test.ts', 'tests/audio-mix.test.ts', 'tests/canvas-contacts.test.ts', 'tests/city-layout.test.ts', 'tests/machinery-depth.test.ts', 'tests/district-environment.test.ts',
    'tests/building-footprint.test.ts', 'tests/sprite-opacity.test.ts', 'tests/construction-worker-motion.test.ts', 'tests/depot-motion.test.ts', 'tests/clearing-progress.test.ts', 'tests/ground-tiles.test.ts', 'tests/theme-music.test.ts', 'tests/lot-geometry.test.ts', 'tests/road-paving.test.ts', 'tests/project-sites.test.ts', 'tests/desal-plant-art.test.ts','tests/city-map.test.ts','tests/flag-plot.test.ts'], { stdio: 'inherit' });
  writeFileSync(join(directory, 'package.json'), '{"type":"commonjs"}');
  // Bundle the canvas-rendering tests with Vite's build dependency: their type
  // graph includes import.meta, which the CommonJS-only tsc list cannot compile.
  createRequire(import.meta.resolve('vite'))('esbuild').buildSync({
    entryPoints:['tests/construction-stages.test.ts','tests/traditional-housing.test.ts','tests/balance-ui.test.ts','tests/game-clock.test.ts'],bundle:true,platform:'node',format:'cjs',
    define:{'import.meta.env':JSON.stringify({BASE_URL:'/',DEV:false,PROD:true})},
    outdir:join(directory,'tests'),
  });
  execFileSync(process.execPath, ['--test', join(directory, 'tests/boot-screen.test.js'), join(directory, 'tests/number-format.test.js'), join(directory, 'tests/district-progress.test.js'), join(directory, 'tests/engine.test.js'), join(directory, 'tests/minute-timers.test.js'), join(directory, 'tests/audio-mix.test.js'), join(directory, 'tests/canvas-contacts.test.js'), join(directory, 'tests/city-layout.test.js'), join(directory, 'tests/project-sites.test.js'), join(directory, 'tests/desal-plant-art.test.js'), join(directory, 'tests/flag-plot.test.js'),
    join(directory, 'tests/i18n.test.js'),join(directory, 'tests/road-coat-tiles.test.js'), join(directory, 'tests/road-surface-cache.test.js'),
    join(directory, 'tests/render-work.test.js'),
    join(directory, 'tests/shared-fleet.test.js'),
    join(directory, 'tests/artwork-face.test.js'),
    join(directory, 'tests/machinery-depth.test.js'),
    join(directory, 'tests/expansion.test.js'),
    join(directory, 'tests/reconstruction.test.js'),
    join(directory, 'tests/rewarded-ads.test.js'),
    join(directory, 'tests/construction-stages.test.js'), join(directory, 'tests/traditional-housing.test.js'),
    join(directory, 'tests/render-quality.test.js'),
    join(directory, 'tests/performance-samples.test.js'),
    join(directory, 'tests/performance-diagnostics.test.js'),
    join(directory, 'tests/collect-all-income.test.js'),
    join(directory, 'tests/balance-timing.test.js'), join(directory, 'tests/android-clean-start.test.js'), join(directory, 'tests/game-clock.test.js'),
    join(directory, 'tests/balance-ui.test.js'),
    fileURLToPath(new URL('./dev-server.test.mjs', import.meta.url)),
    join(directory, 'tests/district-environment.test.js'),
    join(directory, 'tests/district-restart.test.js'),
    join(directory, 'tests/building-footprint.test.js'),join(directory, 'tests/industrial-layout.test.js'),join(directory, 'tests/community-needs.test.js'),
    join(directory, 'tests/sprite-opacity.test.js'), join(directory, 'tests/construction-worker-motion.test.js'), join(directory, 'tests/depot-motion.test.js'), join(directory, 'tests/clearing-progress.test.js'), join(directory, 'tests/ground-tiles.test.js'), join(directory, 'tests/theme-music.test.js'), join(directory, 'tests/lot-geometry.test.js'), join(directory, 'tests/road-paving.test.js'),join(directory, 'tests/city-map.test.js')], { stdio: 'inherit' });
} finally { rmSync(directory, { recursive: true, force: true }) }
