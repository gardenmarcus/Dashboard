{
const KEY = 'marcusTodayData.v1';
const cmp = { '==': (a, b) => a === b, '>=': (a, b) => a >= b, '<=': (a, b) => a <= b, '>': (a, b) => a > b, '<': (a, b) => a < b, '!=': (a, b) => a !== b };
const rid = () => Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
const clone = v => JSON.parse(JSON.stringify(v));
const snapDoc = (id, data) => ({ id, exists: !!data, data: () => data ? clone(data) : undefined, metadata: { fromCache: false, hasPendingWrites: false } });
const snapQuery = docs => ({ docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false, hasPendingWrites: false }, docChanges: () => [] });

const SEED = { items: {}, habits: {}, hlog: {}, settings: { main: { weekStart: 1, workoutHabit: null } } };
let store;
try { store = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { store = null; }
if (!store) store = clone(SEED);
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} };
persist();

const coll = n => store[n] || (store[n] = {});
const localSubs = new Set();
const notifyLocal = () => { persist(); for (const fn of localSubs) fn(); };

const localDocRef = (c, id) => ({
  id,
  get: async () => snapDoc(id, coll(c)[id]),
  set: async d => { coll(c)[id] = clone(d); notifyLocal(); },
  update: async d => { coll(c)[id] = { ...(coll(c)[id] || {}), ...clone(d) }; notifyLocal(); },
  delete: async () => { delete coll(c)[id]; notifyLocal(); },
  onSnapshot: next => {
    const fn = () => next(snapDoc(id, coll(c)[id]));
    localSubs.add(fn);
    setTimeout(fn, 0);
    return () => localSubs.delete(fn);
  }
});

const localQuery = (c, filters) => ({
  where: (f, op, v) => localQuery(c, [...filters, [f, op, v]]),
  onSnapshot: next => {
    const fn = () => {
      const docs = Object.entries(coll(c))
        .filter(([, d]) => filters.every(([k, op, v]) => cmp[op] ? cmp[op](d[k], v) : true))
        .map(([id, d]) => snapDoc(id, d));
      next(snapQuery(docs));
    };
    localSubs.add(fn);
    setTimeout(fn, 0);
    return () => localSubs.delete(fn);
  },
  doc: id => localDocRef(c, id || rid())
});

const localDb = {
  collection: c => localQuery(c, []),
  doc: p => {
    const [c, id] = p.split('/');
    return localDocRef(c, id);
  }
};

const cfg = window.SUPABASE_CONFIG || {};
const useSupabase = !!(window.supabase && cfg.url && cfg.anonKey);
let sb = null;
let currentUser = null;
const authSubs = new Set();
let authReady = Promise.resolve();

const fireAuth = () => {
  for (const fn of authSubs) fn({ user: currentUser, signedIn: !!currentUser, enabled: useSupabase });
};

if (useSupabase) {
  sb = window.supabase.createClient(cfg.url, cfg.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });

  authReady = sb.auth.getSession().then(({ data }) => {
    currentUser = data?.session?.user || null;
    fireAuth();
  }).catch(() => {
    currentUser = null;
    fireAuth();
  });

  sb.auth.onAuthStateChange((_event, session) => {
    currentUser = session?.user || null;
    fireAuth();
  });
}

const ensureUser = () => {
  if (!currentUser) {
    const err = new Error('not_authenticated');
    err.code = 'not_authenticated';
    throw err;
  }
};

const supaRowsToDocs = rows => (rows || []).map(r => snapDoc(r.doc_id, r.data || {}));
const SUPA_LOCAL_EVT = 'marcus-supa-local-change';
const emitSupaLocalChange = () => {
  try { window.dispatchEvent(new Event(SUPA_LOCAL_EVT)); } catch (e) {}
};

const fetchSupaDocs = async (collectionName, filters) => {
  ensureUser();
  const { data, error } = await sb
    .from('dashboard_docs')
    .select('doc_id,data')
    .eq('collection', collectionName)
    .eq('user_id', currentUser.id);
  if (error) throw error;
  const filtered = (data || []).filter(r => {
    const d = r.data || {};
    return filters.every(([k, op, v]) => cmp[op] ? cmp[op](d[k], v) : true);
  });
  return supaRowsToDocs(filtered);
};

const supaDocRef = (collectionName, id) => ({
  id,
  get: async () => {
    ensureUser();
    const { data, error } = await sb
      .from('dashboard_docs')
      .select('data')
      .eq('collection', collectionName)
      .eq('doc_id', id)
      .eq('user_id', currentUser.id)
      .maybeSingle();
    if (error) throw error;
    return snapDoc(id, data?.data || null);
  },
  set: async d => {
    ensureUser();
    const { error } = await sb.from('dashboard_docs').upsert({
      user_id: currentUser.id,
      collection: collectionName,
      doc_id: id,
      data: clone(d)
    }, { onConflict: 'user_id,collection,doc_id' });
    if (error) throw error;
    emitSupaLocalChange();
  },
  update: async d => {
    ensureUser();
    const now = await supaDocRef(collectionName, id).get();
    const merged = { ...(now.data() || {}), ...clone(d) };
    await supaDocRef(collectionName, id).set(merged);
  },
  delete: async () => {
    ensureUser();
    const { error } = await sb
      .from('dashboard_docs')
      .delete()
      .eq('collection', collectionName)
      .eq('doc_id', id)
      .eq('user_id', currentUser.id);
    if (error) throw error;
    emitSupaLocalChange();
  },
  onSnapshot: (next, onErr) => {
    let active = true;
    const emit = async () => {
      try {
        const doc = await supaDocRef(collectionName, id).get();
        if (active) next(doc);
      } catch (e) {
        onErr && onErr(e);
      }
    };
    emit();
    const ch = sb.channel('doc:' + collectionName + ':' + id + ':' + rid())
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'dashboard_docs',
        filter: `user_id=eq.${currentUser?.id}`
      }, emit)
      .subscribe();
    window.addEventListener(SUPA_LOCAL_EVT, emit);
    return () => {
      active = false;
      window.removeEventListener(SUPA_LOCAL_EVT, emit);
      sb.removeChannel(ch);
    };
  }
});

const supaQuery = (collectionName, filters) => ({
  where: (f, op, v) => supaQuery(collectionName, [...filters, [f, op, v]]),
  onSnapshot: (next, onErr) => {
    let active = true;
    const emit = async () => {
      try {
        const docs = await fetchSupaDocs(collectionName, filters);
        if (active) next(snapQuery(docs));
      } catch (e) {
        onErr && onErr(e);
      }
    };
    emit();
    const ch = sb.channel('q:' + collectionName + ':' + rid())
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'dashboard_docs',
        filter: `user_id=eq.${currentUser?.id}`
      }, emit)
      .subscribe();
    window.addEventListener(SUPA_LOCAL_EVT, emit);
    return () => {
      active = false;
      window.removeEventListener(SUPA_LOCAL_EVT, emit);
      sb.removeChannel(ch);
    };
  },
  doc: id => supaDocRef(collectionName, id || rid())
});

const supaDb = {
  collection: c => supaQuery(c, []),
  doc: p => {
    const [c, id] = p.split('/');
    return supaDocRef(c, id);
  }
};

const authApi = {
  enabled: useSupabase,
  getUser: () => currentUser,
  getDisplayName: () => currentUser?.user_metadata?.display_name || '',
  onState: fn => {
    authSubs.add(fn);
    setTimeout(() => fn({ user: currentUser, signedIn: !!currentUser, enabled: useSupabase }), 0);
    return () => authSubs.delete(fn);
  },
  sendMagicLink: async email => {
    if (!useSupabase) return;
    const redirectTo = window.location.origin + window.location.pathname;
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo } });
    if (error) throw error;
  },
  updateDisplayName: async name => {
    if (!useSupabase) return;
    const { data, error } = await sb.auth.updateUser({ data: { display_name: name } });
    if (error) throw error;
    currentUser = data?.user || currentUser;
    fireAuth();
  },
  signOut: async () => {
    if (!useSupabase) return;
    const { error } = await sb.auth.signOut();
    if (error) throw error;
  }
};

const exportLocal = () => JSON.stringify(store, null, 1);
const importLocal = txt => {
  const d = JSON.parse(txt);
  if (!d || typeof d !== 'object' || !d.items) throw new Error('bad');
  store = d;
  notifyLocal();
};

const exportSupa = async () => {
  ensureUser();
  const out = { items: {}, habits: {}, hlog: {}, settings: {} };
  const { data, error } = await sb
    .from('dashboard_docs')
    .select('collection,doc_id,data')
    .eq('user_id', currentUser.id);
  if (error) throw error;
  for (const r of data || []) {
    if (!out[r.collection]) out[r.collection] = {};
    out[r.collection][r.doc_id] = r.data || {};
  }
  if (!out.settings.main) out.settings.main = { weekStart: 1, workoutHabit: null };
  return JSON.stringify(out, null, 1);
};

const importSupa = async txt => {
  ensureUser();
  const d = JSON.parse(txt);
  if (!d || typeof d !== 'object' || !d.items) throw new Error('bad');
  const { error: delErr } = await sb.from('dashboard_docs').delete().eq('user_id', currentUser.id);
  if (delErr) throw delErr;

  const collections = ['items', 'habits', 'hlog', 'settings'];
  const rows = [];
  for (const c of collections) {
    const obj = d[c] || {};
    for (const [docId, data] of Object.entries(obj)) {
      rows.push({ user_id: currentUser.id, collection: c, doc_id: docId, data: data || {} });
    }
  }
  if (rows.length) {
    const { error } = await sb.from('dashboard_docs').upsert(rows, { onConflict: 'user_id,collection,doc_id' });
    if (error) throw error;
  }
  emitSupaLocalChange();
};

window.claude = {
  use: async name => {
    await authReady;
    if (name === 'db') {
      if (!useSupabase) return localDb;
      return currentUser ? supaDb : null;
    }
    if (name === 'auth') return authApi;
    return null;
  }
};

window.__mtExport = () => useSupabase ? exportSupa() : exportLocal();
window.__mtImport = txt => useSupabase ? importSupa(txt) : importLocal(txt);
}
