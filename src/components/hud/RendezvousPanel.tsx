import { rendezvousTelemetry } from '@/game/telemetry/rendezvous';
import { simRuntime } from '@/stores/simRuntime';
import { TRAINING_NODE } from '@/data/rendezvous';
import type { RendezvousTelemetry } from '@/game/telemetry/rendezvous';
import { useI18n } from '@/i18n';
import { useSimStore } from '@/stores/simStore';
import { formatDistance, formatDuration, formatSpeed, type Formatted } from '@/utils/format';

const units = ({ value, unit }: Formatted) => `${value} ${unit}`;
const distance = (d: number) => units(formatDistance(d));
const speed = (v: number) => units(formatSpeed(v));

function RangePlot({ nav }: { nav: RendezvousTelemetry }) {
  const { t } = useI18n();
  const { coast, planned, duration, delay } = nav;
  if (!coast) return <p className="my-2 text-warn">{t('仅预报近地点在地面以上的闭合轨道。', 'Forecast requires a closed orbit above ground.')}</p>;
  const peak = Math.max(1, ...coast.points.map(p => p.range), ...(planned?.points.map(p => p.range) ?? []));
  const x = (dt: number) => 5 + 232 * dt / duration;
  const y = (range: number) => 68 - 58 * range / peak;
  const curve = (line: typeof coast, offset: number, color: string, label: string) => (
    <g key={label} data-testid={label}>
      <polyline stroke={color} fill="none" strokeWidth="1.7"
        points={line.points.map(p => `${x(p.dt + offset)},${y(p.range)}`).join(' ')} />
      <circle cx={x(line.best.dt + offset)} cy={y(line.best.range)} r="3" fill="#101929" stroke={color} strokeWidth="1.6" />
    </g>
  );
  const summary = (line: typeof coast, offset: number, label: string, color: string) => (
    <div className="mt-1 flex justify-between gap-1">
      <span className={color}>{label}</span>
      <span className="readout">{distance(line.best.range)} · {speed(line.best.speed)}</span>
      <span className="readout text-ink-dim">+{formatDuration(line.best.dt + offset)}</span>
    </div>
  );
  return <>
    <div className="mt-2 flex justify-between border-t border-line pt-1 text-[10px] text-ink-dim">
      <span>{t('间距', 'Range')} ↑ {distance(peak)}</span>
      <span>{t('未来一圈', 'Next station orbit')} · {formatDuration(duration)}</span>
    </div>
    <svg viewBox="0 0 242 74" role="img" aria-label={t('随时间变化的三维间距，圆点标出最近位置', '3D range over time, dots mark closest approach')} className="w-full rounded bg-void/60">
      <path d="M5 10H237 M5 39H237 M63 10V68 M121 10V68 M179 10V68 M237 10V68" stroke="#344056" strokeDasharray="2 3" />
      <path d="M5 10V68H237" fill="none" stroke="#485970" />
      {curve(coast, 0, '#5fd4ff', 'coast-curve')}
      {planned && <>
        <path d={`M${x(delay)} 6V68`} stroke="#c4a5ff" strokeDasharray="3 3" />
        {curve(planned, delay, '#c4a5ff', 'transfer-curve')}
      </>}
    </svg>
    <div className="mt-1 flex justify-between text-[10px] text-ink-faint">
      <span>{t('最近点', 'Closest')}</span>
      <span>{t('间距 · 速度差', 'Range · Rel. speed')}</span>
      <span>{t('距现在', 'From now')}</span>
    </div>
    {summary(coast, 0, t('滑行', 'Coast'), 'text-data')}
    {planned && summary(planned, delay, t('点火后', 'Burn'), 'text-[#c4a5ff]')}
    {nav.hasPlan && !planned && <p className="mt-1 text-warn">{t('关机后新建节点查看预报。节点须在未来一圈内，轨道须闭合且不穿地。', 'Cut thrust and choose a future node within one orbit and a closed orbit above ground.')}</p>}
  </>;
}

export function RendezvousPanel() {
  const { t } = useI18n();
  const actual = useSimStore(s => s.rendezvous);
  const preview = useSimStore(s => s.preview);
  const snap = simRuntime.snapshots.latest;
  const nav = preview && snap ? rendezvousTelemetry({ ...snap, maneuver: { ...preview, remaining: preview.deltaVelocity } }) : actual;
  if (!nav) return null;
  const { range, rangeRate, speed: relativeSpeed, offset, drift } = nav.current;
  const trend = rangeRate == null ? t('位置重合', 'Coincident')
    : Math.abs(rangeRate) < 0.05 ? t('间距稳定', 'Steady range')
    : rangeRate < 0 ? t('接近中', 'Closing') : t('远离中', 'Receding');
  return (
    <section data-testid="rendezvous-panel" className="panel-frame w-68 shrink-0 rounded-lg p-2.5 text-[11px] text-ink backdrop-blur-md">
      <header className="flex items-center justify-between">
        <h2 className="text-xs font-semibold text-emerald-200">◆ {snap?.target?.id === 'iss' ? t('ISS · 相对导航','ISS · Relative nav') : t('训练站 · 相对导航', 'Training station · Relative nav')}</h2>
        <span className="text-ink-dim">{trend}</span>
      </header>
      <div className="mt-1 flex items-baseline justify-between gap-2">
        <strong className="readout text-lg">{distance(range)}</strong>
        <span>{t('距离变化率', 'Range rate')} {rangeRate == null ? '—' : speed(rangeRate)}</span>
      </div>
      <div className="flex justify-between">
        <span className="text-ink-dim">{t('惯性系相对速度', 'Inertial relative speed')}</span>
        <span className="readout">{speed(relativeSpeed)}</span>
      </div>
      <RangePlot nav={nav} />
      <p className="mt-2 leading-relaxed text-ink-dim">
        {snap?.target?.id === 'iss' ? t('低轨飞船绕得更快。间距最小时还要消除速度差，才能伴飞。', 'A lower orbit gains on the station. Match velocities at closest approach to stay together.')
          : nav.simTime >= TRAINING_NODE.time
          ? t('观察距离变化率。若它从负变正，飞船刚刚过了最近点。', 'Watch the range rate. A change from negative to positive marks closest approach.')
          : nav.planned
          ? t('两条曲线越低，离站越近。相遇时仍有速度差就会掠过，试着在远地点圆化。', 'Lower means closer. A velocity mismatch means a flyby. Try circularizing at apoapsis.')
          : t('低轨绕得更快。用左侧的交会草案，观察抬高远地点如何改变最近距离。', 'Lower orbits lap faster. Try the transfer on the left to see how raising apoapsis changes the miss distance.')}
      </p>
      <p className="mt-1 text-[10px] text-ink-faint">{t('二体预报 · 忽略阻力，节点按瞬时点火计算', 'Two-body forecast · no drag, impulsive burn')}</p>
      <details className="mt-2 border-t border-line pt-1.5">
        <summary className="cursor-pointer text-data">{t('以空间站为原点看位置和漂移', 'Station-frame position and drift')}</summary>
        <div className="mt-1 grid grid-cols-[auto_1fr_1fr] gap-y-1 text-right">
          {([['x', t('径向外', 'Outward')], ['y', t('沿轨前方', 'Forward')], ['z', t('法向', 'Normal')]] as const).map(([axis, label]) =>
            <div key={axis} className="contents"><span className="text-left text-ink-faint">{label}</span>
              <span>{distance(offset[axis])}</span><span>{speed(drift[axis])}</span></div>)}
        </div>
        <p className="mt-1 text-ink-dim">{t('正值沿标注方向。坐标轴随空间站转动，漂移已扣除这部分转动。', 'Positive values follow the named axes. Drift accounts for the rotation of the station frame.')}</p>
      </details>
    </section>
  );
}
