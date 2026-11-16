---
name: Offline timer protection
description: User-approved tradeoff between offline progression and resisting phone-clock changes.
---

The user prioritizes normal offline progression: timers must count while the game is closed or the screen is off, without keeping the application running. On 2026-11-16 they explicitly chose «احتساب أوفلاين بحماية محدودة (موصى به)» after clarification about reboots. This supersedes the earlier 2026-11-15 strict no-credit policy.

**Why:** The user objected that long building timers cannot require leaving the phone open for hours. They accepted weaker protection after a reboot without internet rather than stopping ordinary offline play.

**How to apply:** Use monotonic session time while active. Prefer Android boot identity plus elapsed uptime across closures and deep sleep, regardless of the phone date. Without native continuity, count a nonnegative wall-time absence using a separately saved real-wall anchor and a bounded fallback. Detect observed active-session clock jumps, reject negative gaps, and rebase without permanently freezing timers. Browser reloads and native-bridge failures must not routinely pause absence. Do not add background services or keep-awake loops. Legacy logical timestamps are not necessarily real wall dates; do not reinterpret them as such. Keep progress, and do not renew clean-start generations for this compatible timing fix.

Offline protection is not server-authoritative anti-cheat. Do not claim protection against modified application code, rooted devices, edited or rolled-back local save files, or all possible exploits.

**Why:** Local storage and the executable are ultimately under the device owner's control. A trusted timestamp alone does not make locally awarded balances authoritative.

**How to apply:** Explain these limits honestly, particularly that the accepted post-reboot/browser wall-time fallback can be manipulated while fully offline. Strong economic anti-cheat requires verified server-owned state and reward settlement, a different product choice than the offline mode the user approved.

Clock anchors and their corresponding saved logical timestamp must be one atomic save snapshot, including exports and resets.

**Why:** Keeping a new timestamp alongside an older uptime anchor would count part of the same absence twice on reopening.

**How to apply:** Keep logical time, native uptime and real-wall anchors synchronized even between throttled disk writes. Flush on hide/close. Test reopening, exports, failed writes, deep sleep, stale native samples, fallback absence and already-advanced legacy epochs with separate injected monotonic and wall clocks.
