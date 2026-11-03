import type { BuildingDef as Building } from './model';
import { buildingBenefitsHtml } from './community-needs-ui';
import { formatNumber } from './number-format';
const esc=(s:string)=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]!));
export interface CardOpts{picked:boolean;previewSrc:string;timeLabel:string;assetBase:string}
/** Single catalog card: used by main.ts and the render fixture. Button content is spans only. */
export function catalogCardHtml(x:Pick<Building,'id'|'name'|'cost'>,o:CardOpts):string{
  return `<button class="cat-item" aria-pressed="${o.picked}" title="${esc(x.name)}" data-a="pickb" data-id="${x.id}" data-k="b-${x.id}"><img src="${o.previewSrc}" alt="" loading="lazy"/><b>${esc(x.name)}</b><small><span class="num">${formatNumber(x.cost)}</span> · ${o.timeLabel}</small>${buildingBenefitsHtml(x.id,{compact:true,assetBase:o.assetBase})}</button>`;
}
export function catalogGridHtml(cards:string,total:number):string{
  return `<div class="cat-scroll" data-sk="cat"><div class="cat-grid" aria-label="عدد المباني ${formatNumber(total)}">${cards}</div></div>`;
}
