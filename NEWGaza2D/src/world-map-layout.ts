/** Gaza City close-up for the world selection screen.
 * Pins are illustrative anchors in percent of the square world-map.jpg (not surveyed coordinates).
 * The view crops the illustration to the city part; markers and route go through the same transform. */
export const PIN: Record<string, [number, number]> = { karama: [80, 12], 'sheikh-radwan': [70, 22], shati: [64, 21], nasr: [60, 30], tuffah: [80, 34], shujaiya: [88, 48], daraj: [66, 44], 'old-city': [56, 54], rimal: [47, 40], sabra: [44, 62], zeitoun: [60, 72], 'tel-al-hawa': [34, 64], 'sheikh-ijlin': [24, 76], rashid: [12, 82] };

export interface CityView { x: number; y: number; w: number; h: number }
/** Bounding box of active anchors plus padding, clamped to the image. */
export function cityView(ids: string[], pad = 9): CityView {
  const pts = ids.map(id => PIN[id]).filter(Boolean);
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x0 = Math.max(0, Math.min(...xs) - pad), x1 = Math.min(100, Math.max(...xs) + pad);
  const y0 = Math.max(0, Math.min(...ys) - pad), y1 = Math.min(100, Math.max(...ys) + pad);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
/** Image-percent point -> view-percent point. */
export const project = (v: CityView, [x, y]: [number, number]): [number, number] => [((x - v.x) / v.w) * 100, ((y - v.y) / v.h) * 100];
/** CSS for the <img>: scale/offset so the crop fills the frame exactly (frame aspect = v.w/v.h, no stretch). */
export const imageStyle = (v: CityView) => `width:${(10000 / v.w).toFixed(3)}%;height:${(10000 / v.h).toFixed(3)}%;left:${(-v.x * 100 / v.w).toFixed(3)}%;top:${(-v.y * 100 / v.h).toFixed(3)}%`;

/** Bounded pure relaxation of display positions (px) so marker hit areas never overlap.
 * Anchors are unchanged; callers draw a leader from anchor to display point when nudged. */
export function relaxMarkers(points: Array<[number, number]>, W: number, H: number, minSep = 48, margin = 23): Array<[number, number]> {
  const p = points.map(([x, y]) => [x, y] as [number, number]);
  const clamp = () => p.forEach(q => { q[0] = Math.max(margin, Math.min(W - margin, q[0])); q[1] = Math.max(margin, Math.min(H - margin, q[1])); });
  clamp();
  for (let it = 0; it < 200; it++) {
    let moved = false;
    for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) {
      const dx = p[j][0] - p[i][0], dy = p[j][1] - p[i][1];
      // Chebyshev: square hit areas (44px) plus gap never overlap
      if (Math.max(Math.abs(dx), Math.abs(dy)) >= minSep) continue;
      const horiz = Math.abs(dx) >= Math.abs(dy);
      const k = horiz ? 0 : 1, delta = horiz ? dx : dy, sign = delta === 0 ? (i % 2 ? 1 : -1) : Math.sign(delta);
      const push = (minSep - Math.abs(delta)) / 2 + .25;
      p[i][k] -= sign * push; p[j][k] += sign * push; moved = true;
    }
    clamp(); if (!moved) break;
  }
  return p;
}
export const MARKER_HIT = 44, MARKER_SEP = 48;

export interface Rect { x: number; y: number; w: number; h: number }
export const overlap = (a: Rect, b: Rect, gap = 2) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
const OFFSETS: Array<[number, number]> = [[0, -1], [1, 0], [-1, 0], [0, 1], [1, -1], [-1, -1], [1, 1], [-1, 1]];
/** Greedy collision-free label placement. Points in px; returns null if any label can't fit (caller uses legend mode). */
export function layoutLabels(points: Array<[number, number]>, sizes: Array<[number, number]>, W: number, H: number, dot = 14): Rect[] | null {
  const dots: Rect[] = points.map(([x, y]) => ({ x: x - dot, y: y - dot, w: dot * 2, h: dot * 2 }));
  const out: Rect[] = [];
  for (let i = 0; i < points.length; i++) {
    const [px, py] = points[i], [w, h] = sizes[i];
    let best: Rect | null = null;
    for (const dist of [dot + 4, dot + 22, dot + 44]) {
      for (const [dx, dy] of OFFSETS) {
        const cx = px + dx * (dist + w / 2) - w / 2, cy = py + dy * (dist + h / 2) - h / 2;
        const r = { x: Math.round(cx), y: Math.round(cy), w, h };
        if (r.x < 2 || r.y < 2 || r.x + w > W - 2 || r.y + h > H - 2) continue;
        if (out.some(o => overlap(o, r)) || dots.some(d => overlap(d, r, 0))) continue;
        best = r; break;
      }
      if (best) break;
    }
    if (!best) return null;
    out.push(best);
  }
  return out;
}

export interface WorldPin { id: string; name: string; n: string; state: 'open' | 'claimed' | 'locked'; sel: boolean; label: string }
export function worldMapHtml(base: string, view: CityView, pins: WorldPin[], esc: (s: string) => string) {
  const route = pins.map(p => project(view, PIN[p.id])).map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
  const body = pins.map(p => { const [x, y] = project(view, PIN[p.id]);
    return `<button class="cm-pin ${p.state}${p.sel ? ' sel' : ''}" style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%" data-a="pick-d" data-id="${p.id}" data-k="pin-${p.id}" aria-label="${esc(p.label)}"><span class="cm-dot num">${p.n}</span></button>`; }).join('');
  const labels = pins.map(p => `<span class="cm-label ${p.state}${p.sel ? ' sel' : ''}" data-for="${p.id}" aria-hidden="true">${esc(p.name)}</span>`).join('');
  return `<div class="cm-frame" style="--ar:${(view.w / view.h).toFixed(4)}">
    <img class="cm-img" src="${base}art/world-map.jpg" style="${imageStyle(view)}" alt="رسم توضيحي لأحياء مدينة غزة (غير مساحي)" draggable="false" onerror="this.style.background='#16747a'"/>
    <svg class="cm-route" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${route}" fill="none" stroke="#f1e6d0" stroke-width="2" vector-effect="non-scaling-stroke" stroke-dasharray="4 4" opacity=".75"/></svg>
    <svg class="cm-leaders" aria-hidden="true"></svg>${body}${labels}</div>`;
}

/** Measure labels and place them; called on mount/resize/font load only. Returns cleanup. */
export function attachLabelLayout(root: HTMLElement): () => void {
  let raf = 0;
  const run = () => { raf = 0; mo.disconnect(); try { layout(); } finally { mo.observe(root, { childList: true, subtree: true }); } };
  const layout = () => {
    const frame = root.querySelector<HTMLElement>('.cm-frame'); if (!frame) return;
    const W = frame.clientWidth, H = frame.clientHeight; if (!W || !H) return;
    const pins = Array.from(frame.querySelectorAll<HTMLElement>('.cm-pin'));
    const labels = pins.map(p => frame.querySelector<HTMLElement>(`.cm-label[data-for="${p.dataset.id}"]`)!);
    frame.classList.remove('legend');
    const anchors = pins.map(p => [parseFloat(p.style.left) / 100 * W, parseFloat(p.style.top) / 100 * H] as [number, number]);
    const pts = relaxMarkers(anchors, W, H, MARKER_SEP);
    pins.forEach((p, i) => { p.style.translate = `${(pts[i][0] - anchors[i][0]).toFixed(1)}px ${(pts[i][1] - anchors[i][1]).toFixed(1)}px`; });
    const anchorSvg = pts.map(([x, y], i) => { const [ax, ay] = anchors[i]; return Math.hypot(x - ax, y - ay) > 3 ? `<line class="nudge" x1="${ax}" y1="${ay}" x2="${x}" y2="${y}"/><circle cx="${ax}" cy="${ay}" r="3"/>` : ''; }).join('');
    const sizes = labels.map(l => [l.offsetWidth, l.offsetHeight] as [number, number]);
    const rects = W >= 260 ? layoutLabels(pts, sizes, W, H, MARKER_HIT / 2) : null;
    const svg = frame.querySelector('.cm-leaders')!;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    if (!rects) { frame.classList.add('legend'); svg.innerHTML = anchorSvg; return; }
    labels.forEach((l, i) => { l.style.transform = `translate(${rects[i].x}px,${rects[i].y}px)`; });
    svg.innerHTML = anchorSvg + rects.map((r, i) => { const [px, py] = pts[i]; const cx = Math.max(r.x, Math.min(px, r.x + r.w)), cy = Math.max(r.y, Math.min(py, r.y + r.h));
      return Math.hypot(cx - px, cy - py) > 18 ? `<line x1="${px}" y1="${py}" x2="${cx}" y2="${cy}"/>` : ''; }).join('');
  };
  const schedule = () => { if (!raf) raf = requestAnimationFrame(run); };
  const mo = new MutationObserver(schedule);
  const ro = new ResizeObserver(schedule); ro.observe(root);
  document.fonts?.ready.then(schedule);
  schedule();
  return () => { ro.disconnect(); mo.disconnect(); if (raf) cancelAnimationFrame(raf); };
}
