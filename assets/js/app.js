{
const { $, CATS } = window.MarcusCore;

const state = window.MarcusState.create();
const renderer = window.MarcusRender.createRenderer(state);
const render = renderer.render;

const now = new Date();
const h = now.getHours();
$('greet').textContent = (h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening') + ', Marcus.';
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

  const refresh = ({ user, signedIn }) => {
    $('authEmail').hidden = signedIn;
    $('authSendLink').hidden = signedIn;
    $('authSignOut').hidden = !signedIn;
    $('authState').textContent = signedIn ? `Synced as ${user.email}` : 'Sign in for phone + desktop sync';
    if (signedIn && !state.db) state.start(render);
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
      state.setStatus('Could not send sign-in link.');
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

$('speak').addEventListener('click', () => {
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
    const u = new SpeechSynthesisUtterance(state.spoken);
    u.rate = 0.95;
    const v = state.synth.getVoices().find(x => /en-US/i.test(x.lang) && /Samantha|Google US|Natural|Aaron|Nicky/i.test(x.name)) || state.synth.getVoices().find(x => /^en/i.test(x.lang));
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
