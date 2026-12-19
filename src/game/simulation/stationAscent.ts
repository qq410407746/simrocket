import { DEG2RAD, EARTH } from '../physics/constants';
import { airRelativeVelocityEci } from '../physics/frames/frames';
import { addScaled, cross, dot, length, normalize, scale, type Vec3 } from '../physics/math/vec3';
import { circularSpeed } from '../physics/orbital/elements';
import { ORBIT_START_ALTITUDE } from './startConditions';

// 发射点到轨道面的归一化距离，约等于偏离轨道面的弧度数。
export const inLaunchWindow = (position: Vec3, normal: Vec3) => Math.abs(dot(normalize(position), normal)) <= 0.002;

/** 联盟号教学制导，沿站轨道面飞行。只给姿态目标，发动机和气动力仍由模拟器积分。 */
export function ascentDirection(position: Vec3, velocity: Vec3, normal: Vec3, acceleration: number) {
  const r = length(position);
  const up = normalize(position);
  const along = normalize(cross(normal, up));
  const height = r - EARTH.RADIUS;
  const air = airRelativeVelocityEci(position, velocity);
  if (height < 45_000) {
    if (length(air) < 60) return up;
    const kick = 7 * DEG2RAD;
    if (length(cross(air, up)) > Math.sin(kick) * length(air)) return normalize(air);
    const heading = normalize(airRelativeVelocityEci(position, scale(along, circularSpeed(r))));
    return normalize(addScaled(up, heading, Math.tan(kick)));
  }
  const vertical = dot(velocity, up);
  const gravity = EARTH.MU / (r * r) - (dot(velocity, velocity) - vertical * vertical) / r;
  const wanted = Math.min(650, (ORBIT_START_ALTITUDE - height) / 80);
  const radial = Math.max(-0.35, Math.min(0.92, (gravity + (wanted - vertical) / 25) / acceleration));
  const lateral = Math.max(-0.25, Math.min(0.25, -(dot(position, normal) / 75 + dot(velocity, normal)) / (30 * acceleration)));
  return normalize(addScaled(addScaled(scale(along, Math.sqrt(1 - radial ** 2 - lateral ** 2)), up, radial), normal, lateral));
}
