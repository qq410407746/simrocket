import { useSimStore } from '@/stores/simStore';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { Matrix4, type PerspectiveCamera, Vector3 } from 'three';
import { EARTH } from '@/game/physics/constants';
import { enuBasisAt } from '@/game/physics/frames/frames';
import { type Vec3, ZERO, add, addScaled, distance, dot, length, normalize, sub } from '@/game/physics/math/vec3';
import { stationAxes } from '@/game/physics/orbital/docking';
import { elementsFromState } from '@/game/physics/orbital/elements';
import { useGameStore } from '@/stores/gameStore';
import { type MapAction, useMapViewStore } from '@/stores/mapViewStore';
import { simRuntime } from '@/stores/simRuntime';
import { FRAME_PRIORITY, frameState } from '../core/frameState';
import { eciToRender } from '../core/renderSpace';
import {
  type CameraContext,
  type CameraModeId,
  type CameraPose,
  type OrbitParams,
  blendPoses,
  clampParams,
  computeCameraPose,
  easeInOut,
  mapViewFor,
  horizonDirection,
  inertialAnglesFromDirection,
} from './cameraMath';

/** 相机"机位"：四种飞行视角 + 主菜单的环绕展示机位。 */
type RigMode = CameraModeId | 'menu';

const DEG = Math.PI / 180;
const FOV_DEG = 45;
const ROTATE_SPEED = 0.0045; // rad / 像素
const ZOOM_SPEED = 0.0012; // 每滚轮单位的对数缩放量
const MENU_SPIN_RATE = 0.012; // rad / s
/** 主菜单中地球在画面上的水平位置（NDC）；左侧留给菜单面板。 */
const MENU_FRAMING_OFFSET = 0.42;
/** 近景飞行视角下画面主点的竖直位置（NDC）：把火箭显示在画面中上部，下方留给导航球。 */
const FLIGHT_PRINCIPAL_OFFSET_Y = 0.3;
/** 轨道地图：地球同样上移，使整条轨道落在导航球上方。 */
const MAP_PRINCIPAL_OFFSET_Y = 0.3;
// 交会练习默认收起导航球，给上方的飞船和目标标记留出空间。
const TRAINING_OFFSET_Y = 0.1;

const baseMode = (mode: RigMode): CameraModeId => (mode === 'menu' ? 'orbit' : mode);

/** 各机位的初始参数，取决于飞行器尺寸与发射场位置。 */
const initialParams = (height: number, site: Vec3, focus: Vec3, viewportHeight: number): Record<RigMode, OrbitParams> => {
  const siteLongitude = Math.atan2(site.y, site.x);
  const siteLatitude = Math.asin(site.z / Math.max(length(site), 1));
  // chase：从正南偏东看向火箭（勤务塔在西侧、避雷塔在四个斜角，这个方向没有遮挡）。
  // free：初始时与 chase 机位重合，之后保持惯性指向。
  // 小屏幕要避开底部导航球，按可用画幅给整箭留出上下余量。
  const distance = height * (viewportHeight < 800 ? 4.1 : 3.05);
  const az = 162 * DEG;
  const el = 7 * DEG;
  const free = inertialAnglesFromDirection(horizonDirection(az, el, focus));
  return {
    chase: { azimuth: az, elevation: el, distance },
    free: { ...free, distance },
    pad: { azimuth: 196 * DEG, elevation: 1.1 * DEG, distance: Math.max(160, height * 4.2) },
    orbit: { azimuth: siteLongitude + 0.3, elevation: siteLatitude + 0.12, distance: EARTH.RADIUS * 3.1 },
    // 进入地图时会按当前轨道重新取景，这里只是占位初值
    map: { azimuth: siteLongitude + 0.3, elevation: 0.9, distance: EARTH.RADIUS * 3.1 },
    menu: { azimuth: siteLongitude + 0.55, elevation: Math.max(siteLatitude, 0.1) + 0.1, distance: EARTH.RADIUS * 3.4 },
  };
};

interface Transition {
  /** 切换瞬间相机相对注视锚点的位姿（冻结）。 */
  readonly geocentric: boolean;
  readonly offset: Vec3;
  readonly targetOffset: Vec3;
  readonly up: Vec3;
  readonly startMs: number;
  readonly durationMs: number;
}

/**
 * 相机控制器：读取输入与当前模式，计算相机在 ECI 中的位姿，
 * 并把相机放到渲染空间原点（浮动原点），只设置其朝向与裁剪面。
 */
export function CameraRig() {
  const lastManeuverKey = useRef('');
  const pending = useRef<MapAction[]>([]);
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const gl = useThree((s) => s.gl);
  const size = useThree((s) => s.size);

  const params = useRef<Record<RigMode, OrbitParams> | null>(null);
  const paramsConfig = useRef<typeof simRuntime.config>(null);
  const mode = useRef<RigMode>('menu');
  const transition = useRef<Transition | null>(null);
  const lastPose = useRef<CameraPose | null>(null);
  const dragging = useRef(false);
  const principalOffset = useRef(0);
  const scratch = useRef({ eye: new Vector3(), target: new Vector3(), up: new Vector3(), m: new Matrix4() });

  // 指针与滚轮输入：直接修改当前机位的参数（不经过 React 状态，避免每次移动都重渲染）。
  useEffect(() => {
    const el = gl.domElement;
    const unsubscribe = useMapViewStore.subscribe(({ action }) => {
      if (action && useGameStore.getState().cameraMode === 'map') pending.current.push(action);
    });
    const manual = () => {
      if (mode.current !== 'map') return;
      if (useMapViewStore.getState().selected !== 'manual') useMapViewStore.setState({ selected: 'manual', action: null });
      transition.current = null;
    };
    let lastX = 0;
    let lastY = 0;
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      dragging.current = true;
      lastX = e.clientX;
      lastY = e.clientY;
      el.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging.current || !params.current) return;
      const p = params.current[mode.current];
      manual();
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      // chase / pad 的方位角自北向东（顺时针）为正，free / orbit 在惯性系中逆时针为正；
      // 统一成"向右拖动 → 景物跟着向右转"。
      const clockwise = mode.current === 'chase' || mode.current === 'pad';
      p.azimuth += (clockwise ? 1 : -1) * dx * ROTATE_SPEED;
      p.elevation += dy * ROTATE_SPEED;
      Object.assign(p, clampParams(baseMode(mode.current), p));
    };
    const onUp = (e: PointerEvent) => {
      dragging.current = false;
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (!params.current || mode.current === 'menu') return;
      const p = params.current[mode.current];
      manual();
      p.distance *= Math.exp(e.deltaY * ZOOM_SPEED);
      Object.assign(p, clampParams(baseMode(mode.current), p));
    };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      unsubscribe();
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      el.removeEventListener('wheel', onWheel);
    };
  }, [gl]);

  useFrame((_, delta) => {
    // 新配置的首帧到达前，FrameDriver 暂时保留上一枚火箭的高度，不能用于新机位。
    if (!frameState.valid || !simRuntime.snapshots.latest) return;
    const now = performance.now();
    const focus = frameState.vehicleFocus;

    // 换了飞行器或发射场：重置机位参数，并直接切到新位置（不做过渡）。
    // （同一配置下重新开始模拟不算，以免打断正在进行的镜头过渡。）
    const config = simRuntime.config;
    const stationView = config?.target?.id === 'training-station' || !!useGameStore.getState().stationStart;
    if (paramsConfig.current !== config) {
      paramsConfig.current = config;
      params.current = initialParams(frameState.vehicleHeight, frameState.sitePosition, focus, size.height);
      if (config?.vehicle.id === 'soyuz-ms-25' && config.initialState) {
        // 直接从轨道开始时，斜看飞船，避免视线沿太阳翼方向。
        params.current.chase.elevation = 34 * DEG;
        params.current.chase.azimuth = 123 * DEG;
      }
      transition.current = null;
      lastPose.current = null;
    }
    const allParams = params.current;
    if (!allParams) return;

    const game = useGameStore.getState();
    const wanted: RigMode = game.screen === 'menu' ? 'menu' : game.cameraMode;

    const tanHalfFovY = Math.tan((FOV_DEG * DEG) / 2);
    const aspect = size.width / Math.max(size.height, 1);
    const ctxFor = (m: RigMode): CameraContext => ({
      focus,
      site: frameState.sitePosition,
      framingOffsetX: m === 'menu' ? MENU_FRAMING_OFFSET : 0,
      tanHalfFovX: tanHalfFovY * aspect,
    });

    const plan = useSimStore.getState().preview ?? simRuntime.snapshots.latest?.maneuver;
    const node = plan?.node;
    const maneuverKey = node ? `${node.time}|${node.prograde}|${node.radial}|${node.normal}` : '';
    const entering = wanted === 'map' && (wanted !== mode.current || !lastPose.current);
    if (wanted !== 'map') pending.current.length = 0;
    const actions = pending.current;
    const auto = useMapViewStore.getState().selected === 'fit';
    const refitManeuver = auto && wanted === 'map' && maneuverKey !== lastManeuverKey.current;
    if (entering || wanted !== mode.current || refitManeuver || actions.length > 0) {
      if (wanted === 'map') {
        const { vehiclePosition: position, vehicleVelocity: velocity } = frameState;
        const current = elementsFromState(position, velocity).apoapsisRadius;
        const preview = plan ? elementsFromState(plan.after.position, plan.after.velocity).apoapsisRadius : 0;
        if (entering || refitManeuver) actions.unshift(entering && stationView && config?.initialState ? 'plane' : 'fit');
        for (const action of actions) {
          if (action === 'node' && !plan) continue;
          const focusPoint = action === 'station' ? frameState.snapshot?.target?.position ?? position : position;
          allParams.map = mapViewFor(action, allParams.map, focusPoint, velocity, Math.max(current, preview), plan?.position);
          const preset = action === 'fit' || action === 'plane' || action === 'side' || action === 'north' || action === 'node' || action === 'craft' || action === 'station';
          useMapViewStore.setState({ selected: preset ? action : 'manual', action: null });
        }
        actions.length = 0;
        lastManeuverKey.current = maneuverKey;
      }
      const from = lastPose.current;
      const to = computeCameraPose(baseMode(wanted), allParams[wanted], ctxFor(wanted));
      if (refitManeuver && useSimStore.getState().preview) {
        transition.current = null;
      } else if (from) {
        // 过渡时长随缩放跨度增加：近景之间约 1.2 s，地面 ↔ 轨道约 3.5 s。
        const dFrom = Math.max(distance(from.position, focus), 1);
        const dTo = Math.max(distance(to.position, focus), 1);
        const geocentric = wanted === 'map' && !entering;
        const anchor = geocentric ? ZERO : focus;
        const durationMs = geocentric ? 320 : Math.min(3600, 1200 + 240 * Math.abs(Math.log(dTo / dFrom)));
        transition.current = {
          geocentric,
          offset: sub(from.position, anchor),
          targetOffset: sub(from.target, anchor),
          up: from.up,
          startMs: now,
          durationMs,
        };
      }
      mode.current = wanted;
    }

    if (mode.current === 'menu' && !dragging.current) allParams.menu.azimuth += MENU_SPIN_RATE * Math.min(delta, 0.1);

    if (wanted === 'map' && useMapViewStore.getState().selected === 'station' && frameState.snapshot?.target) {
      Object.assign(allParams.map, inertialAnglesFromDirection(frameState.snapshot.target.position));
    }
    let pose = computeCameraPose(baseMode(mode.current), allParams[mode.current], ctxFor(mode.current));
    const dock = frameState.snapshot?.docking;
    const station = frameState.snapshot?.target;
    if (dock && station && wanted === 'chase') {
      // 远处从船后看目标，最后数米转为侧视，露出两端接口。
      const { up, normal, forward } = stationAxes(station);
      const close = 1 / (1 + Math.max(0, dock.gap) / 18);
      const target = addScaled(focus, forward, 4 + Math.min(16, dock.gap * 0.45));
      const offset = addScaled(addScaled(addScaled(ZERO, forward, -24 + close * 20), normal, 3 + close * 12), up, 5);
      pose = { position: add(focus, offset), target, up };
    }
    const tr = transition.current;
    if (tr) {
      const s = easeInOut((now - tr.startMs) / tr.durationMs);
      if (s >= 1) {
        transition.current = null;
      } else {
        const anchor = tr.geocentric ? ZERO : focus;
        const from: CameraPose = { position: add(anchor, tr.offset), target: add(anchor, tr.targetOffset), up: tr.up };
        pose = blendPoses(from, pose, anchor, s);
      }
    }
    lastPose.current = pose;

    // 朝向：相机位于渲染空间原点，只需要"看向 target − position"的旋转。
    const { eye, target, up, m } = scratch.current;
    const view = sub(pose.target, pose.position);
    if (length(view) < 1e-6) return;
    eye.set(0, 0, 0);
    eciToRender(view, target);
    // "上"方向与视线几乎平行时（例如从正上方俯视），改用一个垂直方向以避免退化。
    const viewDir = normalize(view);
    let upHint = pose.up;
    if (Math.abs(dot(viewDir, upHint)) > 0.9995) upHint = enuBasisAt(pose.position).north;
    eciToRender(upHint, up);
    m.lookAt(eye, target, up);
    camera.position.set(0, 0, 0);
    camera.quaternion.setFromRotationMatrix(m);

    // 裁剪面：近景对象（火箭、发射台、地面补丁）使用常规深度缓冲；
    // 行星由解析着色器绘制，不参与深度，因此远裁剪面只需覆盖近景对象与飞行器标记。
    const cameraAltitude = length(pose.position) - EARTH.RADIUS;
    const cameraDistance = distance(pose.position, focus);
    const near = Math.min(1e5, Math.max(0.2, 0.05 * Math.min(cameraDistance, Math.max(cameraAltitude, 1))));
    const far = Math.max(2e5, cameraDistance * 20, near * 1e5);
    if (camera.fov !== FOV_DEG || camera.near !== near || camera.far !== far || camera.aspect !== aspect) {
      camera.fov = FOV_DEG;
      camera.near = near;
      camera.far = far;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
    // 主点偏移：近景视角上移，轨道/菜单视角居中；切换时平滑过渡。
    // 透视投影矩阵的 [1][2] 元素为 (top + bottom)/(top − bottom)，设为 −s 即把正前方投影到 NDC y = s。
    const mapOffset = stationView ? TRAINING_OFFSET_Y : MAP_PRINCIPAL_OFFSET_Y;
    const wantedOffset =
      dock || mode.current === 'menu' || mode.current === 'orbit' ? 0 : mode.current === 'map' ? mapOffset : FLIGHT_PRINCIPAL_OFFSET_Y;
    principalOffset.current += (wantedOffset - principalOffset.current) * Math.min(1, delta * 3);
    if (Math.abs(wantedOffset - principalOffset.current) < 1e-4) principalOffset.current = wantedOffset;
    if (camera.projectionMatrix.elements[9] !== -principalOffset.current) {
      camera.projectionMatrix.elements[9] = -principalOffset.current;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    }
    camera.updateMatrixWorld();

    frameState.cameraPosition = pose.position;
    frameState.cameraAltitude = cameraAltitude;
    frameState.cameraDistance = cameraDistance;
    frameState.pixelAngle = (2 * tanHalfFovY) / Math.max(1, gl.domElement.height);
    frameState.pixelRatio = gl.getPixelRatio();
    frameState.principalOffsetY = principalOffset.current;
    frameState.cameraNear = near;
    frameState.cameraFar = far;
    // 轨道地图渐显：进入地图模式且相机已经拉到高空后才开始（近地面时行星深度会与地面补丁冲突）
    frameState.earthHidden = wanted === 'map' && useMapViewStore.getState().earthHidden;
    const mapTarget = mode.current === 'map' && cameraAltitude > 150_000 ? 1 : 0;
    const mapStep = Math.min(1, delta * 2.5);
    frameState.mapVisibility += Math.sign(mapTarget - frameState.mapVisibility) * Math.min(mapStep, Math.abs(mapTarget - frameState.mapVisibility));
  }, FRAME_PRIORITY.CAMERA);

  return null;
}
