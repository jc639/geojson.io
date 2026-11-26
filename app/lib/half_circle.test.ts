import { describe, expect, it } from 'vitest';
import { CIRCLE_TYPE } from 'state/mode';
import { makeCircle, makeHalfCircle } from './circle';

const center: [number, number] = [0.26, 52.19];

describe('makeHalfCircle', () => {
  for (const type of Object.values(CIRCLE_TYPE)) {
    it(`${type}: is a closed ring covering one side of the centre`, () => {
      const mouse: [number, number] = [center[0], center[1] + 0.001]; // north
      const ring = makeHalfCircle({ center, mouse, type }).coordinates[0];
      expect(ring[0]).toEqual(ring[ring.length - 1]);
      // Facing north: every vertex is at or north of the centre latitude
      for (const [, lat] of ring)
        expect(lat).toBeGreaterThanOrEqual(center[1] - 1e-6);
      // The arc reaches the mouse distance in the facing direction
      const maxLat = Math.max(...ring.map((p) => p[1]));
      expect(maxLat).toBeGreaterThan(center[1] + 0.0009);
    });
  }

  it('flips with the drag direction', () => {
    const south = makeHalfCircle({
      center,
      mouse: [center[0], center[1] - 0.001],
      type: CIRCLE_TYPE.MERCATOR
    }).coordinates[0];
    for (const [, lat] of south)
      expect(lat).toBeLessThanOrEqual(center[1] + 1e-6);
  });

  it('has about half the area of the full circle', () => {
    const mouse: [number, number] = [center[0] + 0.001, center[1]];
    const area = (ring: number[][]) =>
      Math.abs(
        ring.reduce((a, p, i) => {
          const q = ring[(i + 1) % ring.length];
          return a + p[0] * q[1] - q[0] * p[1];
        }, 0) / 2
      );
    const full = area(
      makeCircle({ center, mouse, type: CIRCLE_TYPE.DEGREES }).coordinates[0]
    );
    const half = area(
      makeHalfCircle({ center, mouse, type: CIRCLE_TYPE.DEGREES })
        .coordinates[0]
    );
    expect(half / full).toBeCloseTo(0.5, 1);
  });
});
