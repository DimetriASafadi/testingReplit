// Mapping from catalog buildings / projects to the pre-rendered photoreal sprites (see tools/pack_art.py).
import manifest from './realistic-manifest.json';
import { building } from './catalog';
import type { Orientation } from './model';
import { ORIENTATION_FACES } from './orientation';
import { availableBuildingFace } from './artwork-face';
import { DESAL_KEYS } from './desal-plant';
// Civic flag plaza/bare/site/preview + cloth atlas (tools/pack_flag.py): flag-only cache bust.
import { FLAG_VERSION } from './flag-plot';
export { bespokeConstructKey } from './desal-plant';

export interface SprMeta { w: number; h: number; ay: number; ground?: { w: number; h: number }; canonicalFarm?: number }
export const SPR = manifest as Record<string, SprMeta>;
// Plant construction now uses its selected final face; don't decode retired
// fixed-orientation stage images on memory-constrained phones.
export const SPRITE_KEYS = Object.keys(SPR).filter(key => !key.startsWith('desal_c'));
export const GROUND_KEYS = ['earth', 'sand', 'asphalt', 'gravel', 'water'] as const;
const ART_VERSION = 'living-farms-20261102';
/** Targeted cache-bust: only the re-drawn desalination plant sprites get a new version. */
const DESAL_VERSION = 'gaza-desal-512-20261103';
/** Redrawn Gaza 3-storey traditional apartment faces (tools/pack_trad.py). */
const TRAD_VERSION = 'gaza-trad-3storey-20261103';
/** Denser farms, recognisable crops and semi-realistic zoo animals (tools/build_canonical_farms.py, pack_zoo_animals.py). */
const LIVING_VERSION = 'gaza-living-land-20261107';
const LIVING_KEY = /^(farm_cattle|(wheat|citrus|olive|veg|straw|cattle|palms|corn|trees|orn|grapes|zoo|food_factory|wood|drinks|juicef|work|complex|tmall|mmall)_(front|right|back|left))$/;
/** Task #106 enlarged cores + fenced cattle farm (tools/pack_campus.py CORE,
 * pack_water_core.py, pack_cattle.py). Malls/work keep LIVING_VERSION: bytes unchanged. */
const CORE_VERSION = 'gaza-core-scale-20261110';
export const CORE_KEY = /^(farm_cattle|(cattle|food_factory|wood|drinks|juicef|complex|water)_(front|right|back|left))$/;
export const sprUrl = (k: string) => `${import.meta.env.BASE_URL}art/realistic/s/${k}.webp?v=${CORE_KEY.test(k) ? CORE_VERSION : DESAL_KEYS.has(k) ? DESAL_VERSION : LIVING_KEY.test(k) ? LIVING_VERSION : /^trad_(front|right|back|left)$/.test(k) ? TRAD_VERSION : k.startsWith('pflag_') ? FLAG_VERSION : ART_VERSION}`;
export const groundUrl = (k: string) => `${import.meta.env.BASE_URL}art/realistic/ground-${k}.jpg?v=${ART_VERSION}`;

const KEY: Record<string, string> = {
  work: 'work', equipment_store: 'equip', recycling: 'recycling', glass: 'glass', cement: 'cement', steel: 'steel', asphalt: 'asphalt', food_factory: 'food_factory', water_treatment: 'water', wood_factory: 'wood', household_shop: 'hshop',
  small_house: 'smallhouse', medium_house: 'house', villa: 'villa', housing_4: 'apt4', housing_6: 'h6', housing_complex: 'complex', modern_housing: 'modern', traditional_housing: 'trad', housing_tower: 'tower', tourist_villa: 'tourist',
  food_shop: 'foodshop', clothes_shop: 'clothes', shoe_shop: 'shoe', traditional_mall: 'tmall', modern_mall: 'mmall', municipality: 'muni',
  zoo: 'zoo', falafel: 'falafel', shawarma: 'shawarma', western_food: 'western', luxury_restaurant: 'luxury', cafe: 'cafe', snack_kiosk: 'kiosk',
  school: 'school', hospital: 'hospital', sports_club: 'club', recreation_park: 'rpark', mosque: 'mosque', church: 'church',
  wheat: 'wheat', citrus: 'citrus', olive: 'olive', vegetables: 'veg', strawberry: 'straw', cattle: 'cattle', palms: 'palms', corn: 'corn', protective_trees: 'trees', ornamental_trees: 'orn',
  palestine_flag: 'pflag', supermarket: 'smarket', toy_shop: 'toys', juice_shop: 'juiceshop', drinks_factory: 'drinks', juice_factory: 'juicef', grapes: 'grapes',
};
export const isFarm = (id: string) => building(id).category === 'farm' || id === 'zoo';
const reportedFaces = new Set<string>();
export function builtKey(id: string, orient: Orientation) {
  const k = KEY[id]; if (!k) throw new Error(`Unknown building artwork: ${id}`);
  // Vertical pole on a round plaza: explicitly face-invariant (one baked sprite for all 4 orientations).
  if (k === 'pflag') return 'pflag_front';
  const face = availableBuildingFace(k, orient, key => !!SPR[key]);
  const requested = `${k}_${ORIENTATION_FACES[orient]}`;
  if (face.missing && !reportedFaces.has(requested)) {
    reportedFaces.add(requested);
    console.warn(`Incomplete building quartet: ${requested}; displaying same building as ${face.key}`);
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('city-art-incomplete'));
  }
  return face.key;
}
/** construction archetype for the civic/leisure additions (independent of catalog category) */
const CIVIC_CONSTRUCT: Record<string, string> = { school: 'shop_c', hospital: 'apt_c', mosque: 'shop_c', church: 'house_c', sports_club: 'shop_c', recreation_park: 'house_c' };
export function constructKey(id: string, stage: number) {
  if (CIVIC_CONSTRUCT[id]) return `${CIVIC_CONSTRUCT[id]}${stage}`;
  const d = building(id); let base = 'house_c';
  if (id === 'housing_tower') base = 'tower_c'; else if (d.category === 'industry' || d.category === 'equipment') base = 'ind_c';
  else if (d.category === 'commerce' || d.category === 'leisure') base = 'shop_c'; else if (d.floors >= 4) base = 'apt_c';
  return `${base}${stage}`;
}
export function ruinKey(id: string, variant: number) {
  // Former floor count does not imply a standing tower after collapse.
  // Mostly low piles/slabs, some medium frames, occasional tall remnants.
  const hash = ((variant + 1) * 73 + id.length * 19) % 100;
  const f = building(id).floors;
  const tier = f <= 2 || hash < 58 ? 0 : f <= 4 || hash < 88 ? 1 : 2;
  return `ruin${tier * 4 + ((variant * 3 + id.length) % 4)}`;
}
/** project sites: [archetype used for construction/finished sprite] */
const SITE: Record<string, string> = { water: 'ind', power: 'ind', housing: 'apt4', park: 'orn', services: 'muni', farm: 'wheat', commerce: 'mmall', industry: 'steel' };
export function siteKey(projectId: string, stage: 0 | 1 | 2, q: number): string | null {
  const a = SITE[projectId]; if (stage === 0 || !a) return null;
  if (stage === 2) return `${a}_front`;
  return a === 'ind' || a === 'steel' ? `ind_c${q}` : a === 'apt4' ? `apt_c${q}` : a === 'mmall' || a === 'muni' ? `shop_c${q}` : `house_c${q}`;
}
/** DOM preview uses the exact scene sprite */
/** Flag preview: same plaza art + baked cloth frame 0 of the runtime atlas; the scene keeps the bare
 *  mast sprite so the animated FlagPlots cloth is the only cloth in the city. */
export function previewUrl(id: string, orient: Orientation) { return sprUrl(id === 'palestine_flag' ? 'pflag_preview' : builtKey(id, orient)); }
