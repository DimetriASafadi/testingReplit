---
name: Offline timer protection
description: User-approved tradeoff between offline progression and resisting phone-clock changes.
---

The user chose offline clock protection on 2026-11-15 after a demonstrated exploit where advancing the phone date completed work and enabled income. Do not use wall-clock differences to award elapsed gameplay time.

**Why:** The user explicitly selected «حماية أوفلاين (موصى به)» after being told that unverifiable absences would not count. Preventing time skips takes priority over crediting uncertain absence, but must never delete progress or punish the player.

**How to apply:** Use monotonic session time for all gameplay checks, countdowns and animations. Android can credit time across app closures, including deep sleep, only when boot identity and elapsed uptime prove continuity. After reboot, unknown boot identity, missing anchor, or browser reload, resume from saved logical time without crediting the unverifiable gap. Keep earned progress and remaining deadlines intact. Do not fall back to Date.now when the native bridge fails.

Offline protection is not server-authoritative anti-cheat. Do not claim protection against modified application code, rooted devices, edited or rolled-back local save files, or all possible exploits.

**Why:** Local storage and the executable are ultimately under the device owner's control. A trusted timestamp alone does not make locally awarded balances authoritative.

**How to apply:** Explain these limits honestly. Strong economic anti-cheat requires verified server-owned state and reward settlement, a different product choice than the offline mode the user approved.

Clock anchors and their corresponding saved logical timestamp must be one atomic save snapshot, including exports and resets.

**Why:** Keeping a new timestamp alongside an older uptime anchor would count part of the same absence twice on reopening.

**How to apply:** Keep the pair synchronized even between throttled disk writes. Test reopening, exports, failed writes, deep sleep, stale native samples and already-advanced legacy epochs without using the actual device wall clock to progress gameplay.
