/** District completion bar for the city header. Pure string markup so the
 * region patcher keeps the same nodes and only the fill's --p and aria values change.
 * The gift marks the finishing (left, RTL) end and decorates the existing neighborhood reward only. */
export function clampProgress(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}
const AR = '٠١٢٣٤٥٦٧٨٩';
const digits = (n: number) => String(n).replace(/\d/g, d => AR[+d]);
const GIFT = '<svg class="dp-gift-svg" viewBox="0 0 24 24" width="20" height="20" focusable="false">'
  + '<path class="g-bow" d="M12 7.2C10.4 4 6.6 3.6 6.6 6c0 1.6 2.6 1.6 5.4 1.2zM12 7.2c1.6-3.2 5.4-3.6 5.4-1.2 0 1.6-2.6 1.6-5.4 1.2z"/>'
  + '<rect class="g-box" x="4.5" y="11" width="15" height="9.5" rx="1.6"/>'
  + '<rect class="g-lid" x="3.5" y="7.4" width="17" height="4.2" rx="1.2"/>'
  + '<rect class="g-rib" x="10.9" y="7.4" width="2.2" height="13.1"/>'
  + '<path class="g-shine" d="M6 12.4h3.2"/></svg>';
export function districtProgressHtml(raw: number, name = ''): string {
  const p = clampProgress(raw);
  const done = p >= 100;
  return `<div class="dp${done ? ' dp-done' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p}" aria-valuetext="${done ? 'الحي مكتمل' : `${digits(p)}٪`}" aria-label="تقدم إعمار ${name || 'الحي'}">`
    + `<span class="dp-label" aria-hidden="true">تقدم الحي</span>`
    + `<span class="dp-track" aria-hidden="true"><span class="dp-fill" style="--p:${p / 100}"></span><span class="dp-ticks"></span></span>`
    + `<span class="dp-gift" aria-hidden="true">${GIFT}</span>`
    + `<span class="dp-val num" aria-hidden="true">${p}%</span></div>`;
}
