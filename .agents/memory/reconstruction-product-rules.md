---
name: Reconstruction product rules
description: User-approved work durations, staged paving, depot capacity and district life direction.
---

One street's work budget includes bulldozer preparation to sand then compacted aggregate (بيسكورس), followed by asphalt-machine work. The user's latest balancing table replaces the earlier 25-minute budget with 30 base minutes; the latest explicit building-duration table supersedes earlier floor-count bands.

**Why:** The user explicitly confirmed that the total includes preparation, not just asphalt, then supplied a new final balancing table.

**How to apply:** Keep travel separate from work and never multiply a street's total work budget by its parcel-length pieces. Use explicit per-building timings rather than inferring them from floors. The latest requested street price is 15,000 coins for the whole street, with only the proportional unfinished share charged for partially paved legacy streets.

Equipment purchases are now requested to be global across neighborhoods, rather than owned by one neighborhood. A completed equipment warehouse is required in the neighborhood where the player uses the fleet.

**Why:** The user explicitly superseded district-specific ownership, giving the example of buying ten machines and using those same machines in any district with a warehouse.

**How to apply:** Preserve all existing equipment and upgrades. Busy machines must remain reserved globally until their current trip ends; a district switch must not duplicate equipment or interrupt its return.

Final gameplay durations must be stored separately from temporary testing overrides. The user's latest explicit table supersedes the earlier construction schedule: water/electricity 150 minutes, sewer 160, park 90, services 120, security 95, buildable flagpole 60 and street work 30. The latest income request replaces four-minute payouts with six-minute payouts for every income-producing building, including farms.

**Why:** After the detailed construction balancing table, the user explicitly increased every building's income interval to six minutes, superseding both four-minute income and the older farm exception.

**How to apply:** Use the latest approved balancing specification for individual building durations. Activate only requested work categories without accidentally changing unrelated ad, wheel or travel timers. Clearing was subsequently activated explicitly; see its rule below. Income timing is independent of the test profile, never accumulates multiple payouts, and restarts only on collection. Preserve already-earned payouts during migration. The requested income countdown is numeric MM:SS without minute/second words.

As confirmed on 2026-11-03, easy pays 100% of the listed building income, medium 80%, and hard 60%. Production work durations are ×1, ×1.2 and ×1.4 respectively. Difficulty affects only income and work duration, never the community-need targets. Construction, project, street and clearing durations are active. The latest wheel request supersedes two-hour spins: free spins every six hours, all nonzero prizes increased 50%, and five rewarded wheel ads per day. The user explicitly clarified that these five ads belong to the wheel only, separate from currency reward batches. Exhausting wheel ads must not block six-hour free spins. Do not rescale a free-wheel deadline when changing unrelated test profiles.

**Why:** The user explicitly selected full income for easy and requested 20%/40% harder income/time relative to easy.

**How to apply:** Use the same policy for construction, clearing and street work. Preserve acceptance of historical active-work durations when updating save validation; a new timing policy must not make an existing queued job unloadable.

On 2026-11-15 the user explicitly activated rubble clearing: small buildings take two base minutes; medium and large buildings take three base minutes. A two-floor medium house must not be grouped with the small one-floor house.

**Why:** The user supplied the three size bands after the final construction schedule; clearing was still shortened by the separate playtest profile.

**How to apply:** Apply difficulty only to on-site work, not travel. Keep these timings independent of ad/wheel testing switches. Preserve unfinished work progress once when updating old timers; work already due must settle instead of being restarted.

District replay clears that district's construction, projects, roads and active work after explicit confirmation. Keep the global wallet, materials, owned fleet and other districts; do not refund costs or repeat already-earned district/project rewards.

**Why:** The user asked to restart individual districts with a different difficulty. These defaults avoid destroying shared assets or making repeated resets a source of unlimited rewards.

**How to apply:** Describe the deletion and preserved assets before confirmation. Keep cancellation non-destructive and persist the selected difficulty and replay identity across reopening.

Neighborhood completion should award its one-time reward and show the celebration when reconstruction reaches completion, not only after pressing handover.

**Why:** The user specifically asked for the completion screen followed by an animated reward. Handover still serves to move to the next district.

**How to apply:** Persist reward receipt separately from handover and celebration display. Reloading, dismissing the celebration, or handing over must never pay the same reward again.

Project replacement must preserve earned progress; removing an unfinished paid project refunds its investment once, while a finished investment preserves its one earned pending payout.

**Why:** Existing campaigns must not lose spending or earned rewards when the requested sewer/security project changes replace the old list.

**How to apply:** Keep claimed districts grandfathered, protect the original save before migration, and make financial settlement idempotent. Do not reset a campaign to make a changed project list fit.

The requested district-life additions are a wood factory, household-goods shop, workers leaving/returning to their building, street lighting as part of the electricity project, more peripheral tents with moving residents, and a Palestinian flagpole project. Residents begin entering completed residential buildings from outside only at 40% district progress and increase gradually. Western coastal districts, particularly Shati and Sheikh Ijlin, should have Rashid Street or sea on their geographic west.

**Why:** The user wants visible population return and district-specific Gaza surroundings, not identical peripheral decoration.

**How to apply:** Preserve the 40% threshold and real entrances; do not treat these requested additions as already implemented.

Any newly requested object that needs artwork must receive appropriate bespoke art, not an unrelated existing building as a placeholder.

**Why:** The user explicitly called out the Palestinian flagpole being represented by a strange building and requested an audit of all reconstruction/life additions. This is a standing rule for future additions too.

**How to apply:** Audit both construction and completed states, catalog/project previews and scene mappings; generate missing professional sprites consistent with the game's accepted identity and integrate them into gameplay. Existing high-quality matching artwork may be retained; never silently fall back to an industrial building for an unknown project.

Every building must visibly construct the selected building itself, with a consistent footprint and chosen orientation through handover, rather than starting as a different building.

**Why:** The user explicitly reported that some construction animations begin with another building's image and requested an audit of all buildings.

**How to apply:** Compare beginning, intermediate and completed stages across all catalog types and faces. Foundations, frames and props may be unfinished, but must not introduce another recognizable building or a layout jump at completion.

Agricultural land preparation must visibly be agriculture: soil clearing, ploughing, sowing or planting, irrigation and growth. Tree plots and other planted land must not begin as a building site.

**Why:** The user repeated that farms still looked like building construction after the general staging update, explicitly requesting «زراعة حراثة تحضير الأرض».

**How to apply:** Audit both the baked stage image and the live crew/tool animation, including the first frame. Avoid concrete slabs, rebar, scaffolds, cranes and construction-material piles on planted land; reserve harvest actions for completed crops.

The user requested hiding payment/purchase options in monetization interfaces in favor of watching ads.

**Why:** This replaces the previous direction to expose future cash-purchase offers.

**How to apply:** Do not remove ordinary coin purchases of equipment/buildings or invent successful ad views when no provider is connected.

## Buildable flagpole and automatic project completion

The Palestinian flagpole is a public-services building the player can place on any suitable city plot. Keep its district project as a milestone, without a separate start button: completing the first placed flagpole completes that district's project. Additional flagpoles must not repeat the project reward.

**Why:** The user explicitly changed the flag from an independently started exterior project to a player-placed building that also fulfills the existing project.

**How to apply:** Use the actual flagpole's construction completion, including offline completion and acceleration. Never complete the milestone at placement time or from a separate project timer, and do not render an extra automatic flagpole outside the city.

## Junction-only street lighting

Streetlight poles belong only at actual road junctions, arranged regularly at curb corners rather than randomly or along mid-street spans. Neither poles nor lights appear before the district electricity project is complete.

**Why:** The user explicitly replaced progressive installation during construction with completion-only visibility, and asked for an engineered junction-only distribution.

**How to apply:** Keep positions deterministic, outside traffic and door approaches, and derive visibility from the saved electricity completion state. Do not use an elapsed project timer alone to reveal lights.
