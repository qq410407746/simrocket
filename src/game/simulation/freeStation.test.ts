import { upcoming } from '../telemetry/timeline';
import { expect, it } from 'vitest';
import { issAtEpoch, issScenario, issWindows, recommendedWindow } from '@/data/iss';
import { getLaunchSiteOrDefault, launchSiteGeodetic } from '@/data/launchSites';
import { findVehicle } from '@/data/vehicles';
import { RAD2DEG, EARTH } from '../physics/constants';
import { length, angleBetween, cross, sub } from '../physics/math/vec3';
import { relativeMotion } from '../physics/orbital/rendezvous';
import { elementsFromState } from '../physics/orbital/elements';
import { Simulation } from './Simulation';
import { createFlightConfig } from './startConditions';
import { julianDateAt } from '../physics/ephemeris/time';
import { ReturnPilot } from './testing/missionPilots';

const base = createFlightConfig(findVehicle('soyuz-ms-25')!, launchSiteGeodetic(getLaunchSiteOrDefault('baikonur')));
const window = recommendedWindow(issWindows(base.site, base.epochJulianDate))!;
const launch = { ...base, epochJulianDate: window.jd, target: issAtEpoch(window.jd), freeStation: true };

it('站位只随历元推进，发射台不会锁住空间站，纬度过高时无共面窗口', () => {
  const sim = new Simulation(launch);
  expect(sim.docking).toBeNull();
  for (let i = 0; i < 500; i++) sim.step();
  const expected = issAtEpoch(julianDateAt(window.jd, sim.time));
  expect(length(sub(sim.targetState!.position, expected.position))).toBeLessThan(0.3);
  expect(issWindows({ ...base.site, latitude: 1.4 }, window.jd)).toEqual([]);
});

it('燃料不足时保留手动控制，不执行消耗离轨余量的计划', () => {
  const config = issScenario(base, true);
  const sim = new Simulation({ ...config, initialState: { ...config.initialState!, stagePropellant: base.vehicle.stages.map(() => 100) } });
  sim.stationAction('transfer');
  expect(sim.stationError).toBe('orbit');
  expect(sim.transfer).toBeNull();
  sim.setThrottle(1);
  expect(sim.getVehicleState().throttle).toBe(1);
});

it('远距离不能对接，中止点火后不再消耗燃料，专用任务不能脱离', () => {
  const sim = new Simulation(issScenario(base, true));
  sim.stationAction('dock');
  expect(sim.stationError).toBe('approach');
  expect(sim.docking).toBeNull();
  sim.stationAction('transfer');
  const limit = sim.transfer!.start + 600;
  expect(upcoming({ now: sim.time, orbit: null, transfer: sim.transfer }).map(row => row.kind))
    .toEqual(['departure', 'match', 'arrival']);
  while (sim.transfer && sim.time < limit && sim.time < sim.transfer.start + 1) sim.step();
  expect(sim.getVehicleState().throttle).toBe(1);
  sim.stage();
  sim.stationAction('cancel');
  const mass = sim.getVehicleState().mass;
  sim.step();
  expect(sim.transfer).toBeNull();
  expect(sim.getVehicleState().mass).toBe(mass);
  const mission = new Simulation(issScenario(base));
  mission.stationAction('leave');
  expect(mission.docking?.mode).toBe('waiting');
});

it.each([true, false])('追站、对接、分离并配平着陆，发射台起飞 %s', pad => {
  const config = pad ? launch : issScenario(base, true);
  const sim = new Simulation(config);
  if (pad) {
    sim.stationAction('launch');
    for (let i = 0; i < 35_000 && sim.ascentNormal; i++) sim.step();
  }
  const { body, mass } = sim.getVehicleState();
  const target = sim.targetState!;
  expect(elementsFromState(body.position, body.velocity).periapsisRadius - EARTH.RADIUS).toBeGreaterThan(180_000);
  expect(angleBetween(cross(body.position, body.velocity), cross(target.position, target.velocity)) * RAD2DEG).toBeLessThan(0.05);
  sim.stationAction('transfer');
  expect(sim.transfer).toBeTruthy();
  for (let i = 0; sim.transfer && i < 1_200_000; i++) sim.step();
  expect(sim.getVehicleState().mass).toBeLessThan(mass);
  const relative = relativeMotion(sim.getVehicleState().body, sim.targetState!)!;
  expect(relative.offset.y).toBeLessThan(-300);
  expect(relative.range).toBeLessThan(1200);
  expect(length(relative.drift)).toBeLessThan(0.5);
  expect(sim.docking).toBeTruthy();
  sim.commandDock('approach');
  for (let i = 0; i < 90_000 && !sim.docking!.cleared; i++) sim.step();
  expect(sim.docking?.cleared).toBe(true);
  sim.commandDock('slow');
  for (let i = 0; i < 8000 && sim.docking?.mode !== 'captured'; i++) sim.step();
  expect(sim.docking?.mode).toBe('captured');
  const contact = sim.getVehicleState();
  sim.stationAction('leave');
  expect(sim.docking).toBeNull();
  expect(sim.getVehicleState().body.position).toEqual(contact.body.position);
  expect(sim.getVehicleState().mass).toBe(contact.mass);
  expect(length(sub(contact.body.velocity, sim.getVehicleState().body.velocity))).toBeCloseTo(0.3, 6);
  for (let i = 0; i < 5000; i++) sim.step();
  const back = new ReturnPilot(sim, config, { entry: 'trim', jettisonShield: true });
  for (let i = 0; i < 220_000 && sim.flightPhase === 'flight'; i++) {
    back.update();
    sim.step();
  }
  expect(sim.flightPhase).toBe('landed');
}, 60_000);
