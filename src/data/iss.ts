import { ASTRO, DEG2RAD, EARTH, SIDEREAL_DAY } from '@/game/physics/constants';
import { greenwichMeanSiderealTime, julianDateAt, wrapTwoPi } from '@/game/physics/ephemeris/time';
import { fromBasis } from '@/game/physics/math/quat';
import { add, addScaled, cross, dot, negate, scale, vec3 } from '@/game/physics/math/vec3';
import { circularSpeed } from '@/game/physics/orbital/elements';
import { launchAzimuth } from '@/game/physics/orbital/launch';
import { DOCK, stationAxes } from '@/game/physics/orbital/docking';
import { ORBIT_START_ALTITUDE, validEpoch } from '@/game/simulation/startConditions';
import type { SimulationConfig } from '@/game/simulation/types';
import { STATION_ALTITUDE } from './rendezvous';

const inclination = 51.6 * DEG2RAD;
const radius = EARTH.RADIUS + STATION_ALTITUDE;
const speed = circularSpeed(radius);

// 教学参考轨道。J2000 时穿过惯性系 +X 升交点，发射场、飞船均不影响站的位置。
export function issAtEpoch(jd: number, offset = 0) {
  const u = wrapTwoPi((jd - ASTRO.JD_J2000) * ASTRO.SECONDS_PER_DAY * speed / radius + offset);
  const axis = (x: number, y: number) => vec3(x, y * Math.cos(inclination), y * Math.sin(inclination));
  return { id: 'iss', position: scale(axis(Math.cos(u), Math.sin(u)), radius),
    velocity: scale(axis(-Math.sin(u), Math.cos(u)), speed) };
}

export function issWindows(site: SimulationConfig['site'], epoch: number) {
  const ratio = Math.tan(site.latitude) / Math.tan(inclination);
  if (Math.abs(ratio) > 1) return [];
  const root = Math.asin(ratio);
  const longitude = greenwichMeanSiderealTime(epoch) + site.longitude;
  const windows = [];
  for (const ascending of [true, false]) {
    const node = ascending ? root : Math.PI - root;
    const azimuth = launchAzimuth(site.latitude, inclination, circularSpeed(EARTH.RADIUS + ORBIT_START_ALTITUDE),
      ascending ? 'ascending' : 'descending');
    if (azimuth === null) continue;
    const point = vec3(Math.cos(site.latitude) * Math.cos(node), Math.cos(site.latitude) * Math.sin(node), Math.sin(site.latitude));
    const wait = wrapTwoPi(node - longitude) / EARTH.ROTATION_RATE;
    for (let day = 0; day < 30; day++) {
      const jd = julianDateAt(epoch, wait + day * SIDEREAL_DAY);
      if (!validEpoch(jd)) break;
      const { up, forward } = stationAxes(issAtEpoch(jd));
      const phase = Math.atan2(-dot(point, forward), dot(point, up));
      windows.push({ jd, azimuth, phase, ascending });
    }
  }
  return windows.sort((a, b) => a.jd - b.jd);
}

export function issScenario(config: SimulationConfig, parking = false): SimulationConfig {
  const target = issAtEpoch(config.epochJulianDate);
  const { up, forward, normal } = stationAxes(parking ? issAtEpoch(config.epochJulianDate, -12 * DEG2RAD) : target);
  const offset = addScaled(addScaled(scale(forward, -DOCK.aft - 204), up, 6), normal, -4);
  const low = EARTH.RADIUS + ORBIT_START_ALTITUDE;
  return {
    ...config, target, freeStation: parking,
    initialState: {
      position: parking ? scale(up, low) : add(target.position, offset),
      velocity: parking ? scale(forward, circularSpeed(low)) : add(target.velocity, cross(scale(normal, speed / radius), offset)),
      attitude: fromBasis(forward, negate(normal), negate(up)),
      separatedStages: config.vehicle.stages.length - 1, fairingJettisoned: true,
      stagePropellant: config.vehicle.stages.map(s => s.propellantMass),
    },
  };
}

// 拜科努尔上升段约需九分钟。让空间站在发射时略落后，入轨后由低轨飞船追上。
export function recommendedWindow(windows: ReturnType<typeof issWindows>) {
  return windows.find(w => w.ascending && w.phase > -12 * DEG2RAD && w.phase < 5 * DEG2RAD);
}
