---
name: Building parcel art direction
description: User-approved small-building yards, four faithful building faces, coherent ground seams and one sunlight direction.
---

The buildable square is a land parcel, not a requirement to enlarge every building to fill it. Small buildings need suitably furnished surroundings; larger housing should occupy more of the parcel. Parks, sports fields and farms should use most of their allotted land, rather than appearing as small central stamps.

**Why:** The user repeatedly explained this distinction and explicitly approved the planting around the small house: «شفتك وضعت زرع حوله وطلع جميل جدًا». On 2026-11-02 they requested a consistent parcel-based sizing standard across buildings/farms/gardens, specifically identifying the park and western-food restaurant as wrongly proportioned.

**How to apply:** Preserve that accepted small-house yard approach and adapt accessories to each building's use, rather than putting generic gardens around every industry or shop. Fit the ground footprint in both axes, independently of image resolution and structural height. Judge height above the rear ground edge, not total PNG height (which includes the land diamond). Keep a shared scale across all faces and use that same geometry for construction, shadows and factory entrances.

## Architectural size is separate from parcel coverage

Establish a human-scale reference using visible facade floors and doors. Plot coverage is an upper bound, not the desired scale of every building; smaller structures need landscaped/functional yards using the remainder of the square.

**Why:** The user repeated on 2026-11-02 that the three-floor traditional building must not dwarf higher apartment blocks. Equalizing PNG/platform widths retained wildly different native floor sizes. They explicitly asked to fill the whole lot with either an appropriately large building or a properly furnished courtyard, not inflate small buildings.

**How to apply:** Calibrate new art against neighboring housing using actual floor/door spacing, not source bounds or catalog floor counts alone. Reserve the actual scaled building footprint before placing beds, seating, parking and entry paths. Bake furniture into bounded shared yard textures, not live per-frame scene objects. Inspect mixed types adjacent in the real plot renderer at phone scale; isolated image comparisons missed the original inconsistency.

Use the whole available land parcel around the building, not only the small painted platform attached to its sprite.

**Why:** The user repeated this request after the initial landscaping update, showing an apartment and villa with large empty bands between their furnished platforms and the roads.

**How to apply:** Judge coverage in the actual city against neighboring roads; use parking, planting and service areas appropriate to the building while leaving entrance routes clear.

The user expanded rotation from front/rear to four genuine faces of every building. All views must represent the same architecture, floor count, materials and accessories, not mirrored pictures. Ground must blend into the district, and sunlight must not turn with the building.

**Why:** The user identified inconsistent sizes, detached-looking floor platforms and opposing shadows in screenshots, and specifically asked for all building types, not only those pictured.

**How to apply:** Compare all four poses in the actual city with neighboring roads and lots, not only isolated previews; rotation changes visible faces, not sunlight. Preserve old saved front/rear meanings when extending the orientation format.

**Why preserve saved meanings:** Players already saved rear-facing buildings before quarter-turn views existed. Re-numbering directions sequentially would silently turn their existing buildings to a different face.

## Traditional Gaza housing

Traditional residential architecture must look local to Gaza, not like an Upper Egyptian palace or a religious monument.

**Why:** The user rejected the traditional apartment's appearance as «ليست من غزة بل من الصعيد», and its price as disproportionate to its residential value.

**How to apply:** Use Gaza housing references for materials, balconies and restrained openings; do not substitute a generic domed palace. Compare its stature, furnished lot and unfinished stages with neighboring residential types, and price it according to residential capacity rather than decorative complexity.

## Neighborhood project campuses

Projects outside the buildable grid must blend into the surrounding terrain and connect visibly to the city's access roads. Small project buildings need useful, role-specific courtyards instead of empty ground.

**Why:** The user specifically requested integrated ground and approaches, and larger, more imposing security and public-services buildings rather than isolated miniature structures.

**How to apply:** Keep architectural scale coherent with the city, use appropriate civic forecourts and landscaping, leave entrances clear and connect them to an actual city road with a suitable sandy or finished approach. Preserve each project's own identity and construction stages.

The neighborhood project park belongs on the screen-right edge of the city, with its own clear connection to a city road. No other project may block or occupy that approach.

**Why:** The user explicitly corrected the park location after the sandy service-road integration and noted that their reference image showed the older layout.

**How to apply:** Judge right/left in the game's isometric view, not just logical coordinate names. Preserve the newer campus roads; check the park approach against project footprints, coastal tents and the city's actual road endpoints.

## Civic flagpole direction

The Palestinian flagpole should be a modern, dignified civic landmark, with a well-integrated base and parcel surroundings. Proportions and the isometric camera match take priority over making the sprite arbitrarily large; fabric motion should be smooth and believable.

**Why:** The user explicitly requested a more modern, attractive and stately flagpole, stressing its dimensions above everything else.

**How to apply:** Compare the pole and plaza with nearby housing, roads and people at actual gameplay scale. Keep the shaft rigid and the cloth attached, and maintain matching geometry throughout construction and in the catalog.

## Industrial campuses

Factories must occupy substantial land area, not simply become taller. Keep doors, storeys and equipment at a consistent physical scale; enlarge the low industrial campus and furnish its remaining land with the factory's own materials and service equipment.

The cement factory is the user's size reference for all factories, explicitly including food, drinks and juice factories.

**Why:** On 2026-11-05 the user identified these three as too small and requested that every factory match the cement factory's substantial land coverage.

**How to apply:** Normalize ground footprints and corresponding yards, not only PNG width or height. Preserve each industry's identity and entrances rather than cloning the cement artwork.

**Why:** On 2026-11-02 the user singled out the tiny water plant beside equipment warehouses. On 2026-11-03 they explicitly clarified «مساحتها وليس ارتفاعها» and repeated that remaining factory land must be filled appropriately. A generic industrial yard also incorrectly reused the same contents across unlike factories.

**How to apply:** Compare industrial types side by side and at phone zoom. Use distinct storage, tanks, pipes, aggregate, glass racks or lumber as appropriate, outside the calibrated core. Keep warehouse/recycler approaches and actual docking gates clear; if their artwork is resized, verify shared vehicle/door geometry rather than changing only the image. Bake site dressing into bounded shared textures, without fake parked fleet vehicles or per-frame props.
