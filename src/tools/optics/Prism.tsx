// Refraction through a prism: the ray drawn through it, the angle of deviation, and the i–δ graph
// with its minimum, where n = sin((A + δm)/2) / sin(A/2).
import { useLayoutEffect, useMemo, useRef } from 'react';
import { Plot, token, useThemeVersion } from '../../sims/lib/plot';
import { Slider } from '../../sims/lib/ui';
import { useToolState } from '../shared/state';
import { Describe } from '../shared/ui';
import { CopyWorking, WorkingLines } from '../shared/Working';
import { prism, prismSteps } from './physics';

interface S {
  A: number;
  n: number;
  i: number;
}

const rad = (d: number) => (d * Math.PI) / 180;

export function PrismPanel() {
  const [s, setS] = useToolState<S>('optics-prism', () => ({ A: 60, n: 1.5, i: 45 }), { read: () => null, write: () => ({}), valid: (v): v is S => typeof v === 'object' && v !== null && 'A' in v });
  const p = prism(s.A, s.n, s.i);
  const steps = useMemo(() => prismSteps(s.A, s.n, s.i), [s.A, s.n, s.i]);
  const curve = useMemo(() => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 90; i += 0.5) {
      const r = prism(s.A, s.n, i);
      if (r.delta !== null) pts.push([i, r.delta]);
    }
    return pts;
  }, [s.A, s.n]);
  const yMax = Math.max(10, ...curve.map((c) => c[1])) * 1.1;
  const summary = p.delta === null ? `At i = ${s.i}°, the ray is totally internally reflected at the second face.` : `At i = ${s.i}°, the ray deviates by δ = ${p.delta.toFixed(1)}°. The least deviation is ${p.dMin.toFixed(1)}°, at i = ${p.iMin.toFixed(1)}°.`;
  return (
    <div className="tool-split optics-split">
      <div className="optics-stage">
        <PrismDrawing A={s.A} n={s.n} i={s.i} label={`A prism of angle ${s.A}° and refractive index ${s.n}. ${summary}`} />
        <Describe>{summary}</Describe>
        {curve.length > 1 && (
          <Plot
            height={220}
            label={`Graph of deviation against angle of incidence: a curve with its lowest point, δm = ${p.dMin.toFixed(1)}°, at i = ${p.iMin.toFixed(1)}°.`}
            model={{
              x: [0, 90],
              y: [0, yMax],
              series: [{ points: curve, color: 'pencil-1', width: 2 }],
              markers: [{ x: p.iMin, y: p.dMin, color: 'accent', label: `δm = ${p.dMin.toFixed(1)}°` }, ...(p.delta !== null ? [{ x: s.i, y: p.delta, color: 'ink' }] : [])],
              xLabel: 'i (degrees)',
              yLabel: 'δ (degrees)',
            }}
          />
        )}
      </div>
      <div className="optics-panel">
        <Slider box={false} label="Angle of the prism, A" value={s.A} min={30} max={75} unit="°" onChange={(A) => setS((x) => ({ ...x, A }))} />
        <Slider box={false} label="Refractive index, n" value={s.n} min={1.3} max={1.8} step={0.01} onChange={(n) => setS((x) => ({ ...x, n }))} />
        <Slider box={false} label="Angle of incidence, i" value={s.i} min={0} max={89} step={0.5} unit="°" onChange={(i) => setS((x) => ({ ...x, i }))} />
        <button type="button" className="btn btn-line mt-1" onClick={() => setS((x) => ({ ...x, i: Math.round(prism(x.A, x.n, 0).iMin * 10) / 10 }))}>
          Go to minimum deviation
        </button>
        <section className="tool-section" aria-label="Working">
          <WorkingLines steps={steps} />
          <div className="tool-actions">
            <CopyWorking title={`Prism, A = ${s.A}°, n = ${s.n}, i = ${s.i}°`} steps={steps} />
          </div>
        </section>
      </div>
    </div>
  );
}

function PrismDrawing({ A, n, i, label }: { A: number; n: number; i: number; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const theme = useThemeVersion();
  useLayoutEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const w = c.clientWidth;
    const h = c.clientHeight;
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    const ctx = c.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const ink = token('ink');
    const accent = token('accent');
    const pencil = token('pencil-1');
    const ink3 = token('ink-3');
    // The prism: apex at the top, base horizontal, symmetric.
    const side = Math.min(w * 0.55, h * 0.95);
    const half = rad(A / 2);
    const apex: [number, number] = [w / 2, h * 0.06];
    const L: [number, number] = [apex[0] - side * Math.sin(half), apex[1] + side * Math.cos(half)];
    const R: [number, number] = [apex[0] + side * Math.sin(half), apex[1] + side * Math.cos(half)];
    ctx.fillStyle = token('paper-3');
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.moveTo(...apex);
    ctx.lineTo(...L);
    ctx.lineTo(...R);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.font = `12px ${getComputedStyle(document.documentElement).getPropertyValue('--font-body') || 'sans-serif'}`;
    ctx.textAlign = 'center';
    ctx.fillText(`A = ${A}°`, apex[0], apex[1] + 26);
    // Directions as angles, clockwise from the +x axis, since the canvas's y axis points down.
    // With h = A/2: the left face's inward normal is at +h, the right face's outward normal at −h.
    // The incident ray travels at h − i, the ray inside at h − r₁, and the emergent one at −h + e,
    // so it turns through (−h + e) − (h − i) = i + e − A = δ, towards the base.
    const hA = half;
    const p = prism(A, n, i);
    const dir = (deg: number): [number, number] => [Math.cos(deg), Math.sin(deg)];
    const P: [number, number] = [apex[0] + (L[0] - apex[0]) * 0.5, apex[1] + (L[1] - apex[1]) * 0.5];
    const inc = dir(hA - rad(i));
    const inside = dir(hA - rad(p.r1));
    const len = w * 0.32;
    const dashNormal = (Q: [number, number], ang: number) => {
      const d = dir(ang);
      ctx.strokeStyle = ink3;
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Q[0] - d[0] * 36, Q[1] - d[1] * 36);
      ctx.lineTo(Q[0] + d[0] * 36, Q[1] + d[1] * 36);
      ctx.stroke();
      ctx.setLineDash([]);
    };
    dashNormal(P, hA);
    // Where the ray inside meets the right face: P + t·inside on the line apex + s·(R − apex).
    const e1: [number, number] = [R[0] - apex[0], R[1] - apex[1]];
    const den = inside[0] * e1[1] - inside[1] * e1[0];
    const t = ((apex[0] - P[0]) * e1[1] - (apex[1] - P[1]) * e1[0]) / den;
    const Qp: [number, number] = [P[0] + inside[0] * t, P[1] + inside[1] * t];
    ctx.strokeStyle = pencil;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(P[0] - inc[0] * len, P[1] - inc[1] * len);
    ctx.lineTo(...P);
    ctx.lineTo(...Qp);
    ctx.stroke();
    dashNormal(Qp, -hA);
    ctx.font = `12px ${getComputedStyle(document.documentElement).getPropertyValue('--font-body') || 'sans-serif'}`;
    if (p.e !== null) {
      const out = dir(-hA + rad(p.e));
      ctx.strokeStyle = pencil;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(...Qp);
      ctx.lineTo(Qp[0] + out[0] * len, Qp[1] + out[1] * len);
      ctx.stroke();
      // The incident ray carried straight on, dashed, so the deviation can be seen between the two.
      ctx.strokeStyle = accent;
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(...P);
      ctx.lineTo(P[0] + inc[0] * len * 1.6, P[1] + inc[1] * len * 1.6);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = accent;
      ctx.textAlign = 'left';
      ctx.fillText(`δ = ${p.delta!.toFixed(1)}°`, Qp[0] + out[0] * len * 0.55 + 8, Qp[1] + out[1] * len * 0.55 - 14);
    } else {
      ctx.fillStyle = accent;
      ctx.textAlign = 'left';
      ctx.fillText('Totally internally reflected', Qp[0] + 8, Qp[1] - 10);
    }
    ctx.fillStyle = ink3;
    ctx.textAlign = 'right';
    ctx.fillText(`i = ${i}°`, P[0] - 10, P[1] + 18);
  }, [A, n, i, theme]);
  return <canvas ref={canvas} className="prism-canvas" role="img" aria-label={label} />;
}
