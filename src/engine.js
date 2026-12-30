export const TRAINING_DAYS = [0, 2, 3, 6];
export const dateKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export const fromKey = (key) => new Date(`${key}T12:00:00`);
export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
export const defaultData = () => ({
  version: 1,
  name: "Athlete",
  baseline: null,
  history: [],
  pelvic: [],
  habits: {},
  reminder: { enabled: false, time: "08:00" },
  analytics: false,
});
export const assessments = [
  {
    id: "cardio",
    name: "Find your rhythm",
    exercise: "Comfortable march",
    kind: "march",
    seconds: 45,
    unit: "steps",
    target: 50,
    description:
      "March gently in place for up to 45 seconds. Count each foot landing. Keep a pace where you can speak comfortably.",
    cue: "Stand tall. Swing your arms naturally. Land softly.",
  },
  {
    id: "upper",
    name: "Meet your upper body",
    exercise: "Wall push-ups",
    kind: "pushup",
    seconds: 30,
    unit: "reps",
    target: 10,
    description:
      "Place your palms on a wall at shoulder height. Do comfortable, controlled repetitions for up to 30 seconds.",
    cue: "Keep your body straight. Bend your elbows, then press the wall away.",
  },
  {
    id: "lower",
    name: "Build from the ground up",
    exercise: "Bodyweight squats",
    kind: "squat",
    seconds: 30,
    unit: "reps",
    target: 10,
    description:
      "Feet shoulder-width apart. Squat only as far as feels comfortable for up to 30 seconds. A shallow squat is fine.",
    cue: "Send your hips back. Keep your knees in line with your toes.",
  },
  {
    id: "core",
    name: "Find your center",
    exercise: "Bird-dog hold",
    kind: "bird",
    seconds: 20,
    unit: "seconds",
    target: 15,
    description:
      "On hands and knees, extend one arm and the opposite leg. Hold comfortably for up to 10 seconds each side. Record total hold time.",
    cue: "Keep your back level and breathe. Use only a leg if balance is difficult.",
  },
  {
    id: "mobility",
    name: "Make room to move",
    exercise: "Standing side reach",
    kind: "stretch",
    seconds: 20,
    unit: "seconds",
    target: 15,
    description:
      "Reach one arm overhead and lean gently sideways. Try up to 10 seconds each side. Record total comfortable hold time.",
    cue: "Keep both feet grounded. Move gently, without bouncing.",
  },
  {
    id: "pelvic",
    name: "Connect with your breath",
    exercise: "Gentle lift & release",
    kind: "breathe",
    seconds: 24,
    unit: "seconds",
    target: 3,
    description:
      "Breathe normally. Gently lift the muscles you would use to stop wind for up to 3 seconds, then fully release for at least 6 seconds. Try twice. Record your comfortable hold (0–3 seconds).",
    cue: "Keep your belly, thighs, and glutes relaxed. Never practice by stopping urine flow.",
  },
];

export function makeWorkout(data, recovery = "ready", now = new Date()) {
  if (!data.baseline) return null;
  const last = data.history.at(-1);
  const today = dateKey(now);
  if (data.history.some((h) => h.date === today))
    return {
      rest: true,
      reason: "You have completed today’s session. Let your effort settle in.",
    };
  if (recovery === "rest")
    return {
      rest: true,
      reason:
        "Recovery is training, too. Take a gentle walk or enjoy a full rest day.",
    };
  if (!TRAINING_DAYS.includes(now.getDay()))
    return {
      rest: true,
      reason:
        "Today is a recovery day. Your next training session will be ready on your scheduled day.",
    };
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const consecutive = last?.date === dateKey(yesterday);
  const b = data.baseline.results;
  if (b.cardio.value === 0)
    return {
      rest: true,
      reason:
        "Your endurance check has no comfortable steps recorded. Retake this check before starting a workout, or seek guidance if movement is uncomfortable.",
    };
  const effort = last?.difficulty ?? 3;
  const factor =
    recovery === "tired" || consecutive
      ? 0.75
      : effort >= 4
        ? 0.85
        : effort <= 2
          ? 1.1
          : 1;
  const completed = data.history.length;
  const progression = 1 + Math.min(Math.floor(completed / 3) * 0.05, 0.3);
  const reps = (id, kind) => {
    let target = Math.max(
      1,
      Math.round(
        b[id].value *
          0.65 *
          factor *
          progression *
          (b[id].difficulty >= 4 ? 0.8 : 1),
      ),
    );
    const prior = last?.exercises?.filter((e) => e.kind === kind);
    if (prior?.length) {
      const average =
        prior.reduce((n, e) => n + (e.reps || 0), 0) / prior.length;
      const difficulty =
        prior.reduce((n, e) => n + e.difficulty, 0) / prior.length;
      target = Math.min(
        target,
        Math.max(1, Math.floor(average + (difficulty <= 2 ? 1 : 0))),
      );
      if (difficulty >= 4) target = Math.max(1, Math.floor(target * 0.85));
    }
    return clamp(target, 1, 18);
  };
  const duration = clamp(
    Math.round(
      b.cardio.value *
        0.8 *
        factor *
        progression *
        (b.cardio.difficulty >= 4 ? 0.8 : 1),
    ),
    10,
    60,
  );
  const rounds =
    consecutive || recovery === "tired"
      ? 1
      : completed >= 6 && effort <= 3
        ? 3
        : 2;
  const pelvic = pelvicPrescription(data, now);
  const exercises = [
    {
      name: "Easy march",
      kind: "march",
      seconds: 45,
      phase: "Warm-up",
      cue: "Start slow. Let your arms swing and gently raise your heart rate.",
    },
    {
      name: "Standing side reach",
      kind: "stretch",
      seconds: 30,
      phase: "Warm-up",
      cue: "Reach up and gently to each side. Keep breathing comfortably.",
    },
    ...Array.from({ length: rounds }, (_, round) => [
      {
        name: "Brisk march",
        kind: "march",
        seconds: duration,
        phase: `Round ${round + 1} · Endurance`,
        cue: "Lift your knees at a comfortable pace. You should still be able to talk.",
      },
      ...(b.upper.value > 0
        ? [
            {
              name: "Wall push-ups",
              kind: "pushup",
              reps: reps("upper", "pushup"),
              seconds: reps("upper", "pushup") * 4,
              phase: `Round ${round + 1} · Strength`,
              cue:
                b.upper.difficulty >= 4
                  ? "Stand closer to the wall for an easier angle. Lower gently and breathe as you press away."
                  : "Palms on the wall. Lower with control, then push away. Keep your body straight.",
            },
          ]
        : []),
      ...(b.lower.value > 0
        ? [
            {
              name: "Bodyweight squats",
              kind: "squat",
              reps: reps("lower", "squat"),
              seconds: reps("lower", "squat") * 4,
              phase: `Round ${round + 1} · Strength`,
              cue:
                b.lower.difficulty >= 4
                  ? "Use a shallow squat. Move your hips back slightly, then stand tall. Stay within a comfortable range."
                  : "Hips back, chest open. Use a comfortable range and controlled tempo.",
            },
          ]
        : []),
      ...(b.core.value > 0
        ? [
            {
              name: "Bird-dog",
              kind: "bird",
              seconds: clamp(
                Math.round(
                  b.core.value *
                    0.7 *
                    factor *
                    progression *
                    (b.core.difficulty >= 4 ? 0.8 : 1),
                ),
                2,
                30,
              ),
              phase: `Round ${round + 1} · Core`,
              cue:
                b.core.difficulty >= 4
                  ? "From hands and knees, extend just one leg at a time. Keep your hips level. Switch halfway."
                  : "Extend opposite arm and leg. Alternate sides halfway. Keep your hips level.",
            },
          ]
        : []),
      {
        name: "Catch your breath",
        kind: "breathe",
        seconds: 30,
        phase: "Recovery",
        cue: "Let your breathing settle. Take longer if you need it.",
      },
    ]).flat(),
    ...(pelvic
      ? [
          {
            name: "Pelvic floor · Settle in",
            kind: "pelvic",
            pelvicPart: "settle",
            seconds: 10,
            phase: "Control & relaxation",
            cue: "Sit or lie comfortably. Breathe normally. Let your belly, thighs, glutes, and pelvic floor soften completely.",
          },
          ...Array.from({ length: pelvic.cycles }, (_, i) => [
            {
              name: "Pelvic floor · Gentle lift",
              kind: "pelvic",
              pelvicPart: "hold",
              cycle: i + 1,
              seconds: pelvic.hold,
              phase: `Control & relaxation · Cycle ${i + 1} of ${pelvic.cycles}`,
              cue: "Gently lift the muscles you would use to stop wind. Keep breathing normally. Do not squeeze your thighs or glutes. Stop for pain, pressure, or difficulty releasing. Never practice by stopping urine flow.",
            },
            {
              name: "Pelvic floor · Full release",
              kind: "pelvic",
              pelvicPart: "release",
              cycle: i + 1,
              seconds: pelvic.relax,
              phase: `Control & relaxation · Cycle ${i + 1} of ${pelvic.cycles}`,
              cue: "Let go completely. Let the muscles soften without pushing down. Take extra rest if needed. Start the next phase only when fully relaxed.",
            },
          ]).flat(),
        ]
      : []),
    {
      name: "Gentle side reach",
      kind: "stretch",
      seconds: 40,
      phase: "Cool-down",
      cue: "Soften your knees and reach gently, 20 seconds on each side.",
    },
    {
      name: "Slow breathing",
      kind: "breathe",
      seconds: 45,
      phase: "Cool-down",
      cue: "Breathe in gently, breathe out slowly. Relax your shoulders and pelvic floor.",
    },
  ]
    .filter((e) => e.kind !== "stretch" || b.mobility.value > 0)
    .map((e) =>
      e.kind === "stretch"
        ? {
            ...e,
            seconds: clamp(
              Math.round(
                b.mobility.value *
                  factor *
                  (b.mobility.difficulty >= 4 ? 0.8 : 1),
              ),
              2,
              30,
            ),
          }
        : e,
    );
  return {
    title:
      consecutive || recovery === "tired"
        ? "Move gently. Recover well."
        : "Build your everyday strong.",
    rounds,
    pelvic,
    exercises,
    minutes: Math.ceil(exercises.reduce((a, e) => a + e.seconds, 0) / 60),
    factor,
    reason: consecutive
      ? "A lighter session because you trained yesterday."
      : recovery === "tired"
        ? "A lighter session based on your recovery check-in."
        : last
          ? `Built from your assessment and ${completed} completed session${completed === 1 ? "" : "s"}. ${effort >= 4 ? "Volume eased after your last challenging session." : effort <= 2 ? "A small increase after your last comfortable session." : "Steady, controlled progression."}`
          : "Your first session is scaled to your six assessment results.",
  };
}

export function weekDates(now = new Date()) {
  const start = new Date(now);
  start.setHours(12, 0, 0, 0);
  start.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(start);
    day.setDate(start.getDate() + i);
    return day;
  });
}
export function streak(history, now = new Date()) {
  const dates = new Set(history.map((h) => h.date));
  let count = 0;
  const cursor = new Date(now);
  cursor.setHours(12, 0, 0, 0);
  if (!dates.has(dateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (dates.has(dateKey(cursor))) {
    count++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return count;
}
export function weeklyStreak(history, now = new Date()) {
  const cursor = new Date(now);
  let count = 0;
  const complete = (date) =>
    weekDates(date)
      .filter((d) => TRAINING_DAYS.includes(d.getDay()))
      .every((d) => history.some((h) => h.date === dateKey(d)));
  if (!complete(cursor)) cursor.setDate(cursor.getDate() - 7);
  while (complete(cursor)) {
    count++;
    cursor.setDate(cursor.getDate() - 7);
  }
  return count;
}

export function pelvicReady(history, now = new Date()) {
  const latest = history.at(-1);
  if (!latest) return true;
  const next = fromKey(latest.date);
  next.setDate(next.getDate() + 2);
  return dateKey(now) >= dateKey(next);
}

export function pelvicPrescription(data, now = new Date()) {
  const result = data.baseline?.results.pelvic;
  if (!result || result.value <= 0 || !pelvicReady(data.pelvic, now))
    return null;
  const latest = data.pelvic.at(-1);
  const comfortable = data.pelvic.filter(
    (p) => (p.difficulty ?? 3) <= 3,
  ).length;
  const progress = Math.min(Math.floor(comfortable / 3), 2);
  const hard = result.difficulty >= 4 || (latest?.difficulty ?? 3) >= 4;
  const hold = clamp(Math.floor(result.value) + (hard ? -1 : progress), 1, 5);
  return {
    hold,
    relax: Math.max(6, hold * 2),
    cycles: hard ? 3 : clamp(3 + Math.floor(comfortable / 6), 3, 5),
  };
}

export function validateImport(value) {
  if (
    !value ||
    value.version !== 1 ||
    !Array.isArray(value.history) ||
    !Array.isArray(value.pelvic) ||
    !value.habits ||
    typeof value.habits !== "object" ||
    Array.isArray(value.habits)
  )
    throw new Error("This is not a valid Stronger Me backup.");
  const validDate = (d) =>
    typeof d === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    !Number.isNaN(fromKey(d).getTime()) &&
    dateKey(fromKey(d)) === d;
  if (
    value.history.some(
      (h) =>
        !h ||
        !validDate(h.date) ||
        !Number.isFinite(h.minutes) ||
        h.minutes < 0 ||
        !Number.isFinite(h.difficulty) ||
        h.difficulty < 1 ||
        h.difficulty > 5 ||
        (h.title != null && typeof h.title !== "string") ||
        (h.notes != null && typeof h.notes !== "string") ||
        !Array.isArray(h.exercises) ||
        h.exercises.some(
          (e) =>
            !e ||
            typeof e.name !== "string" ||
            typeof e.kind !== "string" ||
            !Number.isFinite(e.seconds) ||
            e.seconds < 0 ||
            (e.reps != null && (!Number.isFinite(e.reps) || e.reps < 0)) ||
            ![1, 2, 3, 4, 5].includes(e.difficulty),
        ),
    )
  )
    throw new Error("Invalid workout history.");
  if (
    value.pelvic.some(
      (p) =>
        !p ||
        !validDate(p.date) ||
        !Number.isFinite(p.cycles) ||
        p.cycles < 1 ||
        p.cycles > 5 ||
        !Number.isFinite(p.hold) ||
        p.hold < 1 ||
        p.hold > 5,
    )
  )
    throw new Error("Invalid pelvic floor history.");
  if (
    Object.entries(value.habits).some(
      ([key, h]) =>
        !validDate(key) ||
        !h ||
        ["water", "steps", "sleep"].some(
          (k) => h[k] != null && (!Number.isFinite(h[k]) || h[k] < 0),
        ),
    )
  )
    throw new Error("Invalid habit records.");
  if (
    value.baseline &&
    (!validDate(value.baseline.date) ||
      assessments.some(
        (a) =>
          !value.baseline.results?.[a.id] ||
          !Number.isFinite(value.baseline.results[a.id].value) ||
          value.baseline.results[a.id].value < 0 ||
          value.baseline.results[a.id].value >
            (a.id === "pelvic" ? 3 : a.unit === "seconds" ? a.seconds : 150) ||
          ![1, 2, 3, 4, 5].includes(value.baseline.results[a.id].difficulty),
      ))
  )
    throw new Error("Invalid assessment results.");
  return {
    ...defaultData(),
    ...value,
    name: String(value.name || "Athlete").slice(0, 40),
    reminder: {
      enabled: Boolean(value.reminder?.enabled),
      time: /^([01]\d|2[0-3]):[0-5]\d$/.test(value.reminder?.time)
        ? value.reminder.time
        : "08:00",
    },
  };
}
