import { describe, expect, it } from 'vitest';
import { STATION_ALTITUDE, TRAINING_NODE, trainingStation } from '@/data/rendezvous';
import { findVehicle } from '@/data/vehicles';
import { getLaunchSiteOrDefault, launchSiteGeodetic } from '@/data/launchSites';
import { activePropulsion } from '../vehicles/configuration';
import { suggestManeuver } from '../physics/orbital/planning';
import { EARTH, STANDARD_GRAVITY } from '../physics/constants';
import { distance, length, vec3, ZERO } from '../physics/math/vec3';
import { circularSpeed } from '../physics/orbital/elements';
import { propagateKepler } from '../physics/orbital/kepler';
import { approachCurve, relativeMotion, targetAt } from '../physics/orbital/rendezvous';
import { Simulation } from '../simulation/Simulation';
import { buildSnapshot } from '../simulation/snapshot';
import { createFlightConfig, ORBIT_START_ALTITUDE } from '../simulation/startConditions';
import { rendezvousTelemetry } from './rendezvous';

const r = EARTH.RADIUS + STATION_ALTITUDE;
const v = circularSpeed(r);
const station = { id: 'test', position: vec3(r, 0, 0), velocity: vec3(0, v, 0) };
const meta = { seq: 0, timeWarp: 1 as const, paused: true, simRate: 0 };
const setup = () => {
  const config = createFlightConfig(findVehicle('atlas-v-401')!, launchSiteGeodetic(getLaunchSiteOrDefault('cape-canaveral')), 'orbit');
  return { ...config, target: trainingStation(config.initialState!) };
};

describe('空间站相对导航', () => {
  it('同轨错相的飞船在随轨系静止，但惯性系速度有差异', () => {
    const craft = propagateKepler(station.position, station.velocity, -10);
    const motion = relativeMotion(craft, station)!;
    expect(motion.offset.y).toBeLessThan(0);
    expect(motion.speed).toBeGreaterThan(1);
    expect(motion.rangeRate).toBeCloseTo(0, 8);
    expect(length(motion.drift)).toBeLessThan(1e-8);
  });

  it('位于站上方并向下接近，区分距离变化率、法向漂移和速度大小', () => {
    const craft = { position: vec3(r + 10, 0, 0), velocity: vec3(-3, v, 4) };
    const motion = relativeMotion(craft, station)!;
    expect(motion.offset).toEqual(vec3(10, 0, 0));
    expect(motion.drift.z).toBe(4);
    expect(motion.rangeRate).toBe(-3);
    expect(motion.speed).toBe(5);
  });

  it('重合时视线无方向，退化目标与无效时间不输出非有限读数', () => {
    expect(relativeMotion(station, station)?.rangeRate).toBeNull();
    expect(relativeMotion(station, { ...station, velocity: ZERO })).toBeNull();
    expect(targetAt(station, NaN)).toBeNull();
    expect(targetAt({ ...station, velocity: vec3(Infinity, 0, 0) }, 10)).toBeNull();
    expect(approachCurve({ ...station, velocity: ZERO }, station, 100)).toBeNull();
    expect(approachCurve(station, station, 0)).toBeNull();
  });

  it('比较窗口两端且不把仍在接近的末点当成内部极值', () => {
    const config = setup();
    const craft = config.initialState!;
    expect(approachCurve(craft, config.target, 100)!.best.dt).toBe(100);
    expect(approachCurve(propagateKepler(craft.position, craft.velocity, 3000), targetAt(config.target, 3000)!, 100)!.best.dt).toBe(0);
  });

  it('同历元目标随时间推进，重开恢复相位，不影响主飞船和分离体', () => {
    const config = setup();
    const sim = new Simulation(config);
    const plain = new Simulation({ ...config, target: undefined });
    for (let i = 0; i < 100; i++) { sim.step(); plain.step(); }
    const snap = buildSnapshot(sim, meta);
    expect(snap.target?.id).toBe(config.target.id);
    expect(distance(snap.target!.position, config.target.position)).toBeGreaterThan(15_000);
    expect(snap.target).toEqual(targetAt(config.target, snap.simTime));
    expect(snap.vehicle).toEqual(plain.getVehicleState());
    expect(snap.debris).toHaveLength(0);
    expect(new Simulation(config).targetState).toEqual(config.target);
    expect(rendezvousTelemetry(buildSnapshot(plain, meta))).toBeNull();
  });

  it('理想霍曼转移同点异速，滑行最近距离为两圆半径差，修改节点后重新预报', () => {
    const sim = new Simulation(setup());
    sim.setManeuver(TRAINING_NODE);
    const snapshot = buildSnapshot(sim, meta);
    const nav = rendezvousTelemetry(snapshot)!;
    const r1 = EARTH.RADIUS + ORBIT_START_ALTITUDE;
    const a = (r1 + r) / 2;
    expect(nav.coast!.best.range).toBeCloseTo(r - r1, 3);
    expect(nav.planned!.best.dt).toBeCloseTo(Math.PI * Math.sqrt(a ** 3 / EARTH.MU), 4);
    expect(nav.planned!.best.range).toBeLessThan(0.001);
    expect(nav.planned!.best.speed).toBeCloseTo(v - Math.sqrt(EARTH.MU * (2 / r - 1 / a)), 5);
    sim.setManeuver({ ...TRAINING_NODE, normal: 50, prograde: 30 });
    expect(rendezvousTelemetry(buildSnapshot(sim, meta))!.planned!.best.range).toBeGreaterThan(1000);
    sim.setManeuver(null);
    expect(rendezvousTelemetry(buildSnapshot(sim, meta))!.planned).toBeNull();
    expect(rendezvousTelemetry({ ...snapshot, simTime: TRAINING_NODE.time })!.planned).toBeNull();
    expect(rendezvousTelemetry({ ...snapshot, vehicle: { ...snapshot.vehicle, throttle: 1 } })!.planned).toBeNull();
  });
});

it('宇宙神上面级按草案实际点火，在远地点再次点火降低相对速度', () => {
  const sim = new Simulation(setup());
  const advanceTo = (time: number) => {
    while (sim.time < time && !sim.flightOutcome) sim.step();
    expect(sim.flightOutcome).toBeNull();
  };
  const execute = () => {
    const plan = sim.maneuverState!;
    const craft = sim.getVehicleState();
    const { engine, engineCount } = activePropulsion(sim.vehicle, craft)!;
    const ve = engine.ispVacuum * STANDARD_GRAVITY;
    const duration = craft.mass * (1 - Math.exp(-length(plan.deltaVelocity) / ve)) * ve / (engine.thrustVacuum * engineCount);
    sim.setAttitudeMode('maneuver');
    advanceTo(plan.node.time - duration / 2);
    if (!craft.ignited) sim.stage();
    sim.setThrottle(1);
    while (sim.time < plan.node.time + duration && length(sim.maneuverState!.remaining) > 0.1) sim.step();
    sim.setThrottle(0);
    expect(length(sim.maneuverState!.remaining)).toBeLessThan(0.11);
    sim.setManeuver(null);
  };
  sim.setManeuver(TRAINING_NODE);
  execute();
  const first = buildSnapshot(sim, meta);
  const flyby = rendezvousTelemetry(first)!.coast!.best;
  expect(flyby.speed).toBeGreaterThan(50);
  const { position, velocity } = first.vehicle.body;
  const circular = suggestManeuver(position, velocity, sim.time, 'circular');
  expect(circular).not.toBeNull();
  sim.setManeuver(circular);
  execute();
  const final = buildSnapshot(sim, meta);
  const motion = rendezvousTelemetry(final)!.current;
  expect(motion.range).toBeLessThan(2000);
  expect(motion.speed).toBeLessThan(2);
  expect(final.vehicle.mass).toBeLessThan(first.vehicle.mass);
}, 15_000);
