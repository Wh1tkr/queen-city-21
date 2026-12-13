/* One writable game per browser profile. A second tab starts from the latest
   saved checkpoint only after the player chooses to continue there. */
(function (scope) {
  'use strict';

  const OWNER = 'qc21-game-owner-v1';
  const REQUEST = 'qc21-game-takeover-v1';
  const REPLY = 'qc21-game-takeover-reply-v1';
  const TAB = 'qc21-game-tab-v1';
  const PASSIVE = 'qc21-game-passive-v1';
  const LOCK = 'queen-city-21-game';
  const SAVE = 'qc21-save-v1';

  // Profile, table and history are one commit. Older keys are compatibility
  // mirrors only: a stale page must never become the source of truth again.
  function createSaveStore(options) {
    const storage = options.storage;
    let pending = null;
    const object = value => !!value && typeof value === 'object' && !Array.isArray(value);
    function fail(error) { options.onError?.(error); }
    function validate(value) {
      if (!object(value) || value.v !== 1 || !Number.isSafeInteger(value.revision) || value.revision < 0 ||
          !object(value.profile) || !Number.isFinite(value.profile.bank) ||
          !(value.table === null || object(value.table)) || !Array.isArray(value.history)) {
        throw new Error('The saved game format could not be read.');
      }
      return value;
    }
    function read() {
      const raw = storage.getItem(SAVE);
      if (raw !== null) return validate(JSON.parse(raw));
      const legacy = (key, fallback) => {
        const text = storage.getItem(key);
        try { return text === null ? fallback : JSON.parse(text); } catch { return fallback; }
      };
      const profile = legacy('bj-cincy', null), table = legacy('bj-cincy-table', null);
      const history = legacy('qc21-history-v1', []);
      return {v: 1, revision: 0, profile: object(profile) ? profile : null,
        table: object(table) ? table : null, history: Array.isArray(history) ? history : []};
    }
    function load() { try { return read(); } catch (error) { fail(error); return null; } }
    function commit(patch) {
      if (!options.canWrite()) return false;
      try {
        const previous = read();
        const next = {...previous, revision: previous.revision + 1};
        for (const field of ['profile', 'table', 'history']) {
          if (Object.hasOwn(patch, field) && patch[field] !== undefined) next[field] = patch[field];
        }
        validate(next);
        // Freeze the attempted checkpoint before any asynchronous game work can
        // change its objects. A retry can then finish precisely this safe step.
        const text = JSON.stringify(next);
        pending = JSON.parse(text);
        storage.setItem(SAVE, text);
        pending = null;
        for (const [key, value] of [['bj-cincy', next.profile], ['bj-cincy-table', next.table],
          ['qc21-history-v1', next.history]]) {
          try { if (value === null) storage.removeItem(key); else storage.setItem(key, JSON.stringify(value)); }
          catch { /* A mirror cannot invalidate an already committed save. */ }
        }
        return true;
      } catch (error) { fail(error); return false; }
    }
    function retry() {
      if (!pending) return true;
      if (!options.canWrite()) return false;
      try {
        if (read().revision !== pending.revision - 1) throw new Error('The saved game changed before retrying.');
      } catch (error) { fail(error); return false; }
      return commit(pending);
    }
    return {load, commit, retry,
      get hasPending() { return pending !== null; }};
  }

  function repeatedAction(event, phase) {
    if (!event.repeat || event.ctrlKey || event.metaKey || event.altKey) return false;
    const key = String(event.key).toLowerCase();
    if (phase === 'player') return ['h', 's', 'd', 'p', 'enter', ' '].includes(key);
    if (phase === 'insurance') return ['y', 'i', 'n', 'enter', ' '].includes(key);
    if (phase === 'ez' || phase === 'betting') return ['enter', ' '].includes(key);
    return phase === 'done' && ['enter', ' ', 'escape'].includes(key);
  }

  function createSessionGuard(options) {
    const storage = options.storage;
    const session = options.sessionStorage;
    const token = options.id();
    const later = options.setTimeout || setTimeout;
    const cancelLater = options.clearTimeout || clearTimeout;
    const transferTimeout = options.transferTimeout || 5000;
    let tab, state = 'starting', started = false, closed = false, holding = false;
    let releaseLock = null, checkpoint = () => true, resolveReady, initialRetries = 0;
    let locks = options.locks, attempt = 0, cancelRequest = null, timeout = null;
    let recovering = false, activeMode = null, transfer = null;
    const ready = new Promise(resolve => { resolveReady = resolve; });
    const read = (store, key) => {
      try { return store.getItem(key); } catch { return undefined; }
    };
    const write = (store, key, value) => {
      try { store.setItem(key, value); return true; } catch { return false; }
    };
    const remove = (store, key) => {
      try { store.removeItem(key); } catch {}
    };
    const owner = () => {
      const value = read(storage, OWNER);
      if (value === undefined) return undefined;
      try { return value ? JSON.parse(value) : null; } catch { return null; }
    };
    tab = options.navigationType === 'reload' ? read(session, TAB) : null;
    if (!tab) { tab = options.id(); write(session, TAB, tab); }

    function change(next, reason = '') {
      state = next;
      if (next === 'passive') write(session, PASSIVE, '1');
      options.onState?.(next, reason);
    }
    function clearPending() {
      if (timeout !== null) cancelLater(timeout);
      timeout = null;
      if (cancelRequest) cancelRequest.abort();
      cancelRequest = null;
    }
    function cancelTransfer(reason = '') {
      transfer = null;
      ++attempt; clearPending();
      // A storage fallback may have claimed its candidate record but not yet
      // activated. A newer request must not inherit that abandoned candidate.
      if (owner()?.token === token) remove(storage, OWNER);
      change('passive', reason);
    }
    function currentTransfer() {
      if (!transfer) return false;
      const latest = read(storage, REQUEST);
      if (latest === undefined) { blockStorage(); return false; }
      if (latest !== transfer) { cancelTransfer(); return false; }
      return true;
    }
    function release() {
      holding = false;
      if (releaseLock) { const finish = releaseLock; releaseLock = null; finish(); }
    }
    function lost() {
      if (closed || !['active', 'blocked'].includes(state)) return;
      transfer = null;
      // A reload terminates an old deal/animation promise as well as its UI.
      // Its replacement page remains passive, even if the new tab closes early.
      write(session, PASSIVE, '1');
      change('moved');
      if (owner()?.token === token) remove(storage, OWNER);
      release();
      options.onLost?.();
    }
    function blockStorage() {
      if (closed) return;
      transfer = null;
      if (!holding) { ++attempt; clearPending(); }
      // Keep an acquired lock while the player fixes storage. Another tab must
      // not take over an unsaved hand. Retry commits the preserved safe point.
      change('blocked', 'storage');
    }
    function canWrite() {
      if (closed || state !== 'active') return false;
      const current = owner();
      if (current === undefined) { blockStorage(); return false; }
      if (current?.token === token) return true;
      lost();
      return false;
    }
    function activate(mode) {
      if (closed) return;
      if (transfer && !currentTransfer()) { release(); return; }
      if (!write(storage, OWNER, JSON.stringify({version: 1, token, tab, mode}))) {
        release(); blockStorage(); return;
      }
      const current = owner();
      if (current === undefined) { release(); blockStorage(); return; }
      if (current?.token !== token) { release(); change('passive'); return; }
      activeMode = mode;
      transfer = null;
      clearPending();
      remove(session, PASSIVE);
      change('active');
      if (recovering) {
        recovering = false;
        if (options.onRetry?.() === false) return;
        options.onRecovered?.();
      }
      resolveReady();
    }
    function claimFallback(wait, request) {
      if (closed || request !== attempt ||
          !(state === 'connecting' || wait && state === 'passive')) return;
      if (wait && !currentTransfer()) return;
      const current = owner();
      if (current === undefined) { blockStorage(); return; }
      const reload = options.navigationType === 'reload' && current?.tab === tab;
      if (current && !reload) {
        // After the visible deadline, an ownership storage event wakes this
        // explicit fallback request instead of polling a frozen owner forever.
        if (wait && state === 'connecting') later(() => claimFallback(true, request), 60);
        else if (!wait) change('passive');
        return;
      }
      if (!write(storage, OWNER, JSON.stringify({version: 1, token, tab, mode: 'storage'}))) {
        blockStorage(); return;
      }
      // Let concurrent first opens settle before either reads the saved profile.
      later(() => {
        if (closed || request !== attempt ||
            !(state === 'connecting' || wait && state === 'passive')) return;
        if (wait && !currentTransfer()) return;
        const latest = owner();
        if (latest === undefined) blockStorage();
        else if (latest?.token === token) activate('storage');
        else change('passive');
      }, 40);
    }
    function claim(wait = false) {
      if (closed) return;
      if (wait && !currentTransfer()) return;
      clearPending();
      const request = ++attempt;
      change('connecting');
      if (wait) timeout = later(() => {
        if (request !== attempt || state !== 'connecting') return;
        // Stop showing progress after five seconds, but keep the player's
        // explicit request queued. A late cooperative release must still finish
        // this handoff unless a newer request or a failure cancels its intent.
        timeout = null; change('passive', 'waiting');
      }, transferTimeout);
      if (!locks?.request) { claimFallback(wait, request); return; }
      cancelRequest = wait ? new AbortController() : null;
      const settings = wait ? {mode: 'exclusive', signal: cancelRequest.signal} : {mode: 'exclusive', ifAvailable: true};
      let granted = false;
      try {
        locks.request(LOCK, settings, lock => {
          if (closed || request !== attempt) return;
          if (wait && !currentTransfer()) return;
          if (!lock) {
            // A normal navigation can reach this script as the previous
            // document's lock is being released. Do not prompt for a takeover.
            if (!wait && !owner() && initialRetries++ < 3) {
              later(() => claim(), 60); return;
            }
            change('passive'); return;
          }
          granted = true;
          const current = owner();
          // A tab using the storage fallback also owns a real saved session.
          if (current?.mode === 'storage' &&
              !(options.navigationType === 'reload' && current.tab === tab)) {
            if (wait) { locks = null; claimFallback(true, request); }
            else change('passive');
            return;
          }
          holding = true;
          const held = new Promise(resolve => { releaseLock = resolve; });
          activate('locks');
          return held;
        }).catch(() => {
          if (closed || request !== attempt) return;
          if (holding || granted && ['active', 'blocked'].includes(state)) lost();
          else if (state === 'connecting' || wait && state === 'passive' && transfer) {
            locks = null;
            claimFallback(wait, request);
          }
        });
      } catch { locks = null; claimFallback(wait, request); }
    }
    function takeover() {
      if (closed || state === 'connecting' || state === 'blocked' || canWrite()) return;
      // The previous document commits and stops before releasing. Do not steal
      // a lock: theft could interrupt a save between its ownership check/write.
      const request = JSON.stringify({by: token, at: Date.now()});
      if (!write(storage, REQUEST, request)) { blockStorage(); return; }
      transfer = request;
      claim(true);
    }
    function retry() {
      if (closed || state !== 'blocked') return;
      recovering = true;
      const current = owner();
      if (current === undefined) { blockStorage(); return; }
      if (current?.token === token && (holding || activeMode === 'storage')) activate(activeMode);
      else claim();
    }
    function storageChanged(event) {
      if (closed) return;
      if (event.key === OWNER || event.key === null) {
        if (state === 'active') canWrite();
        else if (state === 'passive' && transfer && !locks?.request) claimFallback(true, attempt);
      } else if (event.key === REPLY && transfer && currentTransfer()) {
        try {
          const reply = JSON.parse(event.newValue || 'null');
          if (reply?.to === token && reply.reason === 'shared') {
            cancelTransfer('shared');
          }
        } catch {}
      } else if (event.key === REQUEST) {
        if (transfer) currentTransfer();
        if (!canWrite()) return;
        try {
          // Storage notifications can arrive late. Only the latest request may
          // make an active owner yield, including an owner that just took over.
          const request = JSON.parse(read(storage, REQUEST) || 'null');
          if (request?.by && request.by !== token) {
            const saved = checkpoint();
            if (saved === 'shared') write(storage, REPLY, JSON.stringify({to: request.by, reason: 'shared'}));
            else if (saved !== false && canWrite()) lost();
          }
        } catch {}
      }
    }
    function destroy() {
      if (closed) return;
      closed = true;
      transfer = null;
      ++attempt; clearPending();
      if (owner()?.token === token) remove(storage, OWNER);
      release();
      options.unlisten?.(storageChanged);
    }
    function start() {
      if (started) return ready;
      started = true;
      options.listen?.(storageChanged);
      if (read(session, PASSIVE) === '1') {
        change('passive');
      } else claim();
      return ready;
    }
    return {
      ready, start, takeover, retry, blockStorage, canWrite, destroy,
      setCheckpoint(callback) { checkpoint = typeof callback === 'function' ? callback : () => {}; },
      repeatedAction,
      get state() { return state; }
    };
  }

  if (typeof module === 'object' && module.exports) {
    module.exports = {createSessionGuard, createSaveStore, repeatedAction, OWNER, REQUEST, SAVE};
  }
  if (!scope?.document) return;
  const document = scope.document;
  let panel;
  function showState(state, reason) {
    const passive = state === 'passive' || state === 'moved';
    const connecting = state === 'connecting';
    const blocked = state === 'blocked';
    const root = document.getElementById('root');
    if (state === 'active') {
      if (root) root.inert = false;
      panel?.remove(); panel = null;
      return;
    }
    if (!passive && !blocked && !panel) return;
    if (root) root.inert = true;
    if (!panel) {
      const home = document.getElementById('home');
      if (home) home.hidden = false;
      document.documentElement.classList.add('athome');
      panel = document.createElement('section');
      panel.id = 'sessionGate';
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'true');
      panel.setAttribute('aria-labelledby', 'sessionGateTitle');
      panel.style.cssText = 'position:fixed;inset:0;z-index:100000;display:grid;place-items:center;padding:24px;background:#07120ee8;color:#f6eddb;font:15px/1.6 Inter,system-ui,sans-serif;';
      panel.innerHTML = '<div style="max-width:390px;padding:28px;border:1px solid #b59b6266;border-radius:18px;background:#13291f;box-shadow:0 18px 70px #0008"><h2 id="sessionGateTitle" style="font-size:24px;line-height:1.2;margin:0 0 12px">Your game is open in another tab</h2><p style="margin:0 0 22px;color:#d4d9ce">Continue here to pick up your latest saved hand. The other tab will pause so your chips and progress stay together.</p><button id="sessionContinue" type="button" style="width:100%;min-height:46px;padding:10px 18px;background:#e5c887;border:0;border-radius:9px;color:#17251a;font:700 15px Inter,system-ui,sans-serif">Continue here</button></div>';
      document.body.append(panel);
      panel.querySelector('button').onclick = () => scope.QC21Session.state === 'blocked' ?
        scope.QC21Session.retry() : scope.QC21Session.takeover();
    }
    panel.querySelector('h2').textContent = blocked ? 'Your game could not be saved' : 'Your game is open in another tab';
    panel.querySelector('p').textContent = blocked ?
      'Play is paused to protect your last saved hand. Allow browser storage or free some space, then retry saving.' :
      reason === 'shared' ? 'Your other tab is playing at a shared table. Leave that table there before continuing here.' :
      reason === 'waiting' ? 'Waiting for your other tab to finish saving. Your game will open here when it is ready.' :
      'Continue here to pick up your latest saved hand. The other tab will pause so your chips and progress stay together.';
    const button = panel.querySelector('button');
    button.disabled = connecting;
    button.textContent = blocked ? 'Retry saving' : connecting ? 'Opening your saved game…' : 'Continue here';
    if (passive || blocked) button.focus({preventScroll: true});
  }
  let storage, session;
  try { storage = scope.localStorage; } catch {}
  try { session = scope.sessionStorage; } catch {}
  const id = () => scope.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
  const guard = createSessionGuard({
    storage, sessionStorage: session, locks: scope.navigator?.locks, id,
    navigationType: scope.performance?.getEntriesByType?.('navigation')?.[0]?.type,
    listen: listener => scope.addEventListener('storage', listener),
    unlisten: listener => scope.removeEventListener('storage', listener),
    onState: showState,
    onLost: () => scope.location.reload(),
    onRetry: () => scope.QC21Save.retry(),
    onRecovered: () => scope.location.reload()
  });
  scope.QC21Session = guard;
  scope.QC21Save = createSaveStore({storage, canWrite: guard.canWrite, onError: () => guard.blockStorage()});
  scope.addEventListener('pagehide', () => guard.destroy());
  scope.addEventListener('pageshow', event => { if (event.persisted) scope.location.reload(); });
  guard.start();
})(typeof window === 'undefined' ? null : window);
