import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

const fixedTime = new Date("2026-12-30T11:00:00+01:00");
async function assess(page) {
  await page
    .getByRole("button", { name: "Find my starting point", exact: true })
    .click();
  await page.getByRole("button", { name: "Let’s find your baseline" }).click();
  for (const value of [40, 8, 10, 15, 15, 3]) {
    await page.getByLabel(/Your comfortable result/).fill(String(value));
    await page
      .getByRole("button", { name: /Save & next check|See my baseline/ })
      .click();
  }
  await page.getByRole("button", { name: "Build my personal plan" }).click();
  await expect(
    page.getByRole("button", { name: "Start my workout", exact: true }),
  ).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: fixedTime });
  await page.goto("/");
});

test("assessment, adaptive session, habits, calendar, and persistence work together", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await expect(
    page.getByRole("heading", { name: "A little stronger, every day." }),
  ).toBeVisible();
  await assess(page);
  await page
    .getByRole("button", { name: "Start my workout", exact: true })
    .click();
  const session = page.getByRole("dialog", {
    name: "Your session",
    exact: true,
  });
  for (let i = 0; i < 32; i++) {
    const next = session.getByRole("button", { name: "Record & continue" });
    if (!(await next.count())) break;
    await session
      .getByRole("button", { name: "Start timer", exact: true })
      .click();
    await page.clock.fastForward(61000);
    const reps = session.getByLabel("Reps completed");
    if (await reps.count()) await reps.fill("4");
    await next.click();
  }
  await expect(
    session.getByRole("heading", { name: "Stronger than when you started." }),
  ).toBeVisible();
  await session
    .getByLabel("A note for next time (optional)")
    .fill("Steady and comfortable.");
  await session.getByRole("button", { name: "Save my session" }).click();
  await expect(
    page.getByText("You have completed today’s session."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Overview", exact: true }).click();
  await page.getByRole("button", { name: "Add a glass" }).click();
  await page.getByRole("button", { name: "Log steps" }).click();
  await page.getByLabel("Steps today").fill("4200");
  await page.getByRole("button", { name: "Save steps" }).click();
  await page.getByRole("button", { name: "Log sleep" }).click();
  await page.getByLabel("Hours of sleep").fill("7.5");
  await page.getByRole("button", { name: "Save sleep" }).click();
  await page.reload();
  await expect(
    page.locator(".habit-value").filter({ hasText: "4,200" }),
  ).toBeVisible();
  await expect(
    page.locator(".habit-value").filter({ hasText: "7.5" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "My progress", exact: true }).click();
  await expect(page.getByText(/Steady and comfortable/)).toBeVisible();
  await expect(page.locator(".stat-value").first()).toHaveText("1sessions");
  await expect(page.locator(".integrated-metrics b").first()).toHaveText("1");
  const savedPractice = await page.evaluate(
    () => JSON.parse(localStorage.getItem("stronger-me-v1")).pelvic[0],
  );
  expect(savedPractice.cycles).toBe(3);
  expect(savedPractice.hold).toBe(3);
  await page.getByRole("button", { name: "My calendar", exact: true }).click();
  await page.locator(".calendar-day.today").click();
  await expect(
    page.getByRole("heading", { name: "You made time for you." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();
  expect(errors).toEqual([]);
});

test("pelvic practice is integrated, can be skipped, and preserves recovery", async ({
  page,
}) => {
  await expect(
    page
      .getByRole("navigation")
      .getByRole("button", { name: "Pelvic floor", exact: true }),
  ).toHaveCount(0);
  await assess(page);
  await expect(
    page
      .locator(".exercise-list")
      .getByText("Pelvic floor · Gentle lift", { exact: true }),
  ).toHaveCount(3);
  await page
    .getByRole("button", { name: "Start my workout", exact: true })
    .click();
  const session = page.getByRole("dialog", {
    name: "Your session",
    exact: true,
  });
  for (let i = 0; i < 20; i++) {
    if (
      await session
        .getByRole("button", { name: "Skip pelvic floor today" })
        .count()
    )
      break;
    await session.getByRole("button", { name: "Record & continue" }).click();
  }
  await expect(
    session.getByRole("heading", {
      name: "Pelvic floor · Settle in",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    session.getByRole("button", { name: "Record & continue" }),
  ).toBeDisabled();
  await session
    .getByRole("button", { name: "Start timer", exact: true })
    .click();
  await page.clock.fastForward(11000);
  await session.getByRole("button", { name: "Record & continue" }).click();
  await expect(
    session.getByRole("heading", {
      name: "Pelvic floor · Gentle lift",
      exact: true,
    }),
  ).toBeVisible();
  await session
    .getByRole("button", { name: "Skip pelvic floor today" })
    .click();
  await expect(
    session.getByRole("heading", { name: "Gentle side reach", exact: true }),
  ).toBeVisible();
  await session.getByRole("button", { name: "Record & continue" }).click();
  await session.getByRole("button", { name: "Record & continue" }).click();
  await session.getByRole("button", { name: "Save my session" }).click();
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("stronger-me-v1")),
  );
  expect(saved.pelvic).toHaveLength(0);
  expect(saved.history[0].exercises.some((e) => e.skipped)).toBe(true);
  // Existing practices from the previous version continue to enforce recovery.
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem("stronger-me-v1"));
    d.history = [];
    d.pelvic = [{ date: "2026-12-29", hold: 3, cycles: 3 }];
    localStorage.setItem("stronger-me-v1", JSON.stringify(d));
  });
  await page.reload();
  await expect(
    page
      .locator(".exercise-list")
      .getByText("Pelvic floor · Gentle lift", { exact: true }),
  ).toHaveCount(0);
});

test("mobile pages fit and keyboard dismissal works", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const name of [
    "Overview",
    "My workouts",
    "My progress",
    "My calendar",
    "Settings",
  ]) {
    await page.goto(`/#${encodeURIComponent(name)}`);
    await expect(page.locator("h1")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBeTruthy();
  }
  await page.getByRole("button", { name: "Install app", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("production service worker supports an offline cold reload", async ({
  page,
  context,
}) => {
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise((resolve) =>
        navigator.serviceWorker.addEventListener("controllerchange", resolve, {
          once: true,
        }),
      );
    return registration.active.state;
  });
  await page.getByRole("button", { name: "Add a glass" }).click();
  await context.setOffline(true);
  const range = await page.evaluate(async () => {
    const r = await fetch("/media/exercises/march.mp4", {
      headers: { Range: "bytes=0-99" },
    });
    return {
      status: r.status,
      length: (await r.arrayBuffer()).byteLength,
      contentRange: r.headers.get("content-range"),
    };
  });
  expect(range.status).toBe(206);
  expect(range.length).toBe(100);
  expect(range.contentRange).toMatch(/^bytes 0-99\//);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "A little stronger, every day." }),
  ).toBeVisible();
  await expect(page.locator(".habit-value").first()).toContainText("0.25");
  await page
    .getByRole("button", { name: "Find my starting point", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "A starting point. Not a finish line." }),
  ).toBeVisible();
});

test("source demonstrations load, pause, respect reduced motion, and stay available offline", async ({
  page,
  context,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "My workouts", exact: true }).click();
  await page
    .getByRole("button", { name: "Wall push-ups Form & guidance" })
    .click();
  const video = page.locator("video");
  await expect
    .poll(() => video.evaluate((v) => v.readyState))
    .toBeGreaterThanOrEqual(2);
  await expect.poll(() => video.evaluate((v) => v.paused)).toBe(true);
  await page.screenshot({
    path: "artifacts/source-movement-guide.png",
    fullPage: true,
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Play demonstration" }).click();
  await expect.poll(() => video.evaluate((v) => v.paused)).toBe(false);
  await page.getByRole("button", { name: "Pause demonstration" }).click();
  await expect.poll(() => video.evaluate((v) => v.paused)).toBe(true);
  await expect(
    page.getByRole("link", { name: "Focus Fitness / FlabFix" }),
  ).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise((r) =>
        navigator.serviceWorker.addEventListener("controllerchange", r, {
          once: true,
        }),
      );
  });
  await context.setOffline(true);
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page
    .getByRole("button", { name: "Bird-dog hold Form & guidance" })
    .click();
  await expect
    .poll(() => page.locator("video").evaluate((v) => v.readyState))
    .toBeGreaterThanOrEqual(2);
  await expect(
    page.getByRole("link", { name: "Healthline / RVO Health" }),
  ).toBeVisible();
});

test("dashboard screenshots at desktop and mobile sizes", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1080 });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: "artifacts/dashboard-desktop.png",
    fullPage: true,
    animations: "disabled",
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "artifacts/dashboard-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
});

test("profile, recurring reminders, and validated backups persist", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Settings & preferences" }).click();
  await page.getByLabel("What should we call you?").fill("Alex");
  await page.getByRole("button", { name: "Save profile", exact: true }).click();
  await page.getByRole("switch", { name: "In-app training reminders" }).click();
  await page.getByLabel("Your reminder time").fill("07:30");
  const calendarDownload = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Add to calendar", exact: true })
    .click();
  const calendarFile = await calendarDownload;
  const calendar = await readFile(await calendarFile.path(), "utf8");
  expect(calendar).toContain("RRULE:FREQ=WEEKLY;BYDAY=TU,WE,SA,SU");
  expect(calendar).toContain("BEGIN:VALARM");
  const backupDownload = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export backup", exact: true })
    .click();
  const backup = await backupDownload;
  const savedPath = await backup.path();
  expect(JSON.parse(await readFile(savedPath, "utf8")).name).toBe("Alex");
  await page.getByLabel("What should we call you?").fill("Changed");
  await page.getByRole("button", { name: "Save profile", exact: true }).click();
  await page.locator("input[type=file]").setInputFiles(savedPath);
  await expect(
    page.getByRole("button", { name: "Replace with backup" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Replace with backup" }).click();
  await page.reload();
  await expect(page.getByLabel("What should we call you?")).toHaveValue("Alex");
  await expect(
    page.getByRole("switch", { name: "In-app training reminders" }),
  ).toBeChecked();
  await expect(page.getByLabel("Your reminder time")).toHaveValue("07:30");
  await page.locator("input[type=file]").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"version":1,"history":[{}],"pelvic":[],"habits":{}}'),
  });
  await expect(page.getByRole("status")).toContainText(
    "Invalid workout history",
  );
  await expect(page.getByLabel("What should we call you?")).toHaveValue("Alex");
});
