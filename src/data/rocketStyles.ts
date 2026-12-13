/**
 * 按推进模块的发动机识别外观，图纸重新命名级后仍能复用。
 * 主喷口数量用于画面，发动机的总推力、流量与等效出口面积仍由飞行器目录给出。
 * 外形参考与简化边界见 PHYSICS.md。
 */
export interface StageStyle {
  readonly family: 'redstone' | 'soyuz' | 'atlas' | 'centaur' | 'service' | 'generic';
  readonly chambers: number;
}

const styles: Readonly<Record<string, StageStyle>> = {
  'a-7': { family: 'redstone', chambers: 1 },
  'rd-107a': { family: 'soyuz', chambers: 4 },
  'rd-108a': { family: 'soyuz', chambers: 4 },
  'rd-0110': { family: 'soyuz', chambers: 4 },
  'ktdu-80': { family: 'service', chambers: 1 },
  'rd-180': { family: 'atlas', chambers: 2 },
  'rl10c-1': { family: 'centaur', chambers: 1 },
};

export const stageStyle = (engineId: string): StageStyle =>
  styles[engineId] ?? { family: 'generic', chambers: 1 };
