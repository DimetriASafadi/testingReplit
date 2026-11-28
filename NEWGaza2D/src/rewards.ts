import type { GameState, WheelReward } from './model';
export const WHEEL_COOLDOWN = 3*60*60*1000;
export const PREVIOUS_WHEEL_COOLDOWN = 6*60*60*1000;
export const WHEEL_SPIN_MS = 4500;
export const wheelCooldownNeedsMigration = (wheel: GameState['wheel']) =>
  !!wheel && wheel.nextAt - wheel.startedAt > WHEEL_COOLDOWN;
export function migrateWheelCooldown(state: GameState) {
  if (!wheelCooldownNeedsMigration(state.wheel)) return false;
  const wheel = state.wheel!;
  wheel.nextAt = wheel.startedAt + WHEEL_COOLDOWN;
  wheel.cooldownMs = WHEEL_COOLDOWN;
  return true;
}
/** Immutable table for already-credited historical results. Never re-credit these on migration. */
export const LEGACY_WHEEL_PRIZES = [
 {coins:0,gems:0,iron:0,wood:0,weight:17,label:'0'},
 {coins:300,gems:0,iron:0,wood:0,weight:18,label:'300 عملة'},
 {coins:0,gems:2,iron:0,wood:0,weight:10,label:'2 جوهرة'},
 {coins:1000,gems:0,iron:0,wood:0,weight:8,label:'1000 عملة'},
 {coins:5000,gems:0,iron:0,wood:0,weight:2,label:'5000 عملة'},
 {coins:0,gems:10,iron:0,wood:0,weight:1,label:'10 جواهر'},
 {coins:0,gems:0,iron:0,wood:0,weight:17,label:'0'},
 {coins:150,gems:0,iron:0,wood:0,weight:9,label:'150 عملة'},
 {coins:0,gems:0,iron:100,wood:0,weight:9,label:'100 وحدة حديد'},
 {coins:0,gems:0,iron:0,wood:50,weight:9,label:'50 وحدة خشب'},
].map(p => ({...p, concrete:0}));
export const PREVIOUS_WHEEL_PRIZES = [
 {coins:0,gems:0,iron:250,wood:0,concrete:0,weight:17,label:'250 وحدة حديد'},
 {coins:0,gems:0,iron:0,wood:400,concrete:0,weight:18,label:'400 وحدة خشب'},
 {coins:0,gems:0,iron:0,wood:0,concrete:300,weight:10,label:'300 وحدة إسمنت'},
 {coins:10000,gems:0,iron:0,wood:0,concrete:0,weight:8,label:'10000 عملة'},
 {coins:3000,gems:0,iron:0,wood:0,concrete:0,weight:2,label:'3000 عملة'},
 {coins:15000,gems:0,iron:0,wood:0,concrete:0,weight:1,label:'15000 عملة'},
 {coins:5000,gems:0,iron:0,wood:0,concrete:0,weight:17,label:'5000 عملة'},
 {coins:0,gems:10,iron:0,wood:0,concrete:0,weight:9,label:'10 جواهر'},
 {coins:0,gems:2,iron:0,wood:0,concrete:0,weight:9,label:'2 جوهرة'},
 {coins:0,gems:0,iron:0,wood:0,concrete:0,weight:9,label:'حظ أوفر'},
] as const;
/** Keep historical credited rewards immutable; only new spins use the increase. */
export const WHEEL_PRIZES = PREVIOUS_WHEEL_PRIZES.map(p => ({
  ...p, coins:p.coins*1.5, gems:p.gems*1.5, iron:p.iron*1.5,
  wood:p.wood*1.5, concrete:p.concrete*1.5,
  label:p.label.replace(/^\d+/,n=>String(Number(n)*1.5)),
}));
export const wheelPrizeTable = (wheel: GameState['wheel']) =>
  !wheel || wheel.prizeVersion === 3 ? WHEEL_PRIZES
    : wheel?.prizeVersion === 2 ? PREVIOUS_WHEEL_PRIZES : LEGACY_WHEEL_PRIZES;
export function wheelReward(prize: WheelReward): WheelReward {
  const {coins,gems,iron,wood,concrete} = prize;
  return {coins,gems,iron,wood,concrete};
}
export const savedWheelPrize = (wheel: NonNullable<GameState['wheel']>) =>
  wheel.prize ?? wheelReward(wheelPrizeTable(wheel)[wheel.result]);
export function migrateWheelPrize(state:GameState) {
  if (!state.wheel || state.wheel.prize) return;
  state.wheel.prize = savedWheelPrize(state.wheel);
  state.wheel.prizeVersion ??= 1;
}
export function wheelResult(random:number) {
 if(!Number.isFinite(random)||random<0||random>=1)throw Error('Invalid random sample');
 let roll=random*100;
 for(let i=0;i<WHEEL_PRIZES.length;i++){roll-=WHEEL_PRIZES[i].weight;if(roll<0)return i;}
 return WHEEL_PRIZES.length-1;
}
export const COIN_PACKS = [
 {coins:10000,gems:2,cents:10},{coins:20000,gems:3,cents:15},
 {coins:50000,gems:5,cents:45},{coins:100000,gems:8,cents:80},
] as const;
export const GEM_PACKS = [{gems:10,cents:5},{gems:50,cents:25},{gems:100,cents:50}] as const;
/** Disabled contracts, not mock successful providers. Never credit from client receipts. */
export interface CommerceProvider {
 createCheckout(productId:string):Promise<{url:string}>;
}
export const commerceProvider: CommerceProvider|null = null;
