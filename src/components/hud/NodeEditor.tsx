import { useEffect, useState } from 'react';
import { EARTH, RAD2DEG } from '@/game/physics/constants';
import { planManeuver, type ManeuverNode } from '@/game/physics/orbital/advanced';
import { elementsFromState } from '@/game/physics/orbital/elements';
import { useI18n } from '@/i18n';
import { simRuntime } from '@/stores/simRuntime';
import { useSimStore } from '@/stores/simStore';

const axes = [
  ['time', '节点时刻', 'Node time', '#ffb347'],
  ['prograde', '顺行', 'Prograde', '#63ff93'],
  ['radial', '径向', 'Radial', '#24e5ff'],
  ['normal', '法向', 'Normal', '#d982ff'],
] as const;

export function NodeEditor({ node, now, period, commit }: {
  node?: ManeuverNode; now: number; period: number; commit: (node: ManeuverNode | null) => void;
}) {
  const { t } = useI18n();
  const preview = useSimStore(s => s.preview);
  const [draft, setDraft] = useState<ManeuverNode | null>(null);
  const [scale, setScale] = useState(500);
  const [invalid, setInvalid] = useState(false);
  const values = draft ?? node ?? { time: Math.ceil(now + 600), prograde: 0, radial: 0, normal: 0 };
  const after = preview && elementsFromState(preview.after.position, preview.after.velocity);
  const reset = () => {
    setDraft(null);
    setInvalid(false);
    useSimStore.setState({ preview: null });
  };
  useEffect(() => () => useSimStore.setState({ preview: null }), []);
  const change = (key: keyof ManeuverNode, value: number) => {
    const next = { ...values, [key]: value };
    const snap = simRuntime.snapshots.latest;
    const plan = snap && !snap.vehicle.throttle && next.time > snap.simTime
      ? planManeuver(snap.vehicle.body.position, snap.vehicle.body.velocity, snap.simTime, next) : null;
    setDraft(next);
    setInvalid(!plan);
    useSimStore.setState({ preview: plan });
  };
  const button = 'rounded border border-line px-2 py-1 hover:border-data';
  return <div className="mt-2 space-y-1.5" data-testid="node-controls">
    <div className="flex items-center justify-between">
      <span>Δv · m/s</span>
      {[50, 500, 5000].map(n => <button key={n} aria-pressed={scale === n} className={button + (scale === n ? ' text-data bg-data/10' : '')}
        onClick={() => setScale(n)}>±{n}</button>)}
    </div>
    {axes.map(([key, zh, en, color]) => {
      const time = key === 'time';
      const label = t(zh, en);
      const min = time ? Math.floor(now) + 1 : -scale;
      const max = time ? Math.max(min + (Number.isFinite(period) ? Math.ceil(period) : 3600), node?.time ?? 0) : scale;
      return <div key={key}>
        <label className="flex items-center justify-between" style={{ color }}>
          {label}{time && ' T+ (s)'}
          <input className="readout w-24 rounded border border-line bg-void px-1 text-right text-ink" type="number"
            step="any" aria-label={time ? label : t(zh + '增量', en + ' Δv')}
            value={Number.isFinite(values[key]) ? +values[key].toFixed(5) : ''}
            onChange={e => change(key, e.target.valueAsNumber)} />
        </label>
        <input className="block h-4 w-full cursor-ew-resize" style={{ accentColor: color }} type="range"
          data-testid={'slide-' + key} aria-label={t('拖动调整', 'Adjust ') + label}
          min={min} max={max} step={time ? 1 : scale / 500}
          value={Number.isFinite(values[key]) ? values[key] : 0}
          onChange={e => change(key, e.target.valueAsNumber)} />
      </div>;
    })}
    {after && <div className="rounded bg-purple-400/10 p-1.5 text-[#e5acff]" data-testid="live-preview">
      {t('试调 · 近 / 远地点', 'Preview · Pe / Ap')} {((after.periapsisRadius - EARTH.RADIUS) / 1000).toFixed(1)} / {Number.isFinite(after.apoapsisRadius) ? ((after.apoapsisRadius - EARTH.RADIUS) / 1000).toFixed(1) : t('逃逸','Escape')} km
      <div>{t('倾角','Inclination')} {(after.inclination * RAD2DEG).toFixed(2)}° · Δv {Math.hypot(values.prograde, values.radial, values.normal).toFixed(1)} m/s</div>
    </div>}
    {(invalid || values.time <= now) && <p className="text-warn">{t('请关机，检查增量与未来时刻。','Cut thrust and check the burn and future time.')}</p>}
    <div className="flex gap-2">
      <button className={button + ' text-data'} data-testid="apply-node" onClick={() => {
        commit(invalid || values.time <= now ? null : values);
        if (preview) reset();
      }}>{node ? t('更新所选节点','Update selected node') : t('创建节点','Create node')}</button>
      <button className={button} onClick={reset}>{t('撤销试调','Discard')}</button>
    </div>
  </div>;
}
