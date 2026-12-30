window.MarcusTheme = (() => {
  const VARS_PAIR = ['bg', 'card', 'ink', 'mute', 'line', 'leaf', 'soft', 'warn'];
  const VARS_SINGLE = ['leafink', 'sun'];

  const DEFAULT_THEME = {
    bg: { light: '#f6f8f4', dark: '#0e1611' },
    card: { light: '#ffffff', dark: '#16211a' },
    ink: { light: '#17241b', dark: '#e6efe7' },
    mute: { light: '#5d6d61', dark: '#97a89b' },
    line: { light: '#dfe6dc', dark: '#26352a' },
    leaf: { light: '#1f4d2b', dark: '#183d22' },
    soft: { light: '#e8f0e4', dark: '#1c2a20' },
    warn: { light: '#b4441b', dark: '#ff8a5c' },
    leafink: '#f1f7ef',
    sun: '#f2b705'
  };

  const PRESETS = [
    { id: 'garden', name: 'Garden', swatch: '#1f4d2b', theme: DEFAULT_THEME },
    {
      id: 'ocean', name: 'Ocean', swatch: '#17465e',
      theme: {
        bg: { light: '#f3f7f9', dark: '#0b141a' },
        card: { light: '#ffffff', dark: '#13232b' },
        ink: { light: '#13232b', dark: '#e3eef2' },
        mute: { light: '#52707a', dark: '#8fb0ba' },
        line: { light: '#dbe7ec', dark: '#1f3842' },
        leaf: { light: '#17465e', dark: '#122f3f' },
        soft: { light: '#e3eef4', dark: '#162c35' },
        warn: { light: '#b4441b', dark: '#ff8a5c' },
        leafink: '#eef7fb',
        sun: '#38b6ff'
      }
    },
    {
      id: 'plum', name: 'Plum', swatch: '#4a1f49',
      theme: {
        bg: { light: '#f8f5f8', dark: '#140e14' },
        card: { light: '#ffffff', dark: '#201620' },
        ink: { light: '#241a23', dark: '#efe6ee' },
        mute: { light: '#6e5c6c', dark: '#aa98a8' },
        line: { light: '#e8dde7', dark: '#2f232e' },
        leaf: { light: '#4a1f49', dark: '#3a1739' },
        soft: { light: '#eee2ed', dark: '#271c26' },
        warn: { light: '#b4441b', dark: '#ff8a5c' },
        leafink: '#f8eef7',
        sun: '#e0a3ff'
      }
    },
    {
      id: 'slate', name: 'Slate', swatch: '#334155',
      theme: {
        bg: { light: '#f5f6f7', dark: '#0e1113' },
        card: { light: '#ffffff', dark: '#161a1d' },
        ink: { light: '#1a2024', dark: '#e7ebed' },
        mute: { light: '#5d6b73', dark: '#92a0a8' },
        line: { light: '#dde2e4', dark: '#242b2f' },
        leaf: { light: '#334155', dark: '#1e293b' },
        soft: { light: '#e7ebed', dark: '#1b2226' },
        warn: { light: '#b4441b', dark: '#ff8a5c' },
        leafink: '#eef2f4',
        sun: '#f2b705'
      }
    }
  ];

  const merge = custom => {
    const out = {};
    for (const k of VARS_PAIR) out[k] = { ...DEFAULT_THEME[k], ...(custom && custom[k]) };
    for (const k of VARS_SINGLE) out[k] = (custom && custom[k]) || DEFAULT_THEME[k];
    return out;
  };

  const updateMetaThemeColor = theme => {
    const isDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const color = isDark ? theme.bg.dark : theme.leaf.light;
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'theme-color');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', color);
  };

  // Installed PWAs (added to home screen) read theme_color / background_color
  // from manifest.webmanifest for the OS status bar and app-switcher chrome —
  // that file is static, so without this the top/bottom banners stay the
  // original green even after an in-app theme change. Rebuild the manifest
  // on the fly with the current theme's colors and swap the <link> to a
  // Blob URL so the next install/launch picks up the new colors.
  let manifestBlobUrl = '';
  let manifestBaseJson = null;
  const updateManifest = theme => {
    const link = document.querySelector('link[rel="manifest"]');
    if (!link) return;
    const isDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const build = baseJson => {
      const json = { ...baseJson, theme_color: isDark ? theme.bg.dark : theme.leaf.light, background_color: theme.bg.dark };
      const blob = new Blob([JSON.stringify(json)], { type: 'application/manifest+json' });
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      if (manifestBlobUrl) URL.revokeObjectURL(manifestBlobUrl);
      manifestBlobUrl = url;
    };
    if (manifestBaseJson) {
      build(manifestBaseJson);
      return;
    }
    fetch(link.getAttribute('data-src') || link.getAttribute('href'))
      .then(res => res.json())
      .then(baseJson => {
        manifestBaseJson = baseJson;
        build(baseJson);
      })
      .catch(() => {});
  };

  let lastApplied = '';
  let mqListenerAttached = false;
  const apply = custom => {
    const theme = merge(custom);
    const json = JSON.stringify(theme);
    if (json !== lastApplied) {
      lastApplied = json;
      const root = document.documentElement.style;
      for (const k of VARS_PAIR) root.setProperty(`--${k}`, `light-dark(${theme[k].light}, ${theme[k].dark})`);
      for (const k of VARS_SINGLE) root.setProperty(`--${k}`, theme[k]);
    }
    updateMetaThemeColor(theme);
    updateManifest(theme);
    if (!mqListenerAttached && window.matchMedia) {
      mqListenerAttached = true;
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const handler = () => {
        const t = merge(custom);
        updateMetaThemeColor(t);
        updateManifest(t);
      };
      if (mq.addEventListener) mq.addEventListener('change', handler);
      else if (mq.addListener) mq.addListener(handler);
    }
  };

  return { DEFAULT_THEME, PRESETS, VARS_PAIR, VARS_SINGLE, merge, apply };
})();
