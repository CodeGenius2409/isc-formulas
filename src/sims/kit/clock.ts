// The clock a simulation runs on: physical time in seconds, played at 0.25×, 0.5× or 1×. It runs only
// while its scene is on screen and the tab is showing. Under reduced motion nothing plays on its own:
// time moves only when the student steps it or drags the time slider.
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { prefersReducedMotion } from '../../lib/motion';

export interface ClockState {
  t: number;
  playing: boolean;
  speed: number;
  /** The end of the motion in seconds, or null for motion that goes on (an oscillation). */
  end: number | null;
}

export class SimClock {
  state: ClockState;
  private listeners = new Set<() => void>();
  private raf = 0;
  private last = 0;
  private visible = true;
  private shown = typeof document === 'undefined' ? true : !document.hidden;
  /** How far one press of Step moves, in seconds. */
  stepSize: number;
  loop: boolean;

  constructor(end: number | null, stepSize: number, loop: boolean) {
    this.state = { t: 0, playing: false, speed: 1, end };
    this.stepSize = stepSize;
    this.loop = loop;
  }

  subscribe = (l: () => void): (() => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  get = (): ClockState => this.state;

  private set(patch: Partial<ClockState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
    this.schedule();
  }

  private schedule(): void {
    const run = this.state.playing && this.visible && this.shown;
    if (run && !this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.frame);
    } else if (!run && this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
  }

  private frame = (now: number): void => {
    this.raf = 0;
    // A long gap (a stall, a tab coming back) is not taken as elapsed time.
    const dt = Math.min(0.1, (now - this.last) / 1000) * this.state.speed;
    this.last = now;
    let t = this.state.t + dt;
    let playing = this.state.playing;
    const end = this.state.end;
    if (end != null && t >= end) {
      if (this.loop) t = t % end;
      else {
        t = end;
        playing = false;
      }
    }
    this.set({ t, playing });
  };

  play = (): void => {
    const { end, t } = this.state;
    // Play at the end starts again.
    this.set({ playing: true, t: end != null && t >= end - 1e-9 && !this.loop ? 0 : t });
  };
  pause = (): void => this.set({ playing: false });
  toggle = (): void => (this.state.playing ? this.pause() : this.play());
  restart = (): void => this.set({ t: 0, playing: !prefersReducedMotion() });
  seek = (t: number): void => this.set({ t: Math.max(0, this.state.end != null ? Math.min(this.state.end, t) : t) });
  step = (direction: 1 | -1 = 1): void => this.set({ playing: false, t: Math.max(0, this.state.end != null ? Math.min(this.state.end, this.state.t + direction * this.stepSize) : this.state.t + direction * this.stepSize) });
  setSpeed = (speed: number): void => this.set({ speed });
  setEnd = (end: number | null): void => {
    if (end === this.state.end) return;
    this.set({ end, t: end != null ? Math.min(this.state.t, end) : this.state.t });
  };
  setVisible = (visible: boolean): void => {
    this.visible = visible;
    this.schedule();
  };
  setShown = (shown: boolean): void => {
    this.shown = shown;
    this.schedule();
  };
  stop(): void {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }
}

export interface ClockOptions {
  /** When the motion ends, in seconds; null for motion that goes on. */
  end: number | null;
  /** Seconds per Step. */
  stepSize: number;
  /** Starts again from the beginning when it reaches the end. */
  loop?: boolean;
  /** Plays on arrival, unless reduced motion is on. */
  autoplay?: boolean;
}

/**
 * A clock for one simulation. `watch` goes on the scene: the clock stops while it is off screen.
 * `restartKey` starts the motion again from 0 when the set-up changes (a new mass, a new speed).
 */
export function useSimClock(options: ClockOptions, restartKey?: string): { clock: SimClock; watch: (el: Element | null) => void } {
  const ref = useRef<SimClock | null>(null);
  ref.current ??= new SimClock(options.end, options.stepSize, options.loop ?? false);
  const clock = ref.current;
  clock.stepSize = options.stepSize;
  clock.loop = options.loop ?? false;

  useEffect(() => {
    clock.setEnd(options.end);
  }, [clock, options.end]);

  // Autoplay once on arrival, and again when the set-up changes; never under reduced motion.
  const first = useRef(true);
  useEffect(() => {
    const auto = (options.autoplay ?? true) && !prefersReducedMotion();
    if (first.current) {
      first.current = false;
      if (auto) clock.play();
      return;
    }
    if (auto) clock.restart();
    else clock.seek(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  useEffect(() => {
    const onVisibility = () => clock.setShown(!document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      clock.stop();
    };
  }, [clock]);

  const observer = useRef<IntersectionObserver | null>(null);
  const watch = useCallback(
    (el: Element | null) => {
      observer.current?.disconnect();
      if (!el || typeof IntersectionObserver === 'undefined') return;
      observer.current = new IntersectionObserver((entries) => clock.setVisible(entries.some((e) => e.isIntersecting)));
      observer.current.observe(el);
    },
    [clock],
  );
  return { clock, watch };
}

/** The clock's state, re-rendering the component on every tick. Keep the component small. */
export function useClock(clock: SimClock): ClockState {
  return useSyncExternalStore(clock.subscribe, clock.get, clock.get);
}
