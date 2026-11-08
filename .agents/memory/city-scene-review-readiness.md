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

Synthetic browser saves must survive the app's unload persistence.

**Why:** Writing only localStorage before reload can be silently undone by pagehide saving the old live state, producing a false dense-city test on an almost empty map.

**How to apply:** In a disposable test profile, seed the corresponding live state before reload too, then assert actual restored building counts and statuses before interpreting screenshots or texture estimates.
