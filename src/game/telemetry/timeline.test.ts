import { expect, it } from 'vitest';
import { getLaunchSiteOrDefault, launchSiteGeodetic } from '@/data/launchSites';
import { getVehicleOrDefault } from '@/data/vehicles';
import { julianDateAt, julianDateFromUnixMs, unixMsFromJulianDate } from '../physics/ephemeris/time';
import { distance, length } from '../physics/math/vec3';
import { createFlightConfig, defaultEpoch, validEpoch } from '../simulation/startConditions';
import { upcoming } from './timeline';

it('闰日午夜跨日，改变历元旋转初始轨道而不改变高度、速度大小', () => {
  const vehicle = getVehicleOrDefault('soyuz-ms-25');
  const site = launchSiteGeodetic(getLaunchSiteOrDefault('baikonur'));
  const epoch = julianDateFromUnixMs(Date.UTC(2028, 1, 29, 23, 59, 59));
  expect(Math.round(unixMsFromJulianDate(julianDateAt(epoch, 1)))).toBe(Date.UTC(2028, 2, 1));
  const a = createFlightConfig(vehicle, site, 'orbit', epoch).initialState!;
  const b = createFlightConfig(vehicle, site, 'orbit', julianDateAt(epoch, 21600)).initialState!;
  expect(distance(a.position, b.position)).toBeGreaterThan(1e6);
  expect(length(a.position)).toBeCloseTo(length(b.position), 6);
  expect(length(a.velocity)).toBeCloseTo(length(b.velocity), 6);
  for (const invalid of [NaN, Infinity, 0, julianDateFromUnixMs(Date.UTC(2051, 0, 1))]) {
    expect(validEpoch(invalid)).toBe(false);
    expect(createFlightConfig(vehicle, site, 'pad', invalid).epochJulianDate).toBe(defaultEpoch(site));
  }
});

it('时间表区分模拟时刻与剩余时长，跳过过期、无效、地下和触地之后的预报', () => {
  const orbit = { timeToApoapsis: 60, timeToPeriapsis: 180, periapsisAltitude: 200000 };
  expect(upcoming({ now: 100, orbit, ignition: 105, node: 120, approach: 170 }).map(e => e.time))
    .toEqual([105, 120, 160, 170, 280]);
  expect(upcoming({ now: 100, orbit, ignition: 99, node: Infinity, impact: 130 }))
    .toEqual([{ kind: 'impact', time: 130 }]);
  expect(upcoming({ now: 100, orbit: { ...orbit, periapsisAltitude: -1, timeToApoapsis: null } })).toEqual([]);
});
