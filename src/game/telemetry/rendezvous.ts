import { distance } from '../physics/math/vec3';
import { elementsFromState } from '../physics/orbital/elements';
import { approachCurve, relativeMotion, targetAt } from '../physics/orbital/rendezvous';
import type { SimSnapshot } from '../simulation/types';

/** 同一份快照派生读数与两条距离曲线，横轴共用从现在起的一个目标周期。 */
export function rendezvousTelemetry(snapshot: SimSnapshot) {
  const { target, vehicle, maneuver, simTime } = snapshot;
  if (!target || vehicle.phase !== 'flight') return null;
  const current = relativeMotion(vehicle.body, target);
  if (!current) return null;
  const duration = elementsFromState(target.position, target.velocity).period;
  if (!Number.isFinite(duration) || duration <= 0) return null;
  const coast = approachCurve(vehicle.body, target, duration);
  const delay = maneuver ? maneuver.node.time - simTime : 0;
  // 已经执行过的节点不能再次按完整 Δv 预报。
  const untouched = maneuver && distance(maneuver.remaining, maneuver.deltaVelocity) === 0;
  const atBurn = untouched && coast && delay > 0 && delay < duration && vehicle.throttle === 0
    ? targetAt(target, delay) : null;
  const planned = atBurn && maneuver ? approachCurve(maneuver.after, atBurn, duration - delay) : null;
  return { current, duration, coast, delay, planned, hasPlan: !!maneuver, simTime };
}

export type RendezvousTelemetry = NonNullable<ReturnType<typeof rendezvousTelemetry>>;
