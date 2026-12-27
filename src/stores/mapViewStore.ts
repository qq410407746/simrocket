import { create } from 'zustand';

export type MapPreset = 'fit' | 'plane' | 'side' | 'north' | 'node' | 'craft' | 'station';
export type MapAction = MapPreset | 'closer' | 'farther' | 'left' | 'right' | 'up' | 'down';

/** 瞬时的取景指令。相机订阅每一次点击，物理线程不接收这些指令。 */
export const useMapViewStore = create<{
  action: MapAction | null;
  selected: MapPreset | 'manual';
  earthHidden: boolean;
  toggleEarth: () => void;
  request: (action: MapAction) => void;
}>(set => ({
  earthHidden: false,
  toggleEarth: () => set(s => ({ earthHidden: !s.earthHidden })),
  action: null,
  selected: 'fit',
  request: (action) => useMapViewStore.setState({ action }),
}));
