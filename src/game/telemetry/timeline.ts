import { STANDARD_GRAVITY } from '../physics/constants';
import { distance, length } from '../physics/math/vec3';
import type { SimSnapshot } from '../simulation/types';
import type { ActivePropulsion } from '../vehicles/configuration';
import type { OrbitTelemetry } from './telemetry';

/** 理想真空满推力时长。沿用机动面板的估算，不模拟发动机启动或变推力。 */
export function burnDuration(mass: number, deltaV: number, propulsion: ActivePropulsion): number {
  const ve = STANDARD_GRAVITY * propulsion.engine.ispVacuum;
  const flow = propulsion.engine.thrustVacuum * propulsion.engineCount / ve;
  return mass * -Math.expm1(-deltaV / ve) / flow;
}

type EventKind = 'apoapsis' | 'periapsis' | 'ignite' | 'node' | 'impact' | 'approach' | 'departure' | 'match' | 'arrival';
interface Forecast {
  now: number;
  orbit: Pick<OrbitTelemetry, 'timeToApoapsis' | 'timeToPeriapsis' | 'periapsisAltitude'> | null;
  impact?: number;
  approach?: number;
  transfer?: SimSnapshot['transfer'];
  node?: number;
  ignition?: number;
}

/** 输入与结果均以模拟起点为零。滑行预报不假定计划中的机动会执行。 */
export function upcoming({ now, orbit, impact, approach, node, ignition, transfer }: Forecast) {
  const rows: { kind: EventKind; time: number }[] = [];
  const add = (kind: EventKind, time?: number) => {
    if (time !== undefined && Number.isFinite(time) && time >= now &&
      !(impact !== undefined && impact >= now && time > impact)) rows.push({ kind, time });
  };
  if (orbit?.timeToApoapsis != null) add('apoapsis', now + orbit.timeToApoapsis);
  if (orbit && orbit.periapsisAltitude > 0 && orbit.timeToPeriapsis != null) add('periapsis', now + orbit.timeToPeriapsis);
  add('ignite', ignition);
  add('node', node);
  add('approach', approach);
  add('impact', impact);
  add('departure', transfer?.start);
  add('match', transfer?.match);
  add('arrival', transfer?.arrival);
  return rows.sort((a, b) => a.time - b.time);
}

export function suggestedIgnition(snap: SimSnapshot, propulsion: ActivePropulsion | null) {
  const plan = snap.maneuver;
  if (!plan || !propulsion || snap.vehicle.throttle || distance(plan.remaining, plan.deltaVelocity) > 0) return;
  const dv = length(plan.deltaVelocity);
  if (dv < 0.1) return;
  const duration = burnDuration(snap.vehicle.mass, dv, propulsion);
  if (duration * propulsion.engine.thrustVacuum * propulsion.engineCount / (STANDARD_GRAVITY * propulsion.engine.ispVacuum) > propulsion.propellantMass) return;
  return plan.node.time - duration / 2;
}
