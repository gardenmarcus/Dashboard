window.MarcusCore = (() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parseDate = s => {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d);
  };
  const fmtDay = s => parseDate(s).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const fmtTime = t => {
    if (!t) return '';
    const [h, m] = t.split(':').map(Number);
    return (h % 12 || 12) + ':' + pad(m) + (h < 12 ? ' am' : ' pm');
  };

  const CATS = [
    ['administration', 'Administration', '#2f6fd6'],
    ['personal', 'Personal', '#c0487a'],
    ['learning', 'Learning', '#7a52c7'],
    ['errands', 'Errands', '#d9822b'],
    ['body', 'Body', '#d64545'],
    ['media', 'Media', '#1d9a8a'],
    ['cooking', 'Cooking', '#e26a2c'],
    ['outdoor', 'Outdoor', '#4c9a2a'],
    ['chores', 'Chores', '#8a6d3b'],
    ['purchasing', 'Purchasing', '#c9a400']
  ];
  const catOf = k => CATS.find(c => c[0] === k);
  const dot = k => {
    const c = catOf(k);
    return c ? `<span class="dot" style="background:${c[2]}"></span>` : '';
  };

  return { $, esc, ymd, parseDate, fmtDay, fmtTime, CATS, catOf, dot };
})();
