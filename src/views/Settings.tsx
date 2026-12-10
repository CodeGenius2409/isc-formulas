import { useEffect, useState } from 'react';
import { manifest } from '../data/book';
import { useStore } from '../lib/store';
import { contrastStore, motionStore, themeStore, type ContrastChoice, type MotionChoice, type ThemeChoice } from '../state/prefs';
import { OfflineStatus } from '../components/OfflineStatus';
import { PythonOffline } from '../components/PythonOffline';
import { TourSettings } from '../tour/TourSettings';
import { AboutCreator } from '../components/AboutCreator';
import { cleanGap, ensureFactHistory, factGapStore, resetFactHistory, seenFactsStore } from '../practice/fact-history';
import '../styles/motion-later.css';

const THEMES: { id: ThemeChoice; label: string }[] = [
  { id: 'system', label: 'Match device' },
  { id: 'paper', label: 'Paper' },
  { id: 'board', label: 'Blackboard' },
];

const CONTRASTS: { id: ContrastChoice; label: string }[] = [
  { id: 'normal', label: 'Standard' },
  { id: 'high', label: 'High' },
];

const MOTIONS: { id: MotionChoice; label: string }[] = [
  { id: 'device', label: 'Match device' },
  { id: 'reduce', label: 'Reduced' },
  { id: 'full', label: 'Full' },
];

/** The same key the simulators read (WORKING_PREF_KEY in src/sims/kit/Frame.tsx), kept apart so this page doesn't load them. */
const WORKING_KEY = 'isc-sim-working';
type WorkingChoice = 'hidden' | 'open';
const WORKING_CHOICES: { id: WorkingChoice; label: string }[] = [
  { id: 'hidden', label: 'Hidden until opened' },
  { id: 'open', label: 'Shown' },
];

function readWorking(): WorkingChoice {
  try {
    return localStorage.getItem(WORKING_KEY) === 'open' ? 'open' : 'hidden';
  } catch {
    return 'hidden';
  }
}

export default function Settings() {
  const theme = useStore(themeStore);
  const contrast = useStore(contrastStore);
  const motion = useStore(motionStore);
  const gap = useStore(factGapStore);
  const seen = useStore(seenFactsStore);
  const [working, setWorkingState] = useState<WorkingChoice>(readWorking);
  const setWorking = (choice: WorkingChoice) => {
    setWorkingState(choice);
    try {
      if (choice === 'open') localStorage.setItem(WORKING_KEY, 'open');
      else localStorage.removeItem(WORKING_KEY);
    } catch {
      // Storage may be blocked: the choice holds for this visit.
    }
  };
  const [asking, setAsking] = useState(false);
  const [cleared, setCleared] = useState(false);
  const remembered = Object.keys(seen).length;

  useEffect(() => {
    document.title = 'Settings: ISC Formula Book';
    void ensureFactHistory();
  }, []);

  return (
    <div className="page">
      <div className="page-pad max-w-[42rem]">
        <h1 className="text-step-3">Settings</h1>

        <section className="today-section" aria-labelledby="look-h">
          <h2 id="look-h">Appearance</h2>
          <p className="lbl mt-3">Theme</p>
          <div className="seg" role="group" aria-label="Theme">
            {THEMES.map((t) => (
              <button key={t.id} type="button" aria-pressed={theme === t.id} onClick={() => themeStore.set(t.id)}>
                {t.label}
              </button>
            ))}
          </div>
          <p className="lbl mt-3">Contrast</p>
          <div className="seg" role="group" aria-label="Contrast">
            {CONTRASTS.map((c) => (
              <button key={c.id} type="button" aria-pressed={contrast === c.id} onClick={() => contrastStore.set(c.id)}>
                {c.label}
              </button>
            ))}
          </div>
          <p className="lbl mt-3" id="motion-label">
            Reduce motion
          </p>
          <div className="seg" role="group" aria-labelledby="motion-label">
            {MOTIONS.map((m) => (
              <button key={m.id} type="button" aria-pressed={motion === m.id} onClick={() => motionStore.set(m.id)}>
                {m.label}
              </button>
            ))}
          </div>
          <p className="mt-1 text-step--1 text-ink-2">Reduced keeps fades and drops all movement. Match device follows your device's own setting.</p>
        </section>

        <section className="today-section" aria-labelledby="tools-h">
          <h2 id="tools-h">Tools</h2>
          <p className="lbl mt-3" id="working-label">
            Show working in the simulators
          </p>
          <div className="seg" role="group" aria-labelledby="working-label">
            {WORKING_CHOICES.map((w) => (
              <button key={w.id} type="button" aria-pressed={working === w.id} onClick={() => setWorking(w.id)}>
                {w.label}
              </button>
            ))}
          </div>
          <p className="mt-1 text-step--1 text-ink-2">Hidden until opened keeps the working closed so you can try the question first; open it on any tool with Show working.</p>
        </section>

        <section className="today-section" aria-labelledby="repeats-h">
          <h2 id="repeats-h">Repeats</h2>
          <p className="mt-2 text-ink-2">
            In practice and mock papers, a fact you’ve been shown stays away for a while, so you meet new ones first. Anything you got wrong still comes back when its review is due.
          </p>
          <label className="lbl mt-3 block" htmlFor="fact-gap">
            Days before a fact can come back
          </label>
          <input id="fact-gap" className="field mt-1 max-w-24" type="number" min={0} max={365} value={gap} onChange={(e) => factGapStore.set(cleanGap(e.target.valueAsNumber))} />
          <p className="mt-3 text-ink-2" data-testid="fact-count">
            {remembered === 1 ? 'One fact is' : `${remembered} facts are`} remembered on this device.
          </p>
          {asking ? (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span>Forget which facts you’ve seen? Your review schedule stays.</span>
              <button
                type="button"
                className="btn btn-line"
                onClick={() => {
                  void resetFactHistory();
                  setAsking(false);
                  setCleared(true);
                }}
              >
                Yes, reset
              </button>
              <button type="button" className="btn btn-quiet" onClick={() => setAsking(false)}>
                Keep it
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-line mt-2"
              onClick={() => {
                setCleared(false);
                setAsking(true);
              }}
            >
              Reset history
            </button>
          )}
          {cleared && (
            <p className="mt-2 text-ink-2" role="status">
              History cleared.
            </p>
          )}
        </section>

        <section className="today-section" aria-labelledby="data-h">
          <h2 id="data-h">Your data</h2>
          <p className="mt-2 text-ink-2">
            Your progress stays on this device. To back it up or move it, go to <a href="#/practice">Progress</a>.
          </p>
        </section>

        <OfflineStatus />

        <PythonOffline />

        <TourSettings />

        <section className="today-section" aria-labelledby="about-h">
          <h2 id="about-h">About this book</h2>
          <p className="mt-2 text-ink-2">
            {manifest.totals.entries.toLocaleString('en-GB')} formulas for ISC 2028 Physics, Chemistry, Mathematics and Computer Science. The list follows the official 2028 syllabus. {manifest.totals.merged} true repeats from the earlier version were merged, {manifest.totals.archived} entries outside the syllabus or not needed were taken out, and saved formulas carry over.
          </p>
          <p className="mt-2 text-ink-2">Keyboard: press <kbd>/</kbd> or <kbd>Ctrl</kbd> <kbd>K</kbd> to find a formula.</p>
        </section>

        <AboutCreator />
      </div>
    </div>
  );
}
