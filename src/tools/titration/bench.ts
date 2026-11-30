// One run at the burette, as plain functions with no React and no drawing: titrant going in (one
// shared path for a single drop, a slow drip and a fast run), swirling, the colour in the flask and
// what it looks like in words, judging a claimed end point, what each button needs before it can be
// used, and the step-by-step guidance. The page and its tests both drive the bench through these.
import { flaskBaseColour, type Prep, type Scenario } from './model';

/** The tap: shut, slightly open (drop by drop) or fully open (a thin stream). */
export type Tap = 'closed' | 'drop' | 'fast';

/** One drop from a burette jet, in ml. Readings are to 0.05 ml, a drop's worth. */
export const DROP_ML = 0.05;
/** Drop by drop: one drop each this many seconds. */
export const DRIP_SECONDS = 0.45;
/** Fully open: ml per second. */
export const FAST_ML_PER_S = 0.8;

/** Where the flask is, against the true end point of this run. */
export type EndState = 'before' | 'end' | 'over';

/**
 * Half a drop either side counts as the end point itself: the first drop that leaves a permanent
 * colour is the end point, and a second drop past it is already an overshoot you can see.
 */
export function endState(added: number, endpoint: number): EndState {
  const excess = added - endpoint;
  if (excess < -DROP_ML / 2) return 'before';
  if (excess < 2 * DROP_ML) return 'end';
  return 'over';
}

export interface Live {
  /** ml run out of the burette in this run. */
  added: number;
  /** 0 to 1: the temporary colour where titrant has landed and not yet mixed in. */
  cloud: number;
}

export interface Env {
  sc: Scenario;
  prep: Prep;
  endpoint: number;
  /** ml left in the burette before this run's additions. */
  room: number;
}

/**
 * Titrant into the flask. Every way of adding goes through here, so one drop does exactly what a drip
 * of the same size does. Returns how much really went in (the burette can run dry).
 */
export function addTitrant(live: Live, ml: number, env: Env): { live: Live; added: number; empty: boolean } {
  const left = Math.max(0, env.room - live.added);
  const v = Math.max(0, Math.min(ml, left));
  // Near the end point a drop leaves a stronger cloud: there is less left in the flask to take it up.
  const remaining = env.endpoint - live.added;
  const strength = remaining > 1.5 ? 6 : remaining > 0.5 ? 10 : 16;
  const cloud = Math.min(1, live.cloud + v * strength);
  return { live: { added: round4(live.added + v), cloud }, added: v, empty: left - v <= 1e-9 };
}

/**
 * The cloud fading for dt seconds. It fades only while the flask is swirled: left still, the colour
 * stays where it landed. Swirled, it goes quickly far from the end point and lingers near it. In cold
 * oxalic acid the permanganate reacts so slowly at first that it hardly fades at all.
 */
export function settle(live: Live, dt: number, env: Pick<Env, 'sc' | 'prep' | 'endpoint'>, swirling: boolean): Live {
  if (!swirling || live.cloud <= 0) return live;
  const remaining = env.endpoint - live.added;
  const near = Math.max(0.15, Math.min(1, remaining / 2));
  let rate = 2.6 * near;
  if (env.sc.warm && !env.prep.warmed) rate *= 0.05;
  const cloud = live.cloud * Math.exp(-rate * dt);
  return { ...live, cloud: cloud < 0.01 ? 0 : cloud };
}

export interface Look {
  /** The whole solution's colour. */
  fill: string;
  /** The colour of the cloud where the drops land. */
  cloudFill: string;
  /** How strong the cloud looks, 0 to 1 (none once the end point is passed). */
  cloud: number;
  /** What a student would write: matches what is drawn. */
  words: string;
  state: EndState;
  /** The end-point colour is there and stays. */
  permanent: boolean;
}

/** What the flask looks like now. Before an indicator is added, an acid–base flask is just colourless. */
export function flaskLook(sc: Scenario, prep: Prep, live: Live, endpoint: number, indicatorIn = true): Look {
  const state = endState(live.added, endpoint);
  if (!indicatorIn && sc.indicator !== 'self') return { fill: 'rgb(226 236 240)', cloudFill: 'rgb(226 236 240)', cloud: 0, words: 'colourless', state, permanent: false };
  const c = flaskBaseColour(sc, prep, live.added - endpoint);
  const cloud = state === 'before' ? live.cloud : 0;
  const visibleCloud = cloud > 0.15;
  let words = c.words;
  if (visibleCloud) words = `${c.words}, with ${c.cloudWords} where the drops land${cloud > 0.6 ? ' that has not mixed in' : ', fading as it mixes'}`;
  return { fill: c.fill, cloudFill: c.cloudFill, cloud, words, state, permanent: state !== 'before' };
}

export type Claim = { ok: true; end: 'early' | 'good' | 'over'; message: string } | { ok: false; message: string };

/**
 * The student presses "End point reached". In practice the bench says whether it really is; in the
 * exam the claim is accepted as it stands, and the titre shows it when marked.
 */
export function claimEndpoint(sc: Scenario, prep: Prep, live: Live, endpoint: number, exam: boolean): Claim {
  const state = endState(live.added, endpoint);
  if (exam) return { ok: true, end: state === 'over' ? 'over' : state === 'before' ? 'early' : 'good', message: '' };
  if (state === 'before') {
    if (sc.warm && !prep.warmed && live.cloud > 0.15)
      return {
        ok: false,
        message: 'Not yet: swirl and the pink slowly goes. Cold, permanganate reacts with oxalic acid very slowly at first, so the pink lingers and looks like an end point. Warm the flask to 60–70 °C before titrating.',
      };
    const what = sc.indicator === 'self' ? 'the colour still disappears on swirling' : prep.indicator === 'phenolphthalein' ? 'the flask is still pink once swirled' : 'the flask is still yellow once swirled';
    return { ok: false, message: `Not yet: ${what}. Add more, drop by drop, swirling after each.` };
  }
  if (state === 'over') {
    const seen = sc.indicator === 'self' || prep.indicator === 'methyl-orange' ? `the colour is darker than the end-point ${sc.indicator === 'self' ? 'pale pink' : 'orange-red'}` : 'the pink had already gone a few drops before';
    return { ok: true, end: 'over', message: `Overshot: ${seen}, so this titre is too large. Read and record it as an overshot run, then repeat the titration.` };
  }
  return { ok: true, end: 'good', message: `End point: ${sc.endColour}. Now read the final reading (B) and write it in the table, with B − A.` };
}

/** What a run in progress has done, as the page stores it. */
export interface RunFlags {
  phase: 'empty' | 'filled' | 'done';
  /** The filling funnel is still in the top of the burette. */
  funnel?: boolean;
  a: string;
  b: string;
  d: string;
  added: number;
  flaskIn: boolean;
  reagentIn: boolean;
  warmed: boolean;
}

const reading = (s: string) => /^\s*\d{1,2}([.,]\d{1,2})?\s*$/.test(s) && Number(s.replace(',', '.')) <= 50;

/**
 * Why each control can't be used yet, or null when it can. Shown beside a disabled button, so nothing
 * is ever silently ignored.
 */
export function blocks(sc: Scenario, run: RunFlags, handedIn: boolean) {
  const over = handedIn ? 'Handed in: start a new experiment to titrate again.' : null;
  const filled = run.phase !== 'empty';
  const readA = filled && !run.funnel && reading(run.a);
  const fill = over ?? (filled ? 'The burette is already filled.' : null);
  const funnel = over ?? (!filled ? 'Fill the burette first.' : !run.funnel ? 'The funnel is already off.' : null);
  const initial = over ?? (!filled ? 'Fill the burette first.' : run.funnel ? 'Remove the funnel first: drops from it would change the reading.' : null);
  const pipette = over ?? (run.flaskIn ? 'The flask already holds the pipetted solution.' : !filled ? 'Fill the burette first.' : run.funnel ? 'Remove the funnel first.' : null);
  const reagent = over ?? (run.reagentIn ? 'Already added.' : !run.flaskIn ? 'Pipette the solution into the flask first.' : null);
  const warm = over ?? (run.warmed ? 'Already warmed.' : !run.reagentIn ? `Add the ${sc.indicator === 'self' ? 'dilute sulphuric acid' : 'indicator'} first.` : run.added > 0 ? 'Warm before titrating, not during.' : null);
  const titrate =
    over ??
    (run.phase === 'done'
      ? 'This run has reached its end point. Read B, then record the run.'
      : !filled
        ? 'Fill the burette first.'
        : run.funnel
          ? 'Remove the funnel first.'
          : !readA
            ? 'Write the initial reading (A) in the table first.'
            : !run.flaskIn
              ? 'Pipette the solution into the flask first.'
              : !run.reagentIn
                ? `Add the ${sc.indicator === 'self' ? 'dilute sulphuric acid' : 'indicator'} first.`
                : null);
  const endpoint = titrate ?? (run.added <= 0 ? 'Nothing has been added from the burette yet.' : null);
  const record = over ?? (run.phase !== 'done' ? 'Reach the end point first.' : !reading(run.b) || !reading(run.d) ? 'Write the final reading (B) and B − A in the table first.' : null);
  return { fill, funnel, initial, pipette, reagent, warm, titrate, endpoint, record };
}

export interface Guide {
  n: number;
  total: number;
  text: string;
}

/** Practice mode's "Step 4 of 9: …", for the run in progress. */
export function guide(sc: Scenario, run: RunFlags, prep: Prep, trial: number, concordantFound: boolean): Guide {
  const steps: { done: boolean; text: string }[] = [
    { done: run.phase !== 'empty', text: 'Fill the burette with C-10, through a funnel' },
    { done: run.phase !== 'empty' && !run.funnel, text: 'Remove the funnel before reading the burette' },
    { done: run.phase !== 'empty' && !run.funnel && reading(run.a), text: `Read the initial reading (A) and write it in the table${trial > 0 ? ` for run ${trial + 1}` : ''}` },
    { done: run.flaskIn, text: 'Pipette C-11 into the conical flask' },
    { done: run.reagentIn, text: sc.indicator === 'self' ? `Add ${sc.addFirst}` : `Add 2 drops of ${prep.indicator === 'methyl-orange' ? 'methyl orange' : 'phenolphthalein'}` },
  ];
  if (sc.warm) steps.push({ done: run.warmed, text: 'Warm the flask to 60–70 °C' });
  steps.push({ done: run.phase === 'done', text: `Titrate, swirling, until ${sc.endColour}; then press End point reached` });
  steps.push({ done: run.phase === 'done' && reading(run.b) && reading(run.d), text: 'Read the final reading (B) and write it in the table, with B − A' });
  steps.push({ done: false, text: concordantFound ? 'Two runs agree: state the titre and work the calculation' : 'Record this run and refill, then repeat until two runs agree' });
  const i = steps.findIndex((s) => !s.done);
  return { n: i + 1, total: steps.length, text: steps[i].text };
}

/** The words for the apparatus, for a screen reader. */
export function describeBench(level: number | null, tap: Tap, flaskIn: boolean, look: Look | null): string {
  const burette = level === null ? 'Burette empty' : `Burette at ${level.toFixed(2)} ml`;
  const t = tap === 'closed' ? 'tap closed' : tap === 'drop' ? 'tap slightly open, dripping' : 'tap fully open, running fast';
  const flask = !flaskIn || !look ? 'Flask empty.' : `Flask ${look.words}${look.permanent ? ', and it stays' : ''}.`;
  return `${burette}, ${t}. ${flask}`;
}

const round4 = (v: number) => Math.round(v * 1e4) / 1e4;
