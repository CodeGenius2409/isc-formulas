// v9 fixes, part 2: one run at the burette as plain functions. One drop does exactly what a drip of the
// same size does; swirling (or not) behaves the same whatever added the titrant; a claimed end point is
// accepted only when the end-point colour is permanent, and an overshoot is recorded as one; every
// titration can be completed by single drops alone; and the colour words always match the colour.
import { describe, expect, it } from 'vitest';
import { addTitrant, blocks, claimEndpoint, DROP_ML, endState, flaskLook, guide, settle, describeBench, type Env, type Live, type RunFlags } from '../../src/tools/titration/bench';
import { GOOD_PREP, makeExperiment, SCENARIOS, scenarioById, trialEndpoint, type Prep, type Scenario } from '../../src/tools/titration/model';

const envOf = (sc: Scenario, prep: Prep, endpoint: number): Env => ({ sc, prep, endpoint, room: 49 });

describe('adding titrant', () => {
  const sc = scenarioById('kmno4-oxalic')!;
  const env = envOf(sc, GOOD_PREP(sc), 18.37);

  it('one drop does exactly what one drip does', () => {
    let a: Live = { added: 0, cloud: 0 };
    let b: Live = { added: 0, cloud: 0 };
    for (let i = 0; i < 300; i++) {
      a = addTitrant(a, DROP_ML, env).live; // "One drop"
      b = addTitrant(b, 0.05, env).live; // a drip's drop
      expect(a).toEqual(b);
    }
  });

  it('a fast run in small steps ends where the same volume of drops does', () => {
    let a: Live = { added: 0, cloud: 0 };
    let b: Live = { added: 0, cloud: 0 };
    for (let i = 0; i < 100; i++) a = addTitrant(a, 0.05, env).live;
    for (let i = 0; i < 50; i++) b = addTitrant(b, 0.1, env).live;
    expect(a.added).toBeCloseTo(b.added, 9);
  });

  it('stops when the burette runs dry', () => {
    const r = addTitrant({ added: 48.98, cloud: 0 }, 0.5, { ...env, room: 49 });
    expect(r.live.added).toBeCloseTo(49, 9);
    expect(r.empty).toBe(true);
  });

  it('leaves a stronger cloud near the end point', () => {
    const far = addTitrant({ added: 5, cloud: 0 }, DROP_ML, env).live.cloud;
    const near = addTitrant({ added: 18.2, cloud: 0 }, DROP_ML, env).live.cloud;
    expect(near).toBeGreaterThan(far);
  });
});

describe('swirling', () => {
  const sc = scenarioById('kmno4-oxalic')!;
  const warm = GOOD_PREP(sc);
  const cloudy: Live = { added: 10, cloud: 0.8 };

  it('leaves the colour where it landed when the flask is not swirled', () => {
    expect(settle(cloudy, 5, { sc, prep: warm, endpoint: 18 }, false)).toEqual(cloudy);
  });

  it('fades it when swirled, quickly far from the end point and slowly near it', () => {
    const far = settle(cloudy, 0.5, { sc, prep: warm, endpoint: 18 }, true).cloud;
    const near = settle({ ...cloudy, added: 17.9 }, 0.5, { sc, prep: warm, endpoint: 18 }, true).cloud;
    expect(far).toBeLessThan(0.8);
    expect(near).toBeGreaterThan(far);
  });

  it('hardly fades in cold oxalic acid', () => {
    const cold = settle(cloudy, 1, { sc, prep: { ...warm, warmed: false }, endpoint: 18 }, true).cloud;
    expect(cold).toBeGreaterThan(0.7);
  });
});

describe('the end point', () => {
  it('spans half a drop before to just under two drops past', () => {
    expect(endState(18.3, 18.37)).toBe('before');
    expect(endState(18.35, 18.37)).toBe('end');
    expect(endState(18.4, 18.37)).toBe('end');
    expect(endState(18.45, 18.37)).toBe('end');
    expect(endState(18.5, 18.37)).toBe('over');
  });

  it('says "not yet" before it, and leaves the run as it was', () => {
    const sc = scenarioById('kmno4-oxalic')!;
    const c = claimEndpoint(sc, GOOD_PREP(sc), { added: 18, cloud: 0.7 }, 18.37, false);
    expect(c.ok).toBe(false);
    expect(c.message).toMatch(/^Not yet: the colour still disappears on swirling/);
  });

  it('explains the cold-oxalic trap when the flask was not warmed', () => {
    const sc = scenarioById('kmno4-oxalic')!;
    const c = claimEndpoint(sc, { ...GOOD_PREP(sc), warmed: false }, { added: 10, cloud: 0.7 }, 18.37, false);
    expect(c.ok).toBe(false);
    expect(c.message).toMatch(/Warm the flask to 60–70 °C/);
  });

  it('accepts it at the permanent colour, and records an overshoot as one', () => {
    const sc = scenarioById('kmno4-oxalic')!;
    expect(claimEndpoint(sc, GOOD_PREP(sc), { added: 18.4, cloud: 0 }, 18.37, false)).toMatchObject({ ok: true, end: 'good' });
    const over = claimEndpoint(sc, GOOD_PREP(sc), { added: 19, cloud: 0 }, 18.37, false);
    expect(over).toMatchObject({ ok: true, end: 'over' });
    expect(over.message).toMatch(/Overshot/);
    expect(over.message).toMatch(/repeat/);
  });

  it('in the exam takes the student’s word, with no hint', () => {
    const sc = scenarioById('kmno4-oxalic')!;
    expect(claimEndpoint(sc, GOOD_PREP(sc), { added: 10, cloud: 0 }, 18.37, true)).toEqual({ ok: true, end: 'early', message: '' });
  });
});

describe('every titration, by single drops alone', () => {
  for (const sc of SCENARIOS) {
    for (const indicator of sc.indicator === 'self' ? (['self'] as const) : (['methyl-orange', 'phenolphthalein'] as const)) {
      it(`${sc.id} with ${indicator}: reaches a permanent end point, and the words match the colour`, () => {
        const prep: Prep = { ...GOOD_PREP(sc), indicator };
        const exp = makeExperiment(sc, 42, 20);
        const endpoint = trialEndpoint(exp, 0, 42);
        const env = envOf(sc, prep, endpoint);
        let live: Live = { added: 0, cloud: 0 };
        const seen = new Set<string>();
        let presses = 0;
        while (presses < 2000) {
          live = addTitrant(live, DROP_ML, env).live;
          live = settle(live, 2, env, true);
          presses++;
          const look = flaskLook(sc, prep, live, endpoint);
          seen.add(look.words.split(',')[0]);
          if (claimEndpoint(sc, prep, live, endpoint, false).ok) break;
        }
        const look = flaskLook(sc, prep, live, endpoint);
        expect(look.state).toBe('end');
        expect(look.permanent).toBe(true);
        expect(Math.abs(live.added - endpoint)).toBeLessThanOrEqual(DROP_ML);
        const before = sc.indicator === 'self' ? (sc.id === 'kmno4-fas' ? 'very pale yellow' : 'colourless') : indicator === 'phenolphthalein' ? 'pink' : 'yellow';
        const at = sc.indicator === 'self' ? 'pale pink' : indicator === 'phenolphthalein' ? 'colourless' : 'orange-red';
        expect(seen.has(before)).toBe(true);
        expect(look.words).toBe(at);
        // Past it, the words say so, and the colour changes with them.
        const over = flaskLook(sc, prep, { added: endpoint + 0.4, cloud: 0 }, endpoint);
        expect(over.state).toBe('over');
        if (indicator !== 'phenolphthalein') expect(over.fill).not.toBe(look.fill);
      });
    }
  }
});

describe('what each control needs first', () => {
  const sc = scenarioById('kmno4-oxalic')!;
  const run = (p: Partial<RunFlags>): RunFlags => ({ phase: 'empty', funnel: false, a: '', b: '', d: '', added: 0, flaskIn: false, reagentIn: false, warmed: false, ...p });

  it('walks the steps in order, each with a reason until it can be used', () => {
    let r = run({});
    expect(blocks(sc, r, false).fill).toBeNull();
    expect(blocks(sc, r, false).titrate).toBe('Fill the burette first.');
    r = run({ phase: 'filled', funnel: true });
    expect(blocks(sc, r, false).initial).toMatch(/Remove the funnel/);
    expect(blocks(sc, r, false).funnel).toBeNull();
    r = run({ phase: 'filled' });
    expect(blocks(sc, r, false).titrate).toMatch(/initial reading/);
    r = run({ phase: 'filled', a: '0.5' });
    expect(blocks(sc, r, false).titrate).toMatch(/Pipette/);
    r = run({ phase: 'filled', a: '0.5', flaskIn: true });
    expect(blocks(sc, r, false).titrate).toMatch(/dilute sulphuric acid/);
    r = run({ phase: 'filled', a: '0.5', flaskIn: true, reagentIn: true });
    expect(blocks(sc, r, false).titrate).toBeNull();
    expect(blocks(sc, r, false).endpoint).toMatch(/Nothing has been added/);
    expect(blocks(sc, r, false).record).toMatch(/end point first/);
    r = run({ phase: 'done', a: '0.5', flaskIn: true, reagentIn: true, added: 18.4 });
    expect(blocks(sc, r, false).record).toMatch(/final reading/);
    r = run({ phase: 'done', a: '0.5', b: '18.9', d: '18.4', flaskIn: true, reagentIn: true, added: 18.4 });
    expect(blocks(sc, r, false).record).toBeNull();
    expect(blocks(sc, r, true).record).toMatch(/Handed in/);
  });

  it('numbers the practice steps: nine with warming, eight without', () => {
    const r = run({ phase: 'filled', a: '0.5', flaskIn: true, reagentIn: true });
    expect(guide(sc, r, GOOD_PREP(sc), 0, false)).toEqual({ n: 6, total: 9, text: 'Warm the flask to 60–70 °C' });
    const mo = scenarioById('hcl-na2co3')!;
    expect(guide(mo, run({}), GOOD_PREP(mo), 0, false)).toMatchObject({ n: 1, total: 8 });
  });

  it('describes the apparatus for a screen reader', () => {
    const look = flaskLook(sc, GOOD_PREP(sc), { added: 18.4, cloud: 0 }, 18.37);
    expect(describeBench(18.4, 'closed', true, look)).toBe('Burette at 18.40 ml, tap closed. Flask pale pink, and it stays.');
  });
});
