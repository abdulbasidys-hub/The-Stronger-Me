import { test } from "node:test";
import assert from "node:assert/strict";
import {
  assessments,
  dateKey,
  defaultData,
  makeWorkout,
  pelvicReady,
  pelvicPrescription,
  streak,
  validateImport,
  weekDates,
  weeklyStreak,
} from "../src/engine.js";

const wednesday = new Date(2026, 11, 30, 12);
const sample = () => ({
  ...defaultData(),
  baseline: {
    date: "2026-12-29",
    results: Object.fromEntries(
      assessments.map((a) => [a.id, { value: a.target, difficulty: 3 }]),
    ),
  },
});
test("workouts require a measured baseline", () =>
  assert.equal(makeWorkout(defaultData(), "ready", wednesday), null));
test("scheduled workouts have warm-up and cool-down and scale to recovery", () => {
  const data = sample();
  const normal = makeWorkout(data, "ready", wednesday);
  const tired = makeWorkout(data, "tired", wednesday);
  assert.equal(normal.exercises[0].phase, "Warm-up");
  assert.equal(normal.exercises.at(-1).phase, "Cool-down");
  assert.ok(tired.exercises.length < normal.exercises.length);
  assert.ok(tired.minutes < normal.minutes);
});
test("rest days, illness, and already completed sessions do not generate extra workouts", () => {
  const data = sample();
  assert.equal(makeWorkout(data, "rest", wednesday).rest, true);
  assert.equal(
    makeWorkout(data, "ready", new Date(2026, 11, 31, 12)).rest,
    true,
  );

  data.history.push({ date: dateKey(wednesday), exercises: [], difficulty: 3 });
  assert.equal(makeWorkout(data, "ready", wednesday).rest, true);
});
test("pelvic practices have a complete calendar day of recovery", () => {
  const history = [{ date: "2026-12-28", hold: 3, cycles: 3 }];
  assert.equal(pelvicReady(history, new Date(2026, 11, 28, 23)), false);
  assert.equal(pelvicReady(history, new Date(2026, 11, 29, 23)), false);
  assert.equal(pelvicReady(history, new Date(2026, 11, 30, 0)), true);
});

test("back-to-back sessions reduce volume", () => {
  const data = sample();
  const normal = makeWorkout(data, "ready", wednesday);
  data.history.push({ date: "2026-12-29", exercises: [], difficulty: 3 });
  assert.ok(
    makeWorkout(data, "ready", wednesday).exercises.length <
      normal.exercises.length,
  );
});

test("pelvic control is placed within the full workout before cool-down", () => {
  const plan = makeWorkout(sample(), "ready", wednesday);
  const holds = plan.exercises.filter((e) => e.pelvicPart === "hold");
  const releases = plan.exercises.filter((e) => e.pelvicPart === "release");
  assert.equal(holds.length, 3);
  assert.equal(releases.length, 3);
  assert.ok(
    releases.every(
      (e, i) => e.seconds >= holds[i].seconds * 2 && e.seconds >= 6,
    ),
  );
  assert.ok(
    plan.exercises.findIndex((e) => e.pelvicPart) <
      plan.exercises.findIndex((e) => e.phase === "Cool-down"),
  );
});

test("zero pelvic baseline and recovery days omit the integrated contraction block", () => {
  const data = sample();
  data.baseline.results.pelvic.value = 0;
  assert.equal(pelvicPrescription(data, wednesday), null);
  assert.ok(
    !makeWorkout(data, "ready", wednesday).exercises.some((e) => e.pelvicPart),
  );
  data.baseline.results.pelvic.value = 3;
  data.pelvic.push({ date: "2026-12-29", hold: 3, cycles: 3 });
  assert.equal(pelvicPrescription(data, wednesday), null);
});

test("pelvic progression is capped and hard feedback reduces the next hold", () => {
  const data = sample();
  data.pelvic = Array.from({ length: 30 }, () => ({
    date: "2026-12-20",
    hold: 3,
    cycles: 3,
    difficulty: 2,
  }));
  const comfortable = pelvicPrescription(data, wednesday);
  assert.equal(comfortable.hold, 5);
  assert.equal(comfortable.cycles, 5);
  data.pelvic.at(-1).difficulty = 5;
  const hard = pelvicPrescription(data, wednesday);
  assert.ok(hard.hold < comfortable.hold);
  assert.equal(hard.cycles, 3);
});
test("recorded reps and per-exercise effort constrain progression", () => {
  const data = sample();
  data.history.push({
    date: "2026-12-27",
    difficulty: 2,
    exercises: [{ kind: "squat", reps: 2, difficulty: 5 }],
  });
  const squat = makeWorkout(data, "ready", wednesday).exercises.find(
    (e) => e.kind === "squat",
  );
  assert.equal(squat.reps, 1);
});
test("skipped movement checks do not get an invented strength target", () => {
  const data = sample();
  data.baseline.results.upper.value = 0;
  assert.ok(
    !makeWorkout(data, "ready", wednesday).exercises.some(
      (e) => e.kind === "pushup",
    ),
  );
  data.baseline.results.cardio.value = 0;
  assert.equal(makeWorkout(data, "ready", wednesday).rest, true);
});
test("higher baseline and easier effort produce a greater controlled dose", () => {
  const low = sample();
  low.baseline.results.lower.value = 3;
  const high = sample();
  high.baseline.results.lower.value = 12;
  assert.ok(
    makeWorkout(high, "ready", wednesday).exercises.find(
      (e) => e.kind === "squat",
    ).reps >
      makeWorkout(low, "ready", wednesday).exercises.find(
        (e) => e.kind === "squat",
      ).reps,
  );
});
test("calendar uses Monday-first local dates across year boundaries", () => {
  const dates = weekDates(wednesday);
  assert.equal(dateKey(dates[0]), "2026-12-28");
  assert.equal(dateKey(dates.at(-1)), "2027-01-03");
});
test("daily streak counts unique consecutive days and does not require today yet", () => {
  assert.equal(
    streak(
      [{ date: "2026-12-29" }, { date: "2026-12-29" }, { date: "2026-12-28" }],
      wednesday,
    ),
    2,
  );
  assert.equal(streak([{ date: "2026-12-27" }], wednesday), 0);
});
test("weekly streak measures complete four-session weeks", () => {
  assert.equal(
    weeklyStreak(
      ["2026-12-22", "2026-12-23", "2026-12-26", "2026-12-27"].map((date) => ({
        date,
      })),
      wednesday,
    ),
    1,
  );
  assert.equal(weeklyStreak([], wednesday), 0);
});
test("import validates all baseline entries and limits", () => {
  assert.ok(validateImport(sample()).baseline);
  const broken = sample();
  broken.baseline.results.pelvic.value = 100;
  assert.throws(() => validateImport(broken));
  assert.throws(() =>
    validateImport({ version: 1, history: [{}], pelvic: [], habits: {} }),
  );
  assert.throws(() =>
    validateImport({
      ...defaultData(),
      habits: { "2026-12-32": { water: 2 } },
    }),
  );
});
