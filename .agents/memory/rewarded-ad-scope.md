---
name: Rewarded ad scope
description: User-requested Android plus browser ad coverage and test-first handoff expectations.
---

The user wants rewarded ads prepared for **both Android and the browser**, using real provider test inventory first, with clearly located production identifiers to replace later.

**Why:** Although the selected choice was Android/AdMob, the accompanying comment explicitly said to do both browser and Android. The comment defines the requested scope.

**How to apply:** Keep Android AdMob and web rewarded integrations separate behind a shared game reward flow. Do not interpret the selected radio option as permission to omit the browser. Never present production account approval, inventory availability or consent configuration as guaranteed by merely changing an ID.

The intended future ad policy permits five rewarded wheel ads per day, separately from coin/gem reward-ad batches. Free wheel spins renew every three hours, whether or not ads are enabled.

**Why:** The user explicitly answered that the five daily ads are for the wheel only, then changed the free-spin cooldown to three hours and paused ads until a future release.

**How to apply:** If ads are re-enabled, count only confirmed earned wheel ads, persist the quota across reloads, and leave the three-hour free-spin timer independent of the ad quota. Keep ads absent from builds while the user’s current no-ads release is active.
