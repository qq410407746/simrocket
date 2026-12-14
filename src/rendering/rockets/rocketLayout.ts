/**
 * 程序化火箭外形：把飞行器定义（物理参数）转换成一组几何部件描述。
 *
 * 纯数据、纯函数——不依赖 Three.js，可单元测试。渲染组件只负责把部件画出来。
 * 名义级长、筒径来自 VehicleDefinition，尾翼、支撑和识别纹按比例示意。
 *
 * 模型按"可分离单元"组织成分段：每个推进级、返回舱（舱体与可抛的防热大底各一段）/卫星、整流罩的两个半罩。
 * 分级后，被抛掉的分段跟随对应的分离体运动，其余分段继续跟随飞行器。
 *
 * 模型坐标：+Y 沿箭体纵轴指向头部，y = 0 为分段底面；单位 m。
 * 与机体系的关系：模型 +Y = 机体 +X，模型 +X = 机体 −Y，模型 +Z = 机体 +Z。
 */
import { stageStyle } from '@/data/rocketStyles';
import { type FinPart, type StrutPart, openTruss, stageDetails } from './stageDetails';
import { CAPSULE_PROFILE, isParallel, stackLength } from '@/game/vehicles/analysis';
import type { CapsuleDefinition, SatelliteDefinition, StageDefinition, VehicleDefinition } from '@/game/vehicles/types';

export type RocketMaterial = 'paint' | 'dark' | 'accent' | 'nozzle' | 'heatShield' | 'metal' | 'foil' | 'solar' | 'copper' | 'bronze' | 'olive' | 'alloy';

/** 回转体：由 (半径, 高度) 剖面绕 Y 轴旋转而成。 */
export interface LathePart {
  readonly kind: 'lathe';
  /** 剖面点 [半径 m, 高度 m]，高度相对所在分段底面，自下而上。 */
  readonly profile: readonly (readonly [number, number])[];
  readonly material: RocketMaterial;
  /** 回转的起始角与张角 [rad]；缺省为整圈。角度 0 在模型 +Z，π/2 在模型 +X。 */
  /** 斜头锥顶端相对于底部的横向偏移量。 */
  readonly tipOffset?: readonly [number, number];
  readonly phiStart?: number;
  readonly phiLength?: number;
}

/** 发动机喷管（开口朝下的钟形壳）。 */
export interface NozzlePart {
  readonly kind: 'nozzle';
  /** 喷管轴线在横截面内的位置 [m]。 */
  readonly x: number;
  readonly z: number;
  /** 喷管出口所在高度 [m]（相对分段底面）。 */
  readonly y: number;
  readonly length: number;
  readonly exitRadius: number;
  readonly throatRadius: number;
}

/** 长方体细节（电缆整流罩、卫星本体、太阳翼等）。 */
export interface BoxPart {
  readonly kind: 'box';
  readonly center: readonly [number, number, number];
  readonly size: readonly [number, number, number];
  readonly material: RocketMaterial;
}

export type RocketPart = LathePart | NozzlePart | BoxPart | StrutPart | FinPart;

export type SectionKind = 'stage' | 'capsule' | 'heat-shield' | 'satellite' | 'fairing';

/** 尾焰的出口：位置（相对分段底面）与出口半径 [m]。 */
export interface PlumeExit {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius: number;
}

/** 一个可分离的分段。 */
export interface RocketSection {
  readonly id: string;
  readonly kind: SectionKind;
  /** kind 为 'stage' 时对应 definition.stages 的下标，否则为 −1。 */
  readonly stageIndex: number;
  /** kind 为 'fairing' 时：+1 为模型 +X 一侧的半罩，−1 为另一侧；否则为 0。 */
  readonly half: -1 | 0 | 1;
  /** 并联助推器组中的第几个助推器；其余分段为 0。 */
  readonly unit: number;
  /** 分段轴线在横截面内相对箭体轴线的位置 [m]（模型 X、Z）：并联助推器绕在芯级周围，其余为 0。 */
  readonly offsetX: number;
  readonly offsetZ: number;
  /** 分段底面在整箭（满构型）中的高度 [m]。 */
  readonly baseY: number;
  /** 分段的名义长度 [m]（与物理定义一致）。 */
  readonly length: number;
  /** 超出名义长度的部分 [m]：级间段包住上一级的发动机，分离时随本级一起脱落。 */
  readonly overhang: number;
  readonly parts: readonly RocketPart[];
  /** 本分段作为推进单元工作时的尾焰出口。 */
  readonly plumes: readonly PlumeExit[];
}

export interface RocketLayout {
  readonly sections: readonly RocketSection[];
  readonly height: number;
  readonly maxRadius: number;
}

const cylinder = (radius: number, y0: number, y1: number, material: RocketMaterial): LathePart => ({
  kind: 'lathe',
  profile: [
    [radius, y0],
    [radius, y1],
  ],
  material,
});

/**
 * 发动机喷管在底面上的排布：1 台居中；2–4 台排成一圈；更多时 1 台居中、其余排成一圈。
 * 若喷管放不下，则按比例缩小显示半径（仅影响外观，不影响物理参数）。
 */
export const nozzleArrangement = (
  count: number,
  exitRadius: number,
  bodyRadius: number,
): { positions: readonly (readonly [number, number])[]; radius: number } => {
  const margin = bodyRadius * 0.04;
  if (count <= 1) return { positions: [[0, 0]], radius: Math.min(exitRadius, bodyRadius * 0.86) };
  const ringCount = count <= 4 ? count : count - 1;
  const sinHalf = Math.sin(Math.PI / ringCount);
  // 相邻喷管不重叠：2r ≤ 2·ringRadius·sin(π/n)，且 ringRadius = bodyRadius − margin − r
  let radius = Math.min(exitRadius, ((bodyRadius - margin) * sinHalf) / (1 + sinHalf));
  let ringRadius = bodyRadius - margin - radius;
  // 中心喷管不与外圈重叠
  if (count > 4 && ringRadius < 2 * radius) {
    radius = (bodyRadius - margin) / 3;
    ringRadius = bodyRadius - margin - radius;
  }
  const positions: [number, number][] = count > 4 ? [[0, 0]] : [];
  for (let i = 0; i < ringCount; i++) {
    const a = (i / ringCount) * Math.PI * 2 + Math.PI / ringCount;
    positions.push([ringRadius * Math.cos(a), ringRadius * Math.sin(a)]);
  }
  return { positions, radius };
};

/** 上面级底部发动机舱（被下一级的级间段包住的部分）的长度 [m]。 */
const engineBayLength = (stage: StageDefinition): number => {
  const exitRadius = Math.sqrt(stage.engine.nozzleExitArea / Math.PI);
  return Math.min(stage.geometry.length * 0.3, exitRadius * 2.2 + 0.6);
};

export const MS_ORBITAL_LENGTH = 2.98;

const buildStage = (vehicle: VehicleDefinition, index: number, baseY: number): RocketSection => {
  const stage = vehicle.stages[index] as StageDefinition;
  const above = vehicle.stages[index + 1];
  const radius = stage.geometry.diameter / 2;
  const length = stage.geometry.length;
  const parts: RocketPart[] = [];
  const plumes: PlumeExit[] = [];
  const { chambers, family } = stageStyle(stage.engine.id);
  const exitRadius = Math.sqrt(stage.engine.nozzleExitArea / (chambers * Math.PI));
  const { positions, radius: nozzleRadius } = nozzleArrangement(stage.engineCount * chambers, exitRadius, radius);

  let bodyStart: number;
  // 最底下一级，或绑着并联助推器的芯级：喷管露在外面
  if (index === 0 || isParallel(vehicle.stages[index - 1])) {
    // 底级：喷管从尾段伸出一部分
    const nozzleLength = Math.min(nozzleRadius * 2.6, length * 0.12);
    bodyStart = nozzleLength * 0.5;
    for (const [x, z] of positions) {
      parts.push({ kind: 'nozzle', x, z, y: 0, length: nozzleLength, exitRadius: nozzleRadius, throatRadius: nozzleRadius * 0.38 });
      plumes.push({ x, y: 0, z, radius: nozzleRadius });
    }
    // 尾段底板与推力结构裙
    parts.push({ kind: 'lathe', profile: [[0, bodyStart + 0.02], [radius * 0.97, bodyStart + 0.02], [radius, bodyStart]], material: 'dark' });
    const skirtTop = bodyStart + Math.min(length * 0.07, radius * 1.4);
    parts.push(cylinder(radius, bodyStart, skirtTop, 'dark'));
    bodyStart = skirtTop;
  } else {
    // 上面级：底部是发动机舱。喷管平时被下一级的级间段包住，分离后露出。
    const bay = engineBayLength(stage);
    const nozzleLength = bay * 0.82;
    for (const [x, z] of positions) {
      parts.push({ kind: 'nozzle', x, z, y: 0.04, length: nozzleLength, exitRadius: nozzleRadius, throatRadius: nozzleRadius * 0.3 });
      plumes.push({ x, y: 0.04, z, radius: nozzleRadius });
    }
    // 推力锥与贮箱底
    parts.push({ kind: 'lathe', profile: [[nozzleRadius * 0.34, 0.04 + nozzleLength], [radius * 0.55, bay - 0.02], [radius * 0.98, bay]], material: 'metal' });
    bodyStart = bay;
  }

  if (stage.id === 'ms-25-service') {
    // 物理仍将两端舱段合并分离。绘制时给中间的返回舱留出位置。
    const service = length - MS_ORBITAL_LENGTH;
    const gap = vehicle.payload.geometry.length;
    const front = service + gap;
    parts.push(
      cylinder(radius, bodyStart, service * 0.52, 'paint'),
      cylinder(radius * 1.01, service * 0.45, service * 0.51, 'metal'),
      { kind: 'lathe', material: 'olive', profile: [[radius, service * 0.52], [1.08, service * 0.68], [1.08, service]] },
      cylinder(1.09, service - 0.12, service, 'alloy'),
      { kind: 'lathe', material: 'olive', profile: [
        [0.38, front], [0.72, front + 0.18], [1.04, front + 0.57], [1.12, front + 1],
        [1.12, front + 1.58], [1.02, front + 1.94], [0.74, front + 2.27], [0.48, front + 2.43],
      ] },
      cylinder(1.13, front + 1.3, front + 1.36, 'alloy'),
      cylinder(0.48, front + 2.43, front + 2.71, 'dark'),
      cylinder(0.54, front + 2.68, front + 2.77, 'metal'),
      { kind: 'lathe', material: 'dark', profile: [[0.54, front + 2.77], [0.08, front + 2.77], [0.08, front + MS_ORBITAL_LENGTH], [0, front + MS_ORBITAL_LENGTH]] },
    );
    for (const side of [-1, 1]) {
      parts.push({ kind: 'box', center: [side * 1.4, 0.96, 0], size: [0.32, 0.3, 0.3], material: 'alloy' });
    }
    return { id: stage.id, kind: 'stage', stageIndex: index, half: 0, unit: 0, offsetX: 0, offsetZ: 0, baseY, length, overhang: gap, parts, plumes };
  }

  const bandHeight = above ? Math.min(length * 0.035, 0.9) : 0;
  const bodyEnd = length - bandHeight;
  const shell = family === 'atlas' ? 'copper' : family === 'soyuz' ? 'olive' : 'paint';
  parts.push(cylinder(radius, bodyStart, bodyEnd, shell));
  parts.push(...stageDetails(family, radius, bodyStart, bodyEnd));
  const overhang = above ? engineBayLength(above) : 0;
  if (above) {
    const upperRadius = above.geometry.diameter / 2;
    const adapter = family === 'atlas' ? 'paint' : 'dark';
    parts.push(cylinder(radius * 1.004, bodyEnd, length, adapter));
    if (stage.engine.id === 'rd-108a' && above.engine.id === 'rd-0110') {
      parts.push(...openTruss(radius, upperRadius, length, overhang));
    } else {
      parts.push({
        kind: 'lathe', material: adapter,
        profile: [[radius * 1.004, length], [upperRadius * 1.004, length + overhang * 0.72], [upperRadius * 1.004, length + overhang]],
      });
      parts.push(cylinder(upperRadius * 1.01, length + overhang * 0.91, length + overhang, 'alloy'));
    }
  } else {
    parts.push({ kind: 'lathe', profile: [[radius, length - 0.01], [0, length - 0.01]], material: 'dark' });
  }

  // 电缆整流罩：沿箭体外侧的一条细长凸起，也让滚转姿态肉眼可辨
  const racewayLength = (bodyEnd - bodyStart) * 0.86;
  parts.push({
    kind: 'box',
    center: [radius + 0.05, bodyStart + (bodyEnd - bodyStart) / 2, 0],
    size: [0.14, racewayLength, Math.max(0.12, radius * 0.12)],
    material: family === 'atlas' ? 'paint' : 'alloy',
  });

  return { id: stage.id, kind: 'stage', stageIndex: index, half: 0, unit: 0, offsetX: 0, offsetZ: 0, baseY, length, overhang, parts, plumes };
};

/**
 * 并联助推器中的一个：底部露出喷管，顶部是锥形头锥，绕芯级轴线排在 angle 方向。
 * 物理定义里发动机台数是整组合计，各单元平分发动机，再按每台的主喷口数绘制。
 */
const buildBooster = (vehicle: VehicleDefinition, index: number, baseY: number, unit: number): RocketSection => {
  const stage = vehicle.stages[index] as StageDefinition;
  const count = stage.parallel?.count ?? 1;
  const core = vehicle.stages[index + 1];
  const radius = stage.geometry.diameter / 2;
  const length = stage.geometry.length;
  const ring = (core ? core.geometry.diameter / 2 : 0) + radius;
  const angle = (2 * Math.PI * unit) / count;
  const parts: RocketPart[] = [];
  const plumes: PlumeExit[] = [];
  const { chambers } = stageStyle(stage.engine.id);
  const exitRadius = Math.sqrt(stage.engine.nozzleExitArea / (chambers * Math.PI));
  const engines = Math.max(1, Math.round(stage.engineCount / count));
  const { positions, radius: nozzleRadius } = nozzleArrangement(engines * chambers, exitRadius, radius);
  const nozzleLength = Math.min(nozzleRadius * 2.6, length * 0.12);
  const bodyStart = nozzleLength * 0.5;
  for (const [x, z] of positions) {
    parts.push({ kind: 'nozzle', x, z, y: 0, length: nozzleLength, exitRadius: nozzleRadius, throatRadius: nozzleRadius * 0.38 });
    plumes.push({ x, y: 0, z, radius: nozzleRadius });
  }
  parts.push({ kind: 'lathe', profile: [[0, bodyStart + 0.02], [radius * 0.97, bodyStart + 0.02], [radius, bodyStart]], material: 'dark' });
  // 上部收尖并贴向芯级，喷口和下部的轴线仍与分离体坐标一致。
  const coneStart = length * 0.42;
  parts.push(cylinder(radius, bodyStart, length * 0.10, 'alloy'));
  parts.push(cylinder(radius, length * 0.10, length * 0.16, 'accent'));
  parts.push(cylinder(radius, length * 0.16, coneStart, 'olive'));
  parts.push(cylinder(radius * 1.009, length * 0.35, length * 0.366, 'alloy'));
  const lean = radius * 0.95;
  parts.push({
    kind: 'lathe', material: 'olive',
    profile: [[radius, coneStart], [radius * 0.05, length], [0, length]],
    tipOffset: [-lean * Math.sin(angle), -lean * Math.cos(angle)],
  });
  parts.push({ kind: 'fin', angle: Math.PI / 2 - angle, root: radius * 0.96, height: length * 0.14,
    span: radius * 0.48, material: 'olive' });
  return {
    id: `${stage.id}-${unit}`,
    kind: 'stage',
    stageIndex: index,
    half: 0,
    unit,
    offsetX: ring * Math.sin(angle),
    offsetZ: ring * Math.cos(angle),
    baseY,
    length,
    overhang: 0,
    parts,
    plumes,
  };
};

const buildCapsule = (capsule: CapsuleDefinition, baseY: number): RocketSection => {
  const r = capsule.geometry.diameter / 2;
  const h = capsule.geometry.length;
  const mercury = capsule.id === 'mercury';
  // 外形比例与热模型共用（CAPSULE_PROFILE）：侧壁的半锥角决定它在再入时是否躲在大底的背风区里
  const { shieldHeight, shoulderHeight, shoulderRadius, topHeight, topRadius } = CAPSULE_PROFILE;
  const parts: RocketPart[] = [
    // 舱底结构：平时被防热大底盖住，抛掉大底后才露出来
    { kind: 'lathe', profile: [[0, h * 0.075], [r * 0.55, h * 0.085], [r * 0.9, h * 0.11], [r, h * shieldHeight]], material: 'metal' },
    // 锥形侧壁
    {
      kind: 'lathe',
      profile: [[r, h * shieldHeight], [r * shoulderRadius, h * shoulderHeight], [r * topRadius, h * topHeight]],
      material: mercury ? 'dark' : 'paint',
    },
    // 侧壁上的识别色带
    { kind: 'lathe', profile: [[r * 0.992, h * shoulderHeight], [r * 0.925, h * 0.285]], material: mercury ? 'alloy' : 'accent' },
    // 顶部对接机构
    { kind: 'lathe', profile: [[r * topRadius, h * topHeight], [r * 0.4, h * 0.96], [r * 0.3, h], [0, h]], material: 'metal' },
  ];
  // 飞船机动发动机的安装位置为简化处理：推力沿纵轴，尾焰从底部中心画出。
  const plumes: PlumeExit[] = capsule.engine ? [{ x: 0, y: 0, z: 0, radius: Math.max(0.12, r * 0.09) }] : [];
  return { id: capsule.id, kind: 'capsule', stageIndex: -1, half: 0, unit: 0, offsetX: 0, offsetZ: 0, baseY, length: h, overhang: 0, parts, plumes };
};

/** 防热大底：单独的分段，可以被抛掉（朝下，发射时坐落在上面级顶部）。 */
const buildHeatShield = (capsule: CapsuleDefinition, baseY: number): RocketSection => {
  const r = capsule.geometry.diameter / 2;
  const h = capsule.geometry.length;
  return {
    id: `${capsule.id}-heat-shield`,
    kind: 'heat-shield',
    stageIndex: -1,
    half: 0,
    unit: 0,
    offsetX: 0,
    offsetZ: 0,
    baseY,
    length: h * CAPSULE_PROFILE.shieldHeight,
    overhang: 0,
    parts: [
      {
        kind: 'lathe',
        profile: [[0, 0], [r * 0.6, h * 0.015], [r * 0.93, h * 0.06], [r, h * CAPSULE_PROFILE.shieldHeight]],
        material: 'heatShield',
      },
    ],
    plumes: [],
  };
};

const buildSatellite = (satellite: SatelliteDefinition, baseY: number): RocketSection => {
  const h = satellite.geometry.length;
  const w = satellite.geometry.diameter * 0.62;
  const adapter = Math.min(0.5, h * 0.12);
  const busHeight = h * 0.62;
  const panelWidth = w * 0.92;
  const parts: RocketPart[] = [
    // 星箭适配器
    { kind: 'lathe', profile: [[w * 0.62, 0], [w * 0.42, adapter]], material: 'metal' },
    // 卫星本体（包覆多层隔热材料）
    { kind: 'box', center: [0, adapter + busHeight / 2, 0], size: [w, busHeight, w], material: 'foil' },
    // 收拢状态的太阳翼，贴在本体两侧
    { kind: 'box', center: [w / 2 + 0.06, adapter + busHeight / 2, 0], size: [0.08, busHeight * 0.94, panelWidth], material: 'solar' },
    { kind: 'box', center: [-w / 2 - 0.06, adapter + busHeight / 2, 0], size: [0.08, busHeight * 0.94, panelWidth], material: 'solar' },
    // 顶部天线
    { kind: 'lathe', profile: [[0.06, adapter + busHeight], [0.06, adapter + busHeight + h * 0.08], [w * 0.42, h * 0.97], [w * 0.44, h]], material: 'paint' },
  ];
  return { id: satellite.id, kind: 'satellite', stageIndex: -1, half: 0, unit: 0, offsetX: 0, offsetZ: 0, baseY, length: h, overhang: 0, parts, plumes: [] };
};

const buildFairingHalf = (satellite: SatelliteDefinition, stageRadius: number, baseY: number, half: 1 | -1): RocketSection => {
  const r = satellite.fairing.geometry.diameter / 2;
  const h = satellite.fairing.geometry.length;
  const flareTop = h * 0.07;
  const cylinderTop = h * 0.52;
  const ogive: [number, number][] = [];
  const OGIVE_POINTS = 14;
  for (let i = 0; i <= OGIVE_POINTS; i++) {
    const s = i / OGIVE_POINTS;
    ogive.push([r * Math.pow(Math.max(0, 1 - s * s), 0.62), cylinderTop + (h - cylinderTop) * s]);
  }
  // 半罩之间留一条细缝，两瓣的分界面是模型的 YZ 平面。
  const gap = 0.012;
  const sweep = { phiStart: (half === 1 ? 0 : Math.PI) + gap, phiLength: Math.PI - 2 * gap };
  const lathe = (profile: readonly (readonly [number, number])[], material: RocketMaterial): LathePart => ({
    kind: 'lathe',
    profile,
    material,
    ...sweep,
  });
  const parts: RocketPart[] = [
    lathe([[stageRadius, 0], [r, flareTop]], 'alloy'),
    lathe([[r, flareTop], [r, cylinderTop - 0.9]], 'paint'),
    lathe([[r * 1.003, cylinderTop - 0.9], [r * 1.003, cylinderTop - 0.45]], 'metal'),
    lathe([[r, cylinderTop - 0.45], [r, cylinderTop]], 'paint'),
    lathe(ogive, 'paint'),
  ];
  return {
    id: `${satellite.id}-fairing-${half === 1 ? 'a' : 'b'}`,
    kind: 'fairing',
    stageIndex: -1,
    half,
    unit: 0,
    offsetX: 0,
    offsetZ: 0,
    baseY,
    length: h,
    overhang: 0,
    parts,
    plumes: [],
  };
};

export const buildRocketLayout = (vehicle: VehicleDefinition): RocketLayout => {
  const sections: RocketSection[] = [];
  let y = 0;
  let maxRadius = 0;
  vehicle.stages.forEach((stage, i) => {
    if (isParallel(stage)) {
      // 并联助推器：与芯级底面齐平，绕在芯级周围，不增加高度
      const count = stage.parallel?.count ?? 1;
      const core = vehicle.stages[i + 1];
      for (let k = 0; k < count; k++) sections.push(buildBooster(vehicle, i, y, k));
      maxRadius = Math.max(maxRadius, (core ? core.geometry.diameter / 2 : 0) + stage.geometry.diameter);
      return;
    }
    sections.push(buildStage(vehicle, i, y));
    y += stackLength(stage);
    maxRadius = Math.max(maxRadius, stage.geometry.diameter / 2);
  });
  const topStage = vehicle.stages[vehicle.stages.length - 1];
  const topRadius = topStage ? topStage.geometry.diameter / 2 : 1;
  const { payload } = vehicle;
  if (payload.kind === 'capsule') {
    sections.push(buildCapsule(payload, y));
    sections.push(buildHeatShield(payload, y));
    y += payload.geometry.length;
    maxRadius = Math.max(maxRadius, payload.geometry.diameter / 2);
  } else {
    sections.push(buildSatellite(payload, y));
    sections.push(buildFairingHalf(payload, topRadius, y, 1));
    sections.push(buildFairingHalf(payload, topRadius, y, -1));
    y += payload.fairing.geometry.length;
    maxRadius = Math.max(maxRadius, payload.fairing.geometry.diameter / 2);
  }
  return { sections, height: y, maxRadius };
};
