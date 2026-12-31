window.MarcusState = (() => {
  const { $, ymd, parseDate, fmtDay } = window.MarcusCore;

  function create() {
    const now = new Date();
    const state = {
      TODAY: ymd(now),
      items: [],
      db: null,
      col: null,
      editing: null,
      filter: 'all',
      spoken: '',
      openProj: null,
      openView: null,
      hView: null,
      habits: [],
      hlog: [],
      settings: { weekStart: 1, workoutHabit: null },
      settingsLoaded: false,
      pmPlan: null,
      hcol: null,
      lcol: null,
      editingHabit: null,
      tts: null,
      ttsOn: false,
      synth: null,
      quickAddCat: null,
      quickAddText: '',
      quickSection: null,
      quickSectionText: '',
      quickWorkoutDate: null,
      quickWorkoutTitle: '',
      quickWorkoutTime: '',
      doneSort: 'doneOn-desc',
      habitLogOpen: {},
      subtaskOpen: {},
      subtaskDraft: {}
    };

    state.dayDiff = s => Math.round((parseDate(s) - parseDate(state.TODAY)) / 864e5);
    state.when = s => {
      const n = state.dayDiff(s);
      return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : n < 0 ? Math.abs(n) + ' days late' : n < 7 ? fmtDay(s).split(',')[0] : fmtDay(s);
    };
    state.weekStartDate = () => {
      const d = parseDate(state.TODAY);
      const back = (d.getDay() - (state.settings.weekStart ?? 1) + 7) % 7;
      d.setDate(d.getDate() - back);
      return d;
    };
    state.addDays = (d, n) => {
      const x = new Date(d);
      x.setDate(x.getDate() + n);
      return x;
    };
    state.setStatus = t => {
      $('status').textContent = t;
    };

    state.save = async (ref, data) => {
      try {
        await ref.set(data);
      } catch (e) {
        state.setStatus(e.code === 'invalid_argument' ? 'You can view this list but not change it.' : 'Couldn’t save. Try again.');
      }
    };

    state.start = async render => {
      const timer = setTimeout(() => state.setStatus('Can’t reach your saved list yet. It will appear when the connection comes back.'), 10000);
      state.db = await claude.use('db');
      if (!state.db) {
        clearTimeout(timer);
        state.setStatus('Sign in above to load your synced dashboard.');
        render();
        return;
      }

      state.col = state.db.collection('items');
      state.col.onSnapshot(
        s => {
          if (!s.metadata.fromCache) {
            clearTimeout(timer);
            state.setStatus('');
          }
          state.items = s.docs.map(d => ({ id: d.id, ...d.data() }));
          render();
        },
        e => {
          clearTimeout(timer);
          state.setStatus(e.code === 'quota_exceeded' ? 'Storage is full. Clear some finished items.' : 'Saved list unavailable right now.');
        }
      );

      state.hcol = state.db.collection('habits');
      state.lcol = state.db.collection('hlog');
      state.hcol.onSnapshot(s => {
        state.habits = s.docs.map(d => ({ id: d.id, ...d.data() }));
        render();
      }, () => {});

      const since = ymd(state.addDays(parseDate(state.TODAY), -62));
      state.lcol.where('date', '>=', since).onSnapshot(s => {
        state.hlog = s.docs.map(d => ({ id: d.id, ...d.data() }));
        render();
      }, () => {});

      state.db.doc('settings/main').onSnapshot(d => {
        if (d.exists) {
          state.settings = { ...state.settings, ...d.data() };
        }
        state.settingsLoaded = true;
        render();
      }, () => {});
    };

    return state;
  }

  return { create };
})();
