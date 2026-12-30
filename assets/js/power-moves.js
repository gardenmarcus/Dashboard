/**
 * Strength Building (Convict Conditioning-style) workout logic.
 * Adapted from the original workout.js handoff into the window.MarcusCore-style
 * module pattern used across this app. No dependencies.
 * Dates are local "YYYY-MM-DD" strings, so time zones can't shift the day.
 */
window.PowerMoves = (() => {
  const WORKOUT_DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

  let planPromise = null;
  const loadPlan = () => {
    if (!planPromise) {
      planPromise = fetch('./assets/js/power-moves-plan.json')
        .then(res => res.json())
        .catch(() => null);
    }
    return planPromise;
  };

  /** Fresh start: every move at step 1, beginner. Save this per user. */
  const createProgress = plan => {
    const progress = {};
    plan.moves.forEach(m => {
      progress[m.id] = { step: 1, level: 'beginner', readyToLevelUp: false, completed: false };
    });
    return progress;
  };

  /** Fill in any moves missing from progress (e.g. plan updated with new moves). */
  const ensureProgress = (plan, progress) => {
    const base = progress && typeof progress === 'object' ? { ...progress } : {};
    let changed = !progress;
    plan.moves.forEach(m => {
      if (!base[m.id]) {
        base[m.id] = { step: 1, level: 'beginner', readyToLevelUp: false, completed: false };
        changed = true;
      }
    });
    return { progress: base, changed };
  };

  const findMove = (plan, moveId) => {
    const move = plan.moves.find(m => m.id === moveId);
    if (!move) throw new Error('Unknown move: ' + moveId);
    return move;
  };

  /** The step name and target a user is working on for one move. */
  const getCurrentTarget = (plan, progress, moveId) => {
    const move = findMove(plan, moveId);
    const position = progress[moveId];
    const step = position && move.steps[position.step - 1];
    const target = step && step.targets[position.level];
    if (!target) throw new Error('Invalid progress for: ' + moveId);
    return {
      moveId, moveName: move.name, step: step.step, stepName: step.name,
      isMaster: step.isMaster, level: position.level, target,
      readyToLevelUp: Boolean(position.readyToLevelUp),
      completed: Boolean(position.completed),
      totalSteps: move.steps.length
    };
  };

  /** Everything the dashboard needs to show for one day. */
  const getWorkoutForDate = (plan, progress, date) => {
    const p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    const utc = p && new Date(Date.UTC(+p[1], +p[2] - 1, +p[3]));
    if (!utc || utc.toISOString().slice(0, 10) !== date) {
      throw new Error('Date must be a valid YYYY-MM-DD: ' + date);
    }
    const day = WORKOUT_DAYS[utc.getUTCDay()];
    const entry = plan.schedule[day];
    return {
      date, day, isRestDay: entry.moves.length === 0,
      exercises: entry.moves.map(id => getCurrentTarget(plan, progress, id)),
      accessories: entry.accessories.slice()
    };
  };

  /**
   * results: one number per set (reps, or seconds for a hold), e.g. [25, 25].
   * For a range such as 2x10-30, the low end counts as meeting the target.
   */
  const meetsTarget = (target, results) => {
    const needed = target.type === 'hold' ? target.seconds : target.reps;
    return results.filter(n => n >= needed).length >= target.sets;
  };

  /**
   * Record a result. Returns new progress; never changes the original.
   * Meeting a target unlocks the next level but does NOT move the user up.
   * Once unlocked, it stays unlocked until the user chooses levelUp().
   */
  const recordResult = (plan, progress, moveId, results) => {
    const current = getCurrentTarget(plan, progress, moveId);
    const met = meetsTarget(current.target, results);
    const next = JSON.parse(JSON.stringify(progress));
    if (met && current.level === 'elite') next[moveId].completed = true;
    else if (met) next[moveId].readyToLevelUp = true;
    return { metTarget: met, readyToLevelUp: Boolean(next[moveId].readyToLevelUp), progress: next };
  };

  /** Call only when the user chooses to move up. Moves one level. */
  const levelUp = (plan, progress, moveId) => {
    const current = getCurrentTarget(plan, progress, moveId);
    if (!current.readyToLevelUp) throw new Error('Target not met yet for: ' + moveId);
    let step = current.step;
    let level;
    if (current.level === 'beginner') level = 'intermediate';
    else if (current.level === 'intermediate') level = current.isMaster ? 'elite' : 'progression';
    else { step += 1; level = 'beginner'; }
    const next = JSON.parse(JSON.stringify(progress));
    next[moveId] = { step, level, readyToLevelUp: false, completed: false };
    return next;
  };

  /** Manually set a move to a specific step/level (user override). */
  const setStepLevel = (plan, progress, moveId, step, level) => {
    const move = findMove(plan, moveId);
    const stepNum = Math.max(1, Math.min(move.steps.length, Number(step) || 1));
    const stepDef = move.steps[stepNum - 1];
    const safeLevel = stepDef.targets[level] ? level : 'beginner';
    const next = JSON.parse(JSON.stringify(progress));
    next[moveId] = { step: stepNum, level: safeLevel, readyToLevelUp: false, completed: false };
    return next;
  };

  const levelsForStep = (plan, moveId, step) => {
    const move = findMove(plan, moveId);
    const stepDef = move.steps[Math.max(1, Math.min(move.steps.length, Number(step) || 1)) - 1];
    return Object.keys(stepDef.targets);
  };

  return {
    WORKOUT_DAYS, loadPlan, createProgress, ensureProgress, findMove,
    getCurrentTarget, getWorkoutForDate, meetsTarget, recordResult, levelUp,
    setStepLevel, levelsForStep
  };
})();
