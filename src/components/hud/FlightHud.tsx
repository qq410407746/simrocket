import { StationPanel } from './StationPanel';
import { dockEnded } from '@/game/physics/orbital/docking';
import { FlightTimeline } from './FlightTimeline';
import { Movable } from './PanelLayout';
import { useI18n } from '@/i18n';
import { useSimStore } from '@/stores/simStore';
import { useState } from 'react';
import { useGameStore } from '@/stores/gameStore';
import { RendezvousPanel } from './RendezvousPanel';
import { MapViewBar } from './MapViewBar';
import { DockingPanel } from './DockingPanel';
import { MissionStrip } from './MissionStrip';
import { ControlBar, TimeControls } from './ControlBar';
import { FlightFeed } from './FlightFeed';
import { FlightSummary } from './FlightSummary';
import { MapOverlay } from './MapOverlay';
import { NavBall } from './NavBall';
import { TelemetryPanel } from './TelemetryPanel';
import { ThermalPanel } from './ThermalPanel';
import { TopBar } from './TopBar';
import { useFlightControls } from './useFlightControls';
import { VehiclePanel } from './VehiclePanel';

/**
 * 飞行主界面：顶部状态栏、左侧遥测、右侧飞行器与热防护面板、中下方导航球、底部控制条。
 * 中间区域不拦截指针事件，留给三维画面的视角拖拽。
 */
export function FlightHud() {
  useFlightControls();
  const { t } = useI18n();
  const free = useGameStore(s => !s.missionId && !s.rendezvousTraining);
  const docking = useSimStore(s => !!s.telemetry?.docking);
  const guided = useSimStore(s => !!s.telemetry?.stationGuidance);
  const ended = useSimStore(s => s.telemetry?.docking && dockEnded(s.telemetry.docking.mode));
  const relative = useSimStore(s => !!s.rendezvous && (!free || s.trackIss));
  const [schedule, setSchedule] = useState(false);
  const [hideBall, setHideBall] = useState(() => useGameStore.getState().rendezvousTraining || !!useGameStore.getState().stationStart);
  const map = useGameStore((s) => s.cameraMode === 'map');
  return (
    <div className="relative flex h-full flex-col gap-3 p-3" data-testid="flight-hud">
      <TopBar schedule={schedule} toggleSchedule={() => setSchedule(!schedule)} />
      <div data-panel-area className="relative flex min-h-0 flex-1 items-stretch justify-between gap-3">
        {schedule && <div className="pointer-events-none absolute inset-x-0 top-0 z-[9] flex justify-center">
          <Movable id="schedule" title={t('飞行时间表', 'Flight schedule')}>
            <FlightTimeline close={() => setSchedule(false)} />
          </Movable>
        </div>}
        {docking ? <>
          <div className="pointer-events-auto max-h-full self-start overflow-y-auto">
            <Movable id="dock" title={t('对接控制', 'Docking controls')}><DockingPanel /></Movable>
          </div>
          <div className="mx-auto max-w-[64%] self-start"><MissionStrip /></div>
        </> : <>
        <div className="scroll-thin pointer-events-auto max-h-full self-start overflow-y-auto rounded-lg">
          {map && <Movable id="orbit" title={t('轨道地图', 'Orbit map')}><MapOverlay /></Movable>}
          <Movable id="telemetry" title={t('遥测', 'Telemetry')}><TelemetryPanel /></Movable>
        </div>
        <div className="pointer-events-none relative flex min-w-0 flex-1 flex-col items-center justify-between">
          <FlightFeed />
          <div className={map && hideBall ? 'hidden' : 'contents'}><NavBall /></div>
        </div>
        <div className="scroll-thin pointer-events-auto flex max-h-full flex-col gap-3 self-start overflow-y-auto rounded-lg">
          {map && <Movable id="views" title={t('辅助视野', 'Map views')}><MapViewBar hideBall={hideBall} onToggleBall={() => setHideBall(!hideBall)} /></Movable>}
          {((map && (free || relative)) || guided) && <Movable id="station" title={t('相对导航', 'Relative navigation')}>
            <div className="space-y-2">
              {free && <StationPanel />}
              {relative && <RendezvousPanel />}
            </div>
          </Movable>}
          <Movable id="vehicle" title={t('飞行器', 'Vehicle')}><VehiclePanel /></Movable>
          <Movable id="thermal" title={t('热防护', 'Thermal')}><ThermalPanel /></Movable>
        </div>
        </>}
      </div>
      {docking ? <div className="flex justify-center">{!ended && <TimeControls />}</div> : <ControlBar />}
      <FlightSummary />
    </div>
  );
}
