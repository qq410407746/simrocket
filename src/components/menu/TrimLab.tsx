import { useState } from 'react';
import { findVehicle } from '@/data/vehicles';
import { capHalfAngle, newtonianCapLiftToDrag, trimAngleOfAttack } from '@/game/physics/aerodynamics/trim';
import { DEG2RAD, RAD2DEG } from '@/game/physics/constants';
import { useI18n } from '@/i18n';

export function TrimLab() {
  const { t } = useI18n();
  const capsule = findVehicle('soyuz-ms-25')?.payload;
  const nominal = capsule?.kind === 'capsule' ? capsule.centerOfMass.lateralOffset * 1000 : 0;
  const [offset, setOffset] = useState(nominal);
  const [bank, setBank] = useState(0);
  if (capsule?.kind !== 'capsule') return null;
  const noseRadius = capsule.heatShield.noseRadius;
  const baseRadius = capsule.geometry.diameter / 2;
  const alpha = trimAngleOfAttack({ noseRadius, baseRadius, centerOfMassHeight: capsule.centerOfMass.height, centerOfMassOffset: offset / 1000 });
  const ratio = newtonianCapLiftToDrag(alpha, capHalfAngle(noseRadius, baseRadius));
  const up = ratio === 0 ? 0 : ratio * Math.cos(bank * DEG2RAD);
  const side = ratio * Math.sin(bank * DEG2RAD);
  const x = 90 + 150 * side, y = 90 - 150 * up;
  return <div className="rounded-lg border border-line bg-void/70 p-3" data-testid="trim-lab">
    <div className="flex justify-between text-data">
      <strong>{t('联盟号 MS-25 · 升力实验','Soyuz MS-25 · Lift lab')}</strong>
      <button type="button" className="underline" onClick={() => { setOffset(nominal); setBank(0); }}>{t('恢复构型','Reset')}</button>
    </div>
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 180 180" className="w-2/5 max-w-48" aria-hidden="true">
        <circle cx="90" cy="90" r="68" fill="#0c1928" stroke="#26405b" />
        <path d="M22 90H158M90 22V158" stroke="#496782" strokeDasharray="3 4"/>
        <text x="90" y="15" textAnchor="middle" fill="#80d5ff">{t('向上','Up')}</text>
        <text x="90" y="174" textAnchor="middle" fill="#80d5ff">{t('向下','Down')}</text>
        <path d={`M90 90V${y}H${x}`} fill="none" stroke="#ffbd60" strokeWidth="2" strokeDasharray="4 3" />
        {ratio > 0 && <g transform={`rotate(${bank} 90 90)`}>
          <path d={`M90 90v${-150 * ratio}`} stroke="#61f0cc" strokeWidth="3"/>
          <path d={`M90 ${90 - 150 * ratio}l-5 9h10z`} fill="#61f0cc" />
        </g>}
        <circle cx="90" cy="90" r="4" fill="white" />
      </svg>
      <div className="min-w-0 grow space-y-3">
        <label className="block">{t('质心偏移','Offset')} · {offset} mm
          <input type="range" min="0" max={nominal} step="1" value={offset} data-testid="trim-offset"
            onChange={e => setOffset(e.target.valueAsNumber)} className="block w-full accent-cyan-400"/>
        </label>
        <label className="block">{t('倾侧角','Bank')} · {bank}°
          <input type="range" min="-180" max="180" value={bank} data-testid="trim-bank"
            onChange={e => setBank(e.target.valueAsNumber)} className="block w-full accent-cyan-400"/>
        </label>
        <div className="readout text-ink">{t('配平迎角','Trim angle')} {(alpha * RAD2DEG).toFixed(1)}° · L/D {ratio.toFixed(3)}</div>
        <div className="readout text-[#61f0cc]" data-testid="trim-up">{t('向上升力 / 阻力','Upward lift / drag')} {up.toFixed(3)}</div>
      </div>
    </div>
    <p>{t('沿飞行方向看，绿箭头表示升力与阻力之比。先让偏移归零，再恢复并转动倾侧角。实验不改变飞船参数。','Look along the flight path. The green vector shows lift relative to drag. Try zero offset, then reset and vary bank. This lab does not change the vehicle.')}</p>
  </div>;
}
