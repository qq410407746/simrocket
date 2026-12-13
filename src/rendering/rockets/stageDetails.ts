import type { StageStyle } from '@/data/rocketStyles';
import type { LathePart, RocketMaterial, RocketPart } from './rocketLayout';

type Point = readonly [number, number, number];
export interface StrutPart {
  readonly kind: 'strut';
  readonly start: Point;
  readonly end: Point;
  readonly radius: number;
  readonly material: RocketMaterial;
}

export interface FinPart {
  readonly kind: 'fin';
  readonly angle: number;
  readonly root: number;
  readonly height: number;
  readonly span: number;
  readonly material: RocketMaterial;
}

const band = (r: number, bottom: number, top: number, material: RocketMaterial): LathePart => ({
  kind: 'lathe', profile: [[r, bottom], [r, top]], material,
});

/** 级间桁架上下两环错开半格，交错斜撑之间可以看到上面级喷管。 */
export function openTruss(lower: number, upper: number, y: number, height: number): RocketPart[] {
  const step = Math.PI / 6;
  const point = (r: number, angle: number, h: number): Point => [r * Math.sin(angle), h, r * Math.cos(angle)];
  const rim = height * 0.07;
  const parts: RocketPart[] = [band(lower, y, y + rim, 'alloy'), band(upper, y + height - rim, y + height, 'alloy')];
  for (let i = 0; i < 12; i++) {
    const start = point(lower * 0.975, i * step, y + rim / 2);
    for (const sign of [-1, 1]) {
      const end = point(upper * 0.975, (i + sign * 0.5) * step, y + height - rim / 2);
      parts.push({ kind: 'strut', start, end, radius: lower * 0.028, material: 'alloy' });
    }
  }
  return parts;
}

/** 以下细节比例只用于辨认外形，均相对本段尺寸定义。 */
export function stageDetails(family: StageStyle['family'], r: number, bottom: number, top: number): RocketPart[] {
  const parts: RocketPart[] = [];
  const height = top - bottom;
  const at = (fraction: number) => bottom + height * fraction;
  const ring = (fraction: number, width: number, material: RocketMaterial) =>
    parts.push(band(r * 1.008, at(fraction), at(fraction) + width * height, material));
  if (family === 'redstone') {
    for (let i = 0; i < 4; i++) {
      parts.push({ kind: 'fin', root: r * 0.96, height: r * 3.25, span: r * 1.04, angle: i * Math.PI / 2,
        material: i % 2 ? 'paint' : 'dark' });
      for (let row = 0; row < 2; row++) {
        const start = at(0.86 + row * 0.07);
        parts.push({ ...band(r * 1.009, start, start + height * 0.07, 'dark'),
          phiStart: (2 * i + row) * Math.PI / 4, phiLength: Math.PI / 4 });
      }
      parts.push({ ...band(r * 1.006, bottom, at(0.18), 'dark'), phiStart: i * Math.PI / 2, phiLength: Math.PI / 5 });
    }
    ring(0.83, 0.012, 'dark');
  } else if (family === 'atlas') {
    ring(0.31, 0.022, 'alloy');
    ring(0.34, 0.006, 'dark');
    ring(0.94, 0.022, 'alloy');
    for (const f of [0.12, 0.23, 0.5, 0.65, 0.8]) ring(f, 0.003, 'bronze');
    for (const side of [-1, 1]) {
      parts.push({ kind: 'strut', start: [0, bottom, side * r], end: [0, at(0.34), side * r],
        radius: r * 0.062, material: 'paint' });
    }
  } else if (family === 'soyuz') {
    ring(0, 0.051, 'accent');
    ring(0.055, 0.013, 'alloy');
    ring(0.89, 0.018, 'alloy');
    ring(0.945, 0.051, 'paint');
  } else if (family === 'centaur' || family === 'service') {
    ring(0.012, 0.044, 'alloy');
    ring(0.91, 0.055, family === 'service' ? 'foil' : 'alloy');
    for (let i = 0; i < 12; i++) {
      parts.push({ ...band(r * 1.006, at(0.07), at(0.90), 'metal'), phiStart: i * Math.PI / 6, phiLength: 0.025 });
    }
  }
  return parts;
}
