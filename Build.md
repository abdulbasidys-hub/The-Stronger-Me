# The Stronger Me

### Personal Fitness PWA | BUILD.md

## 1. Overview

The Stronger Me is a personal fitness PWA designed to improve endurance, stamina, pelvic floor strength, general health, and physique through equipment-free calisthenics.

**Tech Stack:** React + Vite, JavaScript, CSS, IndexedDB/localStorage.

## 2. User Profile

- Age: 26
- Injuries/limitations: None reported
- Equipment: None
- Workout frequency: 4 days/week
- Workout days: Saturday, Sunday, Tuesday, Wednesday
- Intensity: Challenging, adaptive progression
- Workout time: Flexible

## 3. Baseline Assessment

Before generating regular workout plans, the app must conduct a progressive fitness assessment covering:

- Cardiovascular endurance
- Upper-body strength
- Lower-body strength
- Core strength
- Flexibility and mobility
- Pelvic floor strength and control

The app must determine the user's baseline through guided exercises, recording repetitions, duration, and perceived difficulty.

Assessments must be safe, beginner-aware, and not require maximum-effort testing.

## 4. Workout Engine

Generate personalized daily workouts based on:

- Baseline results
- Previous workout performance
- Progression history
- User feedback and difficulty

Priorities:

1. Endurance and stamina
2. Pelvic floor and sexual wellness
3. General health and fitness
4. Strength and muscle growth
5. Core, flexibility, and mobility

Include progressive overload, warm-ups, cooldowns, and appropriate exercise variations.

## 5. Integrated Pelvic Floor Training

Include pelvic floor practice within the regular workout flow, with no separate navigation section. Keep completion and hold progression in the general progress view. Include:

- Timed contractions
- Relaxation periods
- Gradual progression
- Proper technique instructions
- Rest between sessions

Avoid excessive contractions and prioritize complete relaxation.

## 6. Tracking

- Workout completion tracking
- Daily and weekly streaks
- Workout calendar and history
- Exercise-specific progression
- Daily step counter integration
- Health habit tracking: hydration, sleep, and walking
- Personal fitness dashboard

## 7. Reminders & Accountability

Workout reminders on:

- Saturday
- Sunday
- Tuesday
- Wednesday

Include persistent streak tracking, motivational nudges, and accountability notifications to combat procrastination.

## 8. PWA Requirements

- Installable on iphone
- Offline functionality
- Responsive mobile-first UI
- Persistent local data
- Service worker caching
- Notification support
- Health Connect integration for phone step tracking where technically supported

## 9. Design

A clean, modern, athletic interface.

Use existing exercise video demonstrations, inspected for the exact movement, instead of creating body animations. Preserve source movement and source credits; provide play/pause controls, reduced-motion support, and offline availability.

The app should feel like a personal fitness coach: challenging, motivating, and progress-focused.

## 10. Core Principle

The app must never generate arbitrary workouts.

Every workout must be informed by the user's baseline, progression, recovery, and previous performance.

The objective is sustainable, measurable improvement toward becoming The Stronger Me.
