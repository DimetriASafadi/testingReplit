---
name: City scene review readiness
description: Interpreting asynchronous city screenshots without mistaking partial loading for missing project art.
---

Require a positive scene-ready signal before treating a full-city screenshot as evidence about missing buildings or project sites.

**Why:** Software-rendered review browsers can show the road grid or surrounding farmland while city preparation is still running. Short captures and even longer software-rendered attempts can therefore omit project sites without reporting an exception.

**How to apply:** For placement and art reviews, check the actual project renderer in an isolated lightweight scene first. Keep its geometry, anchors and scaling identical to production. Treat that as a component check, not proof of complete-city loading, frame rate, or Android performance.

For a real-game cold-open/reload check, neither the HUD's presence nor an initially hidden loading card establishes readiness. The DOM can mount before the engine has even populated its texture manager.

**Why:** A browser review otherwise reported near-instant dense-city loads with zero textures and captured the opening logo instead of the selected building.

**How to apply:** Require a positive engine-scene ready signal, nonempty rendered textures, and the absence of an active loading/error state after each navigation. Reset this check on every reload; do not reuse the previous document's readiness.

Do not require development inspection globals or a persistent completed boot element when checking the bundled preview.

**Why:** The bundled preview intentionally omits development-only scene inspection and can remove the boot element after startup. Legacy browser probes waiting on either timed out even while a populated city was visibly playable.

**How to apply:** Select readiness evidence appropriate to the served build. For bundled previews, combine an initialized game canvas, completed/hidden city loading status, restored fixture counts and a visible rendered-city capture; do not mistake absent debug hooks for an application failure.

Synthetic browser saves must survive the app's unload persistence.

**Why:** Writing only localStorage before reload can be silently undone by pagehide saving the old live state, producing a false dense-city test on an almost empty map.

**How to apply:** In a disposable test profile, seed the corresponding live state before reload too, then assert actual restored building counts and statuses before interpreting screenshots or texture estimates.

When seeding before the app starts through a browser initialization script, guard that seed once per disposable session rather than reapplying it on every navigation.

**Why:** An unconditional initialization script can silently restore the old fixture at reload and make correctly persisted income collections appear lost.

**How to apply:** Use a session marker, rebase fixture timestamps once, and assert that the marker and collected income deadlines survive reload before judging persistence. Discard observations from any context that kept reseeding.
