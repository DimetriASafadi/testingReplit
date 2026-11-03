import type { ProjectState } from './model';

type Point = readonly [number, number];
interface LampLayout { extent: number; roadX: readonly number[]; roadY: readonly number[] }
/** Fixed curb setbacks; the unequal offsets leave the diagonal pedestrian approach clear. */
export const LAMP_SETBACK = [.62, .85] as const;

/** One pole per real junction, alternating opposite corners in a regular grid.
 * Boundary junctions use an inward corner. Never place poles along mid-street spans.
 * The fixed city layout bounds the count; no per-frame calculation or random sampling.
 */
export function intersectionLampSpots(layout: LampLayout, doors: readonly Point[] = []): [number, number][] {
  const spots: [number, number][] = [];
  layout.roadY.forEach((y, row) => layout.roadX.forEach((x, col) => {
    const s = (row + col) % 2 ? 1 : -1;
    const corners = [[s, s], [-s, -s], [s, -s], [-s, s]];
    for (const [sx, sy] of corners) {
      const q: [number, number] = [x + sx * LAMP_SETBACK[0], y + sy * LAMP_SETBACK[1]];
      if (q.some(v => v < .04 || v > layout.extent - .04)) continue;
      if (doors.some(d => Math.hypot(d[0] - q[0], d[1] - q[1]) < .24)) continue;
      spots.push(q);
      break;
    }
  }));
  return spots;
}

/** Timers and a partially built power project do not install or illuminate any pole. */
export const streetLightsOn = (projects: readonly Pick<ProjectState, 'id' | 'status'>[]) =>
  projects.some(p => p.id === 'power' && p.status === 'complete');
