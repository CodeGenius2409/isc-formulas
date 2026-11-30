// The u–v experiment, as the practical paper sets it: the object pin at the 0.0 cm mark, the lens
// moved to fix u, and the image pin moved until there is no parallax between it and the image. Six
// readings go in the table; y = 100/v is plotted against x = 100/u, and f comes from the intercepts.
// Distances are positive here, as the practical records them.
import { Check, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, type KeyboardEvent, type PointerEvent as RPointerEvent } from 'react';
import { Plot, token, useThemeVersion } from '../../sims/lib/plot';
import { useToolState } from '../shared/state';
import { Describe, NumberBox } from '../shared/ui';
import { CopyWorking, WorkingLines, type Step } from '../shared/Working';
import { roundReading } from './physics';

interface Reading {
  u: number;
  v: number;
}

interface PState {
  /** The lens's true focal length, hidden until the result is checked. */
  f: number;
  lens: number;
  pin: number;
  readings: Reading[];
  checked: boolean;
}

const BENCH = 150;
const SUGGESTED = [70, 60, 50, 40, 30, 20];

const fresh = (): PState => {
  const f = 12 + Math.round(Math.random() * 8) / 2;
  return { f, lens: 70, pin: 92, readings: [], checked: false };
};

const two = (x: number) => x.toFixed(2);
const one = (x: number) => x.toFixed(1);

export function Practical() {
  const [s, setS] = useToolState<PState>('optics-uv', fresh, { read: () => null, write: () => ({}), valid: (v): v is PState => typeof v === 'object' && v !== null && 'readings' in v });
  const vTrue = s.lens > s.f ? (s.lens * s.f) / (s.lens - s.f) : Infinity;
  const imageAt = s.lens + vTrue;
  const offset = s.pin - imageAt;
  const parallax = !Number.isFinite(offset) ? 'none' : Math.abs(offset) < 0.25 ? 'none' : Math.abs(offset) < 1.5 ? 'slight' : 'large';

  const record = () => {
    if (s.readings.length >= 6) return;
    setS((p) => ({ ...p, readings: [...p.readings, { u: roundReading(p.lens), v: roundReading(p.pin - p.lens) }] }));
  };

  const fit = useMemo(() => {
    const pts = s.readings.map((r) => ({ x: 100 / r.u, y: 100 / r.v }));
    if (pts.length < 2) return null;
    const n = pts.length;
    const mx = pts.reduce((a, p) => a + p.x, 0) / n;
    const my = pts.reduce((a, p) => a + p.y, 0) / n;
    const sxx = pts.reduce((a, p) => a + (p.x - mx) ** 2, 0);
    if (sxx < 1e-12) return null;
    const b = pts.reduce((a, p) => a + (p.x - mx) * (p.y - my), 0) / sxx;
    const a = my - b * mx;
    const x0 = -a / b;
    const y0 = a;
    return { pts, a, b, x0, y0, fx: 100 / x0, fy: 100 / y0 };
  }, [s.readings]);

  const steps: Step[] = fit
    ? [
        { say: 'For a convex lens, with distances as measured,', tex: '\\frac{1}{u}+\\frac{1}{v}=\\frac{1}{f}\\Rightarrow \\frac{100}{u}+\\frac{100}{v}=\\frac{100}{f}' },
        { say: 'So y = 100/v against x = 100/u is a straight line meeting each axis at 100/f.' },
        { say: 'Best-fit line:', tex: `y=${two(fit.a)}${fit.b < 0 ? '-' : '+'}${two(Math.abs(fit.b))}x`, text: `y = ${two(fit.a)} − ${two(Math.abs(fit.b))}x` },
        { say: 'Intercepts:', tex: `x_0=${two(fit.x0)}\\text{ cm}^{-1},\\quad y_0=${two(fit.y0)}\\text{ cm}^{-1}` },
        { tex: `f=\\frac{100}{x_0}=${one(fit.fx)}\\text{ cm},\\quad f=\\frac{100}{y_0}=${one(fit.fy)}\\text{ cm}` },
        { say: 'Mean:', tex: `f=\\frac{${one(fit.fx)}+${one(fit.fy)}}{2}=${one((fit.fx + fit.fy) / 2)}\\text{ cm}`, text: `f = ${one((fit.fx + fit.fy) / 2)} cm`, result: true },
      ]
    : [];
  const mean = fit ? (fit.fx + fit.fy) / 2 : null;

  return (
    <div className="practical">
      <p className="tool-note practical-intro">
        Object pin O is at the 0.0 cm mark. Move the lens to set u, look at the inverted image of O through the lens, and move the image pin I until there is no parallax between the tip of I and the tip of the image: when you move your eye sideways, they stay together. Then record the reading. The papers use u = 70.0, 60.0, 50.0, 40.0, 30.0 and 20.0 cm.
      </p>
      <div className="tool-split optics-split">
        <div className="optics-stage">
          <UVBench lens={s.lens} pin={s.pin} imageAt={imageAt} offset={offset} onLens={(lens) => setS((p) => ({ ...p, lens }))} onPin={(pin) => setS((p) => ({ ...p, pin }))} />
          <Describe>
            u = {one(s.lens)} cm. Parallax: {parallax === 'none' ? 'none; the tips move together, so record this reading.' : parallax === 'slight' ? 'slight; move the image pin a little.' : `large; move the image pin ${offset > 0 ? 'towards' : 'away from'} the lens.`}
          </Describe>
        </div>
        <div className="optics-panel">
          <div className="optics-numbers">
            <NumberBox label="Lens at (u)" value={s.lens} min={11} max={100} step={1} bigStep={10} places={1} unit="cm" onChange={(lens) => setS((p) => ({ ...p, lens }))} />
            <NumberBox label="Image pin at" value={s.pin} min={s.lens + 1} max={BENCH} step={0.5} bigStep={5} places={1} unit="cm" onChange={(pin) => setS((p) => ({ ...p, pin }))} />
          </div>
          <div className="flex flex-wrap gap-1 mt-1">
            {SUGGESTED.map((u) => (
              <button key={u} type="button" className="btn btn-line" aria-pressed={Math.abs(s.lens - u) < 0.05} onClick={() => setS((p) => ({ ...p, lens: u }))}>
                u = {u}
              </button>
            ))}
          </div>
          <div className="tool-actions">
            <button type="button" className="btn btn-solid" onClick={record} disabled={s.readings.length >= 6}>
              <Plus size={16} aria-hidden /> Record this reading
            </button>
            <button type="button" className="btn btn-quiet" onClick={() => setS(fresh())}>
              <RefreshCw size={16} aria-hidden /> A new lens
            </button>
          </div>
          {parallax !== 'none' && s.readings.length < 6 && <p className="tool-note">Remove the parallax before recording; a reading taken now will be off.</p>}
        </div>
      </div>

      <section className="tool-section" aria-labelledby="uv-table">
        <h3 id="uv-table">Observation table</h3>
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Table of readings">
          <table className="isc-table">
            <thead>
              <tr>
                <th scope="col">S. No.</th>
                <th scope="col" className="num">
                  u (cm)
                </th>
                <th scope="col" className="num">
                  v (cm)
                </th>
                <th scope="col" className="num">
                  x = 100/u (cm⁻¹)
                </th>
                <th scope="col" className="num">
                  y = 100/v (cm⁻¹)
                </th>
                <th scope="col">
                  <span className="sr-only">Remove</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {s.readings.length === 0 && (
                <tr>
                  <td colSpan={6} className="tool-note">
                    No readings yet. Set u, remove the parallax, then press Record this reading.
                  </td>
                </tr>
              )}
              {s.readings.map((r, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td className="num">{one(r.u)}</td>
                  <td className="num">{one(r.v)}</td>
                  <td className="num">{two(100 / r.u)}</td>
                  <td className="num">{two(100 / r.v)}</td>
                  <td>
                    <button type="button" className="btn btn-quiet" aria-label={`Remove reading ${i + 1}`} onClick={() => setS((p) => ({ ...p, readings: p.readings.filter((_, j) => j !== i) }))}>
                      <Trash2 size={15} aria-hidden />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="tool-note mt-1">Readings to one decimal place, as the least count of the bench is 0.1 cm; x and y to two decimal places, as the paper asks.</p>
      </section>

      {fit && (
        <section className="tool-section" aria-labelledby="uv-graph">
          <h3 id="uv-graph">Graph of y against x</h3>
          <div className="practical-graph">
            <Plot
              height={300}
              label={`Graph of y = 100/v against x = 100/u: ${fit.pts.length} points and a best-fit line meeting the axes at x = ${two(fit.x0)} and y = ${two(fit.y0)}.`}
              model={{
                x: [0, Math.max(fit.x0, ...fit.pts.map((p) => p.x)) * 1.12],
                y: [0, Math.max(fit.y0, ...fit.pts.map((p) => p.y)) * 1.12],
                series: [{ fn: (x) => fit.a + fit.b * x, color: 'pencil-1', width: 2 }],
                markers: [...fit.pts.map((p) => ({ x: p.x, y: p.y, color: 'ink' })), { x: fit.x0, y: 0, color: 'accent', label: `x₀ = ${two(fit.x0)}` }, { x: 0, y: fit.y0, color: 'accent', label: `y₀ = ${two(fit.y0)}` }],
                xLabel: 'x = 100/u (cm⁻¹)',
                yLabel: 'y = 100/v (cm⁻¹)',
              }}
            />
          </div>
          <WorkingLines steps={steps} />
          <div className="tool-actions">
            <CopyWorking title="Focal length of a convex lens by the u–v method" steps={steps} />
            <button type="button" className="btn btn-line" onClick={() => setS((p) => ({ ...p, checked: true }))} disabled={s.readings.length < 5}>
              Check my result
            </button>
          </div>
          {s.readings.length < 5 && <p className="tool-note">Take at least five readings before checking, as the practical does six.</p>}
          {s.checked && mean !== null && <Verdict mean={mean} f={s.f} />}
        </section>
      )}
    </div>
  );
}

function Verdict({ mean, f }: { mean: number; f: number }) {
  const err = (Math.abs(mean - f) / f) * 100;
  const good = err <= 3;
  return (
    <p className={good ? 'tool-good mt-2' : 'tool-error mt-2'} role="status">
      {good ? <Check size={16} aria-hidden /> : <X size={16} aria-hidden />}
      The lens’s focal length is {f.toFixed(1)} cm. Yours is {mean.toFixed(1)} cm, {err.toFixed(1)}% off. {good ? 'Within 3%, which is good practical work.' : 'More than 3% off: check for readings taken with parallax left, and draw the line through the middle of the points.'}
    </p>
  );
}

/** The practical's bench: pins and the lens, the image, and a view through the lens showing parallax. */
function UVBench({ lens, pin, imageAt, offset, onLens, onPin }: { lens: number; pin: number; imageAt: number; offset: number; onLens: (x: number) => void; onPin: (x: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const theme = useThemeVersion();
  const lensRef = useRef<HTMLButtonElement>(null);
  const pinRef = useRef<HTMLButtonElement>(null);
  const live = useRef({ lens, pin });
  live.current = { lens, pin };

  const geometry = useCallback(() => {
    const c = canvas.current!;
    const w = c.clientWidth;
    const h = c.clientHeight;
    const X = (cm: number) => 14 + (cm / BENCH) * (w - 28);
    return { w, h, X, axis: h * 0.55 };
  }, []);

  const draw = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    const { w, h, X, axis } = geometry();
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    const ctx = c.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const ink = token('ink');
    const ink3 = token('ink-3');
    const accent = token('accent');
    const font = getComputedStyle(document.documentElement).getPropertyValue('--font-body') || 'sans-serif';
    ctx.clearRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // The bench scale.
    ctx.strokeStyle = token('rule-2');
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(X(0), h - 18);
    ctx.lineTo(X(BENCH), h - 18);
    for (let cm = 0; cm <= BENCH; cm += 5) {
      ctx.moveTo(X(cm), h - 18);
      ctx.lineTo(X(cm), h - 18 - (cm % 10 === 0 ? 8 : 4));
    }
    ctx.stroke();
    ctx.fillStyle = ink3;
    ctx.font = `10px ${font}`;
    for (let cm = 0; cm <= BENCH; cm += w > 520 ? 10 : 30) ctx.fillText(String(cm), X(cm), h - 8);
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(X(0), axis);
    ctx.lineTo(X(BENCH), axis);
    ctx.stroke();
    ctx.setLineDash([]);
    const pinGlyph = (x: number, label: string, color: string, tipUp = true) => {
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(X(x), axis + 40);
      ctx.lineTo(X(x), tipUp ? axis - 2 : axis + 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(X(x), axis + 40, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillText(label, X(x), axis + 54);
    };
    pinGlyph(0.4, 'O', ink);
    // The lens.
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(X(lens), axis - 50);
    ctx.lineTo(X(lens), axis + 50);
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.fillText('L', X(lens), axis - 60);
    // The image, inverted, which the eye sees through the lens: drawn faint, as it is in the air.
    if (Number.isFinite(imageAt) && imageAt < BENCH + 40) {
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.55;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(X(Math.min(imageAt, BENCH)), axis);
      ctx.lineTo(X(Math.min(imageAt, BENCH)), axis + 24);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
    pinGlyph(pin, 'I', ink);
    // Looking through the lens: the pin's tip and the image's tip, apart by the parallax.
    const bx = w - 128;
    const by = 12;
    ctx.strokeStyle = token('rule-2');
    ctx.fillStyle = token('paper');
    ctx.fillRect(bx, by, 114, 76);
    ctx.strokeRect(bx, by, 114, 76);
    ctx.fillStyle = ink3;
    ctx.font = `11px ${font}`;
    ctx.fillText('Through the lens', bx + 57, by + 10);
    const sep = Number.isFinite(offset) ? Math.max(-40, Math.min(40, offset * 6)) : 40;
    const blur = Number.isFinite(offset) ? Math.min(6, Math.abs(offset) * 1.4) : 6;
    // The image tip, softened the further it is from the pin.
    ctx.strokeStyle = accent;
    for (let k = -2; k <= 2; k++) {
      ctx.globalAlpha = blur > 0.3 ? 0.22 : k === 0 ? 1 : 0;
      ctx.beginPath();
      ctx.moveTo(bx + 57 + sep / 2 + k * blur * 0.5, by + 70);
      ctx.lineTo(bx + 57 + sep / 2 + k * blur * 0.5, by + 40);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx + 57 - sep / 2, by + 20);
    ctx.lineTo(bx + 57 - sep / 2, by + 40);
    ctx.stroke();
    // Handles follow their pins.
    if (lensRef.current) lensRef.current.style.transform = `translate(${X(lens) - 22}px, ${axis - 22}px)`;
    if (pinRef.current) pinRef.current.style.transform = `translate(${X(pin) - 22}px, ${axis + 18}px)`;
  }, [lens, pin, imageAt, offset, geometry]);

  useLayoutEffect(() => {
    draw();
  }, [draw, theme]);
  useEffect(() => {
    const c = canvas.current;
    if (!c) return undefined;
    const ro = new ResizeObserver(() => draw());
    ro.observe(c);
    return () => ro.disconnect();
  }, [draw]);

  const dragging = useRef<'lens' | 'pin' | null>(null);
  const toCm = (clientX: number) => {
    const c = canvas.current!;
    const r = c.getBoundingClientRect();
    return ((clientX - r.left - 14) / (c.clientWidth - 28)) * BENCH;
  };
  const handle = (which: 'lens' | 'pin') => ({
    onPointerDown: (e: RPointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      dragging.current = which;
    },
    onPointerMove: (e: RPointerEvent<HTMLButtonElement>) => {
      if (dragging.current !== which) return;
      const x = Math.round(toCm(e.clientX) * 10) / 10;
      if (which === 'lens') onLens(Math.max(11, Math.min(100, x)));
      else onPin(Math.max(live.current.lens + 1, Math.min(BENCH, x)));
    },
    onPointerUp: () => (dragging.current = null),
    onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => {
      const dir = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
      if (!dir) return;
      e.preventDefault();
      const step = which === 'lens' ? (e.shiftKey ? 5 : 1) : e.shiftKey ? 1 : 0.1;
      if (which === 'lens') onLens(Math.max(11, Math.min(100, Math.round((lens + dir * step) * 10) / 10)));
      else onPin(Math.max(lens + 1, Math.min(BENCH, Math.round((pin + dir * step) * 10) / 10)));
    },
  });

  return (
    <div className="bench">
      <canvas ref={canvas} className="bench-canvas practical-canvas" role="img" aria-label={`u–v bench: object pin at 0.0 cm, lens at ${lens.toFixed(1)} cm, image pin at ${pin.toFixed(1)} cm.`} />
      <button ref={lensRef} type="button" role="slider" className="bench-handle" aria-label="Lens" aria-valuemin={11} aria-valuemax={100} aria-valuenow={lens} aria-valuetext={`Lens at ${lens.toFixed(1)} cm, so u = ${lens.toFixed(1)} cm`} {...handle('lens')} />
      <button ref={pinRef} type="button" role="slider" className="bench-handle" aria-label="Image pin" aria-valuemin={lens + 1} aria-valuemax={BENCH} aria-valuenow={pin} aria-valuetext={`Image pin at ${pin.toFixed(1)} cm, so v = ${(pin - lens).toFixed(1)} cm`} {...handle('pin')} />
    </div>
  );
}
