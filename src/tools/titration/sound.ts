// Optional bench sounds, off unless the student turns them on: a drip as a drop lands and a soft swish
// for a swirl. Made with Web Audio, so there is nothing to download, and quiet by design.
let ctx: AudioContext | null = null;
const KEY = 'isc:titration-sound';

export function soundWanted(): boolean {
  try {
    return localStorage.getItem(KEY) === 'on';
  } catch {
    return false;
  }
}

export function rememberSound(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    /* not remembered in private mode */
  }
}

function audio(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** A single drip: a short falling tone. */
export function drip(): void {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(1150, t);
  osc.frequency.exponentialRampToValueAtTime(420, t + 0.07);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.06, t + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
  osc.connect(gain).connect(a.destination);
  osc.start(t);
  osc.stop(t + 0.1);
}

/** A swirl: filtered noise rising and falling. */
export function swish(): void {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  const len = Math.floor(a.sampleRate * 0.6);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.5;
  const src = a.createBufferSource();
  src.buffer = buf;
  const band = a.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.setValueAtTime(500, t);
  band.frequency.linearRampToValueAtTime(900, t + 0.3);
  band.frequency.linearRampToValueAtTime(450, t + 0.6);
  band.Q.value = 1.2;
  const gain = a.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(0.035, t + 0.2);
  gain.gain.linearRampToValueAtTime(0.0001, t + 0.6);
  src.connect(band).connect(gain).connect(a.destination);
  src.start(t);
}
