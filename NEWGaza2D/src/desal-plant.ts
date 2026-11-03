// Pure (Vite/Phaser-free) mapping for the bespoke Gaza desalination plant (catalog water_treatment).
// Packed by art-tools/desal-plant.mjs; distinct from the water NETWORK project art (project-sites.ts).
export const DESAL_FACES = ['water_front', 'water_back', 'water_left', 'water_right'] as const;
export const DESAL_STAGES = ['desal_c1', 'desal_c2', 'desal_c3'] as const;
export const DESAL_KEYS: ReadonlySet<string> = new Set<string>([...DESAL_FACES, ...DESAL_STAGES]);
/**
 * Retired: desal_c1..3 were drawn from a single (orientation-0) layout and did not match the
 * selected face. Construction now derives every stage from the exact selected face sprite
 * (construction-art.ts), so no building, including the plant, swaps to a packed stage sprite.
 */
export function bespokeConstructKey(_id: string, _stage: number): string | null { return null; }
/** Stage sprites share the finished plant's world scale (same measured ground diamond). */
export const desalScaleKey = (key: string) => key.startsWith('desal_c') ? 'water_front' : null;

/** Resolve bespoke stages before parsing generic construction keys. */
export function spriteScaleKey(key:string,fromBuilding:(id:string,orientation:0|1|2|3)=>string):string{
  const bespoke=desalScaleKey(key);
  if(bespoke)return bespoke;
  if(!key.startsWith('construction:'))return key;
  const [,id,orientation]=key.split(':');
  return fromBuilding(id,Number(orientation) as 0|1|2|3);
}
