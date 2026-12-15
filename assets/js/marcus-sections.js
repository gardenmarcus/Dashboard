window.MarcusSections = (() => {
  const checkbox = (item, esc) => `<button class="chk ${item.done ? 'on' : ''}" data-done="${esc(item.id)}" aria-label="Mark done"></button>`;

  const row = (item, { lead, tag = '', lateClass = '', esc, dot, today, extra = '' }) => {
    const titlePrefix = item.kind === 'task' ? dot(item.cat) + ' ' : '';
    const note = item.project || item.note ? `<div class="note-wrap"><small>${esc([item.project, item.note].filter(Boolean).join(' · '))}</small><button type="button" class="note-toggle" data-note-toggle hidden>See more</button></div>` : '';
    const focusBtn = item.kind === 'task' && !item.done
      ? `<button type="button" class="star ${item.focusOn === today ? 'on' : ''}" data-focus="${esc(item.id)}" aria-label="${item.focusOn === today ? 'Remove as today’s one thing' : 'Make this today’s one thing'}">${item.focusOn === today ? '★' : '☆'}</button>`
      : '';
    const progressBtn = item.kind === 'task' && !item.done
      ? `<button type="button" class="prog ${item.started ? 'on' : ''}" data-start="${esc(item.id)}" aria-label="${item.started ? 'Mark task as not started' : 'Mark task as in progress'}">${item.started ? 'In progress' : 'Start'}</button>`
      : '';
    const planBtn = item.kind === 'task' && !item.done
      ? `<button type="button" class="planbtn ${item.planOn ? 'on' : ''}" data-plan-toggle="${esc(item.id)}" aria-label="${item.planOn ? 'Remove from today’s plan' : 'Add to today’s plan'}">${item.planOn ? 'In plan' : '+ Today'}</button>`
      : '';

    return `<li class="${item.done ? 'done' : ''}">${lead}<div class="ttlwrap"><button class="ttl" data-edit="${esc(item.id)}"><span>${titlePrefix}${esc(item.title)}</span></button>${note}</div><span class="tagw"><span class="tag ${lateClass}">${esc(tag || '')}</span>${progressBtn}${planBtn}${focusBtn}</span>${extra || ''}</li>`;
  };

  const list = (arr, renderItem, emptyMessage) => arr.length
    ? `<ul class="list">${arr.map(renderItem).join('')}</ul>`
    : `<div class="empty">${emptyMessage}</div>`;

  const tile = (key, value, label, alert = false) =>
    `<button type="button" class="tile ${alert && value ? 'alert' : ''}" data-view="${key}"><b>${value}</b><span>${label}</span></button>`;

  const projectCard = (project, openTasks, esc) => {
    const open = openTasks.filter(i => i.kind === 'task' && i.project === project.title);
    const preview = open.length
      ? `<span class="open">${open.slice(0, 3).map(x => `<span>• ${esc(x.title)}</span>`).join('')}</span>`
      : '';

    return `<button class="proj" data-proj="${esc(project.id)}"><h3>${esc(project.title)}</h3>${project.note ? `<p>${esc(project.note)}</p>` : ''}${preview}<span class="n">${open.length} open task${open.length === 1 ? '' : 's'}</span></button>`;
  };

  return { checkbox, row, list, tile, projectCard };
})();
