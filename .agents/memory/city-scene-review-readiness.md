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
