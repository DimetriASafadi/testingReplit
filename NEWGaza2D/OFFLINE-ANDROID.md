# Android offline test build — 1.13

This is a debug-signed test APK with the same application ID, `com.newgaza.citygame`, and versionCode 14. It bundles the game rather than opening the development URL. Install over the previous build when Android accepts the signature; **do not uninstall to bypass a signature error without first exporting the old game's save**. Browser and Android saves are separate.

## Current package verification — 1.13
- Built successfully with Gradle: `1.13-offline`, versionCode 14, minimum Android 6.
- Includes current city/factory/farm/zoo/flag artwork, fixed service-point goals, local Arabic/English selection, paved project access, and mobile catalogue scrolling.
- All 397 built web files match the APK byte-for-byte; no remote game-server URL is configured.
- Signature verified and its certificate matches 1.12, supporting an in-place update without uninstalling.
- Test timers remain 30 seconds. Core gameplay/assets/translations are bundled offline; ads require internet.
- Output: `generated-artifacts/new-gaza-2d-1.13-offline.apk`, approximately 33 MiB.
- No physical Android phone or emulator installation/runtime benchmark was performed for this export.

## Earlier package notes — 1.9
- Version 1.9 adds **الحفظ ← تشخيص الأداء الاختياري**. Recording is off by default, persists its opt-in across cold opens, and can be stopped from the same panel. Reports are copyable locally; there is no telemetry upload.
- It samples actual Phaser frames, JavaScript heap when available, an explicitly labelled texture-memory estimate, WebGL limits and renderer, district progress fingerprints, and startup milestones. It does not modify the player's save or procedural-art cache limits.
- Recording retains six sessions of up to 60 five-second samples each. See [the Arabic device protocol and unverified measurements](docs/android-performance-diagnostics.ar.md). Real Android WebView, 90–100% cold reopens, long-session memory stability and a same-device before/after comparison remain **unverified**; no phone is connected here.
- Dense saved districts rebuild their parcels in yielding batches with loading progress. Transparent yard padding is removed from stored textures without changing the ground anchor or reducing the source building resolution.
- Terrain preparation and ground-texture uploads now yield between short batches, check whether a district build was superseded, and show changing preparation progress; the existing save is retained.
- Startup quality now adapts to reported device memory and CPU cores. A phone reporting 4GB uses a 1.25x pixel-density cap, smaller ground tiles, fewer concurrent asset loads, and single-parcel frame batches; original building artwork is kept at full resolution.
- Unused yard/shadow/stage textures are released. Income indicators share a texture without infinite tweens; animation has a bounded parcel budget even when the city is full.
- Finished roads rasterize directly into mobile-sized tiles; temporary shoulder canvases are tile-sized, not city-sized. Construction bars refresh at 5Hz only in view. Rendering targets 30 FPS.
- TypeScript and 141 regression tests passed. These checks are not an Android handset benchmark; see docs/render-performance.md for scope and remaining device-verification limits.
- Incomplete legacy view families no longer stop a district from reopening: the same building uses an available view, with an explicit warning, without changing its saved orientation. This is recovery behavior, not newly authored missing-angle art.
- Paving and road preparation ground details are rasterized into short-section sprites, updated only when progress changes (at most five times per second). Vehicle animation is still independent at 30 Hz; gameplay timers are unchanged.
- Completed paving uses GPU tiles no larger than 1024px, with a union shoulder blur per tile instead of blurring every shoulder polygon. Offscreen paver/dozer effects are skipped and unused ground textures are destroyed.
- Includes the completed four-direction art for cement, citrus, vegetables, traditional housing, protective trees, and cattle farms from the latest project updates.
- Regression coverage includes repeated-cache, viewport re-entry, clock adjustment and 100 reset-cycle tests.
- Includes the latest flag construction site and completed plaza, streetlamp, fishing boat, low-rise house and roadside palm artwork. Assets load with the initial game loader, not a remote development URL.
- Includes the earlier startup recovery and agricultural-ground fixes from 1.2, as well as the performance improvements below.
- This is a new package for phone testing, not a claim that every device or every gameplay state has been tested.

## Package verification — 1.9
- Gradle `assembleDebug` succeeded: versionName `1.9-offline`, versionCode 10, package `com.newgaza.citygame`.
- APK signature verification succeeded and its SHA-256 certificate matches the 1.8 test APK. This supports an in-place update without uninstalling; no device installation was attempted.
- All 328 built web files match the APK byte-for-byte. Diagnostics and the current build label are included; the packaged Capacitor configuration contains no remote game-server URL.
- TypeScript passed. The full suite passed 154 tests; after the final logging-throttle change, the three focused diagnostics tests also passed.
- Phone-sized preview showed the diagnostic panel without errors, using Canvas. No actual WebGL/Android performance measurement, dense-save reopen or before/after device comparison was completed.
- Local retained output: `generated-artifacts/new-gaza-2d-1.9-offline.apk` (generated/ignored, not a Git source file).

## Package verification — 1.5
- Android build succeeded: versionName 1.5-offline, versionCode 6, package com.newgaza.citygame.
- APK signature verified; signing certificate matches 1.4.
- All 310 public files and 314 built web files match the APK byte-for-byte.
- No remote game server URL and no isolated dense-city fixture are included.
- No physical Android handset/emulator benchmark was performed.

## Package verification — 1.7
- Gradle `assembleDebug` succeeded: `1.7-offline`, versionCode 8, package `com.newgaza.citygame`.
- APK signature verified and its SHA-256 certificate matches the previous test APK, so it can be installed over 1.6 without uninstalling.
- All 326 built web files match the packaged files byte-for-byte; the APK also contains two generated Capacitor bridge scripts.
- TypeScript and all 141 regression tests passed. The Replit preview loaded the district-selection screen without browser errors.
- A 93%-dense saved-city browser check did not finish in this workspace's software SwiftShader renderer, which exceeded 1.4 GB of memory. This is not an Android-device result; no phone/emulator was available to validate the cold reopen. Install over the existing build and keep the current save for that test.

## Package verification — 1.8
- Gradle `assembleDebug` succeeded: `1.8-offline`, versionCode 9, package `com.newgaza.citygame`.
- APK signature verified and matches the previous test build; all built web files match the APK, with only the two generated Capacitor bridge files in addition.
- TypeScript and all 143 regression tests passed. Coverage includes 4GB, unknown-capability, and high-memory render profiles.
- Ground tile limits, plot rebuild scheduling, and initial local-asset concurrency use the selected profile; building artwork and saved coordinates remain unchanged.
- The Replit preview loaded without browser errors. No physical phone benchmark was available; the 4GB handset and dense saved-city cold reopen still need confirmation on-device.
- A separate disposable Chromium/WebGL dense-reopen check passed: preparation progress advanced, all 144 plots reopened, and the generated fixture's saved coin balance, building IDs, statuses, and orientations matched. It used 140 built plots, not the user's phone save or the 1.7 APK; no Android device was connected.
- On 2026-10-27, a disposable headless Chromium WebGL restore created all 144 plot views but remained at 99% preparation until the 300-second command timed out. This SwiftShader/software-renderer result is neither Android performance evidence nor a device failure; no Android handset was connected.

## Package verification — 1.6
- Android build succeeded: versionName 1.6-offline, versionCode 7, package `com.newgaza.citygame`.
- APK signature verified and matches the 1.5 test APK, so Android can install it as an in-place update.
- All 322 public files and 326 built web files match the APK byte-for-byte; all 12 newly completed side-view sprites are present.
- No development URL or performance fixture is packaged.
- TypeScript passed and all 141 regression tests passed.
- APK is debug-signed for testing. No physical Android device/emulator was available for installation or runtime verification.

## Earlier package verification — 1.4
- Android build succeeded; APK signature verified and signing certificate matches 1.3, so it can update that test build without uninstalling it.
- All 310 public files and 314 built web files match the APK byte-for-byte; no remote game URL and no performance fixture are included.
- An isolated browser renderer fixture showed three streets with pavers and road preparation, and exercised finished paving plus repeated resets. It ran with Canvas, not a phone's WebGL GPU. This is not an Android FPS or long-session stability test.
- No Android phone/emulator was available for device measurements.

## Earlier package verification — 1.3
- Android build succeeded; package version is 1.3-offline / versionCode 4.
- APK signature verified and the signing certificate matches 1.2.
- All 310 public files and all 314 built web files match the APK byte-for-byte, including the six new artwork files.
- No remote `server.url` is configured. No new Android device/emulator test was performed for this package.

## Changes
- Phone framebuffer uses up to 2× pixel density, capped to a 2.5-million-pixel budget when the logical viewport is below that budget; very large displays never fall below 1×.
- Camera saves remain in logical zoom units. HUD dimensions, selection coordinates and audio attenuation account for the physical framebuffer.
- Procedural animation and rendering target 30 Hz; input handling remains separate, and gameplay deadlines still use real time.
- Obsolete construction and clearing textures are released periodically when no scene image references them. Original artwork is not downsampled by this cleanup.
- Removed the duplicate UI render following every timer tick. Hidden-page polling pauses; visibility changes reconcile timers.
- Local asset loading has bounded concurrency, timeouts and retries. Ad initialization is deferred until voluntarily requested, not part of offline startup.

## Earlier verification on 2026-10-25 (1.1)
- TypeScript and 128 tests passed.
- Android SDK35/Java21 debug APK compiled successfully.
- Compared all 304 public assets byte-for-byte against the APK: no missing or altered files.
- Browser phone simulation, DPR3 with external requests blocked: 390×844 CSS / 780×1688 backing; visible district, plot selection, touch pan and pinch succeeded.
- Rotation produced 844×390 CSS / 1688×780 backing without page overflow.

## Limits
During the earlier 1.1 verification, the browser automation process closed unexpectedly after rotation; that pass did not complete long-session, stage-eviction, landscape selection, reload and background tests. This did not establish an application crash or Android stability. Desktop renderer checks cannot substitute for a physical phone's WebGL GPU. No Android phone/emulator was available for a real airplane-mode cold launch or thermal/memory profiling.

The APK is ready for device testing, **not a claim of zero defects or verified performance on every phone**. Ads still require internet. The save remains local to the app; uninstalling or clearing app data erases it. Keep a save export before changing installations.

Suggested device pass: install without deleting data, airplane-mode cold launch, open a district, construct/clear/pave repeatedly, rotate and zoom, background/return, force-stop/relaunch, then play for 30–45 minutes while observing temperature, memory and frame pacing.
