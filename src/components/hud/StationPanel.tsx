import { inLaunchWindow } from '@/game/simulation/stationAscent';
import { RAD2DEG } from '@/game/physics/constants';
import { angleBetween, cross, distance, dot } from '@/game/physics/math/vec3';
import { stationAxes } from '@/game/physics/orbital/docking';
import { useI18n } from '@/i18n';
import { useMapViewStore } from '@/stores/mapViewStore';
import { simRuntime } from '@/stores/simRuntime';
import { useSimStore } from '@/stores/simStore';
import { formatDuration } from '@/utils/format';
import { HudButton } from '../ui/HudButton';

export function StationPanel() {
  const { t } = useI18n();
  const tracking = useSimStore(s => s.trackIss);
  const following = useMapViewStore(s => s.selected === 'station');
  const telemetry = useSimStore(s => s.telemetry);
  const snap = simRuntime.snapshots.latest;
  const config = simRuntime.config;
  if (!telemetry || !snap?.target || !config?.freeStation) return null;
  const { transfer, simTime, vehicle, stationError } = snap;
  const { position, velocity } = vehicle.body;
  const { normal, forward, up } = stationAxes(snap.target);
  const phase = Math.atan2(-dot(position, forward), dot(position, up)) * RAD2DEG;
  const plane = angleBetween(normal, cross(position, velocity)) * RAD2DEG;
  const onPad = vehicle.phase === 'prelaunch';
  const soyuz = config.vehicle.id === 'soyuz-ms-25';
  const service = config.vehicle.stages[vehicle.activeStageIndex]?.id === 'ms-25-service';
  const active = !!telemetry.stationGuidance;
  const toggle = () => {
    useSimStore.setState({ trackIss: !tracking });
    if (tracking && following) useMapViewStore.getState().request('fit');
  };
  const error = stationError === 'orbit' ? t('未找到可行转移。检查轨道面、近地点和燃料，须预留 140 m/s。','No feasible transfer. Check plane, periapsis and fuel. Reserve 140 m/s.')
    : stationError === 'approach' ? t('请到站尾 3 km 内，站心漂移降至 3 m/s 以下。','Move aft within 3 km and reduce drift below 3 m/s.')
    : stationError === 'vehicle' ? t('请关机并分离第三级。','Cut thrust and separate stage III.') : null;
  return <section data-testid="iss-panel" className="panel-frame w-68 shrink-0 space-y-2 rounded-lg p-2.5 text-[11px] text-ink backdrop-blur-md">
    <header className="flex items-center justify-between">
      <strong className="text-emerald-200">◆ {t('国际空间站','ISS')} · 400 km</strong>
      <HudButton testId="iss-select" active={tracking} disabled={active} onClick={toggle}>
        {tracking ? t('取消选择','Deselect') : t('选择目标','Select target')}
      </HudButton>
    </header>
    {(tracking || active) && <>
      <div className="flex items-center justify-between">
        <span className="readout">{onPad ? '51.6°' : t('轨道面差 ','Plane ') + plane.toFixed(2) + '°'} · {t('相位 ','Phase ')}{phase.toFixed(1)}°</span>
        <HudButton testId="iss-track" active={following} onClick={() => useMapViewStore.getState().request(following ? 'fit' : 'station')}>
          {following ? t('全览','Fit') : t('跟踪 ISS','Track ISS')}
        </HudButton>
      </div>
      {active ? <>
        {transfer ? <div data-testid="iss-transfer-status" className="space-y-1 text-data">
          <p>{simTime < transfer.start ? t('等待追相','Phasing') : simTime < transfer.cutoff ? t('抬升点火','Departure burn') :
            simTime < transfer.match ? t('转移滑行','Coasting') : t('匹配速度','Matching velocity')} · Δv {transfer.cost.toFixed(1)} m/s</p>
          <p>{t('距站','Range')} {(distance(position, snap.target.position) / 1000).toFixed(2)} km</p>
          <p>{t('预计抵达','Arrival in')} {formatDuration(Math.max(0, transfer.arrival - simTime))}</p>
        </div> : <p className="text-data">{t('引导入轨中 · 自动转弯、分级与关机','Guided ascent · steering, staging and cutoff')}</p>}
        <HudButton testId="iss-cancel" onClick={() => simRuntime.station('cancel')}>{t('中止引导并关机 (X)','Abort and cut thrust (X)')}</HudButton>
      </> : onPad ? <>
        {soyuz && simRuntime.context.siteId === 'baikonur' && inLaunchWindow(position, normal)
          ? <HudButton testId="iss-launch" onClick={() => simRuntime.station('launch')}>{t('点火并引导入轨','Launch with ascent guidance')}</HudButton>
          : <p>{t('在自由飞行菜单选联盟号 MS-25、拜科努尔和推荐窗口，可使用上升引导。','Select Soyuz MS-25, Baikonur and the recommended window for guided ascent.')}</p>}
      </> : soyuz && vehicle.phase === 'flight' ? <>
        {!service ? <p>{t('需要保留服务舱，在稳定入轨后关机并分离第三级。','Keep the service module. Cut thrust in orbit and separate stage III.')}</p> : <>
          <p className="text-ink-dim">{t('辅助追站将清除机动节点，自动等待并点火两次，目标为站后 800 m。','Assist clears the node, waits and burns twice to aim 800 m aft.')}</p>
          <div className="flex gap-1">
            <HudButton testId="iss-transfer" onClick={() => simRuntime.station('transfer')}>{t('辅助追站','Assist transfer')}</HudButton>
            <HudButton testId="iss-dock" onClick={() => simRuntime.station('dock')}>{t('进入近距对接','Close approach')}</HudButton>
          </div>
        </>}
      </> : <p className="text-ink-dim">{t('联盟号 MS-25 支持追站与对接。','Soyuz MS-25 supports transfer and docking.')}</p>}
      {error && <p className="text-warn">{error}</p>}
    </>}
  </section>;
}
