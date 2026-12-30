import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  Bell,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clock3,
  Droplets,
  Dumbbell,
  Flame,
  Footprints,
  Heart,
  LayoutDashboard,
  Leaf,
  Menu,
  Moon,
  Mountain,
  Plus,
  Settings2,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  WifiOff,
  X,
} from "lucide-react";
import {
  assessments,
  clamp,
  dateKey,
  defaultData,
  fromKey,
  makeWorkout,
  streak,
  TRAINING_DAYS,
  validateImport,
  weekDates,
  weeklyStreak,
} from "./engine.js";
import { Assessment, Modal, WorkoutSession } from "./Session.jsx";
import { exerciseMedia, HeroArt, Movement } from "./Movement.jsx";
import { app, enableAnalytics } from "./firebase.js";

const STORAGE_KEY = "stronger-me-v1";
const navigation = [
  ["Overview", LayoutDashboard, "Your daily overview"],
  ["My workouts", Dumbbell, "Your training, your pace"],
  ["My progress", TrendingUp, "Small steps. Real progress."],
  ["My calendar", CalendarDays, "Make room for yourself"],
];
const formatDate = (date) =>
  date.toLocaleDateString("en-GB", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
function downloadFile(text, name, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function readData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? validateImport(JSON.parse(raw)) : defaultData();
  } catch {
    return defaultData();
  }
}
function initialStorageIssue() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) validateImport(JSON.parse(raw));
    return false;
  } catch {
    return true;
  }
}

export default function App() {
  const [data, setData] = useState(readData);
  const [page, setPage] = useState(() => {
    const hash = decodeURIComponent(location.hash.slice(1));
    return [...navigation.map((n) => n[0]), "Settings"].includes(hash)
      ? hash
      : "Overview";
  });
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState("");
  const [storageIssue, setStorageIssue] = useState(initialStorageIssue);
  const [offline, setOffline] = useState(!navigator.onLine);
  const [menu, setMenu] = useState(false);
  const [recovery, setRecovery] = useState("ready");
  const [now, setNow] = useState(new Date());
  const [deferredInstall, setDeferredInstall] = useState(null);
  const today = dateKey(now);
  const plan = makeWorkout(data, recovery, now);
  const habit = data.habits[today] || { water: 0, sleep: 0, steps: 0 };
  const close = useCallback(() => setModal(null), []);
  const notify = useCallback((text) => setToast(text), []);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 5000);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(() => {
    // Do not overwrite a damaged backup; let the user export or explicitly recover it.
    if (storageIssue) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      setStorageIssue(true);
    }
  }, [data, storageIssue]);
  useEffect(() => {
    const update = () => {
      setOffline(!navigator.onLine);
      setNow(new Date());
    };
    const install = (e) => {
      e.preventDefault();
      setDeferredInstall(e);
    };
    const hash = () => {
      const value = decodeURIComponent(location.hash.slice(1));
      if ([...navigation.map((n) => n[0]), "Settings"].includes(value))
        setPage(value);
    };
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    window.addEventListener("beforeinstallprompt", install);
    window.addEventListener("hashchange", hash);
    const interval = setInterval(update, 30000);
    return () => {
      clearInterval(interval);
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      window.removeEventListener("beforeinstallprompt", install);
      window.removeEventListener("hashchange", hash);
    };
  }, []);
  useEffect(() => {
    if (data.analytics) enableAnalytics().catch(() => {});
  }, [data.analytics]);
  useEffect(() => {
    if (
      !data.reminder.enabled ||
      !TRAINING_DAYS.includes(now.getDay()) ||
      data.history.some((h) => h.date === today)
    )
      return;
    const [hour, minute] = data.reminder.time.split(":").map(Number);
    if (now.getHours() !== hour || now.getMinutes() < minute) return;
    const key = `stronger-reminder-${today}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      return;
    }
    notify(
      "Your time to get stronger. Your personal session is ready when you are.",
    );
    if (
      "Notification" in window &&
      Notification.permission === "granted" &&
      "serviceWorker" in navigator
    )
      navigator.serviceWorker
        .getRegistration()
        .then((reg) =>
          reg?.showNotification("A little stronger, every day.", {
            body: "Make a moment for yourself. Your personal session is waiting.",
            icon: "/icon-192.png",
            tag: today,
            data: { url: "/#My%20workouts" },
          }),
        )
        .catch(() => {});
  }, [now, data.reminder, data.history, today, notify]);
  const go = (value) => {
    setPage(value);
    location.hash = encodeURIComponent(value);
    setMenu(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const updateHabit = (changes) =>
    setData((old) => ({
      ...old,
      habits: { ...old.habits, [today]: { ...old.habits[today], ...changes } },
    }));
  const start = () => {
    if (!data.baseline) {
      setModal("assessment");
      return;
    }
    if (!plan || plan.rest) {
      notify(plan?.reason || "Complete your assessment first.");
      return;
    }
    setModal({ type: "workout", plan });
  };
  const week = weekDates(now);
  const weeklyCount = data.history.filter((h) =>
    week.some((d) => dateKey(d) === h.date),
  ).length;
  const totalMinutes = Math.round(
    data.history.reduce((a, h) => a + h.minutes, 0),
  );

  return (
    <div className="app-shell">
      {menu && (
        <button
          className="sidebar-shade"
          onClick={() => setMenu(false)}
          aria-label="Close navigation"
        />
      )}
      <aside className={`sidebar ${menu ? "is-open" : ""}`}>
        <a
          className="brand"
          href="#Overview"
          onClick={(e) => {
            e.preventDefault();
            go("Overview");
          }}
        >
          <span className="brand-mark">
            <Activity size={24} strokeWidth={2.3} />
          </span>
          <span>
            the stronger
            <span className="brand-me">
              me<span className="brand-dot">.</span>
            </span>
          </span>
        </a>
        <div className="sidebar-label">YOUR PERSONAL BEST, EVERY DAY</div>
        <nav aria-label="Main navigation">
          {navigation.map(([label, Icon]) => (
            <button
              key={label}
              onClick={() => go(label)}
              className={`nav-item ${page === label ? "active" : ""}`}
              aria-current={page === label ? "page" : undefined}
            >
              <Icon size={19} />
              <span>{label}</span>
              {page === label && <span className="nav-dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-coach">
            <div className="coach-icon">
              <Mountain size={23} />
            </div>
            <h3>Built around you.</h3>
            <p>
              No equipment. No comparison.
              <br />
              Just a stronger you.
            </p>
            <span>
              ONE DAY AT A TIME <ArrowUpRight size={14} />
            </span>
          </div>
          <button
            className={`nav-item ${page === "Settings" ? "active" : ""}`}
            onClick={() => go("Settings")}
          >
            <Settings2 size={19} />
            <span>Settings & preferences</span>
          </button>
          <button className="profile" onClick={() => go("Settings")}>
            <span className="avatar">
              {data.name.slice(0, 1).toUpperCase()}
            </span>
            <span>
              <b>
                {data.name === "Athlete" ? "Your personal space" : data.name}
              </b>
              <small>Becoming a stronger me</small>
            </span>
            <ChevronRight size={16} />
          </button>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button mobile-menu"
              aria-label="Open navigation"
              onClick={() => setMenu(true)}
            >
              <Menu size={22} />
            </button>
            <span className="breadcrumb">
              Your journey <ChevronRight size={13} /> <b>{page}</b>
            </span>
          </div>
          <div className="topbar-actions">
            <span className="local-status">
              <span className={`status-dot ${offline ? "offline-dot" : ""}`} />
              {offline ? "Offline · saved on device" : "Your space. Your pace."}
            </span>
            <button
              className="icon-button notification-button"
              aria-label="Reminders and notifications"
              onClick={() => setModal("reminders")}
            >
              <Bell size={19} />
              <span />
            </button>
            <button
              className="avatar small"
              aria-label="Open profile settings"
              onClick={() => go("Settings")}
            >
              {data.name.slice(0, 1).toUpperCase()}
            </button>
          </div>
        </header>
        <main>
          {storageIssue && (
            <div className="storage-warning" role="alert">
              Device storage needs attention. Your existing backup has not been
              overwritten. Export your current data in Settings, or{" "}
              <button
                onClick={() => {
                  try {
                    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
                    setStorageIssue(false);
                  } catch {
                    notify(
                      "Storage is still unavailable. Export a backup to keep your progress.",
                    );
                  }
                }}
              >
                retry saving
              </button>
              .
            </div>
          )}
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                {page === "Overview"
                  ? `${now.toLocaleDateString("en-GB", { weekday: "long" }).toUpperCase()}, ${formatDate(now).toUpperCase()}`
                  : "YOUR STRONGER SELF STARTS HERE"}
              </div>
              <h1>
                {page === "Overview"
                  ? `A little stronger, every day${data.name !== "Athlete" ? `, ${data.name}` : ""}.`
                  : page === "Settings"
                    ? "Make this space yours."
                    : navigation.find((n) => n[0] === page)?.[2]}
              </h1>
              <p>
                {page === "Overview"
                  ? "Show up for yourself. We’ll take care of the plan."
                  : page === "My workouts"
                    ? "Purposeful movement, built from your baseline and how you feel."
                    : page === "My progress"
                      ? "Every time you show up, it adds up."
                      : page === "My calendar"
                        ? "Four days of movement. A whole week of looking after you."
                        : "Your profile, reminders, and data. All in one place."}
              </p>
            </div>
            {page === "Overview" && (
              <button
                className="button outline date-button"
                onClick={() => go("My calendar")}
              >
                <CalendarDays size={16} />
                {now.toLocaleDateString("en-GB", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </button>
            )}
          </div>
          {page === "Overview" && (
            <div className="overview page-enter">
              <div className="dashboard-main">
                <section className="hero">
                  <div className="hero-copy">
                    <span className="label-pill">
                      <span className="status-dot" />
                      {!data.baseline
                        ? "YOUR NEXT CHAPTER STARTS NOW"
                        : plan?.rest
                          ? "RECOVERY IS PART OF THE PLAN"
                          : "A PLAN THAT GROWS WITH YOU"}
                    </span>
                    <h2>
                      {!data.baseline ? (
                        <>
                          Your only competition?
                          <br />
                          <em>Yesterday’s you.</em>
                        </>
                      ) : plan?.rest ? (
                        <>
                          Rest today.
                          <br />
                          <em>Rise stronger.</em>
                        </>
                      ) : (
                        <>
                          You bring the effort.
                          <br />
                          <em>We’ll bring the plan.</em>
                        </>
                      )}
                    </h2>
                    <p>
                      {!data.baseline
                        ? "Let’s get to know your starting point and build a fitness journey that’s truly yours."
                        : plan?.reason}
                    </p>
                    <button
                      className="button primary"
                      onClick={
                        !data.baseline
                          ? () => setModal("assessment")
                          : plan?.rest
                            ? () => go("My progress")
                            : start
                      }
                    >
                      {!data.baseline
                        ? "Find my starting point"
                        : plan?.rest
                          ? "See my progress"
                          : "Start my session"}{" "}
                      <ArrowRight size={18} />
                    </button>
                    <div className="hero-meta">
                      <span>
                        <Clock3 size={14} />
                        {!data.baseline
                          ? "About 8 minutes"
                          : plan?.rest
                            ? "Make time to recover"
                            : `${plan.minutes} minute session`}
                      </span>
                      <span className="meta-dot" />
                      <span>No equipment needed</span>
                    </div>
                  </div>
                  <HeroArt />
                </section>
                <div className="stats-grid">
                  <Stat
                    icon={Flame}
                    label="Current streak"
                    value={streak(data.history, now)}
                    unit="days"
                    note="Keep showing up"
                    tone="orange"
                  />
                  <Stat
                    icon={Dumbbell}
                    label="This week"
                    value={weeklyCount}
                    unit="/ 4 sessions"
                    note={`${Math.max(0, 4 - weeklyCount)} opportunities to grow`}
                    tone="green"
                  />
                  <Stat
                    icon={Clock3}
                    label="Time invested"
                    value={totalMinutes}
                    unit="min"
                    note="Every minute is yours"
                    tone="lavender"
                  />
                </div>
                <section className="card week-card">
                  <SectionTitle
                    title="Your week, at a glance"
                    subtitle="A rhythm that fits your life."
                    action="View calendar"
                    onAction={() => go("My calendar")}
                  />
                  <div className="week-strip">
                    {week.map((date) => {
                      const key = dateKey(date);
                      const done = data.history.some((h) => h.date === key);
                      const training = TRAINING_DAYS.includes(date.getDay());
                      return (
                        <button
                          key={key}
                          className={`week-day ${key === today ? "today" : ""} ${done ? "done" : ""}`}
                          onClick={() => setModal({ type: "day", date: key })}
                        >
                          <span>
                            {date.toLocaleDateString("en-GB", {
                              weekday: "short",
                            })}
                          </span>
                          <b>{date.getDate()}</b>
                          <span
                            className={`day-indicator ${training ? "training" : ""}`}
                          >
                            {done ? (
                              <Check size={13} />
                            ) : training ? (
                              <Dumbbell size={13} />
                            ) : (
                              <Leaf size={13} />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="week-legend">
                    <span>
                      <i className="legend-dot green" />
                      Training day
                    </span>
                    <span>
                      <i className="legend-dot light" />
                      Active recovery
                    </span>
                    <span className="week-note">
                      Consistency over intensity.
                    </span>
                  </div>
                </section>
                <section className="card habits-card">
                  <SectionTitle
                    title="Small habits. Strong foundations."
                    subtitle="The things you do between workouts matter, too."
                  />
                  <div className="habits-grid">
                    <Habit
                      icon={Droplets}
                      title="Stay hydrated"
                      value={`${((habit.water || 0) * 0.25).toFixed(2).replace(/0$/, "")} / 2`}
                      unit="L"
                      percent={((habit.water || 0) / 8) * 100}
                      note="One glass at a time"
                      color="blue"
                      action="Add a glass"
                      onClick={() => {
                        updateHabit({
                          water: clamp((habit.water || 0) + 1, 0, 40),
                        });
                        notify(
                          "250 ml added. A small habit, a stronger foundation.",
                        );
                      }}
                    />
                    <Habit
                      icon={Footprints}
                      title="Keep moving"
                      value={(habit.steps || 0).toLocaleString()}
                      unit="steps"
                      percent={((habit.steps || 0) / 8000) * 100}
                      note="Your daily movement"
                      color="green"
                      action="Log steps"
                      onClick={() => setModal("steps")}
                    />
                    <Habit
                      icon={Moon}
                      title="Rest & recharge"
                      value={`${habit.sleep || "—"}`}
                      unit="hours"
                      percent={((habit.sleep || 0) / 8) * 100}
                      note="Recovery starts with rest"
                      color="purple"
                      action="Log sleep"
                      onClick={() => setModal("sleep")}
                    />
                  </div>
                </section>
                <div className="bottom-note">
                  <ShieldCheck size={15} />
                  <span>
                    Your progress stays on this device. Your journey stays
                    yours.
                  </span>
                  <span className="bottom-brand">THE STRONGER ME</span>
                </div>
              </div>
              <aside className="dashboard-rail">
                <section className="card today-card">
                  <div className="card-topline">
                    <span className="eyebrow">TODAY’S FOCUS</span>
                    <span className="small-badge">
                      {!data.baseline
                        ? "STEP 01"
                        : plan?.rest
                          ? "RECOVER"
                          : "YOUR PLAN"}
                    </span>
                  </div>
                  <div className="focus-icon">
                    <Target size={28} />
                  </div>
                  <h3>
                    {!data.baseline
                      ? "Get to know your strong."
                      : plan?.rest
                        ? "Let your body catch up."
                        : "Your next stronger step."}
                  </h3>
                  <p>
                    {!data.baseline
                      ? "A good plan starts with you. Complete your baseline to unlock workouts made for your body."
                      : plan?.rest
                        ? plan.reason
                        : `${plan.minutes} minutes of purposeful movement, scaled to your starting point.`}
                  </p>
                  <div className="focus-checklist">
                    {[
                      "Endurance & stamina",
                      "Strength & control",
                      "Mobility & pelvic health",
                    ].map((s, i) => (
                      <div key={s}>
                        <span>{i + 1}</span>
                        {s}
                      </div>
                    ))}
                  </div>
                  <button
                    className="text-button"
                    onClick={
                      !data.baseline
                        ? () => setModal("assessment")
                        : () => go("My workouts")
                    }
                  >
                    {!data.baseline ? "Start my assessment" : "Explore my plan"}{" "}
                    <ArrowRight size={16} />
                  </button>
                </section>
                <section className="wellness-card">
                  <div className="wellness-card-top">
                    <span className="mini-icon">
                      <Heart size={19} />
                    </span>
                    <span className="eyebrow">YOUR WHOLE-BODY PLAN</span>
                  </div>
                  <div className="wellness-small-orb">
                    <span />
                    <span />
                    <Heart size={27} strokeWidth={1.3} />
                  </div>
                  <h3>
                    Strength you can feel.
                    <br />
                    From the inside out.
                  </h3>
                  <p>
                    Strength, mobility & gentle control.
                    <br />
                    All part of your personal workout.
                  </p>
                  <button
                    onClick={() => go("My workouts")}
                    className="text-button"
                  >
                    Explore my workout <ArrowRight size={16} />
                  </button>
                </section>
                <div className="quote-card">
                  <span>“</span>
                  <p>
                    You don’t have to be extreme.
                    <br />
                    You just have to be consistent.
                  </p>
                  <small>YOUR DAILY REMINDER</small>
                </div>
              </aside>
            </div>
          )}
          {page === "My workouts" && (
            <div className="page-enter">
              <div className="training-layout">
                <section className="card plan-card">
                  <span className="eyebrow">BUILT AROUND YOUR BASELINE</span>
                  <h2>
                    {!data.baseline
                      ? "First, let’s meet you."
                      : plan?.rest
                        ? "Today, recovery comes first."
                        : plan.title}
                  </h2>
                  <p>
                    {!data.baseline
                      ? "Your six guided checks unlock a plan tailored to your endurance, strength, core, mobility, and control."
                      : plan.reason}
                  </p>
                  {data.baseline && (
                    <div className="recovery-check">
                      <label htmlFor="recovery">
                        How is your body feeling today?
                      </label>
                      <select
                        id="recovery"
                        value={recovery}
                        onChange={(e) => setRecovery(e.target.value)}
                      >
                        <option value="ready">Ready to move</option>
                        <option value="tired">
                          Tired or sore — go lighter
                        </option>
                        <option value="rest">
                          Need rest or feeling unwell
                        </option>
                      </select>
                    </div>
                  )}
                  {!plan?.rest && (
                    <button className="button primary" onClick={start}>
                      {data.baseline
                        ? "Start my workout"
                        : "Take my assessment"}{" "}
                      <ArrowRight size={18} />
                    </button>
                  )}
                  {plan && !plan.rest && (
                    <>
                      <div className="plan-meta">
                        <span>
                          <Clock3 size={16} /> {plan.minutes} min
                        </span>
                        <span>
                          <Dumbbell size={16} /> {plan.rounds} rounds
                        </span>
                        <span>
                          <Leaf size={16} /> Equipment-free
                        </span>
                      </div>
                      <div className="exercise-list">
                        {plan.exercises.map((e, i) => (
                          <button
                            key={i}
                            onClick={() =>
                              setModal({ type: "exercise", exercise: e })
                            }
                          >
                            <span className="exercise-index">
                              {String(i + 1).padStart(2, "0")}
                            </span>
                            <span>
                              <b>{e.name}</b>
                              <small>{e.phase}</small>
                            </span>
                            <span>
                              {e.reps ? `${e.reps} reps` : `${e.seconds}s`}
                            </span>
                            <ChevronRight size={16} />
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </section>
                <section className="card library-card">
                  <span className="eyebrow">MOVE WITH CONFIDENCE</span>
                  <h3>Your movement library</h3>
                  <p>
                    See the movement. Understand the cues. Find your own pace.
                  </p>
                  {assessments.map((a) => (
                    <button
                      key={a.id}
                      className="library-item"
                      onClick={() =>
                        setModal({
                          type: "exercise",
                          exercise: {
                            name: a.exercise,
                            kind: a.kind,
                            cue: a.cue,
                            description: a.description,
                          },
                        })
                      }
                    >
                      <span className="library-figure">
                        <Movement kind={a.kind} playing={false} compact />
                      </span>
                      <span>
                        <b>{a.exercise}</b>
                        <small>Form & guidance</small>
                      </span>
                      <ArrowUpRight size={17} />
                    </button>
                  ))}
                  <div className="notice">
                    Stop for pain, dizziness, or unusual breathlessness. A
                    comfortable range and steady breathing come first.
                  </div>
                </section>
              </div>
            </div>
          )}
          {page === "My progress" && (
            <Progress
              data={data}
              now={now}
              start={() => setModal("assessment")}
            />
          )}
          {page === "My calendar" && (
            <Calendar
              data={data}
              today={today}
              onSelect={(date) => setModal({ type: "day", date })}
            />
          )}
          {page === "Settings" && (
            <Settings
              data={data}
              setData={setData}
              notify={notify}
              setModal={setModal}
              deferredInstall={deferredInstall}
              clearInstall={() => setDeferredInstall(null)}
            />
          )}
        </main>
      </div>
      {toast && (
        <div className="toast" role="status">
          <CircleHelp size={19} />
          <span>{toast}</span>
          <button onClick={() => setToast("")} aria-label="Dismiss message">
            <X size={17} />
          </button>
        </div>
      )}
      {modal === "assessment" && (
        <Assessment
          onClose={close}
          onComplete={(baseline) => {
            setData((old) => ({ ...old, baseline }));
            setModal(null);
            go("My workouts");
            notify("Your baseline is saved. Your journey is officially yours.");
          }}
        />
      )}
      {modal?.type === "workout" && (
        <WorkoutSession
          plan={modal.plan}
          onClose={close}
          onComplete={(record) => {
            setData((old) =>
              old.history.some((h) => h.date === record.date)
                ? old
                : {
                    ...old,
                    history: [...old.history, record],
                    pelvic:
                      record.pelvic &&
                      !old.pelvic.some((p) => p.date === record.date)
                        ? [
                            ...old.pelvic,
                            { date: record.date, ...record.pelvic },
                          ]
                        : old.pelvic,
                  },
            );
            close();
            notify("Session saved. That’s another step toward a stronger you.");
          }}
        />
      )}
      {(modal === "steps" || modal === "sleep") && (
        <HabitModal
          type={modal}
          value={habit[modal] || ""}
          onClose={close}
          onSave={(value) => {
            updateHabit({ [modal]: value });
            close();
            notify(
              `${modal === "steps" ? "Steps" : "Sleep"} saved. Keep taking care of you.`,
            );
          }}
        />
      )}
      {modal?.type === "exercise" && (
        <Modal title="Movement guide" onClose={close}>
          <div className="exercise-preview">
            <div className="exercise-stage">
              <Movement kind={modal.exercise.kind} />
            </div>
            <h2>{modal.exercise.name}</h2>
            <p>{modal.exercise.description || modal.exercise.cue}</p>
            <div className="cue">{modal.exercise.cue}</div>
            <p className="fine-print">
              Watch the source demonstration, then follow the written cues and
              stay within your comfortable range.
            </p>
          </div>
        </Modal>
      )}
      {modal?.type === "day" && (
        <DayModal
          date={modal.date}
          data={data}
          today={today}
          onClose={close}
          onStart={() => {
            close();
            go("My workouts");
          }}
        />
      )}
      {modal === "reminders" && (
        <Modal title="Your accountability partner" onClose={close}>
          <Reminders data={data} setData={setData} notify={notify} />
          <button
            className="button outline full"
            onClick={() => {
              close();
              go("Settings");
            }}
          >
            All settings <ArrowRight size={17} />
          </button>
        </Modal>
      )}
      {modal === "install" && (
        <Modal title="Take your coach with you" onClose={close}>
          <div className="install-panel">
            <span className="brand-mark">
              <Activity size={29} />
            </span>
            <h2>
              A little stronger.
              <br />
              Wherever you are.
            </h2>
            <p>
              On iPhone, open this site in Safari, tap Share, then “Add to Home
              Screen”. On Android or desktop, use your browser’s “Install app”
              menu.
            </p>
            <div className="notice">
              Open the app once while online to save it for offline use. Your
              data stays in this browser on this device. Export a backup before
              clearing browser data.
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Stat({ icon: Icon, label, value, unit, note, tone }) {
  return (
    <section className="card stat">
      <div className="stat-top">
        <span>{label}</span>
        <span className={`stat-icon ${tone}`}>
          <Icon size={18} />
        </span>
      </div>
      <div className="stat-value">
        {value}
        <span>{unit}</span>
      </div>
      <div className="stat-note">
        {tone === "orange" ? (
          <Flame size={12} />
        ) : (
          <span className="tiny-dot" />
        )}
        {note}
      </div>
    </section>
  );
}
function SectionTitle({ title, subtitle, action, onAction }) {
  return (
    <div className="section-title">
      <div>
        <h3>{title}</h3>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action && (
        <button className="text-button" onClick={onAction}>
          {action}
          <ArrowUpRight size={15} />
        </button>
      )}
    </div>
  );
}
function Habit({
  icon: Icon,
  title,
  value,
  unit,
  percent,
  note,
  color,
  action,
  onClick,
}) {
  return (
    <div className={`habit ${color}`}>
      <div className="habit-title">
        <Icon size={18} />
        <b>{title}</b>
      </div>
      <div className="habit-value">
        {value}
        <span>{unit}</span>
      </div>
      <div className="habit-progress">
        <span style={{ width: `${clamp(percent, 0, 100)}%` }} />
      </div>
      <p>{note}</p>
      <button onClick={onClick}>
        <Plus size={14} />
        {action}
      </button>
    </div>
  );
}
function InfoCard({ icon: Icon, title, text }) {
  return (
    <section className="card info-card">
      <span className="mini-icon">
        <Icon size={22} />
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
    </section>
  );
}
function HabitModal({ type, value, onSave, onClose }) {
  const [input, setInput] = useState(value);
  return (
    <Modal
      title={type === "steps" ? "Your daily movement" : "Rest & recharge"}
      onClose={onClose}
    >
      <h2>
        {type === "steps"
          ? "Every step counts."
          : "Rest is part of getting stronger."}
      </h2>
      <p>
        {type === "steps"
          ? "Enter today’s total from your phone or watch. This replaces your current total."
          : "How many hours did you sleep last night?"}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave(Number(input));
        }}
      >
        <label className="field">
          {type === "steps" ? "Steps today" : "Hours of sleep"}
          <input
            type="number"
            min="0"
            max={type === "steps" ? 150000 : 24}
            step={type === "steps" ? 1 : 0.25}
            required
            value={input}
            onChange={(e) => setInput(e.target.value)}
            autoFocus
          />
        </label>
        {type === "steps" && (
          <div className="notice">
            Manual tracking is available on every device. Health Connect and
            Apple Health require a native app connection and cannot be accessed
            directly by this browser.
          </div>
        )}
        <button className="button primary full" type="submit">
          Save {type} <Check size={18} />
        </button>
      </form>
    </Modal>
  );
}

function Progress({ data, now, start }) {
  const [selected, setSelected] = useState("squat");
  const total = data.history.reduce((n, h) => n + h.minutes, 0);
  const weeks = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() - (5 - i) * 7);
    const dates = weekDates(d);
    return {
      label: dates[0].toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
      }),
      value: data.history.filter((h) =>
        dates.some((d) => dateKey(d) === h.date),
      ).length,
    };
  });
  const exerciseHistory = data.history
    .map((h) => ({
      date: h.date,
      records: h.exercises.filter((e) => e.kind === selected),
    }))
    .filter((h) => h.records.length);
  return (
    <div className="page-enter">
      <div className="four-stats">
        <Stat
          icon={Dumbbell}
          label="Sessions completed"
          value={data.history.length}
          unit="sessions"
          note="Every session matters"
          tone="green"
        />
        <Stat
          icon={Clock3}
          label="Time invested"
          value={Math.round(total)}
          unit="min"
          note="Time spent on yourself"
          tone="lavender"
        />
        <Stat
          icon={Flame}
          label="Daily streak"
          value={streak(data.history, now)}
          unit="days"
          note="Consecutive active days"
          tone="orange"
        />
        <Stat
          icon={Trophy}
          label="Weekly streak"
          value={weeklyStreak(data.history, now)}
          unit="weeks"
          note="All 4 training days complete"
          tone="green"
        />
      </div>
      <div className="training-layout">
        <section className="card">
          <SectionTitle
            title="Showing up adds up"
            subtitle="Completed sessions in the last six weeks"
          />
          <div
            className="bar-chart"
            role="img"
            aria-label={weeks
              .map((w) => `${w.label}: ${w.value} sessions`)
              .join(", ")}
          >
            {weeks.map((w, i) => (
              <div key={i}>
                <span className="bar-value">{w.value}</span>
                <div className="bar-track">
                  <span
                    style={{ height: `${Math.min(w.value / 4, 1) * 100}%` }}
                  />
                </div>
                <small>{w.label}</small>
              </div>
            ))}
          </div>
        </section>
        <section className="card baseline-card">
          <SectionTitle
            title="Your starting point"
            subtitle={
              data.baseline
                ? `Recorded ${formatDate(fromKey(data.baseline.date))}`
                : "Your progress starts with a baseline"
            }
          />
          {data.baseline ? (
            assessments.map((a) => (
              <div className="baseline-row" key={a.id}>
                <span>{a.exercise}</span>
                <b>
                  {data.baseline.results[a.id].value} <small>{a.unit}</small>
                </b>
              </div>
            ))
          ) : (
            <div className="empty-inline">
              <Target size={28} />
              <p>Find your starting point to make every next step personal.</p>
              <button className="button primary" onClick={start}>
                Take my assessment <ArrowRight size={16} />
              </button>
            </div>
          )}
        </section>
      </div>
      <section className="card integrated-progress-card">
        <SectionTitle
          title="Control & relaxation"
          subtitle="Pelvic floor practice, recorded as part of your full workout."
        />
        <div className="integrated-metrics">
          <div>
            <span>Practices completed</span>
            <b>{data.pelvic.length}</b>
          </div>
          <div>
            <span>Starting comfortable hold</span>
            <b>
              {data.baseline?.results.pelvic.value ?? "—"}
              <small> sec</small>
            </b>
          </div>
          <div>
            <span>Latest completed hold</span>
            <b>
              {data.pelvic.at(-1)?.hold ?? "—"}
              <small> sec</small>
            </b>
          </div>
        </div>
        {data.pelvic.length ? (
          <div className="history-list">
            {data.pelvic
              .slice(-5)
              .reverse()
              .map((p, i) => (
                <div key={i}>
                  <span>{formatDate(fromKey(p.date))}</span>
                  <b>
                    {p.cycles} cycles · {p.hold}s hold
                  </b>
                  <small>
                    {p.difficulty
                      ? `Effort ${p.difficulty}/5`
                      : "Recorded practice"}
                  </small>
                </div>
              ))}
          </div>
        ) : (
          <p className="empty-copy">
            Your first completed lift-and-release block will appear here.
            Skipped blocks are not counted.
          </p>
        )}
        <p className="fine-print">
          A full recovery day separates practices. Complete relaxation matters
          more than a longer hold. Stop for discomfort or difficulty releasing.
        </p>
      </section>
      <section className="card progression-card">
        <SectionTitle
          title="Your movement, over time"
          subtitle="Actual recorded repetitions and duration for each exercise."
        />
        <select
          aria-label="Exercise progression"
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
        >
          <option value="squat">Bodyweight squats</option>
          <option value="pushup">Wall push-ups</option>
          <option value="march">Marching</option>
          <option value="bird">Bird-dog</option>
          <option value="stretch">Standing side reach</option>
          <option value="pelvic">Pelvic floor · control & relaxation</option>
        </select>
        {exerciseHistory.length ? (
          <div className="history-list">
            {exerciseHistory
              .slice(-10)
              .reverse()
              .map((h, i) => (
                <div key={i}>
                  <span>{formatDate(fromKey(h.date))}</span>
                  <b>
                    {h.records.reduce((n, e) => n + (e.reps ?? e.seconds), 0)}{" "}
                    {h.records[0].reps != null ? "reps" : "seconds"}
                  </b>
                  <small>
                    Effort{" "}
                    {Math.round(
                      h.records.reduce((n, e) => n + e.difficulty, 0) /
                        h.records.length,
                    )}
                    /5
                  </small>
                </div>
              ))}
          </div>
        ) : (
          <p className="empty-copy">
            Your recorded sessions will reveal your progression here.
          </p>
        )}
      </section>
      <section className="card">
        <SectionTitle
          title="Your workout history"
          subtitle="Proof that you keep showing up."
        />
        {data.history.length ? (
          <div className="history-list">
            {data.history
              .slice()
              .reverse()
              .map((h) => (
                <div key={h.id || h.date}>
                  <span className="mini-icon">
                    <Check size={18} />
                  </span>
                  <span>
                    <b>{h.title || "Personal session"}</b>
                    <small>
                      {formatDate(fromKey(h.date))}
                      {h.notes ? ` · ${h.notes}` : ""}
                    </small>
                  </span>
                  <span>{h.minutes} min</span>
                  <span className="small-badge">Effort {h.difficulty}/5</span>
                </div>
              ))}
          </div>
        ) : (
          <div className="empty-inline">
            <Dumbbell size={28} />
            <p>
              No sessions yet. Your first one is the start of something good.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

function Calendar({ data, today, onSelect }) {
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const offset = (month.getDay() + 6) % 7;
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  return (
    <div className="page-enter">
      <section className="card calendar-card">
        <div className="section-title">
          <div>
            <h2>
              {month.toLocaleDateString("en-GB", {
                month: "long",
                year: "numeric",
              })}
            </h2>
            <p>Your training days: Tuesday, Wednesday, Saturday & Sunday</p>
          </div>
          <div className="calendar-controls">
            <button
              className="icon-button bordered"
              onClick={() =>
                setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))
              }
              aria-label="Previous month"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              className="button outline"
              onClick={() =>
                setMonth(
                  new Date(new Date().getFullYear(), new Date().getMonth(), 1),
                )
              }
            >
              Today
            </button>
            <button
              className="icon-button bordered"
              onClick={() =>
                setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))
              }
              aria-label="Next month"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
        <div className="calendar-grid">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
            <div className="calendar-label" key={d}>
              {d}
            </div>
          ))}
          {Array.from({ length: offset }, (_, i) => (
            <div key={`empty${i}`} className="calendar-empty" />
          ))}
          {Array.from({ length: days }, (_, i) => {
            const date = new Date(month.getFullYear(), month.getMonth(), i + 1);
            const key = dateKey(date);
            const completed = data.history.some((h) => h.date === key);
            const training = TRAINING_DAYS.includes(date.getDay());
            return (
              <button
                className={`calendar-day ${key === today ? "today" : ""} ${completed ? "completed" : ""}`}
                key={key}
                onClick={() => onSelect(key)}
              >
                <b>{i + 1}</b>
                <span>
                  {completed ? (
                    <Check size={17} />
                  ) : training ? (
                    <Dumbbell size={16} />
                  ) : (
                    <Leaf size={16} />
                  )}
                  <small>
                    {completed
                      ? "Completed"
                      : training
                        ? "Training"
                        : "Recover"}
                  </small>
                </span>
              </button>
            );
          })}
        </div>
        <div className="week-legend">
          <span>
            <i className="legend-dot green" />
            Training day
          </span>
          <span>
            <i className="legend-dot light" />
            Recovery day
          </span>
        </div>
      </section>
      <div className="notice calendar-notice">
        <Leaf size={19} />
        <span>
          Back-to-back training days use a lighter follow-up session. Recovery
          and your feedback shape every workout.
        </span>
      </div>
    </div>
  );
}

function DayModal({ date, data, today, onClose, onStart }) {
  const records = data.history.filter((h) => h.date === date);
  const training = TRAINING_DAYS.includes(fromKey(date).getDay());
  const habit = data.habits[date];
  return (
    <Modal title="Your day" onClose={onClose}>
      <span className="eyebrow">{formatDate(fromKey(date)).toUpperCase()}</span>
      <h2>
        {records.length
          ? "You made time for you."
          : training
            ? "A day to get stronger."
            : "A little room to recover."}
      </h2>
      <p>
        {records.length
          ? `${records[0].minutes} minutes recorded · Effort ${records[0].difficulty}/5`
          : training
            ? date < today
              ? "No workout recorded on this day. Every new day is another opportunity."
              : "Endurance, controlled strength, and mobility. Your exact session is generated on the day using your latest performance and recovery."
            : "Rest, take a comfortable walk, or move gently. Recovery helps your work become progress."}
      </p>
      {records.map((h, i) => (
        <div className="cue" key={i}>
          {h.exercises.length} movements completed. {h.notes}
        </div>
      ))}
      {habit && (
        <div className="day-habits">
          <span>
            <Droplets size={17} />
            {(habit.water || 0) * 0.25} L
          </span>
          <span>
            <Footprints size={17} />
            {(habit.steps || 0).toLocaleString()} steps
          </span>
          <span>
            <Moon size={17} />
            {habit.sleep || "—"} hours
          </span>
        </div>
      )}
      {date === today && !records.length && training && (
        <button className="button primary" onClick={onStart}>
          View my workout <ArrowRight size={17} />
        </button>
      )}
    </Modal>
  );
}

function Reminders({ data, setData, notify }) {
  const request = async () => {
    if (!("Notification" in window)) {
      notify(
        "Notifications are unavailable here. On iPhone, install from Safari first. Calendar reminders work on every device.",
      );
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      notify(
        permission === "granted"
          ? "Notifications allowed. In-app reminders are ready; use calendar reminders for alerts when the app is closed."
          : "Notifications were not enabled. You can still use calendar reminders.",
      );
    } catch {
      notify(
        "This browser could not enable notifications. Use calendar reminders instead.",
      );
    }
  };
  const calendar = () => {
    const start = new Date();
    const [h, m] = data.reminder.time.split(":").map(Number);
    start.setHours(h, m, 0, 0);
    while (!TRAINING_DAYS.includes(start.getDay()) || start < new Date())
      start.setDate(start.getDate() + 1);
    const stamp = (d) =>
      `${dateKey(d).replaceAll("-", "")}T${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}00`;
    const end = new Date(start.getTime() + 30 * 60000);
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//The Stronger Me//Training//EN",
      "BEGIN:VEVENT",
      `UID:stronger-me-training-${dateKey()}@the-stronger-me`,
      `DTSTAMP:${new Date()
        .toISOString()
        .replace(/[-:]/g, "")
        .replace(/\.\d{3}Z/, "Z")}`,
      `DTSTART:${stamp(start)}`,
      `DTEND:${stamp(end)}`,
      "RRULE:FREQ=WEEKLY;BYDAY=TU,WE,SA,SU",
      "SUMMARY:A little stronger - your personal session",
      "DESCRIPTION:Show up for yourself. Open The Stronger Me for your personal workout.",
      "BEGIN:VALARM",
      "TRIGGER:PT0M",
      "ACTION:DISPLAY",
      "DESCRIPTION:Your personal session is ready.",
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    downloadFile(ics, "stronger-me-reminders.ics", "text/calendar");
    notify(
      "Calendar file downloaded. Import it into your calendar to activate recurring alerts.",
    );
  };
  return (
    <div className="reminder-settings">
      <span className="mini-icon">
        <Bell size={24} />
      </span>
      <h2>A gentle nudge to show up.</h2>
      <p>
        Tuesday, Wednesday, Saturday & Sunday. A little accountability, on your
        terms.
      </p>
      <div className="setting-row">
        <div>
          <b>In-app training reminders</b>
          <small>Shown while this app is open</small>
        </div>
        <button
          className={`toggle ${data.reminder.enabled ? "on" : ""}`}
          role="switch"
          aria-checked={data.reminder.enabled}
          aria-label="In-app training reminders"
          onClick={() =>
            setData((old) => ({
              ...old,
              reminder: { ...old.reminder, enabled: !old.reminder.enabled },
            }))
          }
        >
          <span />
        </button>
      </div>
      <label className="field">
        Your reminder time
        <input
          type="time"
          value={data.reminder.time}
          onChange={(e) => {
            if (e.target.value)
              setData((old) => ({
                ...old,
                reminder: { ...old.reminder, time: e.target.value },
              }));
          }}
        />
      </label>
      <div className="button-row">
        <button className="button outline" onClick={request}>
          <Bell size={16} />
          Allow notifications
        </button>
        <button className="button primary" onClick={calendar}>
          <CalendarDays size={16} />
          Add to calendar
        </button>
      </div>
      <p className="fine-print">
        Calendar alerts work when this app is closed, after importing the file.
        Browser alerts require permission and an open app; background push
        delivery needs a server. iPhone notifications require a Home Screen
        installation.
      </p>
    </div>
  );
}

function Settings({
  data,
  setData,
  notify,
  setModal,
  deferredInstall,
  clearInstall,
}) {
  const importRef = useRef();
  const [name, setName] = useState(data.name === "Athlete" ? "" : data.name);
  const [imported, setImported] = useState(null);
  const importFile = async (e) => {
    try {
      const file = e.target.files[0];
      if (!file) return;
      if (file.size > 5_000_000) throw new Error("This backup is too large.");
      setImported(validateImport(JSON.parse(await file.text())));
    } catch (error) {
      notify(
        error instanceof SyntaxError
          ? "Please choose a valid JSON backup."
          : error.message,
      );
    }
    e.target.value = "";
  };
  return (
    <div className="page-enter settings-grid">
      <div>
        <section className="card">
          <SectionTitle
            title="A plan with your name on it"
            subtitle="Your profile from the build brief."
          />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setData((old) => ({ ...old, name: name.trim() || "Athlete" }));
              notify("Your profile is saved.");
            }}
          >
            <label className="field">
              What should we call you?
              <input
                value={name}
                maxLength={40}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
              />
            </label>
            <div className="profile-facts">
              <span>26 years old</span>
              <span>No equipment</span>
              <span>4 days / week</span>
              <span>No reported limitations</span>
            </div>
            <button className="button primary" type="submit">
              Save profile <Check size={17} />
            </button>
          </form>
        </section>
        <section className="card">
          <Reminders data={data} setData={setData} notify={notify} />
        </section>
        <section className="card">
          <SectionTitle
            title="Your data belongs to you"
            subtitle="Stored locally, with a backup whenever you need one."
          />
          <div className="button-row">
            <button
              className="button outline"
              onClick={() => {
                downloadFile(
                  JSON.stringify(data, null, 2),
                  `stronger-me-${dateKey()}.json`,
                  "application/json",
                );
                notify("Your backup is downloaded. Keep it somewhere safe.");
              }}
            >
              <ArrowDownToLine size={17} />
              Export backup
            </button>
            <button
              className="button outline"
              onClick={() => importRef.current.click()}
            >
              Import backup <ArrowRight size={17} />
            </button>
            <input
              hidden
              ref={importRef}
              type="file"
              accept="application/json,.json"
              onChange={importFile}
            />
          </div>
          {imported && (
            <div className="notice import-confirm">
              <p>
                This backup contains {imported.history.length} workouts.
                Importing replaces your current data on this device.
              </p>
              <div className="button-row">
                <button
                  className="button primary"
                  onClick={() => {
                    setData(imported);
                    setName(imported.name);
                    setImported(null);
                    notify("Your backup is restored.");
                  }}
                >
                  Replace with backup
                </button>
                <button
                  className="button outline"
                  onClick={() => setImported(null)}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
          <p className="fine-print">
            Fitness records stay in localStorage on this browser and are not
            synced to Firebase. Export before changing devices or clearing
            browser data.
          </p>
        </section>
      </div>
      <div>
        <section className="card install-card">
          <span className="brand-mark">
            <Activity size={27} />
          </span>
          <h3>Your coach. In your pocket.</h3>
          <p>
            Add The Stronger Me to your Home Screen. Open it online once, then
            take your saved plan offline.
          </p>
          <button
            className="button primary full"
            onClick={async () => {
              if (deferredInstall) {
                await deferredInstall.prompt();
                await deferredInstall.userChoice;
                clearInstall();
              } else setModal("install");
            }}
          >
            Install app <ArrowDownToLine size={17} />
          </button>
        </section>
        <section className="card">
          <SectionTitle title="Connections & privacy" />
          <div className="connection-row">
            <span className="connection-dot" />
            <span>
              <b>Firebase configured</b>
              <small>the-stronger-me</small>
            </span>
            <ShieldCheck size={18} />
          </div>
          <p className="fine-print">
            Firebase uses the project configuration you provided. No health
            information is sent to Analytics. Analytics is optional and disabled
            by default.
          </p>
          <button
            className="button outline full"
            disabled={data.analytics}
            onClick={async () => {
              try {
                if (await enableAnalytics()) {
                  setData((old) => ({ ...old, analytics: true }));
                  notify(
                    "Optional app analytics enabled. Health metrics are never logged as events.",
                  );
                } else notify("Analytics is not supported in this browser.");
              } catch {
                notify(
                  "Analytics is unavailable right now. Your fitness features still work.",
                );
              }
            }}
          >
            {data.analytics
              ? "App analytics enabled"
              : "Enable optional app analytics"}
          </button>
          {data.analytics && (
            <button
              className="text-button"
              onClick={() => {
                setData((old) => ({ ...old, analytics: false }));
                import("firebase/analytics")
                  .then(
                    async ({ getAnalytics, setAnalyticsCollectionEnabled }) => {
                      setAnalyticsCollectionEnabled(getAnalytics(app), false);
                    },
                  )
                  .catch(() => {});
                notify("Analytics disabled.");
              }}
            >
              Disable analytics
            </button>
          )}
          <div className="connection-row muted">
            <Footprints size={19} />
            <span>
              <b>Phone step tracking</b>
              <small>Manual entry available</small>
            </span>
          </div>
          <p className="fine-print">
            Health Connect and Apple Health need a native app bridge. This PWA
            does not claim automatic step tracking.
          </p>
        </section>
        <section className="card media-credits">
          <SectionTitle
            title="Movement demonstrations"
            subtitle="Existing clips, reviewed for the exact exercise."
          />
          {Object.values(exerciseMedia).map((source) => (
            <a
              key={source.kind}
              href={source.page}
              target="_blank"
              rel="noreferrer"
            >
              <span>
                <b>{source.title}</b>
                <small>{source.author}</small>
              </span>
              <ArrowUpRight size={16} />
            </a>
          ))}
          <p className="fine-print">
            Original movement and full frames are preserved. Clips are stored on
            this device for offline use. A source still is shown when paused or
            reduced motion is preferred.
          </p>
        </section>
        <section className="card">
          <span className="mini-icon">
            <Target size={22} />
          </span>
          <h3>A fresh starting point</h3>
          <p>
            Retake your assessment when your ability changes. Existing workout
            history stays with you.
          </p>
          <button
            className="button outline full"
            onClick={() => setModal("assessment")}
          >
            Retake assessment <ArrowRight size={17} />
          </button>
        </section>
      </div>
    </div>
  );
}
