import { RAD2DEG } from '@/game/physics/constants';
import { DOCK, dockCommand, dockEnded, type DockCommand } from '@/game/physics/orbital/docking';
import { useI18n } from '@/i18n';
import { useGameStore } from '@/stores/gameStore';
import { simRuntime } from '@/stores/simRuntime';
import { useSimStore } from '@/stores/simStore';
import { HudButton } from '../ui/HudButton';

export function DockingPanel() {
  const { t } = useI18n();
  const telemetry = useSimStore(s => s.telemetry);
  const camera = useGameStore(s => s.cameraMode);
  const setCamera = useGameStore(s => s.setCameraMode);
  const free = useGameStore(s => s.missionId === null);
  const d = telemetry?.docking;
  if (!d) return null;
  const ended = dockEnded(d.mode);
  const tracking = telemetry.attitudeMode === 'prograde';
  const ready = dockCommand(d, 'slow').mode === 'slow';
  const warn = d.mode === 'fast' || d.closing > DOCK.speed && d.gap < DOCK.hold;
  const hint = ended ? t('模拟已停止，可切换视角查看现场。', 'Simulation stopped. Switch views to inspect the scene.')
    : !tracking ? t('先对准接口，保持顺行。', 'Align with the port using prograde hold.')
    : warn ? t('接触限速 0.15 m/s，请在 3 m 前切换慢速。', 'Contact limit 0.15 m/s. Select slow before 3 m.')
    : d.mode === 'waiting' ? t('接近至 12 m，平移辅助会修正横向漂移。', 'Approach 12 m. Translation assist corrects lateral drift.')
    : d.mode === 'brake' ? t('正在制动。可撤回等待点或继续接近。', 'Braking. Retreat or resume approach.')
    : d.mode === 'slow' ? t('保持对准，等待低速接触。', 'Keep aligned until soft capture.')
    : ready ? t('已获许可。选择慢速对接。', 'Cleared. Select slow docking.')
    : t('保持对准，在 12 m 处稳定伴飞 5 秒。', 'Stay aligned and hold at 12 m for 5 seconds.');
  const button = (command: DockCommand, label: string, disabled = false) =>
    <HudButton testId={'dock-' + command} active={d.mode === command} disabled={disabled}
      onClick={() => simRuntime.dock(command)}>{label}</HudButton>;
  const scale = 51 / Math.max(0.5, d.error);
  return <section data-testid="dock-panel" className="panel-frame w-72 space-y-3 rounded-lg p-3 text-xs text-ink backdrop-blur-md">
    <header className="flex items-center justify-between font-semibold tracking-wider">
      <span>{t('联盟号 MS-25', 'Soyuz MS-25')} → ISS</span>
      <span className={d.cleared ? 'text-ok' : 'text-data'}>{ended ? (d.mode === 'captured' ? t('捕获成功','Captured') : t('未捕获','Failed')) : d.cleared ? t('获准对接', 'Cleared') : t('末段交会', 'Approach')}</span>
    </header>
    <div className="flex items-center justify-between">
      <svg viewBox="-60 -60 120 120" width="115" height="115" aria-label={t('探针横向偏差', 'Probe offset')}>
        <circle r="55" fill="#03111f" stroke="#365469" />
        <path d="M-55 0H55 M0 -55V55" stroke="#365469" />
        <circle r={DOCK.lateral * scale} stroke="#62efc2" fill="#62efc213" />
        <circle cx={-d.normal * scale} cy={-d.radial * scale} r="4" fill={d.error > DOCK.lateral ? '#ffc45a' : '#62efc2'} />
      </svg>
      <div className="readout text-right">
        <p className="text-ink-dim">{t('接口间距', 'Port gap')}</p>
        <p data-testid="dock-gap" className="text-xl text-data">{Math.max(0, d.gap).toFixed(2)} m</p>
        <p className="mt-2 text-ink-dim">{t('闭合速度', 'Closure')}</p>
        <p className={warn ? 'text-warn' : 'text-ink'}>{d.closing.toFixed(3)} m/s</p>
      </div>
    </div>
    <dl className="grid grid-cols-[1fr_auto] gap-y-1 border-y border-line py-2 text-ink-dim">
      <dt>{t('横向偏差', 'Offset')}</dt><dd className="readout text-right">{(100 * d.error).toFixed(1)} / 20 cm</dd>
      <dt>{t('横移速度', 'Lateral rate')}</dt><dd className="readout text-right">{d.transverse.toFixed(3)} / 0.05 m/s</dd>
      <dt>{t('轴线夹角', 'Alignment')}</dt><dd className="readout text-right">{(RAD2DEG * d.angle).toFixed(2)} / 3°</dd>
      <dt>{t('相对角速率', 'Rotation')}</dt><dd className="readout text-right">{(RAD2DEG * d.rotation).toFixed(2)} / 0.5°/s</dd>
      <dt>{t('平移耗量', 'Fuel used')}</dt><dd className="readout text-right">{d.used.toFixed(2)} kg</dd>
    </dl>
    <p className={'min-h-9 leading-relaxed ' + (warn ? 'text-warn' : 'text-data')} data-testid="dock-hint">{hint}</p>
    {ended ? !free && <HudButton testId="dock-results" onClick={() => useSimStore.setState({ resultDismissed: false })}>
      {t('查看成绩', 'View results')}
    </HudButton> : <div className="grid grid-cols-2 gap-1.5">
      <HudButton testId="dock-align" active={tracking} onClick={() => simRuntime.setAttitudeMode('prograde')}>{t('对准接口','Align port')}</HudButton>
      {button('approach', t('接近至 12 m','Approach 12 m'))}
      {button('slow', t('慢速对接','Slow docking'), !ready)}
      {button('fast', t('快速接近','Fast approach'), !ready)}
      {button('brake', t('制动','Brake'))}
      {button('retreat', t('撤回 12 m','Retreat to 12 m'))}
    </div>}
    {free && <HudButton testId="dock-leave" onClick={() => simRuntime.station('leave')}>
      {d.mode === 'captured' ? t('脱离空间站，继续飞行', 'Undock and resume flight') : t('退出近距控制', 'Exit approach control')}
    </HudButton>}
    {free && d.mode === 'captured' && <p className="text-ink-dim">{t('脱离后先拉开距离，再逆行点火降低近地点，分离服务舱并配平再入。', 'Drift clear before burning retrograde, separating the service module and flying a lifting reentry.')}</p>}
    <div className="flex gap-1 border-t border-line pt-2">
      {(['chase','free','map'] as const).map((mode, i) => <HudButton key={mode} active={camera === mode} className="flex-1"
        testId={'camera-' + mode} onClick={() => setCamera(mode)}>
        {[t('对接视角','Dock'), t('自由','Free'), t('地图','Map')][i]}
      </HudButton>)}
    </div>
  </section>;
}
