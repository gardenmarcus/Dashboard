/**
 * Power Moves workout logic. No dependencies, network calls or storage.
 * Runs in a browser, Node, or Google Apps Script.
 * Pass in the parsed contents of workout-plan.json as `plan`.
 * Dates are local "YYYY-MM-DD" strings, so time zones can't shift the day.
 */
var WORKOUT_DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

/** Fresh start: every move at step 1, beginner. Save this per user. */
function createProgress(plan) {
  var progress = {};
  plan.moves.forEach(function (m) {
    progress[m.id] = { step: 1, level: "beginner", readyToLevelUp: false, completed: false };
  });
  return progress;
}

function findMove(plan, moveId) {
  var move = plan.moves.filter(function (m) { return m.id === moveId; })[0];
  if (!move) throw new Error("Unknown move: " + moveId);
  return move;
}

/** The step name and target a user is working on for one move. */
function getCurrentTarget(plan, progress, moveId) {
  var move = findMove(plan, moveId);
  var position = progress[moveId];
  var step = position && move.steps[position.step - 1];
  var target = step && step.targets[position.level];
  if (!target) throw new Error("Invalid progress for: " + moveId);
  return {
    moveId: moveId, moveName: move.name, step: step.step, stepName: step.name,
    isMaster: step.isMaster, level: position.level, target: target,
    readyToLevelUp: Boolean(position.readyToLevelUp),
    completed: Boolean(position.completed)
  };
}

/** Everything the dashboard needs to show for one day. */
function getWorkoutForDate(plan, progress, date) {
  var p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  var utc = p && new Date(Date.UTC(+p[1], +p[2] - 1, +p[3]));
  if (!utc || utc.toISOString().slice(0, 10) !== date) {
    throw new Error("Date must be a valid YYYY-MM-DD: " + date);
  }
  var day = WORKOUT_DAYS[utc.getUTCDay()];
  var entry = plan.schedule[day];
  return {
    date: date, day: day, isRestDay: entry.moves.length === 0,
    exercises: entry.moves.map(function (id) { return getCurrentTarget(plan, progress, id); }),
    accessories: entry.accessories.slice()
  };
}

/**
 * results: one number per set (reps, or seconds for a hold), e.g. [25, 25].
 * For a range such as 2x10-30, the low end counts as meeting the target.
 */
function meetsTarget(target, results) {
  var needed = target.type === "hold" ? target.seconds : target.reps;
  return results.filter(function (n) { return n >= needed; }).length >= target.sets;
}

/**
 * Record a result. Returns new progress; never changes the original.
 * Meeting a target unlocks the next level but does NOT move the user up.
 * Once unlocked, it stays unlocked until the user chooses levelUp().
 */
function recordResult(plan, progress, moveId, results) {
  var current = getCurrentTarget(plan, progress, moveId);
  var met = meetsTarget(current.target, results);
  var next = JSON.parse(JSON.stringify(progress));
  if (met && current.level === "elite") next[moveId].completed = true;
  else if (met) next[moveId].readyToLevelUp = true;
  return { metTarget: met, readyToLevelUp: Boolean(next[moveId].readyToLevelUp), progress: next };
}

/** Call only when the user chooses to move up. Moves one level. */
function levelUp(plan, progress, moveId) {
  var current = getCurrentTarget(plan, progress, moveId);
  if (!current.readyToLevelUp) throw new Error("Target not met yet for: " + moveId);
  var step = current.step;
  var level;
  if (current.level === "beginner") level = "intermediate";
  else if (current.level === "intermediate") level = current.isMaster ? "elite" : "progression";
  else { step += 1; level = "beginner"; }
  var next = JSON.parse(JSON.stringify(progress));
  next[moveId] = { step: step, level: level, readyToLevelUp: false, completed: false };
  return next;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    createProgress: createProgress, getCurrentTarget: getCurrentTarget,
    getWorkoutForDate: getWorkoutForDate, meetsTarget: meetsTarget, recordResult: recordResult,
    levelUp: levelUp
  };
}
