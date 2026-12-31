window.MarcusRender = (() => {
  const { $, esc, ymd, fmtTime, CATS, dot } = window.MarcusCore;
  const ui = window.MarcusSections;
  const isWorkoutItem = i => i.kind === 'workout' || (i.kind === 'event' && i.cat === 'body');
  const safeHref = url => {
    const raw = String(url || '').trim();
    if (!raw) return '';
    if (/^\s*javascript:/i.test(raw)) return '';
    return esc(raw);
  };

  function createRenderer(state) {
    const getSubtasks = i => Array.isArray(i.subtasks) ? i.subtasks : [];
    const subtasksPanel = (i, { forceOpen } = {}) => {
      const subtasks = getSubtasks(i);
      const doneCount = subtasks.filter(s => s.done).length;
      const open = forceOpen || !!state.subtaskOpen[i.id];
      const draft = state.subtaskDraft[i.id] || '';
      const progress = subtasks.length ? `<span class="sub-meta">${doneCount}/${subtasks.length}</span>` : '<span class="sub-meta">0</span>';
      const subItems = subtasks.length
        ? `<ul class="sub-list">${subtasks.map(s => `<li class="${s.done ? 'done' : ''}"><button type="button" class="chk sm ${s.done ? 'on' : ''}" data-sub-done="${esc(i.id)}" data-sub-id="${esc(s.id)}" aria-label="Mark subtask done"></button><button type="button" class="sub-edit" data-sub-edit="${esc(i.id)}" data-sub-id="${esc(s.id)}" aria-label="Edit subtask">${esc(s.title || '')}</button><button type="button" class="sub-del" data-sub-del="${esc(i.id)}" data-sub-id="${esc(s.id)}" aria-label="Delete subtask">×</button></li>`).join('')}</ul>`
        : '<p class="muted sub-empty">No subtasks yet.</p>';
      const toggleBtn = forceOpen ? '' : `<button type="button" class="sub-toggle" data-sub-toggle="${esc(i.id)}">${open ? 'Hide steps' : 'Show steps'}</button>`;
      return `<div class="sub-wrap ${open ? 'open' : ''}"><div class="sub-head">${toggleBtn}${progress}<button type="button" class="sub-add" data-sub-open-add="${esc(i.id)}">+ Step</button></div>${open ? `${subItems}<div class="sub-add-row"><input type="text" data-sub-input="${esc(i.id)}" placeholder="Add a step" value="${esc(draft)}"><button type="button" class="save" data-sub-save="${esc(i.id)}">Save</button><button type="button" data-sub-cancel="${esc(i.id)}">Cancel</button></div>` : ''}</div>`;
    };

    function renderProj() {
      if (!state.openProj) return;
      const p = state.items.find(x => x.id === state.openProj);
      if (!p) {
        $('pdlg').open && $('pdlg').close();
        state.openProj = null;
        return;
      }
      $('pTitle').textContent = p.title;
      $('pNote').textContent = p.note || '';

      const mine = state.items.filter(i => i.kind !== 'project' && i.project === p.title);
      const op = mine.filter(i => !i.done).sort((a, b) => (a.date || '9').localeCompare(b.date || '9'));
      const dn = mine.filter(i => i.done);
      const r = i => ui.row(i, {
        lead: i.kind === 'task' || i.kind === 'someday' ? ui.checkbox(i, esc) : `<span aria-hidden="true" style="color:var(--sun);font-size:20px">${i.kind === 'watch' ? '◆' : '●'}</span>`,
        tag: i.date ? state.when(i.date) : '',
        lateClass: i.date && i.date < state.TODAY && i.kind === 'task' ? 'late' : '',
        esc,
        dot,
        today: state.TODAY
      });

      $('pOpen').innerHTML = ui.list(op, r, 'No open tasks in this project yet.');
      $('pDoneSum').textContent = `Finished (${dn.length})`;
      $('pDone').innerHTML = ui.list(dn, r, 'Nothing finished yet.');
    }

    function render() {
      const open = state.items.filter(i => !i.done);
      const projects = state.items.filter(i => i.kind === 'project' && !i.done).sort((a, b) => a.title.localeCompare(b.title));
      const sched = open
        .filter(i => (i.kind === 'event' && i.date && state.dayDiff(i.date) >= 0) ||
          ((i.kind === 'workout' || i.kind === 'call') && i.date && state.dayDiff(i.date) >= 0 && state.dayDiff(i.date) <= 3))
        .sort((a, b) => (a.date + (a.time || '99')).localeCompare(b.date + (b.time || '99')));
      const habitsToday = state.habits.filter(h => h.active !== false && h.scheduledOn === state.TODAY);
      const habitSchedItems = habitsToday.map(h => ({
        id: 'habit:' + h.id,
        kind: 'habit',
        title: h.name,
        cat: h.cat,
        time: h.time || null,
        date: state.TODAY,
        done: state.hlog.some(l => l.habit === h.id && l.date === state.TODAY),
        _habitId: h.id
      }));
      const schedAll = [...sched, ...habitSchedItems].sort((a, b) => (a.date + (a.time || '99')).localeCompare(b.date + (b.time || '99')));
      const schedWindow = schedAll.filter(i => state.dayDiff(i.date) <= 14);
      const schedDisplay = schedWindow.slice(0, 8);
      const schedCount = schedWindow.length;
      const schedToday = schedAll.filter(i => i.date === state.TODAY);
      const allTasks = open.filter(i => i.kind === 'task' && (!i.date || i.date <= state.TODAY)).sort((a, b) => (a.date || '9').localeCompare(b.date || '9'));
      const openTasks = open.filter(i => i.kind === 'task').sort((a, b) => (a.date || '9').localeCompare(b.date || '9'));
      const tasks = state.filter === 'all'
        ? allTasks
        : state.filter === 'everything'
          ? openTasks
          : openTasks.filter(t => (t.cat || '') === state.filter);
      const laterCount = openTasks.length - allTasks.length;
      const watch = open.filter(i => i.kind === 'watch').sort((a, b) => (a.date || '9').localeCompare(b.date || '9'));
      const someday = open.filter(i => i.kind === 'someday').sort((a, b) => (a.date || '9').localeCompare(b.date || '9'));
      const calls = open.filter(i => i.kind === 'call').sort((a, b) => (a.date || '9').localeCompare(b.date || '9'));
      const soon = open.filter(i => (i.kind === 'task' || i.kind === 'event' || i.kind === 'workout') && i.date && state.dayDiff(i.date) > 0 && state.dayDiff(i.date) <= 7).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
      const doneToday = state.items.filter(i => i.done && i.doneOn === state.TODAY && i.kind !== 'project').length;

      const parts = [];
      parts.push(schedCount ? `${schedCount} thing${schedCount > 1 ? 's' : ''} on the schedule` : 'nothing on the schedule');
      const lateAll = allTasks.filter(t => t.date && t.date < state.TODAY).length;
      parts.push(`${allTasks.length} task${allTasks.length === 1 ? '' : 's'} to do${lateAll ? ` (${lateAll} overdue)` : ''}`);
      parts.push(`${projects.length} project${projects.length === 1 ? '' : 's'} growing`);
      const ws = watch.filter(w => !w.date || state.dayDiff(w.date) <= 45).length;
      $('sum').textContent = state.items.length ? `You have ${parts.join(', ')}, and ${ws} thing${ws === 1 ? '' : 's'} to keep an eye on.` : 'Nothing planted yet. Add your first task above.';
      if (someday.length) $('sum').textContent += ` Plus ${someday.length} for when time opens up.`;

      const say = [];
      const hr = new Date().getHours();
      const who = state.userName || 'Marcus';
      say.push(`${hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening'}, ${who}. Today is ${new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}, and it's ${new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}.`);
      say.push(schedToday.length ? `On your schedule today: ${schedToday.map(s => (s.time ? fmtTime(s.time) + ', ' : '') + s.title).join('. ')}.` : 'No events scheduled for today.');
      if (!schedToday.length && schedAll.length) {
        const nextEv = schedAll[0];
        say.push(`Your next event is ${nextEv.title}, ${state.when(nextEv.date).toLowerCase()}${nextEv.time ? ` at ${fmtTime(nextEv.time)}` : ''}.`);
      }
      const fz = state.items.find(i => i.kind === 'task' && i.focusOn === state.TODAY && !i.done);
      if (fz) say.push(`Your one thing today: ${fz.title}.`);
      if (allTasks.length) {
        const byCat = CATS.map(c => [c[1], allTasks.filter(t => t.cat === c[0]).length]).filter(x => x[1]);
        say.push(`You have ${allTasks.length} task${allTasks.length === 1 ? '' : 's'}${byCat.length ? ': ' + byCat.map(x => `${x[1]} in ${x[0].toLowerCase()}`).join(', ') : ''}.`);
        if (lateAll) say.push(`${lateAll} ${lateAll === 1 ? 'is' : 'are'} overdue.`);
        say.push(`First up: ${allTasks.slice(0, 3).map(t => t.title).join('. ')}.`);
      } else {
        say.push('Your to-do list is clear.');
      }

      const soonWatch = watch.filter(w => w.date && state.dayDiff(w.date) <= 30);
      if (soonWatch.length) say.push(`Keep an eye on: ${soonWatch.map(w => w.title + ', ' + state.when(w.date).toLowerCase()).join('. ')}.`);
      if (someday.length) say.push(`When-possible list has ${someday.length} item${someday.length === 1 ? '' : 's'}.`);

      const weekStart = state.weekStartDate();
      const weekEnd = state.addDays(weekStart, 6);
      const wsY = ymd(weekStart), weY = ymd(weekEnd);
      const workoutsWeek = state.items
        .filter(i => isWorkoutItem(i) && i.date && i.date >= wsY && i.date <= weY)
        .sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
      const workoutsDone = workoutsWeek.filter(i => i.done).length;
      if (workoutsWeek.length) {
        say.push(`You have ${workoutsWeek.length} workout session${workoutsWeek.length === 1 ? '' : 's'} this week, with ${workoutsDone} complete.`);
      }

      const wk0 = weekStart;
      const wsS = ymd(wk0);
      const weS = ymd(state.addDays(wk0, 6));
      const hs = state.habits.filter(h => h.active !== false).sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || a.name.localeCompare(b.name));
      const cnt = h => state.hlog.filter(l => l.habit === h.id && l.date >= wsS && l.date <= weS).length;
      const today = h => state.hlog.some(l => l.habit === h.id && l.date === state.TODAY);
      const fmtShort = d => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      $('hweek').textContent = fmtShort(wk0) + ' – ' + fmtShort(state.addDays(wk0, 6));

      const habitsHTML = hs.length
        ? hs.map((h, hIndex) => {
            const n = cnt(h);
            const g = h.goal || 0;
            const pips = g ? Array.from({ length: Math.max(g, n) }, (_, k) => `<span class="pip ${k < n ? 'on' : ''}"></span>`).join('') : '';
            const reorder = `<span class="hreorder" data-habit-id="${esc(h.id)}" role="button" aria-label="Drag to reorder ${esc(h.name)}">≡</span>`;
            const histOpen = !!state.habitLogOpen[h.id];
            const histLogs = state.hlog.filter(l => l.habit === h.id).sort((a, b) => (b.at || b.date).localeCompare(a.at || a.date)).slice(0, 20);
            const histItems = histLogs.length
              ? `<ul class="hlog-list">${histLogs.map(l => {
                  const when = state.when(l.date);
                  const timeStr = l.at ? new Date(l.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '';
                  return `<li><span class="hlog-date">${esc(when)}${timeStr ? ` · ${esc(timeStr)}` : ''}</span><button type="button" class="hlog-note" data-hlog-note="${esc(l.id)}">${l.note ? esc(l.note) : '+ Note'}</button><button type="button" class="hlog-del" data-hlog-del="${esc(l.id)}" aria-label="Delete this log">×</button></li>`;
                }).join('')}</ul>`
              : '<p class="muted hlog-empty">No history yet.</p>';
            const histPanel = `<div class="hlog-wrap ${histOpen ? 'open' : ''}"><button type="button" class="hlog-toggle" data-habit-history="${esc(h.id)}">${histOpen ? 'Hide history' : 'Show history'}</button>${histOpen ? histItems : ''}</div>`;
            const scheduledToday = h.scheduledOn === state.TODAY;
            const scheduleBtn = `<button type="button" class="planbtn ${scheduledToday ? 'on' : ''}" data-habit-schedule-toggle="${esc(h.id)}" aria-label="${scheduledToday ? 'Remove from today’s schedule' : 'Add to today’s schedule'}">${scheduledToday ? 'On schedule' : '+ Today'}</button>`;
            const timeTag = h.time ? `<small class="htime">${esc(fmtTime(h.time))}</small>` : '';
            return `<div class="hrow">${reorder}<button type="button" class="hname" data-habit="${esc(h.id)}">${dot(h.cat)}<span>${esc(h.name)}${timeTag}${today(h) ? ' <small>· today ✓</small>' : ''}</span></button>${g ? `<span class="pips" aria-hidden="true">${pips}</span>` : '<span></span>'}<span style="display:flex;align-items:center;gap:10px">${scheduleBtn}<span class="hcount ${g && n >= g ? 'met' : ''}">${g ? `${n} of ${g}` : `${n} this week`}</span><span class="hbtns"><button type="button" class="hb" data-hminus="${esc(h.id)}" aria-label="Undo one ${esc(h.name)}" ${n ? '' : 'disabled'}>−</button><button type="button" class="hb plus" data-hplus="${esc(h.id)}" aria-label="Log ${esc(h.name)}">+</button></span></span>${histPanel}</div>`;
          }).join('')
        : '<p class="muted" style="margin:10px 0">No habits yet.</p>';

      $('habits').innerHTML = habitsHTML;
      state.hView = { html: habitsHTML, met: hs.filter(h => h.goal && cnt(h) >= h.goal).length, total: hs.filter(h => h.goal).length };

      const goalH = hs.filter(h => h.goal);
      if (goalH.length) {
        const left = goalH.filter(h => cnt(h) < h.goal);
        say.push(left.length ? `Habits this week: ${left.map(h => `${h.name}, ${cnt(h)} of ${h.goal}`).join('. ')}.` : 'You’ve hit every habit goal this week.');
      }

      state.spoken = say.join(' ');
      const tot = doneToday + allTasks.length + schedToday.length;
      const p = tot ? Math.round((doneToday / tot) * 100) : 0;
      $('pct').textContent = doneToday;
      $('arc').style.strokeDashoffset = 263.9 * (1 - p / 100);

      const row = (i, lead, tag, lateCls) => ui.row(i, { lead, tag, lateClass: lateCls || '', esc, dot, today: state.TODAY });
      const chk = i => ui.checkbox(i, esc);

      // Today's plan: tasks you've chosen to work on today, in the order you want to tackle them.
      // Anything left unfinished rolls forward automatically (planOn <= TODAY still counts as "in the plan").
      const planToday = state.items
        .filter(i => i.kind === 'task' && !i.done && i.planOn && i.planOn <= state.TODAY)
        .sort((a, b) => (a.planOrder ?? 99) - (b.planOrder ?? 99));
      $('todayPlan').innerHTML = planToday.length
        ? planToday.map(i => `<div class="prow" data-plan-id="${esc(i.id)}"><span class="preorder" data-plan-handle="${esc(i.id)}" role="button" aria-label="Drag to reorder ${esc(i.title)}">≡</span><button class="chk" data-done="${esc(i.id)}" aria-label="Mark done"></button><button type="button" class="ttl" data-edit="${esc(i.id)}"><span>${dot(i.cat)}${esc(i.title)}</span>${i.date && i.date < state.TODAY ? `<small class="late">${esc(state.when(i.date))}</small>` : ''}</button><button type="button" class="plan-remove" data-plan-remove="${esc(i.id)}" aria-label="Remove from today’s plan">✕</button></div>`).join('')
        : '<div class="empty">Nothing planned yet. Tap “+ Today” on any task to add it here.</div>';
      const noteSchedToday = schedToday.map(s => (s.time ? fmtTime(s.time) + ' ' : '') + s.title).join(', ');
      $('planSchedNote').textContent = noteSchedToday ? `Also on schedule: ${noteSchedToday}` : '';

      const schedRow = i => i.kind === 'habit'
        ? `<li class="${i.done ? 'done' : ''}"><button type="button" class="chk ${i.done ? 'on' : ''}" data-habit-log-toggle="${esc(i._habitId)}" aria-label="Log ${esc(i.title)}"></button><div class="ttlwrap"><button type="button" class="ttl" data-habit="${esc(i._habitId)}"><span>${dot(i.cat)}${esc(i.title)}</span></button></div><span class="tagw"><span class="tag">🔁 ${esc(i.time ? fmtTime(i.time) : 'Anytime')}</span><button type="button" class="plan-remove" data-habit-unschedule="${esc(i._habitId)}" aria-label="Remove from today’s schedule">✕</button></span></li>`
        : row(i, `<span class="time">${i.kind === 'workout' ? '💪 ' : i.kind === 'call' ? '📞 ' : ''}${esc(i.time ? fmtTime(i.time) : 'All day')}</span>`, i.date ? state.when(i.date) : '');

      $('sched').innerHTML = ui.list(
        schedDisplay,
        schedRow,
        'Nothing on the schedule yet. Add one with the Schedule type or import Outlook events.'
      );
      if (schedWindow.length > schedDisplay.length) {
        const remaining = schedWindow.length - schedDisplay.length;
        $('sched').innerHTML += `<p class="muted" style="font-size:14px;margin:8px 2px 0">Showing next ${schedDisplay.length} events in the next 14 days. ${remaining} more in this range. Use the Schedule tile for full list.</p>`;
      } else if (schedAll.length > schedWindow.length) {
        $('sched').innerHTML += `<p class="muted" style="font-size:14px;margin:8px 2px 0">Showing events for the next 14 days. Use the Schedule tile for later dates.</p>`;
      }
      const counts = {};
      for (const t of openTasks) {
        const k = t.cat || '';
        counts[k] = (counts[k] || 0) + 1;
      }

      $('chips').innerHTML = `<button class="chip ${state.filter === 'everything' ? 'on' : ''}" data-filter="everything">All ${openTasks.length}</button>` +
        `<button class="chip ${state.filter === 'all' ? 'on' : ''}" data-filter="all">Due now ${allTasks.length}</button>` +
        CATS.filter(c => counts[c[0]]).map(c => `<button class="chip ${state.filter === c[0] ? 'on' : ''}" data-filter="${c[0]}"><span class="dot" style="background:${c[2]}"></span>${c[1]} ${counts[c[0]]}</button>`).join('') +
        (counts[''] ? `<button class="chip ${state.filter === '' ? 'on' : ''}" data-filter="">No category ${counts['']}</button>` : '');

      const taskRow = i => {
        const subPanel = subtasksPanel(i);
        return ui.row(i, { lead: chk(i), tag: i.date ? state.when(i.date) : '', lateClass: i.date && i.date < state.TODAY ? 'late' : '', esc, dot, today: state.TODAY, extra: subPanel });
      };
      const laterNote = state.filter === 'all' && laterCount ? `<p class="muted" style="font-size:14px;margin:4px 0 0">${laterCount} more task${laterCount === 1 ? '' : 's'} dated later. Tap All to see everything at once.</p>` : '';

      if (!tasks.length) {
        const sideWrap = $('tasksAllSideWrap');
        if (sideWrap) sideWrap.hidden = true;
        const side = $('tasksAllSide');
        if (side) side.innerHTML = '';
        $('tasks').innerHTML = '<div class="empty">All clear. Nothing due here today.</div>' + laterNote;
      } else {
        const groups = [...CATS.map(c => [c[0], c[1]]), ['', 'No category']]
          .map(([k, n]) => [k, n, tasks.filter(t => (t.cat || '') === k)])
          .filter(g => g[2].length);
        const qInput = `<div class="quick-add-inline"><input data-quick-add-input type="text" placeholder="Quick add to this category" value="${esc(state.quickAddText || '')}"><button type="button" class="save" data-quick-add-save>Save</button><button type="button" data-quick-add-cancel>Cancel</button></div>`;
        const renderGroups = gs => gs.map(([k, n, arr]) => `<div class="grp"><div class="grp-head"><h3>${dot(k)}${esc(n)} <span class="c">${arr.length}</span></h3><button type="button" class="qadd-btn" data-quick-add-cat="${esc(k)}">+ Add</button></div>${state.quickAddCat === k ? qInput : ''}<ul class="list">${arr.map(taskRow).join('')}</ul></div>`).join('');

        let leftGroups = groups;
        let rightGroups = [];
        if (state.filter === 'everything' && groups.length > 1) {
          const split = Math.ceil(groups.length / 2);
          leftGroups = groups.slice(0, split);
          rightGroups = groups.slice(split);
        }

        $('tasks').innerHTML = renderGroups(leftGroups) + laterNote;

        const sideWrap = $('tasksAllSideWrap');
        const side = $('tasksAllSide');
        if (sideWrap && side) {
          if (state.filter === 'everything' && rightGroups.length) {
            sideWrap.hidden = false;
            side.innerHTML = renderGroups(rightGroups);
          } else {
            sideWrap.hidden = true;
            side.innerHTML = '';
          }
        }
      }

      const sectionQuickAdd = section => state.quickSection === section
        ? `<div class="quick-add-inline"><input data-section-add-input type="text" placeholder="Quick add" value="${esc(state.quickSectionText || '')}"><button type="button" class="save" data-section-add-save>Save</button><button type="button" data-section-add-cancel>Cancel</button></div>`
        : '';

      $('watch').innerHTML = sectionQuickAdd('watch') + ui.list(watch, i => row(i, `<span aria-hidden="true" style="color:var(--sun);font-size:20px">◆</span>`, i.date ? state.when(i.date) : '', i.date && state.dayDiff(i.date) <= 7 ? 'late' : ''), 'Nothing to watch right now.');
      $('soon').innerHTML = sectionQuickAdd('soon') + ui.list(soon, i => row(i, i.kind === 'task' ? chk(i) : `<span class="time" style="font-size:15px">${esc(fmtTime(i.time) || '—')}</span>`, state.when(i.date)), 'Nothing dated in the next 7 days.');
      $('someday').innerHTML = sectionQuickAdd('someday') + ui.list(someday, i => row(i, chk(i), i.date ? state.when(i.date) : 'When possible'), 'Nothing parked in the when-possible list.');
      const callRow = i => {
        const phone = i.phone ? `<a class="wlink" href="tel:${esc(i.phone.replace(/[^0-9+]/g, ''))}">${esc(i.phone)} ↗</a>` : '';
        return ui.row(i, { lead: chk(i), tag: i.date ? state.when(i.date) : '', lateClass: i.date && i.date < state.TODAY ? 'late' : '', esc, dot, today: state.TODAY, extra: phone });
      };
      $('calls').innerHTML = sectionQuickAdd('call') + ui.list(calls, callRow, 'No calls to make right now.');

      $('wWeek').textContent = wk0.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' – ' + weekEnd.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      const habitChoices = hs.filter(h => h.active !== false);
      $('wHabitLink').innerHTML = '<option value="">Don’t auto-log habit</option>' + habitChoices.map(h => `<option value="${esc(h.id)}">${esc(h.name)}</option>`).join('');
      $('wHabitLink').value = state.settings.workoutHabit || '';
      $('wMeta').textContent = `${workoutsDone}/${workoutsWeek.length || 0} completed this week`;

      const dayCards = Array.from({ length: 7 }, (_, idx) => {
        const d = state.addDays(wk0, idx);
        const key = ymd(d);
        const sessions = workoutsWeek.filter(w => w.date === key);
        const label = d.toLocaleDateString(undefined, { weekday: 'short' });
        const dLabel = d.toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' });
        const listHtml = sessions.length
          ? `<div class="wsesh">${sessions.map(s => {
              const href = safeHref(s.link);
              const linkUi = href
                ? `<a class="wlink" href="${href}" target="_blank" rel="noopener noreferrer">Open link ↗</a>`
                : `<button type="button" class="wlink" data-edit="${esc(s.id)}">+ Add link</button>`;
              const sNote = s.note ? `<div class="note-wrap"><small>${esc(s.note)}</small><button type="button" class="note-toggle" data-note-toggle hidden>See more</button></div>` : '';
              return `<div class="witem ${s.done ? 'done' : ''}">${chk(s)}<div class="ttlwrap"><button class="ttl" data-edit="${esc(s.id)}"><span>${esc(s.title)}</span></button>${sNote}</div><span class="time">${esc(fmtTime(s.time) || 'Anytime')}</span>${linkUi}</div>`;
            }).join('')}</div>`
          : '<p class="wrest">Recovery / rest day</p>';
        const addingHere = state.quickWorkoutDate === key;
        const quickAddRow = addingHere
          ? `<div class="quick-add-inline wq-add"><input type="text" data-wq-input="${esc(key)}" placeholder="Workout title" value="${esc(state.quickWorkoutTitle || '')}"><input type="time" data-wq-time="${esc(key)}" value="${esc(state.quickWorkoutTime || '')}" aria-label="Time"><button type="button" class="save" data-wq-save="${esc(key)}">Save</button><button type="button" data-wq-cancel="${esc(key)}">Cancel</button></div>`
          : '';
        return `<article class="wday"><div class="whead"><h3>${label} <b>${dLabel}</b></h3><button type="button" class="wq-open" data-wq-open="${esc(key)}">+ Add</button></div>${listHtml}${quickAddRow}</article>`;
      }).join('');
      $('workouts').innerHTML = `<div class="work-grid">${dayCards}</div>`;

      renderPowerMoves();

      $('projs').innerHTML = sectionQuickAdd('project') + (projects.length ? projects.map(pj => ui.projectCard(pj, open, esc)).join('') : '<div class="empty">No projects yet.</div>');

      const catLabel = k => { const c = CATS.find(x => x[0] === k); return c ? c[1] : 'zzz'; };
      const [doneSortField, doneSortDir] = (state.doneSort || 'doneOn-desc').split('-');
      const doneSortKey = i => {
        if (doneSortField === 'title') return (i.title || '').toLowerCase();
        if (doneSortField === 'kind') return i.kind || '';
        if (doneSortField === 'cat') return catLabel(i.cat).toLowerCase();
        return i.doneOn || '';
      };
      const done = state.items.filter(i => i.done).sort((a, b) => {
        const ka = doneSortKey(a), kb = doneSortKey(b);
        const cmp = ka < kb ? -1 : ka > kb ? 1 : 0;
        return doneSortDir === 'asc' ? cmp : -cmp;
      });
      $('doneSum').textContent = `Finished (${done.length})`;
      const doneSel = $('doneSort');
      if (doneSel && doneSel.value !== state.doneSort) doneSel.value = state.doneSort;
      $('doneList').innerHTML = ui.list(done.slice(0, 40), i => row(i, chk(i), i.doneOn ? state.when(i.doneOn) : ''), 'Nothing finished yet.');

      renderProj();

      const finished = state.items.filter(i => i.done && i.doneOn === state.TODAY && i.kind !== 'project');
      const overdue = allTasks.filter(t => t.date && t.date < state.TODAY);
      const dueToday = allTasks.filter(t => t.date === state.TODAY);
      const watchSoon2 = watch.filter(w => w.date && state.dayDiff(w.date) <= 30);
      const focus = state.items.find(i => i.kind === 'task' && i.focusOn === state.TODAY);

      if (focus) {
        $('next').innerHTML = `<div class="focus"><button class="chk ${focus.done ? 'on' : ''}" data-done="${esc(focus.id)}" aria-label="Mark done"></button><div><span class="lab">${focus.done ? 'Today’s one thing: done ✓' : 'Today’s one thing'}</span><button type="button" class="ft" data-edit="${esc(focus.id)}" style="${focus.done ? 'text-decoration:line-through;opacity:.75' : ''}">${esc(focus.title)}</button></div></div>`;
      } else {
        const nextUp = overdue[0] || dueToday[0] || allTasks[0];
        $('next').innerHTML = nextUp ? `<b>Next up:</b> <button type="button" data-edit="${esc(nextUp.id)}">${esc(nextUp.title)}</button>` : '<b>Next up:</b> nothing. Enjoy the garden.';
      }

      const V = {
        done: ['Finished today', finished, 'Nice work. Tap one to undo it.', 'Nothing checked off yet today.'],
        todo: ['To do', allTasks, 'Everything due today, overdue, or with no date.', 'All clear.'],
        late: ['Overdue', overdue, 'These slipped past their date.', 'Nothing overdue.'],
        sched: ['On the schedule', schedWindow, 'Upcoming appointments and time blocks in the next 14 days.', 'Nothing scheduled.'],
        schedall: ['Full schedule', schedAll, 'All upcoming schedule items.', 'Nothing scheduled.'],
        watch: ['Look out for', watchSoon2, 'Dates coming up in the next 30 days.', 'Nothing in the next 30 days.'],
        workouts: ['Workouts this week', workoutsWeek, 'Your planned sessions for this week.', 'No workouts planned this week.']
      };

      $('tiles').innerHTML = ui.tile('done', finished.length, 'Done today') + ui.tile('todo', allTasks.length, 'To do') + ui.tile('late', overdue.length, 'Overdue', 1) + ui.tile('sched', schedCount, 'Schedule') + ui.tile('watch', watchSoon2.length, 'Watch soon') + ui.tile('workouts', `${workoutsDone}/${workoutsWeek.length || 0}`, 'Workouts');
      if (state.hView) $('tiles').innerHTML += `<button type="button" class="tile" data-view="habits"><b>${state.hView.met}/${state.hView.total}</b><span>Habits met</span></button>`;

      if (state.openView === 'habits' && state.hView) {
        $('vTitle').textContent = 'Habits this week';
        $('vSub').textContent = $('hweek').textContent;
        $('vList').innerHTML = `<div class="habits">${state.hView.html}</div>`;
      }

      if (state.openView && V[state.openView]) {
        const [t, arr, sub, empty] = V[state.openView];
        $('vTitle').textContent = t;
        $('vSub').textContent = arr.length ? sub : '';
        const isSchedView = state.openView === 'sched' || state.openView === 'schedall';
        $('vList').innerHTML = ui.list(arr, isSchedView ? schedRow : i => row(i, i.kind === 'task' || i.kind === 'workout' || i.kind === 'someday' ? chk(i) : i.kind === 'event' ? `<span class="time" style="font-size:15px">${esc(fmtTime(i.time) || 'All day')}</span>` : `<span aria-hidden="true" style="color:var(--sun);font-size:20px">◆</span>`, i.done ? '' : i.date ? state.when(i.date) : '', i.date && i.date < state.TODAY && !i.done ? 'late' : ''), empty);
      }

      const seeMoreBtn = $('vSeeMoreBottom');
      if (seeMoreBtn) {
        const hasMoreSched = schedAll.length > schedWindow.length;
        seeMoreBtn.hidden = !(state.openView === 'sched' && hasMoreSched);
      }

      const opts = '<option value="">No project</option>' + projects.map(pj => `<option>${esc(pj.title)}</option>`).join('');
      const keep = $('aProj').value;
      $('aProj').innerHTML = opts;
      $('aProj').value = keep;
      const keepE = $('eProj').value;
      $('eProj').innerHTML = opts;
      $('eProj').value = keepE;

      renderEditSubtasks();
    }

    function renderPowerMoves() {
      const host = $('powerMoves');
      if (!host) return;
      const PM = window.PowerMoves;
      const plan = state.pmPlan;
      if (!PM || !plan) {
        host.innerHTML = '<p class="muted">Loading Strength Building…</p>';
        return;
      }

      const { progress, changed } = PM.ensureProgress(plan, state.settings.powerMoves);
      state.settings.powerMoves = progress;
      if (changed && state.db && state.settingsLoaded) {
        state.save(state.db.doc('settings/main'), { ...state.settings, powerMoves: progress });
      }

      const today = PM.getWorkoutForDate(plan, progress, state.TODAY);
      const levelLabel = lv => lv === 'progression' ? 'Progression' : lv.charAt(0).toUpperCase() + lv.slice(1);

      if (today.isRestDay && !today.accessories.length) {
        host.innerHTML = '<p class="muted">Rest day — no Strength Building moves scheduled today.</p>';
        return;
      }

      const exCards = today.exercises.map(ex => {
        const levels = PM.levelsForStep(plan, ex.moveId, ex.step);
        const stepOpts = Array.from({ length: ex.totalSteps }, (_, i) => i + 1)
          .map(s => `<option value="${s}" ${s === ex.step ? 'selected' : ''}>${s}</option>`).join('');
        const levelOpts = levels.map(lv => `<option value="${esc(lv)}" ${lv === ex.level ? 'selected' : ''}>${esc(levelLabel(lv))}</option>`).join('');
        const placeholder = ex.target.sets > 1 ? `e.g. ${Array(ex.target.sets).fill(ex.target.type === 'hold' ? ex.target.seconds : ex.target.reps).join(',')}` : `e.g. ${ex.target.type === 'hold' ? ex.target.seconds : ex.target.reps}`;
        const statusMsg = ex.completed
          ? '<span class="pm-status pm-elite">Elite target met 🏆</span>'
          : ex.readyToLevelUp
            ? '<span class="pm-status pm-ready">Target met — ready to level up</span>'
            : '';
        return `<article class="pm-card">
          <div class="pm-head">
            <h4>${esc(ex.moveName)}</h4>
            <span class="pm-badge">Step ${ex.step}/${ex.totalSteps}: ${esc(ex.stepName)}${ex.isMaster ? ' (Master)' : ''}</span>
          </div>
          <div class="pm-meta">
            <span class="pm-level">${esc(levelLabel(ex.level))}</span>
            <span class="pm-target">Target: ${esc(ex.target.label)}</span>
            ${statusMsg}
          </div>
          <div class="pm-row">
            <input type="text" inputmode="numeric" class="pm-input" data-pm-input="${esc(ex.moveId)}" placeholder="${esc(placeholder)}" aria-label="Log result for ${esc(ex.moveName)}">
            <button type="button" class="ghost" data-pm-log="${esc(ex.moveId)}">Log result</button>
            ${ex.readyToLevelUp ? `<button type="button" class="btn sun" data-pm-levelup="${esc(ex.moveId)}">Move up</button>` : ''}
          </div>
          <details class="pm-adjust">
            <summary>Adjust step / level</summary>
            <div class="pm-row">
              <label class="muted">Step <select data-pm-step="${esc(ex.moveId)}">${stepOpts}</select></label>
              <label class="muted">Level <select data-pm-level="${esc(ex.moveId)}">${levelOpts}</select></label>
              <button type="button" class="ghost" data-pm-setstep="${esc(ex.moveId)}">Set</button>
            </div>
          </details>
        </article>`;
      }).join('');

      const accHtml = today.accessories.length
        ? `<div class="pm-accessories">${today.accessories.map(a => `<span class="pm-acc">${esc(a.name)}</span>`).join('')}</div>`
        : '';

      host.innerHTML = `<div class="pm-grid">${exCards}</div>${accHtml}`;
    }

    function renderEditSubtasks() {
      const wrap = $('eSubtasksWrap');
      const host = $('eSubtasks');
      if (!wrap || !host) return;
      const editing = state.editing;
      const task = editing && editing.kind === 'task' ? state.items.find(x => x.id === editing.id) : null;
      if (!task) {
        wrap.hidden = true;
        host.innerHTML = '';
        return;
      }
      wrap.hidden = false;
      host.innerHTML = subtasksPanel(task, { forceOpen: true });
    }

    return { render, renderEditSubtasks, renderPowerMoves };
  }

  return { createRenderer };
})();
