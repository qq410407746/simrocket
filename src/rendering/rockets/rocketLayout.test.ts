import { describe, expect, it } from 'vitest';
import { VEHICLE_CATALOG } from '@/data/vehicles';
import { REFERENCE_VEHICLES } from '@/data/testing/referenceVehicles';
import { vehicleHeight, vehicleMaxDiameter } from '@/game/vehicles/analysis';
import { buildRocketLayout, nozzleArrangement } from './rocketLayout';

describe('火箭外形生成', () => {
  it.each(VEHICLE_CATALOG.map((v) => [v.id, v] as const))('%s：模型尺寸与物理定义一致', (_id, vehicle) => {
    const layout = buildRocketLayout(vehicle);
    expect(layout.height).toBeCloseTo(vehicleHeight(vehicle), 9);
    expect(layout.maxRadius).toBeCloseTo(vehicleMaxDiameter(vehicle) / 2, 9);

    // 推进级分段首尾相接，载荷相关的分段都从最上面一级的顶部开始
    // 并联助推器组按个数各占一个分段，底面与芯级齐平，绕在芯级周围
    const stages = layout.sections.filter((s) => s.kind === 'stage');
    expect(stages).toHaveLength(vehicle.stages.reduce((n, stage) => n + (stage.parallel?.count ?? 1), 0));
    let y = 0;
    vehicle.stages.forEach((stage, i) => {
      const own = stages.filter((section) => section.stageIndex === i);
      expect(own).toHaveLength(stage.parallel?.count ?? 1);
      for (const section of own) {
        expect(section.baseY).toBeCloseTo(y, 9);
        expect(section.length).toBe(stage.geometry.length);
        if (stage.parallel) {
          const core = vehicle.stages[i + 1]!;
          expect(Math.hypot(section.offsetX, section.offsetZ)).toBeCloseTo((core.geometry.diameter + stage.geometry.diameter) / 2, 9);
        } else {
          expect(section.offsetX).toBe(0);
          expect(section.offsetZ).toBe(0);
        }
      }
      if (!stage.parallel) y += stage.geometry.length;
    });
    for (const section of layout.sections.filter((s) => s.kind !== 'stage')) expect(section.baseY).toBeCloseTo(y, 9);

    // 所有部件都在各自分段的高度范围内（级间段允许超出名义长度），且数值有限
    for (const section of layout.sections) {
      for (const part of section.parts) {
        if (part.kind !== 'lathe') continue;
        for (const [r, h] of part.profile) {
          expect(Number.isFinite(r) && Number.isFinite(h)).toBe(true);
          expect(r).toBeGreaterThanOrEqual(0);
          expect(h).toBeGreaterThanOrEqual(-1e-9);
          expect(h).toBeLessThanOrEqual(section.length + section.overhang + 1e-9);
        }
      }
    }
  });

  it('主喷口与尾焰一一对应，按燃烧室数量拆分多室发动机', () => {
    const chambers: Record<string, number> = { 'rd-107a': 4, 'rd-108a': 4, 'rd-0110': 4, 'rd-180': 2 };
    for (const vehicle of VEHICLE_CATALOG) {
      const layout = buildRocketLayout(vehicle);
      vehicle.stages.forEach((stage, i) => {
        // 并联助推器组：发动机台数是整组合计，分摊到各个助推器的分段上
        const own = layout.sections.filter((s) => s.kind === 'stage' && s.stageIndex === i);
        const nozzles = own.reduce((n, section) => n + section.parts.filter((p) => p.kind === 'nozzle').length, 0);
        const plumes = own.reduce((n, section) => n + section.plumes.length, 0);
        expect(nozzles).toBe(stage.engineCount * (chambers[stage.engine.id] ?? 1));
        expect(plumes).toBe(nozzles);
        for (const section of own) {
          expect(section.parts.filter((p) => p.kind === 'nozzle').map(({ x, y, z, exitRadius }) =>
            ({ x, y, z, radius: exitRadius }))).toEqual(section.plumes);
        }
      });
    }
  });

  it('型号轮廓包含红石尾翼、联盟向心头锥与级间桁架、宇宙神芯级涂装', () => {
    const model = (id: string) => buildRocketLayout(VEHICLE_CATALOG.find((v) => v.id === id)!).sections;
    expect(model('mercury-redstone')[0]!.parts.filter((p) => p.kind === 'fin')).toHaveLength(4);
    const soyuz = model('soyuz-2-1a');
    for (const booster of soyuz.filter((s) => s.stageIndex === 0)) {
      const cone = booster.parts.find((p) => p.kind === 'lathe' && p.tipOffset);
      if (cone?.kind !== 'lathe' || !cone.tipOffset) throw new Error('缺少助推器头锥');
      const [x, z] = cone.tipOffset;
      expect(x * booster.offsetX + z * booster.offsetZ).toBeLessThan(0);
      const tip = Math.hypot(booster.offsetX + x, booster.offsetZ + z);
      expect(tip - cone.profile[1]![0]).toBeCloseTo(2.95 / 2, 8);
    }
    expect(soyuz.find((s) => s.stageIndex === 1)!.parts.some((p) => p.kind === 'strut')).toBe(true);
    expect(model('atlas-v-401')[0]!.parts.some((p) => p.kind === 'lathe' && p.material === 'copper')).toBe(true);
  });

  it('级间段属于下面一级，长度覆盖上面一级的发动机舱', () => {
    const frontier = REFERENCE_VEHICLES['frontier-1'];
    const [first, second] = buildRocketLayout(frontier).sections;
    expect(first!.overhang).toBeGreaterThan(1);
    expect(second!.overhang).toBe(0);
    // 上面级的喷管完全位于被级间段包住的高度范围内
    for (const part of second!.parts) {
      if (part.kind === 'nozzle') expect(part.y + part.length).toBeLessThanOrEqual(first!.overhang);
    }
  });

  it('飞船使用返回舱外形；有发动机的飞船带尾焰出口，无动力返回舱没有', () => {
    const frontier = REFERENCE_VEHICLES['frontier-1'];
    const meteor = REFERENCE_VEHICLES['meteor-s'];
    const layout = buildRocketLayout(frontier);
    const capsule = layout.sections.find((s) => s.kind === 'capsule')!;
    expect(capsule.plumes).toHaveLength(1);
    // 防热大底是单独的分段（可以被抛掉），与舱体底面在同一高度；舱体自己带一块舱底结构
    const shield = layout.sections.find((s) => s.kind === 'heat-shield')!;
    expect(shield.parts.some((p) => p.kind === 'lathe' && p.material === 'heatShield')).toBe(true);
    expect(shield.baseY).toBe(capsule.baseY);
    expect(shield.length).toBeLessThan(capsule.length * 0.2);
    expect(capsule.parts.some((p) => p.kind === 'lathe' && p.material === 'heatShield')).toBe(false);
    expect(capsule.parts.some((p) => p.kind === 'lathe' && p.material === 'metal' && p.profile[0]?.[0] === 0)).toBe(true);
    expect(buildRocketLayout(meteor).sections.find((s) => s.kind === 'capsule')!.plumes).toHaveLength(0);
  });

  it('卫星构型：卫星本体 + 两个互补的整流罩半罩', () => {
    const zenith = VEHICLE_CATALOG.find((v) => v.payload.kind === 'satellite')!;
    const layout = buildRocketLayout(zenith);
    const halves = layout.sections.filter((s) => s.kind === 'fairing');
    expect(halves.map((s) => s.half).sort()).toEqual([-1, 1]);
    expect(layout.sections.filter((s) => s.kind === 'satellite')).toHaveLength(1);
    const fairingLength = zenith.payload.kind === 'satellite' ? zenith.payload.fairing.geometry.length : NaN;
    for (const half of halves) {
      expect(half.length).toBe(fairingLength);
      // 每个半罩的回转张角略小于半圈，两者合起来不重叠
      for (const part of half.parts) {
        if (part.kind === 'lathe') {
          expect(part.phiLength).toBeLessThan(Math.PI);
          expect(part.phiLength).toBeGreaterThan(Math.PI * 0.98);
        }
      }
    }
    const starts = halves.map((s) => {
      const first = s.parts[0];
      return first?.kind === 'lathe' ? (first.phiStart ?? NaN) : NaN;
    });
    expect(Math.abs(starts[0]! - starts[1]!)).toBeCloseTo(Math.PI, 9);
    // 卫星能装进整流罩
    const satellite = layout.sections.find((s) => s.kind === 'satellite')!;
    expect(satellite.length).toBeLessThan(fairingLength);
  });
});

describe('喷管排布', () => {
  it('单台发动机居中', () => {
    const { positions } = nozzleArrangement(1, 0.5, 1.9);
    expect(positions).toEqual([[0, 0]]);
  });

  it.each([2, 3, 4, 5, 7, 9])('%d 台：互不重叠且都在箭体轮廓内', (count) => {
    const bodyRadius = 1.9;
    const { positions, radius } = nozzleArrangement(count, 0.52, bodyRadius);
    expect(positions).toHaveLength(count);
    for (let i = 0; i < positions.length; i++) {
      const [x, z] = positions[i]!;
      expect(Math.hypot(x, z) + radius).toBeLessThanOrEqual(bodyRadius + 1e-9);
      for (let j = i + 1; j < positions.length; j++) {
        const [x2, z2] = positions[j]!;
        expect(Math.hypot(x - x2, z - z2)).toBeGreaterThanOrEqual(2 * radius - 1e-9);
      }
    }
  });

  it('喷管过大时缩小显示半径', () => {
    const { radius } = nozzleArrangement(1, 5, 1.9);
    expect(radius).toBeLessThan(1.9);
  });
});
