import { DEG2RAD, EARTH } from '@/game/physics/constants';
import { greenwichMeanSiderealTime } from '@/game/physics/ephemeris/time';
import { fromBasis } from '@/game/physics/math/quat';
import { add, addScaled, cross, negate, rotateZ, scale, UNIT_X, vec3 } from '@/game/physics/math/vec3';
import { circularSpeed } from '@/game/physics/orbital/elements';
import { DOCK } from '@/game/physics/orbital/docking';
import type { SimulationConfig } from '@/game/simulation/types';
import { STATION_ALTITUDE } from './rendezvous';

/** 以出发地经线为升交点的示意轨道，不对应某一天的空间站星历。 */
export function issScenario(config: SimulationConfig): SimulationConfig {
  const r = EARTH.RADIUS + STATION_ALTITUDE;
  const i = 51.6 * DEG2RAD;
  const longitude = greenwichMeanSiderealTime(config.epochJulianDate) + config.site.longitude;
  const up = rotateZ(UNIT_X, longitude);
  const forward = rotateZ(vec3(0, Math.cos(i), Math.sin(i)), longitude);
  const normal = cross(up, forward);
  const position = scale(up, r);
  const velocity = scale(forward, circularSpeed(r));
  const offset = addScaled(addScaled(scale(forward, -DOCK.aft - 204), up, 6), normal, -4);
  const stage = config.vehicle.stages.length - 1;
  return {
    ...config, target: { id: 'iss', position, velocity },
    initialState: {
      position: add(position, offset),
      velocity: add(velocity, cross(scale(normal, circularSpeed(r) / r), offset)),
      attitude: fromBasis(forward, negate(normal), negate(up)),
      separatedStages: stage, fairingJettisoned: true,
      stagePropellant: config.vehicle.stages.map(s => s.propellantMass),
    },
  };
}
