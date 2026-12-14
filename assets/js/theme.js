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

  let lastApplied = '';
  const apply = custom => {
    const theme = merge(custom);
    const json = JSON.stringify(theme);
    if (json === lastApplied) return;
    lastApplied = json;
    const root = document.documentElement.style;
    for (const k of VARS_PAIR) root.setProperty(`--${k}`, `light-dark(${theme[k].light}, ${theme[k].dark})`);
    for (const k of VARS_SINGLE) root.setProperty(`--${k}`, theme[k]);
  };

  return { DEFAULT_THEME, PRESETS, VARS_PAIR, VARS_SINGLE, merge, apply };
})();
