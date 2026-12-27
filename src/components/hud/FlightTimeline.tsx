import { julianDateAt } from '@/game/physics/ephemeris/time';
import { suggestedIgnition, upcoming } from '@/game/telemetry/timeline';
import { activePropulsion } from '@/game/vehicles/configuration';
import { useI18n } from '@/i18n';
import { simRuntime } from '@/stores/simRuntime';
import { useSimStore } from '@/stores/simStore';
import { formatDuration, formatUtc } from '@/utils/format';
import { describeEvent } from './FlightFeed';

export function FlightTimeline({ close }: { close: () => void }) {
  const { t, language } = useI18n();
  const telemetry = useSimStore(s => s.telemetry);
  const events = useSimStore(s => s.events);
  const epochJulianDate = useSimStore(s => s.epochJulianDate);
  const predictedImpact = useSimStore(s => s.predictedImpact);
  const rendezvous = useSimStore(s => s.rendezvous);
  const snap = simRuntime.snapshots.latest;
  const config = simRuntime.config;
  if (!telemetry || !config || epochJulianDate === null) return null;
  const now = telemetry.simTime;
  const stamp = (time: number) => formatUtc(julianDateAt(epochJulianDate, time)).slice(0, 19);
  const labels = {
    apoapsis: t('远地点', 'Apoapsis'), periapsis: t('近地点', 'Periapsis'),
    ignite: t('建议点火', 'Suggested ignition'), node: t('机动节点', 'Maneuver node'),
    departure: t('追站点火', 'Transfer burn'), match: t('匹配速度', 'Match velocity'),
    arrival: t('预计抵站', 'Station arrival'),
    approach: t('空间站最近点', 'Closest approach'), impact: t('预计触地', 'Predicted impact'),
  };
  const rows = telemetry.phase === 'flight' ? upcoming({
    now, transfer: snap?.transfer, orbit: telemetry.orbit, impact: predictedImpact?.time, node: snap?.maneuver?.node.time,
    ignition: snap ? suggestedIgnition(snap, activePropulsion(config.vehicle, snap.vehicle)) : undefined,
    approach: rendezvous?.coast ? rendezvous.simTime + rendezvous.coast.best.dt : undefined,
  }) : [];
  return <section data-testid="flight-timeline" aria-label={t('飞行时间表','Flight schedule')}
    className="scroll-thin max-h-[60dvh] w-[440px] max-w-[90vw] overflow-y-auto rounded-lg border border-line bg-void p-4 text-xs text-ink shadow-xl">
    <div className="flex items-center justify-between">
      <strong>{t('飞行时间表','Flight schedule')} · UTC</strong>
      <button type="button" className="px-2 py-1 text-data" onClick={close}>{t('关闭','Close')}</button>
    </div>
    <div className="my-2 flex justify-between border-y border-line py-2 text-data">
      <span>{t('当前时间','Now')}</span><time className="readout">{stamp(now)}</time>
    </div>
    <h3 className="mb-1 text-ink-dim">{t('预计事件','Forecast')}</h3>
    {rows.length === 0 && <p className="py-2 text-ink-faint">{t('暂无可预报事件','No upcoming events')}</p>}
    {rows.map(row => <div key={row.kind} data-testid={'eta-' + row.kind} className="flex items-center justify-between gap-2 py-1">
      <span className="grow">{labels[row.kind]}</span><time className="readout text-ink-dim">{stamp(row.time)}</time>
      <span className="readout text-data">−{formatDuration(Math.ceil(row.time - now))}</span>
    </div>)}
    <p className="mt-1 text-[11px] text-ink-faint">{snap?.transfer
      ? t('追站引导自动点火，时间可能随点火前复算调整。', 'Guided burns are automatic. Times may change after recalculation.')
      : t('拱点和最近点按二体滑行估算。只列已保存的节点，点火须手动执行。','Apsides and approach assume two-body coasting. Saved nodes only. Ignite manually.')}</p>
    <h3 className="mb-1 mt-3 border-t border-line pt-2 text-ink-dim">{t('飞行记录 · 最新在前','Events · newest first')}</h3>
    {events.slice().reverse().map((event, i) => <div key={events.length - i} className="flex justify-between gap-2 py-1">
      <span>{describeEvent(event, config.vehicle, language)}</span><time className="readout shrink-0 text-ink-dim">{stamp(event.time)}</time>
    </div>)}
    <p className="flex justify-between py-1 text-ink-dim">{t('模拟开始','Simulation start')}<time className="readout" data-testid="timeline-start">{stamp(0)}</time></p>
  </section>;
}
