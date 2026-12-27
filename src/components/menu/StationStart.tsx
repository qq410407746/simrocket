import { issWindows, recommendedWindow } from '@/data/iss';
import { launchSiteGeodetic, type LaunchSite } from '@/data/launchSites';
import { RAD2DEG } from '@/game/physics/constants';
import { defaultEpoch } from '@/game/simulation/startConditions';
import { useI18n } from '@/i18n';
import { useGameStore } from '@/stores/gameStore';
import { formatUtc } from '@/utils/format';

export function StationStart({ site }: { site: LaunchSite }) {
  const { t } = useI18n();
  const custom = useGameStore(s => s.customEpoch);
  const soyuz = useGameStore(s => s.vehicleId === 'soyuz-ms-25');
  const geo = launchSiteGeodetic(site);
  const windows = issWindows(geo, custom ?? defaultEpoch(geo));
  const next = windows[0];
  const best = site.id === 'baikonur' ? recommendedWindow(windows) : undefined;
  const button = 'rounded border border-emerald-300/40 bg-emerald-300/5 px-2 py-1.5 text-emerald-200 hover:bg-emerald-300/15';
  const start = (jd?: number) => {
    const game = useGameStore.getState();
    if (jd) game.setEpoch(jd);
    game.setStartMode(jd ? 'pad' : 'orbit');
    game.enterFlight(false, jd ? 'window' : 'parking');
  };
  const describe = (w: NonNullable<typeof next>) =>
    <p className="readout">{formatUtc(w.jd)} · {(w.azimuth * RAD2DEG).toFixed(1)}° · {(w.phase * RAD2DEG).toFixed(1)}°</p>;
  return <details data-testid="iss-setup" className="rounded-md border border-line bg-void/40 p-2 text-[11px] text-ink-dim">
    <summary className="cursor-pointer text-emerald-200">{t('国际空间站 · 发射窗口与追站','ISS · Launch windows and rendezvous')}</summary>
    <div className="mt-2 space-y-2">
      <p>{t('教学轨道 400 km · 51.6°。地图上可跟踪 ISS。窗口依次列出共面时间、航向和相位，正值表示空间站在前。','Teaching orbit 400 km · 51.6°. Track ISS on the map. Each window shows plane crossing, heading and phase. Positive means ISS leads.')}</p>
      {next ? <div>{t('下次共面','Next crossing')}{describe(next)}</div> : t('当前日期范围内没有共面窗口。','No crossing in the supported date range.')}
      {soyuz && best && <div className="space-y-1">
        <div>{t('推荐升段窗口','Recommended northbound crossing')}{describe(best)}</div>
        <button className={button} data-testid="iss-window" onClick={() => start(best.jd)}>
          {t('应用推荐时间，进入发射台','Apply time and enter launchpad')}
        </button>
      </div>}
      {soyuz && <button className={button} data-testid="iss-parking" onClick={() => start()}>
        {t('从 200 km 共面轨道追站','Chase from a 200 km coplanar orbit')}
      </button>}
      {(!soyuz || !best) && <p>{t('完整练习请选择联盟号 MS-25 和拜科努尔。若无推荐窗口，请调整出发日期。','For guided ascent select Soyuz MS-25 and Baikonur. Change the date if no window is recommended.')}</p>}
    </div>
  </details>;
}
