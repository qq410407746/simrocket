import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { create } from 'zustand';
import { useI18n } from '@/i18n';
import { useGameStore } from '@/stores/gameStore';
import { HudButton } from '../ui/HudButton';

type Point = { x: number; y: number };
type Positions = Record<string, Point>;
const STORAGE = 'orbital-frontier/panels';
function readPositions(): Positions {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(STORAGE) ?? '{}');
    if (!data || typeof data !== 'object') return {};
    return Object.fromEntries(Object.entries(data).filter(([, p]) => p && Number.isFinite(p.x) && Number.isFinite(p.y)));
  } catch { return {}; }
}
const useLayout = create<{
  editing: boolean; positions: Positions; front: string; failed: boolean;
}>(() => ({ editing: false, positions: readPositions(), front: '', failed: false }));

function save(positions: Positions) {
  let failed = false;
  try { localStorage.setItem(STORAGE, JSON.stringify(positions)); } catch { failed = true; }
  useLayout.setState({ positions, failed });
}

export function LayoutControls() {
  const { t } = useI18n();
  const editing = useLayout(s => s.editing);
  const failed = useLayout(s => s.failed);
  const map = useGameStore(s => s.cameraMode === 'map');
  useEffect(() => () => useLayout.setState({ editing: false }), []);
  return <div className="relative">
    <HudButton testId="layout-edit" active={editing} onClick={() => useLayout.setState({ editing: !editing })}>
      {editing ? t('锁定布局', 'Lock layout') : t('调整布局', 'Edit layout')}
    </HudButton>
    {editing && <div className="absolute right-0 top-full mt-2 whitespace-nowrap rounded border border-line bg-void p-1">
      <HudButton testId="layout-reset" onClick={() => save(Object.fromEntries(
        Object.entries(useLayout.getState().positions).filter(([id]) => !id.startsWith(map ? 'map-' : 'flight-'))
      ))}>{t('恢复当前布局', 'Reset layout')}</HudButton>
      {failed && <p className="text-xs text-warn">{t('仅本次生效', 'Session only')}</p>}
    </div>}
  </div>;
}

export function Movable({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  const map = useGameStore(s => s.cameraMode === 'map');
  const key = (map ? 'map-' : 'flight-') + id;
  const editing = useLayout(s => s.editing);
  const point = useLayout(s => s.positions[key]);
  const front = useLayout(s => s.front === key);
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<Point | null>(null);
  const [bounds, setBounds] = useState({ width: 0, height: 0, top: 0, bottom: 0 });
  useLayoutEffect(() => {
    const el = ref.current!;
    const area = el.closest('[data-panel-area]')!;
    const resize = () => {
      const { top, bottom, height } = area.getBoundingClientRect();
      setBounds({ width: innerWidth - el.offsetWidth - 8, height, top, bottom: bottom - el.offsetHeight });
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    observer.observe(area);
    window.addEventListener('resize', resize);
    resize();
    return () => { observer.disconnect(); window.removeEventListener('resize', resize); };
  }, []);
  const clamp = (x: number, y: number) => ({
    x: Math.max(8, Math.min(bounds.width, x)), y: Math.max(bounds.top, Math.min(bounds.bottom, y)),
  });
  const pos = point && clamp(point.x, point.y);
  return <div ref={ref} data-testid={'panel-' + id}
    onPointerDownCapture={() => useLayout.setState({ front: key })}
    className="pointer-events-auto w-fit shrink-0"
    style={pos ? { position: 'fixed', left: pos.x, top: pos.y, zIndex: front ? 12 : 10,
      maxHeight: bounds.height || undefined, maxWidth: 'calc(100vw - 16px)', overflow: 'auto' } : undefined}>
    {editing && <div className="sticky top-0 z-10 cursor-grab touch-none select-none rounded-t border border-data/50 bg-[#102436] px-2 py-1 text-xs text-data active:cursor-grabbing"
      data-testid={'drag-' + id}
      onPointerDown={e => {
        if (e.button !== 0) return;
        const box = ref.current!.getBoundingClientRect();
        drag.current = { x: e.clientX - box.left, y: e.clientY - box.top };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={e => {
        if (!drag.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const next = clamp(e.clientX - drag.current.x, e.clientY - drag.current.y);
        useLayout.setState(s => ({ positions: { ...s.positions, [key]: next } }));
      }}
      onLostPointerCapture={() => {
        drag.current = null;
        save(useLayout.getState().positions);
      }}>⠿ {title}</div>}
    {children}
  </div>;
}
