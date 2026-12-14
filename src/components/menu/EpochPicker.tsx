import { useState } from 'react';
import { type LaunchSite, launchSiteGeodetic } from '@/data/launchSites';
import { defaultEpoch, validEpoch, MIN_EPOCH, END_EPOCH } from '@/game/simulation/startConditions';
import { julianDateFromUnixMs, unixMsFromJulianDate } from '@/game/physics/ephemeris/time';
import { useI18n } from '@/i18n';
import { useGameStore } from '@/stores/gameStore';
import { formatUtc } from '@/utils/format';

const inputTime = (ms: number) => new Date(Math.round(ms)).toISOString().slice(0, 19);

export function EpochPicker({ site }: { site: LaunchSite }) {
  const { t } = useI18n();
  const custom = useGameStore(s => s.customEpoch);
  const setEpoch = useGameStore(s => s.setEpoch);
  const epoch = custom ?? defaultEpoch(launchSiteGeodetic(site));
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? inputTime(unixMsFromJulianDate(epoch));
  const next = julianDateFromUnixMs(Date.parse(value + 'Z'));
  const button = 'rounded border border-line px-2 py-1 hover:border-data disabled:opacity-40';
  return <details className="rounded-md border border-line bg-void/40 p-2 text-[11px] text-ink-dim" data-testid="epoch-picker"
    onToggle={e => { if (!e.currentTarget.open) setDraft(null); }}>
    <summary className="cursor-pointer text-data">
      {t('出发时间', 'Start time')} · {formatUtc(epoch)} {custom === null ? t('（默认）', '(default)') : ''}
    </summary>
    <div className="mt-2 flex flex-wrap items-center gap-1">
      <input type="datetime-local" step="1" data-testid="epoch-input" aria-label={t('出发日期与时间 UTC', 'Start date and time UTC')}
        className="rounded border border-line bg-void p-1 text-ink [color-scheme:dark]"
        min={inputTime(unixMsFromJulianDate(MIN_EPOCH))} max={inputTime(unixMsFromJulianDate(END_EPOCH) - 1000)}
        value={value} onChange={e => setDraft(e.target.value)} />
      <button type="button" className={button + ' text-data'} disabled={!validEpoch(next) || draft === null}
        data-testid="epoch-apply" onClick={() => { setEpoch(next); setDraft(null); }}>{t('应用', 'Apply')}</button>
      <button type="button" className={button} onClick={() => setDraft(inputTime(Date.now()))}>{t('现在', 'Now')}</button>
      <button type="button" className={button} data-testid="epoch-reset" onClick={() => { setEpoch(null); setDraft(null); }}>{t('恢复默认', 'Reset')}</button>
    </div>
    <p className="mt-1">{t('按 UTC 输入，支持 1950–2050 年。应用后所有飞行共用此时刻。默认按发射场地方平太阳时 09:30 开始。', 'Enter UTC, 1950–2050. Applies to all flights. Default is 09:30 local mean solar time at the site.')}</p>
    {draft !== null && <p className="text-warn">{validEpoch(next) ? t('尚未应用，出发时仍使用上方时间。', 'Pending. The time above remains active until applied.') : t('请输入范围内的完整日期和时间。', 'Enter a complete date and time in range.')}</p>}
  </details>;
}
