import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  CircleCheck,
  Pause,
  Play,
  RotateCcw,
  X,
} from "lucide-react";
import { assessments, clamp, dateKey } from "./engine.js";
import { Movement } from "./Movement.jsx";

export function Modal({ children, title, onClose, wide = false }) {
  const ref = useRef();
  useEffect(() => {
    const before = document.activeElement;
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key !== "Tab") return;
      const nodes = [
        ...ref.current.querySelectorAll(
          'button:not(:disabled), input:not(:disabled), select, a[href], [tabindex="0"]',
        ),
      ];
      if (!nodes.length) {
        e.preventDefault();
        return;
      }
      const first = nodes[0],
        last = nodes.at(-1);
      if (
        e.shiftKey &&
        (document.activeElement === first ||
          document.activeElement === ref.current)
      ) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = old;
      document.removeEventListener("keydown", onKey);
      before?.focus();
    };
  }, [onClose]);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className={`modal ${wide ? "wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        ref={ref}
        tabIndex={-1}
      >
        <div className="modal-top">
          <span className="eyebrow">THE STRONGER ME / {title}</span>
          <button
            className="icon-button"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X size={20} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

export function useTimer(seconds) {
  const [remaining, setRemaining] = useState(seconds);
  const [running, setRunning] = useState(false);
  const deadline = useRef(null);
  useEffect(() => {
    if (!running) return;
    deadline.current = Date.now() + remaining * 1000;
    const id = setInterval(() => {
      const left = Math.max(
        0,
        Math.ceil((deadline.current - Date.now()) / 1000),
      );
      setRemaining(left);
      if (!left) setRunning(false);
    }, 150);
    const visibility = () => {
      if (document.hidden) setRunning(false);
    };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", visibility);
    };
    // Keep one stable wall-clock deadline for each uninterrupted run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);
  return {
    remaining,
    running,
    toggle: () => {
      if (remaining > 0) setRunning((v) => !v);
    },
    stop: () => setRunning(false),
    reset: (value = seconds) => {
      setRunning(false);
      setRemaining(value);
    },
  };
}

export function Difficulty({ value, onChange }) {
  return (
    <fieldset className="difficulty">
      <legend>How did that feel?</legend>
      <div>
        {["Very easy", "Easy", "Moderate", "Hard", "Very hard"].map(
          (label, i) => (
            <button
              type="button"
              key={label}
              className={value === i + 1 ? "selected" : ""}
              aria-pressed={value === i + 1}
              onClick={() => onChange(i + 1)}
            >
              <b>{i + 1}</b>
              <span>{label}</span>
            </button>
          ),
        )}
      </div>
    </fieldset>
  );
}

export function Assessment({ onComplete, onClose }) {
  const [step, setStep] = useState(-1);
  const [results, setResults] = useState({});
  const [value, setValue] = useState("");
  const [difficulty, setDifficulty] = useState(3);
  const exercise = assessments[Math.max(0, Math.min(step, 5))];
  const timer = useTimer(exercise.seconds);
  const next = () => {
    if (value === "" || !Number.isFinite(Number(value))) return;
    const max =
      exercise.id === "pelvic"
        ? 3
        : exercise.unit === "seconds"
          ? exercise.seconds
          : 150;
    const updated = {
      ...results,
      [exercise.id]: { value: clamp(Number(value), 0, max), difficulty },
    };
    setResults(updated);
    setValue("");
    setDifficulty(3);
    timer.reset(assessments[step + 1]?.seconds ?? 0);
    setStep(step + 1);
  };
  return (
    <Modal title="Your starting point" onClose={onClose} wide>
      {step === -1 ? (
        <div className="assessment-intro">
          <span className="label-pill">
            <span className="status-dot" /> YOUR JOURNEY STARTS HERE
          </span>
          <h2>
            A starting point.
            <br />
            Not a finish line.
          </h2>
          <p>
            Six gentle checks help us build a plan that fits your body. No
            competition. No maximum effort. Just you, as you are today.
          </p>
          <div className="intro-metrics">
            <span>
              <b>6</b> guided checks
            </span>
            <span>
              <b>~8</b> minutes with rest
            </span>
            <span>
              <b>0</b> equipment needed
            </span>
          </div>
          <div className="notice">
            Keep the effort comfortable. Rest between checks. Stop if you feel
            pain, dizziness, chest discomfort, or unusual breathlessness. Seek
            medical advice for symptoms. For pelvic pain or difficulty relaxing,
            skip contractions and seek a pelvic health professional.
          </div>
          <button
            className="button primary"
            onClick={() => {
              setStep(0);
              timer.reset(45);
            }}
          >
            Let’s find your baseline <ArrowRight size={18} />
          </button>
        </div>
      ) : step === 6 ? (
        <div className="success-panel">
          <div className="success-icon">
            <Check size={36} />
          </div>
          <span className="eyebrow">A STRONG FIRST STEP</span>
          <h2>Meet your starting point.</h2>
          <p>Your plan will use these results and adapt as you go.</p>
          <div className="result-grid">
            {assessments.map((a) => (
              <div key={a.id}>
                <span>{a.exercise}</span>
                <b>
                  {results[a.id].value} <small>{a.unit}</small>
                </b>
              </div>
            ))}
          </div>
          <button
            className="button primary"
            onClick={() => onComplete({ date: dateKey(), results })}
          >
            Build my personal plan <ArrowRight size={18} />
          </button>
        </div>
      ) : (
        <>
          <div className="assessment-progress">
            {assessments.map((a, i) => (
              <span key={a.id} className={i <= step ? "filled" : ""} />
            ))}
          </div>
          <div className="session-grid">
            <div className="exercise-stage">
              <Movement kind={exercise.kind} playing={timer.running} />
              <span className="stage-caption">
                {timer.running
                  ? "MOVE WITH CONTROL · KEEP BREATHING"
                  : "SOURCE DEMONSTRATION ? FOLLOW THE FORM CUES"}
              </span>
            </div>
            <div className="exercise-content">
              <span className="eyebrow">
                CHECK {step + 1} OF 6 · AT YOUR OWN PACE
              </span>
              <h2>{exercise.name}</h2>
              <h3>{exercise.exercise}</h3>
              <p>{exercise.description}</p>
              <div className="cue">{exercise.cue}</div>
              <div className="timer-row">
                <b className="timer-number">
                  00:{String(timer.remaining).padStart(2, "0")}
                </b>
                <button
                  className="icon-button bordered"
                  onClick={timer.toggle}
                  aria-label={timer.running ? "Pause timer" : "Start timer"}
                >
                  {timer.running ? <Pause size={20} /> : <Play size={20} />}
                </button>
                <button
                  className="icon-button"
                  onClick={() => timer.reset(exercise.seconds)}
                  aria-label="Reset timer"
                >
                  <RotateCcw size={17} />
                </button>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  next();
                }}
              >
                <label className="field">
                  Your comfortable result ({exercise.unit})
                  <input
                    autoComplete="off"
                    type="number"
                    min="0"
                    max={
                      exercise.id === "pelvic"
                        ? 3
                        : exercise.unit === "seconds"
                          ? exercise.seconds
                          : 150
                    }
                    step="1"
                    required
                    placeholder="Enter 0 if you skipped"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                  />
                </label>
                <Difficulty value={difficulty} onChange={setDifficulty} />
                <button className="button primary full" type="submit">
                  {step === 5 ? "See my baseline" : "Save & next check"}{" "}
                  <ArrowRight size={17} />
                </button>
              </form>
            </div>
          </div>
          <p className="fine-print">
            This is a comfortable check, not a maximum-effort test. Take a rest
            before continuing.
          </p>
        </>
      )}
    </Modal>
  );
}

export function WorkoutSession({ plan, onComplete, onClose }) {
  const [index, setIndex] = useState(0);
  const [records, setRecords] = useState([]);
  const [difficulty, setDifficulty] = useState(3);
  const [actual, setActual] = useState("");
  const [notes, setNotes] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const exercise = plan.exercises[Math.min(index, plan.exercises.length - 1)];
  const timer = useTimer(exercise.seconds);
  const finished = index >= plan.exercises.length;
  const advance = () => {
    const seconds = exercise.seconds - timer.remaining;
    setElapsed((v) => v + seconds);
    setRecords([
      ...records,
      {
        name: exercise.name,
        kind: exercise.kind,
        seconds,
        reps: exercise.reps ? Number(actual || 0) : null,
        difficulty,
        ...(exercise.pelvicPart
          ? {
              pelvicPart: exercise.pelvicPart,
              cycle: exercise.cycle,
              targetSeconds: exercise.seconds,
            }
          : {}),
      },
    ]);
    setIndex(index + 1);
    setDifficulty(3);
    setActual("");
    timer.reset(plan.exercises[index + 1]?.seconds ?? 0);
  };
  const completedPelvic =
    plan.pelvic &&
    !records.some((e) => e.skipped) &&
    records.filter(
      (e) => e.pelvicPart === "hold" && e.seconds >= e.targetSeconds,
    ).length === plan.pelvic.cycles &&
    records.filter(
      (e) => e.pelvicPart === "release" && e.seconds >= e.targetSeconds,
    ).length === plan.pelvic.cycles;
  const skipPelvic = () => {
    const next = plan.exercises.findIndex((e, i) => i > index && !e.pelvicPart);
    setRecords((old) => [
      ...old,
      {
        name: "Pelvic floor practice skipped",
        kind: "pelvic",
        seconds: 0,
        reps: null,
        difficulty: 3,
        skipped: true,
      },
    ]);
    setIndex(next < 0 ? plan.exercises.length : next);
    timer.reset(plan.exercises[next]?.seconds ?? 0);
  };
  return (
    <Modal title="Your session" onClose={onClose} wide>
      {finished ? (
        <div className="success-panel">
          <div className="success-icon">
            <CircleCheck size={36} />
          </div>
          <span className="eyebrow">YOU SHOWED UP FOR YOU</span>
          <h2>Stronger than when you started.</h2>
          <p>
            {records.length} movements recorded. Take a breath and check in.
          </p>
          <Difficulty value={difficulty} onChange={setDifficulty} />
          <label className="field">
            A note for next time (optional)
            <input
              maxLength={180}
              placeholder="How is your body feeling?"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>
          <button
            className="button primary"
            onClick={() =>
              onComplete({
                id: crypto.randomUUID(),
                date: dateKey(),
                minutes: Math.round(elapsed / 6) / 10,
                title: plan.title,
                exercises: records,
                difficulty,
                notes,
                ...(completedPelvic
                  ? {
                      pelvic: {
                        hold: plan.pelvic.hold,
                        cycles: plan.pelvic.cycles,
                        difficulty: Math.round(
                          records
                            .filter((e) => e.pelvicPart === "hold")
                            .reduce((n, e) => n + e.difficulty, 0) /
                            plan.pelvic.cycles,
                        ),
                      },
                    }
                  : {}),
              })
            }
          >
            Save my session <Check size={18} />
          </button>
        </div>
      ) : (
        <>
          <div className="session-heading">
            <span className="eyebrow">{exercise.phase}</span>
            <span className="muted">
              {index + 1} / {plan.exercises.length} movements
            </span>
          </div>
          <div className="progress-track">
            <span
              style={{ width: `${(index / plan.exercises.length) * 100}%` }}
            />
          </div>
          <div className="session-grid">
            <div className="exercise-stage">
              <Movement
                key={index}
                kind={exercise.kind}
                playing={timer.running && exercise.pelvicPart !== "hold"}
              />
              <span className="stage-caption">
                {timer.running
                  ? "FOLLOW YOUR OWN COMFORTABLE PACE"
                  : "START THE TIMER TO SEE THE MOVEMENT"}
              </span>
            </div>
            <div className="exercise-content">
              <h2>{exercise.name}</h2>
              <p>{exercise.cue}</p>
              <div className="target-label">
                {exercise.reps
                  ? `${exercise.reps} controlled repetitions`
                  : `${exercise.seconds} seconds at your pace`}
              </div>
              <div className="timer-row">
                <b className="timer-number">
                  {String(Math.floor(timer.remaining / 60)).padStart(2, "0")}:
                  {String(timer.remaining % 60).padStart(2, "0")}
                </b>
                <button
                  className="icon-button bordered"
                  onClick={timer.toggle}
                  aria-label={timer.running ? "Pause timer" : "Start timer"}
                >
                  {timer.running ? <Pause /> : <Play />}
                </button>
              </div>
              {exercise.reps && (
                <label className="field">
                  Reps completed
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={actual}
                    placeholder={String(exercise.reps)}
                    onChange={(e) => setActual(e.target.value)}
                  />
                </label>
              )}
              <Difficulty value={difficulty} onChange={setDifficulty} />
              <button
                className="button primary full"
                onClick={advance}
                disabled={
                  (exercise.pelvicPart && timer.remaining > 0) ||
                  (exercise.reps &&
                    actual !== "" &&
                    (Number(actual) < 0 || Number(actual) > 100))
                }
              >
                Record & continue <ArrowRight size={18} />
              </button>
              {exercise.pelvicPart && (
                <button
                  className="text-button skip-practice"
                  onClick={skipPelvic}
                >
                  Skip pelvic floor today
                </button>
              )}
              <p className="fine-print">
                End a movement early if needed. Unfinished time is not counted.
                Pause for extra rest. The timer pauses when you leave the app.
              </p>
            </div>
          </div>
        </>
      )}
    </Modal>
  );
}
