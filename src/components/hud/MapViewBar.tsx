import { useI18n } from '@/i18n';
import { type MapAction, type MapPreset, useMapViewStore } from '@/stores/mapViewStore';
import { simRuntime } from '@/stores/simRuntime';
import { useSimStore } from '@/stores/simStore';
import { HudButton } from '../ui/HudButton';

const views = [
  ['fit', '全览', 'Fit', '同时查看当前轨道和机动预览', 'Fit both the current and planned orbits'],
  ['plane', '轨道俯视', 'Face-on', '沿轨道法线看椭圆的形状', 'Look along the orbit normal to see the ellipse'],
  ['side', '轨道侧视', 'Edge-on', '沿交线观察轨道相对赤道的倾斜', 'Look along the line of nodes to see inclination'],
  ['north', '北极上空', 'North pole', '从地球北极上空看赤道面', 'Look down on the equator from the north'],
  ['craft', '找飞船', 'Find craft', '转到飞行器所在一侧', 'View from the spacecraft side'],
  ['node', '找节点', 'Find node', '转到机动节点所在一侧', 'View from the maneuver node side'],
] as const satisfies readonly (readonly [MapPreset, string, string, string, string])[];
const nudges = [
  ['left', '←', '向左转', 'Rotate left'], ['right', '→', '向右转', 'Rotate right'],
  ['up', '↑', '提高视角', 'Tilt up'], ['down', '↓', '降低视角', 'Tilt down'],
  ['farther', '−', '缩小', 'Zoom out'], ['closer', '+', '放大', 'Zoom in'],
] as const satisfies readonly (readonly [MapAction, string, string, string])[];

export function MapViewBar({ hideBall, onToggleBall }: { hideBall: boolean; onToggleBall: () => void }) {
  const { t } = useI18n();
  const selected = useMapViewStore((s) => s.selected);
  const request = useMapViewStore((s) => s.request);
  const earthHidden = useMapViewStore(s => s.earthHidden);
  const toggleEarth = useMapViewStore(s => s.toggleEarth);
  const hasNode = useSimStore((s) => !!s.preview || (!!s.telemetry && !!simRuntime.snapshots.latest?.maneuver));
  return (
    <section className="panel-frame w-68 shrink-0 rounded-lg p-2.5 backdrop-blur-md" data-testid="map-views" aria-label={t('辅助视野', 'Map views')}>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-xs font-semibold text-ink">{t('辅助视野', 'Map views')}</h2>
        <span className="text-[10px] text-data-dim">
          {selected === 'fit' ? t('自动取景', 'Auto fit') : t('保留视角', 'View held')}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-1">
        {views.map(([id, zh, en, hint, english]) => (
          <HudButton key={id} testId={`map-view-${id}`} title={t(hint, english)} active={selected === id}
            className="!px-0" disabled={id === 'node' && !hasNode} onClick={() => request(id)}>
            {t(zh, en)}
          </HudButton>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-6 gap-1">
        {nudges.map(([id, icon, zh, en]) => (
          <HudButton key={id} testId={`map-view-${id}`} title={t(zh, en)} ariaLabel={t(zh, en)}
            className="!px-0 !text-base" onClick={() => request(id)}>{icon}</HudButton>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1 border-t border-line pt-2">
        <HudButton testId="map-toggle-earth" active={earthHidden} onClick={toggleEarth}
          title={t('隐藏地球与地面轨迹，方便双击背面的轨道选点', 'Hide Earth and its ground track to pick points on the far side')}>
          {earthHidden ? t('显示地球', 'Show Earth') : t('隐藏地球', 'Hide Earth')}
        </HudButton>
        <button type="button" className="rounded border border-line text-xs text-ink-dim hover:border-data-dim hover:text-ink"
          data-testid="map-toggle-ball" aria-expanded={!hideBall} onClick={onToggleBall}
          title={t('切换导航球与姿态控制', 'Toggle navball and attitude controls')}>
          {hideBall ? t('显示导航球', 'Show navball') : t('收起导航球', 'Hide navball')}
        </button>
      </div>
    </section>
  );
}
