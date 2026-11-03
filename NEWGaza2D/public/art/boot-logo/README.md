# Boot logo layers (opening loader)

Source attribution: exact original artwork `attached_assets/NewGazaImage_1793705914489.jpeg` (1354x1161), downscaled once to a 1024x878 working space. All visible pixels (titles incl. shadow/outline, flag, excavator arm, leaves, everything stationary) are original pixels cut with alpha masks.
Repair only: `NEWGaza2D/art-tools/sources/boot-clean-plate.webp` (losslessly retained AI clean plate) is used solely beneath the (feathered) masks of moving layers inside `base.webp`; the original gold pole is excluded from repair, and the plate's own pole is replaced with plate sky. This tool input is not bundled into the game.
Background: edge-connected near-white flood fill (internal flag whites kept), 1px feather, white-matte decontamination.
Encoding: lossless WebP with exact RGBA. Fully transparent pixels have zero RGB; the generator checks the encoded round-trip to prevent hidden color bands. The small background-building fragment below the cloth belongs to the stationary base, not the flag layer.

Rebuild: `python3.13 art-tools/build-boot-logo.py` (Pillow + numpy).

| layer | px | offset | pivot (art px) | encoded B | decoded B |
|---|---|---|---|---|---|
| base | 982x827 | (24,7) | -,- | see manifest | 3248456 |
| title-en | 804x189 | (135,371) | 540,470 | see manifest | 607824 |
| title-ar | 503x117 | (288,573) | 540,636 | see manifest | 235404 |
| flag | 299x305 | (686,33) | 708,60 | see manifest | 364780 |
| arm-boom | 74x128 | (188,181) | 246,282 | see manifest | 37888 |
| arm-stick | 73x109 | (125,163) | 178,176 | see manifest | 31828 |
| arm-bucket | 112x125 | (69,260) | 150,284 | see manifest | 56000 |
| leaves-left | 174x217 | (10,408) | 150,600 | see manifest | 151032 |
| leaves-right | 193x202 | (829,417) | 856,600 | see manifest | 155944 |

Totals: approximately 1.2 MB encoded, 4889156 B decoded (4.66 MiB, budget 8 MiB). Exact encoded sizes are generated in `manifest.json`.
