{
const { $, CATS } = window.MarcusCore;

const state = window.MarcusState.create();
const renderer = window.MarcusRender.createRenderer(state);
const render = renderer.render;

const now = new Date();
const h = now.getHours();
state.userName = 'Marcus';
const setGreeting = name => {
  state.userName = name;
  const hr = new Date().getHours();
  $('greet').textContent = (hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening') + `, ${name}.`;
};
setGreeting('Marcus');
$('today').textContent = 'Today is ' + now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) + '.';

const catOpts = '<option value="">No category</option>' + CATS.map(c => `<option value="${c[0]}">${c[1]}</option>`).join('');
$('aCat').innerHTML = catOpts;
$('eCat').innerHTML = catOpts;
$('pCat').innerHTML = catOpts;
$('hCat').innerHTML = catOpts;

const tick = () => {
  $('clock').textContent = new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
};
tick();
setInterval(tick, 15000);

try {
  state.synth = window.speechSynthesis || null;
  state.synth && state.synth.getVoices();
} catch (e) {
  state.synth = null;
}

const pickBestVoice = voices => {
  if (!voices || !voices.length) return null;
  const prefs = [
    /Google US English/i,
    /Samantha/i,
    /Aria|Jenny|Guy/i,
    /Neural|Natural/i,
    /English \(United States\)/i
  ];
  const en = voices.filter(v => /^en(-|_)?/i.test(v.lang || '') || /English/i.test(v.name || ''));
  for (const rx of prefs) {
    const hit = en.find(v => rx.test(v.name || ''));
    if (hit) return hit;
  }
  return en[0] || voices[0] || null;
};

const getVoicesReady = () => new Promise(resolve => {
  if (!state.synth) return resolve([]);
  const now = state.synth.getVoices();
  if (now && now.length) return resolve(now);

  const done = () => {
    state.synth.onvoiceschanged = null;
    resolve(state.synth.getVoices() || []);
  };

  state.synth.onvoiceschanged = done;
  setTimeout(done, 600);
});

claude.use('tts').then(t => {
  state.tts = t;
  if (t) {
    t.onState(({ state: tState }) => {
      state.ttsOn = tState !== 'idle';
      $('speakLbl').textContent = state.ttsOn ? 'Stop' : 'Read my day';
    });
  }
}).catch(() => {});

const initAuthUI = async () => {
  const auth = await claude.use('auth').catch(() => null);
  if (!auth || !auth.enabled) {
    $('authEmail').hidden = true;
    $('authSendLink').hidden = true;
    $('authSignOut').hidden = true;
    $('authState').textContent = 'Local mode';
    return;
  }

  let askedThisSession = false;

  const refresh = ({ user, signedIn }) => {
    $('authEmail').hidden = signedIn;
    $('authSendLink').hidden = signedIn;
    $('authSignOut').hidden = !signedIn;
    $('authState').textContent = signedIn ? `Synced as ${user.email}` : 'Sign in for phone + desktop sync';
    if (signedIn && !state.db) state.start(render);

    if (signedIn) {
      const savedName = auth.getDisplayName();
      if (savedName) {
        setGreeting(savedName);
      } else {
        setGreeting('there');
        if (!askedThisSession) {
          askedThisSession = true;
          window.setTimeout(() => {
            const typed = window.prompt('What should we call you?');
            const name = String(typed || '').trim();
            if (name) {
              auth.updateDisplayName(name).then(() => setGreeting(name)).catch(() => {});
            }
          }, 300);
        }
      }
    } else if (!auth.enabled) {
      setGreeting('Marcus');
    }
  };

  auth.onState(refresh);

  $('authSendLink').addEventListener('click', async () => {
    const email = String($('authEmail').value || '').trim();
    if (!email) {
      state.setStatus('Enter your email first.');
      return;
    }
    try {
      await auth.sendMagicLink(email);
      state.setStatus('Check your email for the sign-in link.');
    } catch (e) {
      console.error('Magic link error:', e);
      const msg = e && e.message ? e.message : '';
      state.setStatus(msg ? `Could not send sign-in link: ${msg}` : 'Could not send sign-in link.');
    }
  });

  $('authSignOut').addEventListener('click', async () => {
    try {
      await auth.signOut();
      state.setStatus('Signed out.');
    } catch (e) {
      state.setStatus('Could not sign out.');
    }
  });
};

$('speak').addEventListener('click', async () => {
  if (!state.synth) {
    if (state.tts) {
      if (state.ttsOn) {
        state.tts.stop().catch(() => {});
        return;
      }
      state.tts.speak(state.spoken, { language: 'en' }).catch(e => {
        if (e && e.code === 'not_granted') state.setStatus('Reading aloud is turned off for this page.');
      });
      return;
    }
    state.setStatus('Voice doesn’t work inside the Claude app on this device. Open this page in Safari or Chrome and tap again.');
    return;
  }

  try {
    if (state.synth.speaking) {
      state.synth.cancel();
      $('speakLbl').textContent = 'Read my day';
      return;
    }
    const voices = await getVoicesReady();
    const u = new SpeechSynthesisUtterance(String(state.spoken || '').replace(/\s+/g, ' ').trim());
    u.lang = 'en-US';
    u.rate = 0.92;
    u.pitch = 1.0;
    u.volume = 1.0;
    const v = pickBestVoice(voices);
    if (v) u.voice = v;
    u.onend = u.onerror = () => {
      $('speakLbl').textContent = 'Read my day';
    };
    $('speakLbl').textContent = 'Stop';
    state.synth.speak(u);
  } catch (e) {
    state.setStatus('Voice isn’t available on this device.');
  }
});

window.MarcusEvents.bind(state, render);
initAuthUI();
window.MarcusWeather && window.MarcusWeather.init && window.MarcusWeather.init();
render();
state.start(render);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
}
