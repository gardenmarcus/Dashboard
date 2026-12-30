window.MarcusEvents = (() => {
  const { $, ymd, parseDate } = window.MarcusCore;
  const isWorkoutItem = i => i.kind === 'workout' || (i.kind === 'event' && i.cat === 'body');

  const unfoldIcsLines = text => {
    const raw = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    const out = [];
    for (const line of raw) {
      if (!line) continue;
      if ((line.startsWith(' ') || line.startsWith('\t')) && out.length) out[out.length - 1] += line.slice(1);
      else out.push(line);
    }
    return out;
  };

  const parseIcsDateTime = value => {
    const v = String(value || '').trim();
    if (!v) return { date: null, time: null };

    if (/^\d{8}$/.test(v)) {
      return { date: `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}`, time: null };
    }

    const m = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/);
    if (!m) return { date: null, time: null };

    const [, y, mo, d, h, mi, s = '00', z] = m;
    let dt;
    if (z) dt = new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s));
    else dt = new Date(+y, +mo - 1, +d, +h, +mi, +s);

    return {
      date: ymd(dt),
      time: `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`
    };
  };

  const parseIcsEvents = text => {
    const lines = unfoldIcsLines(text);
    const events = [];
    let cur = null;

    for (const line of lines) {
      if (line === 'BEGIN:VEVENT') {
        cur = {};
        continue;
      }
      if (line === 'END:VEVENT') {
        if (cur) events.push(cur);
        cur = null;
        continue;
      }
      if (!cur) continue;

      const idx = line.indexOf(':');
      if (idx < 0) continue;
      const rawKey = line.slice(0, idx);
      const val = line.slice(idx + 1);
      const key = rawKey.split(';')[0].toUpperCase();

      if (key === 'UID') cur.uid = val.trim();
      if (key === 'SUMMARY') cur.summary = val.trim();
      if (key === 'DESCRIPTION') cur.description = val.replace(/\\n/g, '\n').trim();
      if (key === 'LOCATION') cur.location = val.trim();
      if (key === 'DTSTART') cur.start = parseIcsDateTime(val);
      if (key === 'DTEND') cur.end = parseIcsDateTime(val);
    }

    return events.filter(e => e.start && e.start.date && e.summary);
  };
  const WORKOUT_TEMPLATES = {
    balanced4: {
      label: 'Balanced 4-day',
      days: [
        { offset: 0, title: 'Upper body strength', time: '07:00', note: 'Push + pull compounds' },
        { offset: 2, title: 'Lower body strength', time: '07:00', note: 'Squat + hinge focus' },
        { offset: 4, title: 'Cardio + core', time: '07:00', note: 'Intervals + trunk work' },
        { offset: 6, title: 'Full body mobility', time: '09:00', note: 'Stretch and recovery' }
      ]
    },
    ppl5: {
      label: 'Push/Pull/Legs 5-day',
      days: [
        { offset: 0, title: 'Push', time: '07:00', note: 'Chest, shoulders, triceps' },
        { offset: 1, title: 'Pull', time: '07:00', note: 'Back and biceps' },
        { offset: 2, title: 'Legs', time: '07:00', note: 'Quads, glutes, hamstrings' },
        { offset: 4, title: 'Push (volume)', time: '07:00', note: 'Higher reps' },
        { offset: 5, title: 'Pull + posterior chain', time: '08:00', note: 'Rows, hinges, rear delts' }
      ]
    },
    cardio3: {
      label: 'Cardio 3-day',
      days: [
        { offset: 1, title: 'Zone 2 cardio', time: '07:00', note: '30-40 minutes steady' },
        { offset: 3, title: 'Intervals', time: '07:00', note: '10 x 1 min hard / 1 min easy' },
        { offset: 5, title: 'Long easy walk', time: '08:30', note: '60+ minutes conversational pace' }
      ]
    },
    strengthBuilding: {
      label: 'Strength Building (Convict Conditioning)',
      days: [
        { offset: 0, title: 'Strength Building — Pushup + Leg Raise', time: '07:00', note: 'Pushup, Leg Raise, Calf Work' },
        { offset: 2, title: 'Strength Building — Pullup + Squat', time: '07:00', note: 'Pullup, Squat, Grip Work' },
        { offset: 4, title: 'Strength Building — Handstand Pushup + Bridge', time: '07:00', note: 'Handstand Pushup, Bridge, Neck Work' }
      ]
    }
  };

  function bind(state, render) {
    const setImportMeta = msg => {
      const el = $('olImportMeta');
      if (el) el.textContent = msg || '';
    };

    const syncWorkoutAddUI = () => {
      const kind = $('aKind').value;
      $('addForm').classList.toggle('show-workout', kind === 'workout');
      $('addForm').classList.toggle('show-call', kind === 'call');
      if (kind !== 'workout') $('aLink').value = '';
      if (kind !== 'call') $('aPhone').value = '';
    };

    const taskSubtasks = task => Array.isArray(task?.subtasks) ? task.subtasks : [];

    const saveTaskSubtasks = async (task, subtasks) => {
      if (!task || !state.col) return;
      const { id, ...rest } = task;
      await state.save(state.col.doc(id), { ...rest, subtasks });
    };

    function openHabit(h) {
      state.editingHabit = h || null;
      $('hHead').textContent = h ? 'Edit habit' : 'New habit';
      $('hName').value = h ? h.name : '';
      $('hCat').value = h ? (h.cat || '') : 'body';
      $('hGoal').value = h && h.goal ? h.goal : '';
      $('hTime').value = h && h.time ? h.time : '';
      $('hStart').value = String(state.settings.weekStart ?? 1);
      $('hDel').hidden = !h;
      $('hdlg').showModal();
    }

    document.addEventListener('click', async e => {
      const pmLog = e.target.closest('[data-pm-log]');
      if (pmLog) {
        const PM = window.PowerMoves;
        const plan = state.pmPlan;
        if (!PM || !plan) return;
        const moveId = pmLog.dataset.pmLog;
        const input = document.querySelector(`[data-pm-input="${moveId}"]`);
        const raw = String(input && input.value || '').trim();
        if (!raw) {
          state.setStatus('Enter a result first.');
          return;
        }
        const results = raw.split(/[,\s]+/).map(Number).filter(n => !Number.isNaN(n));
        if (!results.length) {
          state.setStatus('Could not read those numbers.');
          return;
        }
        const progress = state.settings.powerMoves;
        const outcome = PM.recordResult(plan, progress, moveId, results);
        state.settings.powerMoves = outcome.progress;
        if (state.db) await state.save(state.db.doc('settings/main'), { ...state.settings, powerMoves: outcome.progress });
        state.setStatus(outcome.metTarget ? 'Target met — ready to level up when you choose.' : 'Logged. Keep at this level.');
        render();
        return;
      }

      const pmLevelUp = e.target.closest('[data-pm-levelup]');
      if (pmLevelUp) {
        const PM = window.PowerMoves;
        const plan = state.pmPlan;
        if (!PM || !plan) return;
        const moveId = pmLevelUp.dataset.pmLevelup;
        const next = PM.levelUp(plan, state.settings.powerMoves, moveId);
        state.settings.powerMoves = next;
        if (state.db) await state.save(state.db.doc('settings/main'), { ...state.settings, powerMoves: next });
        state.setStatus('Leveled up!');
        render();
        return;
      }

      const pmSetStep = e.target.closest('[data-pm-setstep]');
      if (pmSetStep) {
        const PM = window.PowerMoves;
        const plan = state.pmPlan;
        if (!PM || !plan) return;
        const moveId = pmSetStep.dataset.pmSetstep;
        const stepSel = document.querySelector(`[data-pm-step="${moveId}"]`);
        const levelSel = document.querySelector(`[data-pm-level="${moveId}"]`);
        const next = PM.setStepLevel(plan, state.settings.powerMoves, moveId, stepSel ? stepSel.value : 1, levelSel ? levelSel.value : 'beginner');
        state.settings.powerMoves = next;
        if (state.db) await state.save(state.db.doc('settings/main'), { ...state.settings, powerMoves: next });
        state.setStatus('Updated.');
        render();
        return;
      }

      const wqOpen = e.target.closest('[data-wq-open]');
      if (wqOpen) {
        state.quickWorkoutDate = wqOpen.dataset.wqOpen;
        state.quickWorkoutTitle = '';
        state.quickWorkoutTime = '';
        render();
        window.setTimeout(() => {
          const input = document.querySelector('[data-wq-input]');
          if (input) input.focus();
        }, 0);
        return;
      }

      const wqCancel = e.target.closest('[data-wq-cancel]');
      if (wqCancel) {
        state.quickWorkoutDate = null;
        state.quickWorkoutTitle = '';
        state.quickWorkoutTime = '';
        render();
        return;
      }

      const wqSave = e.target.closest('[data-wq-save]');
      if (wqSave) {
        if (!state.col) {
          state.setStatus('Storage is not ready yet.');
          return;
        }
        const title = String(state.quickWorkoutTitle || '').trim();
        if (!title) {
          state.setStatus('Add a workout title first.');
          return;
        }
        const date = wqSave.dataset.wqSave;
        await state.save(state.col.doc(), {
          kind: 'workout',
          title,
          date,
          time: state.quickWorkoutTime || null,
          project: null,
          cat: 'body',
          note: '',
          link: null,
          started: false,
          done: false,
          doneOn: null,
          created: state.TODAY
        });
        state.quickWorkoutDate = null;
        state.quickWorkoutTitle = '';
        state.quickWorkoutTime = '';
        state.setStatus('Workout added.');
        render();
        return;
      }

      const sectionAdd = e.target.closest('[data-section-add]');
      if (sectionAdd) {
        state.quickSection = sectionAdd.dataset.sectionAdd;
        state.quickSectionText = '';
        render();
        window.setTimeout(() => {
          const input = document.querySelector('[data-section-add-input]');
          if (input) input.focus();
        }, 0);
        return;
      }

      const f = e.target.closest('[data-filter]');
      if (f) {
        state.filter = f.dataset.filter;
        render();
        return;
      }

      const fc = e.target.closest('[data-focus]');
      if (fc && state.col) {
        const i = state.items.find(x => x.id === fc.dataset.focus);
        if (!i) return;
        const turningOn = i.focusOn !== state.TODAY;
        if (turningOn) {
          for (const o of state.items.filter(x => x.focusOn === state.TODAY && x.id !== i.id)) {
            const { id: oid, ...r } = o;
            await state.save(state.col.doc(oid), { ...r, focusOn: null });
          }
        }
        const { id, ...rest } = i;
        await state.save(state.col.doc(id), { ...rest, focusOn: turningOn ? state.TODAY : null });
        return;
      }

      const planToggle = e.target.closest('[data-plan-toggle]');
      if (planToggle && state.col) {
        const i = state.items.find(x => x.id === planToggle.dataset.planToggle);
        if (!i) return;
        const { id, ...rest } = i;
        if (i.planOn) {
          await state.save(state.col.doc(id), { ...rest, planOn: null, planOrder: null });
        } else {
          const inPlan = state.items.filter(x => x.planOn && x.planOn <= state.TODAY && !x.done);
          const maxOrder = inPlan.reduce((m, x) => Math.max(m, x.planOrder ?? 0), -1);
          await state.save(state.col.doc(id), { ...rest, planOn: state.TODAY, planOrder: maxOrder + 1 });
        }
        return;
      }

      const planRemove = e.target.closest('[data-plan-remove]');
      if (planRemove && state.col) {
        const i = state.items.find(x => x.id === planRemove.dataset.planRemove);
        if (!i) return;
        const { id, ...rest } = i;
        await state.save(state.col.doc(id), { ...rest, planOn: null, planOrder: null });
        return;
      }

      const vw = e.target.closest('[data-view]');
      if (vw) {
        state.openView = vw.dataset.view;
        render();
        $('vdlg').showModal();
        return;
      }

      const pj = e.target.closest('[data-proj]');
      if (pj) {
        state.openProj = pj.dataset.proj;
        render();
        $('pdlg').showModal();
        return;
      }

      const hp = e.target.closest('[data-hplus]');
      if (hp && state.lcol) {
        hp.disabled = true;
        await state.save(state.lcol.doc(), { habit: hp.dataset.hplus, date: state.TODAY, at: new Date().toISOString() });
        hp.disabled = false;
        return;
      }

      const hm = e.target.closest('[data-hminus]');
      if (hm && state.lcol) {
        const ws2 = ymd(state.weekStartDate());
        const mine = state.hlog.filter(l => l.habit === hm.dataset.hminus && l.date >= ws2).sort((a, b) => (b.at || b.date).localeCompare(a.at || a.date));
        if (mine[0]) {
          try {
            await state.lcol.doc(mine[0].id).delete();
          } catch (err) {
            state.setStatus('Couldn’t undo.');
          }
        }
        return;
      }



      const hn = e.target.closest('[data-habit]');
      if (hn) {
        openHabit(state.habits.find(h => h.id === hn.dataset.habit));
        return;
      }

      const hSchedToggle = e.target.closest('[data-habit-schedule-toggle]');
      if (hSchedToggle && state.hcol) {
        const h = state.habits.find(x => x.id === hSchedToggle.dataset.habitScheduleToggle);
        if (!h) return;
        const { id: hid, ...rest } = h;
        const turningOn = h.scheduledOn !== state.TODAY;
        await state.save(state.hcol.doc(hid), { ...rest, scheduledOn: turningOn ? state.TODAY : null });
        return;
      }

      const hUnschedule = e.target.closest('[data-habit-unschedule]');
      if (hUnschedule && state.hcol) {
        const h = state.habits.find(x => x.id === hUnschedule.dataset.habitUnschedule);
        if (!h) return;
        const { id: hid, ...rest } = h;
        await state.save(state.hcol.doc(hid), { ...rest, scheduledOn: null });
        return;
      }

      const hLogToggle = e.target.closest('[data-habit-log-toggle]');
      if (hLogToggle && state.lcol) {
        const habitId = hLogToggle.dataset.habitLogToggle;
        const loggedToday = state.hlog.filter(l => l.habit === habitId && l.date === state.TODAY).sort((a, b) => (b.at || b.date).localeCompare(a.at || a.date));
        if (loggedToday[0]) {
          try {
            await state.lcol.doc(loggedToday[0].id).delete();
          } catch (err) {
            state.setStatus('Couldn’t undo.');
          }
        } else {
          await state.save(state.lcol.doc(), { habit: habitId, date: state.TODAY, at: new Date().toISOString() });
        }
        return;
      }

      const hhist = e.target.closest('[data-habit-history]');
      if (hhist) {
        const id = hhist.dataset.habitHistory;
        state.habitLogOpen[id] = !state.habitLogOpen[id];
        render();
        return;
      }

      const hlogNote = e.target.closest('[data-hlog-note]');
      if (hlogNote && state.lcol) {
        const id = hlogNote.dataset.hlogNote;
        const log = state.hlog.find(l => l.id === id);
        if (!log) return;
        const nextNote = window.prompt('Note for this entry', log.note || '');
        if (nextNote == null) return;
        const { id: lid, ...rest } = log;
        await state.save(state.lcol.doc(lid), { ...rest, note: nextNote.trim() || null });
        return;
      }

      const hlogDel = e.target.closest('[data-hlog-del]');
      if (hlogDel && state.lcol) {
        const id = hlogDel.dataset.hlogDel;
        try {
          await state.lcol.doc(id).delete();
        } catch (err) {
          state.setStatus('Couldn’t delete.');
        }
        return;
      }

      const st = e.target.closest('[data-start]');
      if (st && state.col) {
        const i = state.items.find(x => x.id === st.dataset.start);
        if (!i || i.kind !== 'task' || i.done) return;
        const { id, ...rest } = i;
        await state.save(state.col.doc(id), { ...rest, started: !i.started });
        return;
      }

      const subToggle = e.target.closest('[data-sub-toggle]');
      if (subToggle) {
        const id = subToggle.dataset.subToggle;
        state.subtaskOpen[id] = !state.subtaskOpen[id];
        render();
        return;
      }

      const subOpenAdd = e.target.closest('[data-sub-open-add]');
      if (subOpenAdd) {
        const id = subOpenAdd.dataset.subOpenAdd;
        state.subtaskOpen[id] = true;
        state.subtaskDraft[id] = state.subtaskDraft[id] || '';
        render();
        return;
      }

      const subCancel = e.target.closest('[data-sub-cancel]');
      if (subCancel) {
        const id = subCancel.dataset.subCancel;
        state.subtaskDraft[id] = '';
        render();
        return;
      }

      const subSave = e.target.closest('[data-sub-save]');
      if (subSave && state.col) {
        const id = subSave.dataset.subSave;
        const task = state.items.find(x => x.id === id);
        if (!task || task.kind !== 'task') return;
        const title = String(state.subtaskDraft[id] || '').trim();
        if (!title) {
          state.setStatus('Add a step title first.');
          return;
        }
        const subtasks = taskSubtasks(task);
        const sub = {
          id: 's-' + Math.random().toString(36).slice(2, 10),
          title,
          done: false,
          created: new Date().toISOString()
        };
        await saveTaskSubtasks(task, [...subtasks, sub]);
        state.subtaskDraft[id] = '';
        state.subtaskOpen[id] = true;
        return;
      }

      const subDone = e.target.closest('[data-sub-done]');
      if (subDone && state.col) {
        const id = subDone.dataset.subDone;
        const subId = subDone.dataset.subId;
        const task = state.items.find(x => x.id === id);
        if (!task || task.kind !== 'task') return;
        const subtasks = taskSubtasks(task).map(s => s.id === subId ? { ...s, done: !s.done } : s);
        await saveTaskSubtasks(task, subtasks);
        return;
      }

      const subEdit = e.target.closest('[data-sub-edit]');
      if (subEdit && state.col) {
        const id = subEdit.dataset.subEdit;
        const subId = subEdit.dataset.subId;
        const task = state.items.find(x => x.id === id);
        if (!task || task.kind !== 'task') return;
        const subtasks = taskSubtasks(task);
        const target = subtasks.find(s => s.id === subId);
        if (!target) return;
        const nextTitle = window.prompt('Edit step', target.title || '');
        if (nextTitle == null) return;
        const title = String(nextTitle).trim();
        if (!title) {
          state.setStatus('Step title can’t be empty.');
          return;
        }
        const updated = subtasks.map(s => s.id === subId ? { ...s, title } : s);
        await saveTaskSubtasks(task, updated);
        return;
      }

      const subDel = e.target.closest('[data-sub-del]');
      if (subDel && state.col) {
        const id = subDel.dataset.subDel;
        const subId = subDel.dataset.subId;
        const task = state.items.find(x => x.id === id);
        if (!task || task.kind !== 'task') return;
        const subtasks = taskSubtasks(task).filter(s => s.id !== subId);
        await saveTaskSubtasks(task, subtasks);
        return;
      }

      const qCat = e.target.closest('[data-quick-add-cat]');
      if (qCat) {
        state.quickAddCat = qCat.dataset.quickAddCat ?? '';
        state.quickAddText = '';
        render();
        return;
      }

      const qCancel = e.target.closest('[data-quick-add-cancel]');
      if (qCancel) {
        state.quickAddCat = null;
        state.quickAddText = '';
        render();
        return;
      }

      const qSave = e.target.closest('[data-quick-add-save]');
      if (qSave) {
        if (!state.col) {
          state.setStatus('Storage is not ready yet.');
          return;
        }
        const title = String(state.quickAddText || '').trim();
        if (!title) {
          state.setStatus('Add a task title first.');
          return;
        }
        await state.save(state.col.doc(), {
          kind: 'task',
          title,
          date: null,
          time: null,
          project: null,
          cat: state.quickAddCat || null,
          note: '',
          link: null,
          started: false,
          done: false,
          doneOn: null,
          created: state.TODAY
        });
        state.quickAddText = '';
        state.setStatus('Task added.');
        render();
        return;
      }

      const d = e.target.closest('[data-done]');
      if (d && state.col) {
        const i = state.items.find(x => x.id === d.dataset.done);
        if (!i) return;
        const markingDone = !i.done;
        const { id, ...rest } = i;
        await state.save(state.col.doc(id), { ...rest, done: !i.done, doneOn: !i.done ? state.TODAY : null, started: !i.done ? false : !!i.started });

        if (markingDone && isWorkoutItem(i) && state.settings.workoutHabit && state.lcol) {
          await state.save(state.lcol.doc(), { habit: state.settings.workoutHabit, date: state.TODAY, at: new Date().toISOString() });
        }

        if (!i.done && i.repeat) {
          const base = i.date ? parseDate(i.date) : parseDate(state.TODAY);
          const nx = new Date(base);
          if (i.repeat === 'daily') nx.setDate(nx.getDate() + 1);
          else if (i.repeat === 'weekly') nx.setDate(nx.getDate() + 7);
          else nx.setMonth(nx.getMonth() + 1);
          while (ymd(nx) <= state.TODAY && i.repeat !== 'monthly') {
            nx.setDate(nx.getDate() + (i.repeat === 'daily' ? 1 : 7));
          }
          const { focusOn, ...r2 } = rest;
          await state.save(state.col.doc(), { ...r2, date: ymd(nx), done: false, doneOn: null, started: false, focusOn: null, created: state.TODAY });
        }
        return;
      }

      const nt = e.target.closest('[data-note-toggle]');
      if (nt) {
        const wrap = nt.closest('.note-wrap');
        if (wrap) {
          const expanded = wrap.classList.toggle('expanded');
          nt.textContent = expanded ? 'See less' : 'See more';
        }
        return;
      }

      const ed = e.target.closest('[data-edit]');
      if (ed) {
        const i = state.items.find(x => x.id === ed.dataset.edit);
        if (!i) return;
        state.editing = i;
        $('eHead').textContent = 'Edit ' + (i.kind === 'event' ? 'schedule item' : i.kind === 'workout' ? 'workout session' : i.kind === 'call' ? 'call' : i.kind === 'watch' ? 'watch-out' : i.kind === 'someday' ? 'when-possible item' : i.kind);
        $('eKind').value = i.kind;
        $('eTitle').value = i.title;
        $('eDate').value = i.date || '';
        $('eTime').value = i.time || '';
        $('eProj').value = i.project || '';
        $('eCat').value = i.cat || (i.kind === 'workout' ? 'body' : '');
        $('eNote').value = i.note || '';
        $('eLink').value = i.link || '';
        $('eRep').value = i.repeat || '';
        $('ePhone').value = i.phone || '';
        $('ePhoneWrap').hidden = i.kind !== 'call';
        render();
        $('dlg').showModal();
      }
    });

    $('addForm').addEventListener('submit', async e => {
      e.preventDefault();
      if (!state.col) return;
      const title = $('aTitle').value.trim();
      if (!title) return;
      const data = {
        kind: $('aKind').value,
        title,
        date: $('aDate').value || null,
        time: $('aTime').value || null,
        project: $('aProj').value || null,
        cat: $('aCat').value || ($('aKind').value === 'workout' ? 'body' : null),
        link: $('aKind').value === 'workout' ? ($('aLink').value.trim() || null) : null,
        phone: $('aKind').value === 'call' ? ($('aPhone').value.trim() || null) : null,
        note: '',
        started: false,
        done: false,
        doneOn: null,
        created: state.TODAY
      };
      $('aTitle').value = '';
      $('aTime').value = '';
      $('aLink').value = '';
      $('aPhone').value = '';
      await state.save(state.col.doc(), data);
    });

    document.addEventListener('input', e => {
      const qInput = e.target.closest('[data-quick-add-input]');
      if (qInput) {
        state.quickAddText = qInput.value;
        return;
      }

      const sectionInput = e.target.closest('[data-section-add-input]');
      if (sectionInput) {
        state.quickSectionText = sectionInput.value;
        return;
      }

      const wqInput = e.target.closest('[data-wq-input]');
      if (wqInput) {
        state.quickWorkoutTitle = wqInput.value;
        return;
      }

      const wqTime = e.target.closest('[data-wq-time]');
      if (wqTime) {
        state.quickWorkoutTime = wqTime.value;
        return;
      }

      const subInput = e.target.closest('[data-sub-input]');
      if (!subInput) return;
      const id = subInput.dataset.subInput;
      state.subtaskDraft[id] = subInput.value;
    });
    document.addEventListener('keydown', async e => {
      const qInput = e.target.closest('[data-quick-add-input]');
      if (qInput && e.key === 'Enter') {
        e.preventDefault();
        if (!state.col) {
          state.setStatus('Storage is not ready yet.');
          return;
        }
        const title = String(qInput.value || '').trim();
        if (!title) return;
        await state.save(state.col.doc(), {
          kind: 'task',
          title,
          date: null,
          time: null,
          project: null,
          cat: state.quickAddCat || null,
          note: '',
          link: null,
          started: false,
          done: false,
          doneOn: null,
          created: state.TODAY
        });
        state.quickAddText = '';
        state.setStatus('Task added.');
        render();
        return;
      }

      const sectionInput = e.target.closest('[data-section-add-input]');
      if (sectionInput && e.key === 'Enter') {
        e.preventDefault();
        state.quickSectionText = sectionInput.value;
        sectionInput.closest('.quick-add-inline')?.querySelector('[data-section-add-save]')?.click();
        return;
      }

      const wqInput = e.target.closest('[data-wq-input]');
      if (wqInput && e.key === 'Enter') {
        e.preventDefault();
        state.quickWorkoutTitle = wqInput.value;
        wqInput.closest('.quick-add-inline')?.querySelector('[data-wq-save]')?.click();
        return;
      }

      const subInput = e.target.closest('[data-sub-input]');
      if (subInput && e.key === 'Enter') {
        e.preventDefault();
        if (!state.col) return;
        const id = subInput.dataset.subInput;
        const task = state.items.find(x => x.id === id);
        if (!task || task.kind !== 'task') return;
        const title = String(subInput.value || '').trim();
        if (!title) return;
        const subtasks = taskSubtasks(task);
        const sub = {
          id: 's-' + Math.random().toString(36).slice(2, 10),
          title,
          done: false,
          created: new Date().toISOString()
        };
        await saveTaskSubtasks(task, [...subtasks, sub]);
        state.subtaskDraft[id] = '';
        state.subtaskOpen[id] = true;
      }
    });

    $('edit').addEventListener('submit', async e => {
      e.preventDefault();
      if (!state.editing || !state.col) return;
      const { id, ...rest } = state.editing;
      const oldTitle = state.editing.title;
      const newTitle = $('eTitle').value.trim();
      await state.save(state.col.doc(id), {
        ...rest,
        kind: $('eKind').value,
        title: newTitle,
        date: $('eDate').value || null,
        time: $('eTime').value || null,
        project: $('eProj').value || null,
        cat: $('eCat').value || ($('eKind').value === 'workout' ? 'body' : null),
        link: $('eLink').value.trim() || null,
        phone: $('eKind').value === 'call' ? ($('ePhone').value.trim() || null) : null,
        repeat: $('eRep').value || null,
        note: $('eNote').value.trim()
      });
      if (state.editing.kind === 'project' && oldTitle !== newTitle) {
        for (const t of state.items.filter(x => x.project === oldTitle)) {
          const { id: tid, ...r } = t;
          await state.save(state.col.doc(tid), { ...r, project: newTitle });
        }
      }
      $('dlg').close();
      state.editing = null;
    });

    document.addEventListener('click', async e => {
      const sectionCancel = e.target.closest('[data-section-add-cancel]');
      if (sectionCancel) {
        state.quickSection = null;
        state.quickSectionText = '';
        render();
        return;
      }

      const sectionSave = e.target.closest('[data-section-add-save]');
      if (sectionSave) {
        if (!state.col) {
          state.setStatus('Storage is not ready yet.');
          return;
        }
        const title = String(state.quickSectionText || '').trim();
        if (!title) {
          state.setStatus('Add a title first.');
          return;
        }
        const section = state.quickSection;
        const kind = section === 'watch' ? 'watch' : section === 'someday' ? 'someday' : section === 'project' ? 'project' : section === 'call' ? 'call' : 'task';
        const date = section === 'soon' ? ymd(state.addDays(parseDate(state.TODAY), 1)) : null;
        await state.save(state.col.doc(), {
          kind,
          title,
          date,
          time: null,
          project: null,
          cat: null,
          note: '',
          link: null,
          started: false,
          done: false,
          doneOn: null,
          created: state.TODAY
        });
        state.quickSection = null;
        state.quickSectionText = '';
        state.setStatus(section === 'project' ? 'Project added.' : 'Item added.');
        render();
        return;
      }
    });

    $('hAddBtn').onclick = () => openHabit(null);
    $('hCancel').onclick = () => $('hdlg').close();

    $('wTemplate').innerHTML = Object.entries(WORKOUT_TEMPLATES)
      .map(([key, tpl]) => `<option value="${key}">${tpl.label}</option>`)
      .join('');

    $('aKind').addEventListener('change', () => {
      if ($('aKind').value === 'workout' && !$('aCat').value) $('aCat').value = 'body';
      syncWorkoutAddUI();
    });
    $('eKind').addEventListener('change', () => {
      if ($('eKind').value === 'workout' && !$('eCat').value) $('eCat').value = 'body';
      $('ePhoneWrap').hidden = $('eKind').value !== 'call';
    });
    $('wHabitLink').addEventListener('change', async () => {
      const workoutHabit = $('wHabitLink').value || null;
      state.settings.workoutHabit = workoutHabit;
      if (state.db) await state.save(state.db.doc('settings/main'), { ...state.settings, workoutHabit });
      render();
    });
    $('doneSort').addEventListener('change', () => {
      state.doneSort = $('doneSort').value;
      render();
    });
    $('wApplyTemplate').addEventListener('click', async () => {
      const inlineStatus = $('wTemplateStatus');
      if (!state.col) {
        state.setStatus('Workout template will be available when storage is ready.');
        if (inlineStatus) inlineStatus.textContent = 'Not ready yet — try again in a moment.';
        return;
      }

      const key = $('wTemplate').value;
      const tpl = WORKOUT_TEMPLATES[key];
      if (!tpl) {
        if (inlineStatus) inlineStatus.textContent = 'Pick a template first.';
        return;
      }

      if (inlineStatus) inlineStatus.textContent = 'Adding…';

      const weekStart = state.weekStartDate();
      let added = 0;
      let skipped = 0;

      for (const day of tpl.days) {
        const d = state.addDays(weekStart, day.offset);
        const date = ymd(d);
        const exists = state.items.some(i => isWorkoutItem(i) && (i.date || '') === date && (i.time || '') === (day.time || '') && (i.title || '').toLowerCase() === day.title.toLowerCase());
        if (exists) {
          skipped++;
          continue;
        }

        await state.save(state.col.doc(), {
          kind: 'workout',
          title: day.title,
          date,
          time: day.time || null,
          project: null,
          cat: 'body',
          link: null,
          note: day.note || '',
          done: false,
          doneOn: null,
          created: state.TODAY
        });
        added++;
      }

      const summary = `${added} added${skipped ? `, ${skipped} already existed` : ''}.`;
      state.setStatus(`Workout template applied: ${summary}`);
      if (inlineStatus) inlineStatus.textContent = summary;
    });

    const importBtn = $('olImportBtn');
    const importFile = $('olImportFile');
    if (importBtn && importFile) importBtn.addEventListener('click', () => {
      setImportMeta('Choose an .ics file…');
      importFile.click();
    });
    if (importFile) importFile.addEventListener('change', async e => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      if (!state.col) {
        state.setStatus('Calendar import will be available when storage is ready.');
        setImportMeta('Storage not ready.');
        e.target.value = '';
        return;
      }

      try {
        setImportMeta('Importing…');
        const text = await f.text();
        const parsed = parseIcsEvents(text);
        if (!parsed.length) {
          state.setStatus('No calendar events were found in that .ics file.');
          setImportMeta('No events found.');
          e.target.value = '';
          return;
        }
        let added = 0;
        let skipped = 0;

        for (const ev of parsed) {
          const exists = state.items.some(i => (i.outlookUid && ev.uid && i.outlookUid === ev.uid) || (i.source === 'outlook' && i.kind === 'event' && i.title === ev.summary && i.date === ev.start.date && (i.time || '') === (ev.start.time || '')));
          if (exists) {
            skipped++;
            continue;
          }

          const noteParts = [ev.location, ev.description].filter(Boolean);
          await state.save(state.col.doc(), {
            kind: 'event',
            title: ev.summary,
            date: ev.start.date,
            time: ev.start.time,
            project: null,
            cat: null,
            note: noteParts.join(' · ') || null,
            link: null,
            source: 'outlook',
            outlookUid: ev.uid || null,
            done: false,
            doneOn: null,
            created: state.TODAY
          });
          added++;
        }

        state.setStatus(`Outlook import complete: ${added} added${skipped ? `, ${skipped} skipped` : ''}.`);
        setImportMeta(`Imported ${added}${skipped ? ` · skipped ${skipped}` : ''}`);
        render();
      } catch (err) {
        state.setStatus('Could not import that .ics file.');
        setImportMeta('Import failed.');
      }

      e.target.value = '';
    });

    syncWorkoutAddUI();

    $('hform').addEventListener('submit', async e => {
      e.preventDefault();
      if (!state.hcol) return;
      const name = $('hName').value.trim();
      if (!name) return;
      const g = parseInt($('hGoal').value, 10);
      const data = { name, cat: $('hCat').value || null, goal: g > 0 ? g : null, time: $('hTime').value || null, active: true, order: state.editingHabit ? (state.editingHabit.order ?? 99) : state.habits.length };
      await state.save(state.editingHabit ? state.hcol.doc(state.editingHabit.id) : state.hcol.doc(), data);
      const wsv = parseInt($('hStart').value, 10);
      if (wsv !== (state.settings.weekStart ?? 1)) {
        state.settings.weekStart = wsv;
        await state.save(state.db.doc('settings/main'), { weekStart: wsv });
      }
      $('hdlg').close();
      render();
    });

    $('hDel').onclick = async () => {
      if (state.editingHabit && state.hcol) {
        try {
          await state.hcol.doc(state.editingHabit.id).delete();
        } catch (err) {
          state.setStatus('Couldn’t delete.');
        }
      }
      $('hdlg').close();
    };

    $('vClose').onclick = () => $('vdlg').close();
    $('vSeeMoreBottom').onclick = () => {
      state.openView = 'schedall';
      render();
    };
    $('vCloseBottom').onclick = () => $('vdlg').close();
    $('vdlg').addEventListener('close', () => {
      state.openView = null;
    });

    $('pClose').onclick = () => {
      $('pdlg').close();
      state.openProj = null;
    };
    $('pdlg').addEventListener('close', () => {
      state.openProj = null;
    });

    $('pEdit').onclick = () => {
      const id = state.openProj;
      $('pdlg').close();
      const b = document.createElement('button');
      b.dataset.edit = id;
      document.body.appendChild(b);
      b.click();
      b.remove();
    };

    $('pAdd').addEventListener('submit', async e => {
      e.preventDefault();
      if (!state.col || !state.openProj) return;
      const p = state.items.find(x => x.id === state.openProj);
      const title = $('pTask').value.trim();
      if (!p || !title) return;
      $('pTask').value = '';
      await state.save(state.col.doc(), { kind: 'task', title, date: $('pDate').value || null, time: null, project: p.title, cat: $('pCat').value || null, note: '', link: null, started: false, done: false, doneOn: null, created: state.TODAY });
    });

    $('eCancel').onclick = () => {
      $('dlg').close();
      state.editing = null;
    };

    $('eDup').onclick = async () => {
      if (!state.editing || !state.col) return;
      const { id, ...rest } = state.editing;
      const title = $('eTitle').value.trim();
      if (!title) return;
      await state.save(state.col.doc(), {
        ...rest,
        kind: $('eKind').value,
        title,
        date: $('eDate').value || null,
        time: $('eTime').value || null,
        project: $('eProj').value || null,
        cat: $('eCat').value || ($('eKind').value === 'workout' ? 'body' : null),
        link: $('eLink').value.trim() || null,
        phone: $('eKind').value === 'call' ? ($('ePhone').value.trim() || null) : null,
        repeat: $('eRep').value || null,
        note: $('eNote').value.trim(),
        done: false,
        doneOn: null,
        started: false,
        focusOn: null,
        created: state.TODAY
      });
      $('dlg').close();
      state.editing = null;
    };

    $('eDel').onclick = async () => {
      if (state.editing && state.col) {
        try {
          await state.col.doc(state.editing.id).delete();
        } catch (e) {
          state.setStatus('Couldn’t delete.');
        }
      }
      $('dlg').close();
      state.editing = null;
    };
    // Habit reordering via Pointer Events (works for mouse, touch, and pen).
    // Native HTML5 drag-and-drop does not fire on touch screens, so a
    // pointer-based implementation is used instead for phone support.
    const habitsContainer = $('habits');

    if (habitsContainer) {
      let dragEl = null;
      let placeholder = null;
      let startY = 0;
      let rowHeight = 0;
      let longPressTimer = null;
      const LONG_PRESS_MS = 150;

      const getRows = () => Array.from(habitsContainer.querySelectorAll('.hrow'));

      const getAfterElement = y => {
        const rows = getRows().filter(r => r !== dragEl && r !== placeholder);
        return rows.reduce((closest, child) => {
          const box = child.getBoundingClientRect();
          const offset = y - box.top - box.height / 2;
          if (offset < 0 && offset > closest.offset) return { offset, element: child };
          return closest;
        }, { offset: Number.NEGATIVE_INFINITY }).element;
      };

      const cleanup = async commit => {
        if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null; }
        if (!dragEl) return;
        dragEl.classList.remove('dragging');
        dragEl.style.position = '';
        dragEl.style.top = '';
        dragEl.style.left = '';
        dragEl.style.width = '';
        dragEl.style.zIndex = '';
        dragEl.style.pointerEvents = '';
        if (placeholder) {
          placeholder.replaceWith(dragEl);
          placeholder = null;
        }
        const movedEl = dragEl;
        dragEl = null;

        if (commit && state.hcol) {
          const rows = getRows();
          const active = state.habits.filter(h => h.active !== false).sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || a.name.localeCompare(b.name));
          for (let i = 0; i < rows.length; i++) {
            const habitId = rows[i].querySelector('[data-habit-id]')?.dataset.habitId;
            const habit = active.find(h => h.id === habitId);
            if (habit) {
              const { id: hid, ...rest } = habit;
              await state.save(state.hcol.doc(hid), { ...rest, order: i });
            }
          }
          state.setStatus('Habit order updated.');
        }
        void movedEl;
      };

      const onMove = e => {
        if (!dragEl) return;
        e.preventDefault();
        const y = (e.touches ? e.touches[0].clientY : e.clientY) - startY;
        dragEl.style.top = `${y}px`;
        const after = getAfterElement(e.touches ? e.touches[0].clientY : e.clientY);
        if (after == null) habitsContainer.appendChild(placeholder);
        else habitsContainer.insertBefore(placeholder, after);
      };

      const onUp = () => {
        document.removeEventListener('pointermove', onMove);
        document.removeEventListener('pointerup', onUp);
        document.removeEventListener('pointercancel', onUp);
        cleanup(true);
      };

      const beginDrag = (handle, clientY) => {
        dragEl = handle.closest('.hrow');
        if (!dragEl) return;
        const box = dragEl.getBoundingClientRect();
        rowHeight = box.height;
        startY = clientY - box.top;

        placeholder = document.createElement('div');
        placeholder.className = 'hrow hplaceholder';
        placeholder.style.height = `${rowHeight}px`;

        if (navigator.vibrate) navigator.vibrate(12);
        dragEl.classList.add('dragging');
        dragEl.style.position = 'fixed';
        dragEl.style.left = `${box.left}px`;
        dragEl.style.width = `${box.width}px`;
        dragEl.style.top = `${box.top}px`;
        dragEl.style.zIndex = '50';
        dragEl.style.pointerEvents = 'none';

        dragEl.replaceWith(placeholder);
        habitsContainer.appendChild(dragEl);

        document.addEventListener('pointermove', onMove, { passive: false });
        document.addEventListener('pointerup', onUp);
        document.addEventListener('pointercancel', onUp);
      };

      habitsContainer.addEventListener('pointerdown', e => {
        const handle = e.target.closest('[data-habit-id]');
        if (!handle) return;
        e.preventDefault();
        const clientY = e.clientY;
        longPressTimer = window.setTimeout(() => beginDrag(handle, clientY), LONG_PRESS_MS);
      });

      habitsContainer.addEventListener('pointerup', () => {
        if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null; }
      });
      habitsContainer.addEventListener('pointerleave', () => {
        if (longPressTimer && !dragEl) { clearTimeout(longPressTimer); longPressTimer = null; }
      });
    }

    // Today's plan reordering — same pointer-drag pattern as habits, adapted to the .prow rows.
    const planContainer = $('todayPlan');
    if (planContainer) {
      let pDragEl = null;
      let pPlaceholder = null;
      let pStartY = 0;
      let pLongPressTimer = null;
      const P_LONG_PRESS_MS = 150;

      const getPlanRows = () => Array.from(planContainer.querySelectorAll('.prow'));

      const getPlanAfterElement = y => {
        const rows = getPlanRows().filter(r => r !== pDragEl && r !== pPlaceholder);
        return rows.reduce((closest, child) => {
          const box = child.getBoundingClientRect();
          const offset = y - box.top - box.height / 2;
          if (offset < 0 && offset > closest.offset) return { offset, element: child };
          return closest;
        }, { offset: Number.NEGATIVE_INFINITY }).element;
      };

      const planCleanup = async commit => {
        if (pLongPressTimer) { clearTimeout(pLongPressTimer); pLongPressTimer = null; }
        if (!pDragEl) return;
        pDragEl.classList.remove('dragging');
        pDragEl.style.position = '';
        pDragEl.style.top = '';
        pDragEl.style.left = '';
        pDragEl.style.width = '';
        pDragEl.style.zIndex = '';
        pDragEl.style.pointerEvents = '';
        if (pPlaceholder) {
          pPlaceholder.replaceWith(pDragEl);
          pPlaceholder = null;
        }
        pDragEl = null;

        if (commit && state.col) {
          const rows = getPlanRows();
          for (let i = 0; i < rows.length; i++) {
            const planId = rows[i].dataset.planId;
            const item = state.items.find(x => x.id === planId);
            if (item) {
              const { id: iid, ...rest } = item;
              await state.save(state.col.doc(iid), { ...rest, planOrder: i });
            }
          }
          state.setStatus('Plan order updated.');
        }
      };

      const onPlanMove = e => {
        if (!pDragEl) return;
        e.preventDefault();
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        pDragEl.style.top = `${clientY - pStartY}px`;
        const after = getPlanAfterElement(clientY);
        if (after == null) planContainer.appendChild(pPlaceholder);
        else planContainer.insertBefore(pPlaceholder, after);
      };

      const onPlanUp = () => {
        document.removeEventListener('pointermove', onPlanMove);
        document.removeEventListener('pointerup', onPlanUp);
        document.removeEventListener('pointercancel', onPlanUp);
        planCleanup(true);
      };

      const beginPlanDrag = (handle, clientY) => {
        pDragEl = handle.closest('.prow');
        if (!pDragEl) return;
        const box = pDragEl.getBoundingClientRect();
        pStartY = clientY - box.top;

        pPlaceholder = document.createElement('div');
        pPlaceholder.className = 'prow pplaceholder';
        pPlaceholder.style.height = `${box.height}px`;

        if (navigator.vibrate) navigator.vibrate(12);
        pDragEl.classList.add('dragging');
        pDragEl.style.position = 'fixed';
        pDragEl.style.left = `${box.left}px`;
        pDragEl.style.width = `${box.width}px`;
        pDragEl.style.top = `${box.top}px`;
        pDragEl.style.zIndex = '50';
        pDragEl.style.pointerEvents = 'none';

        pDragEl.replaceWith(pPlaceholder);
        planContainer.appendChild(pDragEl);

        document.addEventListener('pointermove', onPlanMove, { passive: false });
        document.addEventListener('pointerup', onPlanUp);
        document.addEventListener('pointercancel', onPlanUp);
      };

      planContainer.addEventListener('pointerdown', e => {
        const handle = e.target.closest('[data-plan-handle]');
        if (!handle) return;
        e.preventDefault();
        const clientY = e.clientY;
        pLongPressTimer = window.setTimeout(() => beginPlanDrag(handle, clientY), P_LONG_PRESS_MS);
      });

      planContainer.addEventListener('pointerup', () => {
        if (pLongPressTimer) { clearTimeout(pLongPressTimer); pLongPressTimer = null; }
      });
      planContainer.addEventListener('pointerleave', () => {
        if (pLongPressTimer && !pDragEl) { clearTimeout(pLongPressTimer); pLongPressTimer = null; }
      });
    }
  }

  return { bind };
})();
