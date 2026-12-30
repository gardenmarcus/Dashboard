# Power Moves workout: developer handoff

- `workout-plan.json`: 6 moves, 10 steps each (step 10 is Master), all targets, weekly schedule
- `workout.js`: today's workout, result checks and optional level-up; no dependencies

## Use

```js
// Node shown. In a browser or Apps Script, load workout.js as a plain script
// and parse the JSON yourself.
const plan = require("./workout-plan.json");
const workout = require("./workout.js");

let progress = workout.createProgress(plan);           // first run only
const today = workout.getWorkoutForDate(plan, progress, "2027-01-04");
// today.exercises[0]: Pushup, step 1 "Wall", beginner, target "1x10"

const result = workout.recordResult(plan, progress, "pushup", [10]);
progress = result.progress;                            // save this

// Only when Marcus taps "Move up":
if (result.readyToLevelUp) {
  progress = workout.levelUp(plan, progress, "pushup"); // save this
}
```

## What the app must supply

- **Storage:** save `progress` per user, plus a log row per result: date, move id, step, level, results. Write locally first and sync later so logging works offline.
- **Date:** the user's local date as `YYYY-MM-DD`.
- **UI:** today's exercises, a result entry for each set, a "Move up" button shown when `readyToLevelUp` is true, and a manual way to set step and level.

## Rules

- **Moving up is optional.** Meeting a target unlocks the next level. Marcus stays put until he chooses to move up.
- **Calf, grip and neck work are strengthening only.** Show them by name with no rep goal (`hasTarget: false`).
- **Two printed targets were typos.** Corrected values are in the plan; the originals are listed under `corrections` in the JSON.
