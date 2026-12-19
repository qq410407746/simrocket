import { expect, it } from 'vitest';
import { issScenario } from '@/data/iss';
import { getLaunchSiteOrDefault, launchSiteGeodetic } from '@/data/launchSites';
import { findVehicle } from '@/data/vehicles';
import { canCapture, dockEnded, DOCK } from '../physics/orbital/docking';
import { elementsFromState } from '../physics/orbital/elements';
import { RAD2DEG } from '../physics/constants';
import { Simulation } from './Simulation';
import { createFlightConfig } from './startConditions';

const config = issScenario(createFlightConfig(findVehicle('soyuz-ms-25')!, launchSiteGeodetic(getLaunchSiteOrDefault('baikonur')), 'orbit'));
function hold() {
  const sim = new Simulation(config);
  sim.commandDock('slow');
  expect(sim.docking?.mode).toBe('waiting');
  expect(sim.coastSteps(10000)).toBe(0);
  sim.setAttitudeMode('prograde');
  sim.commandDock('approach');
  for (let i = 0; i < 14000 && !sim.docking?.cleared; i++) sim.step();
  expect(sim.docking?.held).toBe(DOCK.seconds);
  expect(sim.docking?.gap).toBeCloseTo(DOCK.hold, 0);
  return sim;
}

it('国际空间站独立传播，稳定伴飞后慢速捕获，结束后保持接触状态', () => {
  const sim = hold();
  const target = sim.targetState!;
  expect(elementsFromState(target.position, target.velocity).inclination * RAD2DEG).toBeCloseTo(51.6, 5);
  sim.commandDock('slow');
  for (let i = 0; i < 8000 && !dockEnded(sim.docking!.mode); i++) sim.step();
  expect(sim.docking?.mode).toBe('captured');
  expect(sim.docking!.used).toBeGreaterThan(0);
  expect(new Simulation(config).getVehicleState().mass - sim.getVehicleState().mass).toBeCloseTo(sim.docking!.used, 5);
  const time = sim.time;
  sim.step();
  expect(sim.time).toBe(time);
  expect(new Simulation(config).docking?.cleared).toBe(false);
  const contact = sim.docking!;
  for (const override of [{ error: 0.21 }, { closing: -0.1 }, { angle: 0.1 }, { transverse: 0.06 }, { rotation: 0.1 }]) {
    expect(canCapture({ ...contact, ...override })).toBe(false);
  }
});

it('中止后重新伴飞，过快接触不能捕获', () => {
  const sim = hold();
  sim.commandDock('fast');
  for (let i = 0; i < 600; i++) sim.step();
  sim.commandDock('retreat');
  expect(sim.docking?.cleared).toBe(false);
  for (let i = 0; i < 4000 && !sim.docking?.cleared; i++) sim.step();
  expect(sim.docking?.cleared).toBe(true);
  sim.commandDock('fast');
  for (let i = 0; i < 3000 && !dockEnded(sim.docking!.mode); i++) sim.step();
  expect(sim.docking?.mode).toBe('unsafe');
});
