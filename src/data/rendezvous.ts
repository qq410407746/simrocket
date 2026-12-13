/** 自由飞行教学场景。高度与相位是练习设定，不代表任何实际空间站的星历。 */
import { EARTH } from '@/game/physics/constants';
import { length, normalize, scale } from '@/game/physics/math/vec3';
import { hohmannTransfer } from '@/game/physics/orbital/advanced';
import { circularSpeed } from '@/game/physics/orbital/elements';
import { propagateKepler, type KeplerState } from '@/game/physics/orbital/kepler';
import type { OrbitTarget } from '@/game/physics/orbital/rendezvous';
import { ORBIT_START_ALTITUDE } from '@/game/simulation/startConditions';

export const STATION_ALTITUDE = 400_000;
const radius = EARTH.RADIUS + STATION_ALTITUDE;
const transfer = hohmannTransfer(EARTH.RADIUS + ORBIT_START_ALTITUDE, radius);
export const TRAINING_NODE = { time: 600, prograde: transfer.departure, radial: 0, normal: 0 } as const;

/** 从理想转移的远地点反推目标初相。此后目标不再跟随玩家变轨。 */
export function trainingStation(start: KeplerState): OrbitTarget {
  const burn = propagateKepler(start.position, start.velocity, TRAINING_NODE.time);
  const arrival = scale(normalize(burn.position), -radius);
  const velocity = scale(normalize(burn.velocity), -circularSpeed(length(arrival)));
  return { id: 'training-station', ...propagateKepler(arrival, velocity, -TRAINING_NODE.time - transfer.coastTime) };
}
