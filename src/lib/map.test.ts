import { describe, expect, it } from 'vitest';
import { demoBranches } from './demo-data';
import { deliveryAreaBounds } from './map';

describe('deliveryAreaBounds', () => {
  it('is null without branches', () => {
    expect(deliveryAreaBounds([])).toBeNull();
  });

  it('pads a branch by its delivery radius (1° of latitude ≈ 111 km)', () => {
    const [[south, west], [north, east]] = deliveryAreaBounds([{ latitude: 0, longitude: 0, deliveryRadiusKm: 111.32 }])!;
    expect(south).toBeCloseTo(-1);
    expect(north).toBeCloseTo(1);
    expect(west).toBeCloseTo(-1);
    expect(east).toBeCloseTo(1);
  });

  it('widens the longitude padding away from the equator', () => {
    const [[, west], [, east]] = deliveryAreaBounds([{ latitude: 60, longitude: 0, deliveryRadiusKm: 111.32 }])!;
    // cos(60°) = 0.5, so the same distance spans twice the degrees of longitude.
    expect(west).toBeCloseTo(-2);
    expect(east).toBeCloseTo(2);
  });

  it('covers every branch and its circle', () => {
    const french = demoBranches.filter((b) => b.country === 'FR');
    const [[south, west], [north, east]] = deliveryAreaBounds(french)!;
    for (const b of french) {
      expect(b.latitude).toBeGreaterThan(south);
      expect(b.latitude).toBeLessThan(north);
      expect(b.longitude).toBeGreaterThan(west);
      expect(b.longitude).toBeLessThan(east);
    }
    const nice = french.find((b) => b.code === 'NCE')!;
    expect(south).toBeCloseTo(nice.latitude - nice.deliveryRadiusKm / 111.32);
  });
});
