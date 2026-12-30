'use strict';

// Расходы команды хранятся независимо от личных операций, счетов и начислений.
const StaffCosts = (() => {
  const kinds = {
    meal: ['Обед', 'coffee', '#d4772e'],
    transport: ['Проезд', 'bus', '#3874ce'],
    supplies: ['Материалы', 'box', '#268461'],
    other: ['Другое', 'receipt', '#8162c1']
  };
  const validKind = k => Object.prototype.hasOwnProperty.call(kinds, k);
  const validDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && dateToStr(parseDateStr(s)) === s;
  const currency = () => state.staffCosts[0]?.currency || symbol();
  const total = item => Math.round(item.price * 100) * item.count / 100;
  const sum = rows => round2(rows.reduce((v, item) => v + total(item), 0));
  const format = n => `${fmtNum(n)} ${currency()}`;

  function normalize(rows, baseCurrency) {
    if (!Array.isArray(rows)) return [];
    const result = [];
    const ids = new Set();
    for (const item of rows) {
      if (!item || !validDate(item.date) || !validKind(item.kind)) continue;
      const price = round2(Number(item.price));
      const count = Number(item.count);
      if (!(price > 0 && Number.isInteger(count) && count > 0 && count <= 100000 && price * count <= 1e12)) continue;
      let id = String(item.id || uid('cost-'));
      if (ids.has(id)) id = uid('cost-');
      ids.add(id);
      const cur = CURRENCIES.some(c => c.symbol === item.currency) ? item.currency : baseCurrency;
      result.push({ id, kind: item.kind, date: item.date, price, count, currency: result[0]?.currency || cur,
        workerId: String(item.workerId || ''), workerName: String(item.workerName || '').slice(0,60),
        note: String(item.note || '').slice(0,200), createdAt: Number(item.createdAt) || 0 });
    }
    return result;
  }

  function recipient(item) {
    if (!item.workerId) return 'Вся команда';
    return state.workers.find(w => w.id === item.workerId)?.name || item.workerName || 'Бывший сотрудник';
  }

  function badge(kind) {
    const [,ic,c] = kinds[kind];
    return `<span class="shortcut-tile" style="--tint:${c}">${icon(ic)}</span>`;
  }

  function panel(date) {
    const month = monthOf(date);
    const rows = state.staffCosts.filter(item => monthOf(item.date) === month)
      .sort((a,b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
    const day = rows.filter(item => item.date === date);
    const byDay = groupByDate(rows);
    const categories = Object.keys(kinds).map(k => [k, sum(rows.filter(r => r.kind === k))])
      .filter(([,v]) => v > 0).sort((a,b) => b[1] - a[1]);
    const monthly = sum(rows);
    return `<div class="staff-costs">
      <section class="card costs-day">
        <div class="panel-head"><h2>За день</h2><b class="cost-number">${esc(format(sum(day)))}</b></div>
        <div class="cost-actions">${Object.keys(kinds).map(k => `<button type="button" data-action="new-cost" data-kind="${k}">${badge(k)}${kinds[k][0]}</button>`).join('')}</div>
        ${day.length ? day.map(item => `<button type="button" class="cost-line" data-action="edit-cost" data-id="${esc(item.id)}">
          ${badge(item.kind)}<span><b>${kinds[item.kind][0]}</b>
          <small>${esc(recipient(item))}${item.note ? ' · '+esc(item.note) : ''}</small></span>
          <span><b>${esc(format(total(item)))}</b>${item.count > 1 ? `<small>${item.count} × ${esc(format(item.price))}</small>` : ''}</span>
          ${icon('chevronRight')}</button>`).join('') : '<p class="cost-empty">За этот день расходов нет. Выберите категорию выше, чтобы добавить первый.</p>'}
        <p class="cost-note">Отдельный учёт команды. Счета, личные расходы и зарплата не меняются.</p>
      </section>
      <div class="stack">
        <section class="card">
          <div class="panel-head"><h2>${esc(monthLabel(month))}</h2><button type="button" class="text-link" data-action="export-excel-staff" title="Вся история кадров и расходов">${icon('download')} Excel</button></div>
          <div class="cost-number month-cost">${esc(format(monthly))}</div>
          ${categories.map(([k,v]) => `<div class="cost-stat"><span>${kinds[k][0]}</span><b>${esc(format(v))}</b><i><span style="background:${kinds[k][2]};width:${v/monthly*100}%"></span></i></div>`).join('')}
        </section>
        ${byDay.length ? `<section class="card cost-history"><h2>По дням</h2>
          ${byDay.map(([d,items])=>`<button type="button" class="day-link" data-action="cost-day" data-date="${d}" aria-pressed="${date===d}">${esc(dateShort(d))}<b>${esc(format(sum(items)))}</b>${icon('chevronRight')}</button>`).join('')}
          </section>` : ''}
      </div>
    </div>`;
  }

  function open(id, kind = 'meal') {
    const item = id ? state.staffCosts.find(it => it.id === id) : null;
    if (id && !item) return;
    const key = item?.kind || (validKind(kind) ? kind : 'meal');
    const workerId = item?.workerId || '';
    const missing = workerId && !state.workers.some(w => w.id === workerId);
    openSheet(`<div class="sheet-grip"></div>
      <div class="sheet-head"><h3>${item ? 'Изменить расход команды' : 'Расход команды'}</h3>
        <button type="button" class="icon-btn" data-action="close-sheet" aria-label="Закрыть">${icon('x')}</button></div>
      <form id="cost-form" data-id="${esc(id || '')}" autocomplete="off">
        <div class="cost-pair">
          <label>Категория<select name="kind" class="input">${Object.keys(kinds).map(k => `<option value="${k}" ${key===k?'selected':''}>${kinds[k][0]}</option>`).join('')}</select></label>
          <label>Дата<input class="input" name="date" type="date" value="${item?.date || staffDate}" required></label>
        </div>
        <div class="seg cost-mode" role="group" aria-label="Как считать расход">
          <button type="button" class="seg-btn" data-mode="sum">Общая сумма</button>
          <button type="button" class="seg-btn" data-mode="units">Цена × количество</button>
        </div>
        <div class="cost-pair cost-values">
          <label><span id="price-label">Сумма, ${currency()}</span><input class="input" type="text" name="price" id="cost-price" inputmode="decimal" placeholder="0" required value="${item ? String(item.price).replace('.',',') : ''}"></label>
          <label><span id="count-label">Количество</span><input class="input" type="number" name="count" min="1" max="100000" step="1" required value="${item?.count || 1}"></label>
        </div>
        <button type="button" id="cost-present" class="text-link" hidden></button>
        <label>Для кого<select class="input" name="worker">
          <option value="">Вся команда</option>
          ${missing ? `<option value="${esc(workerId)}" selected>${esc(recipient(item))}</option>` : ''}
          ${state.workers.map(w=>`<option value="${esc(w.id)}" ${workerId===w.id?'selected':''}>${esc(w.name)}</option>`).join('')}
        </select></label>
        <label>Комментарий<input class="input" name="note" maxlength="200" placeholder="Необязательно" value="${esc(item?.note || '')}"></label>
        <div class="cost-total">Итого <output></output></div>
        <div class="field-error" role="alert" hidden></div>
        <div class="sheet-actions">
          ${item ? `<button type="button" class="btn danger-ghost" data-action="delete-cost" data-id="${esc(id)}" aria-label="Удалить расход команды">${icon('trash')}Удалить</button>` : ''}
          <button type="submit" class="btn primary grow">Сохранить</button>
        </div>
      </form>`);
    const form = sheetEl.querySelector('#cost-form');
    const field = name => form.elements.namedItem(name);
    const error = form.querySelector('.field-error');
    const present = form.querySelector('#cost-present');
    const presentCount = () => state.workers.filter(w => attRecord(w.id, field('date').value)?.status === 'present').length;
    const modes = form.querySelectorAll('[data-mode]');
    let perUnit = item?.count > 1;
    const quantity = () => perUnit ? Number(field('count').value) : 1;
    const update = () => {
      const count = quantity();
      const price = parseSignedAmountInput(field('price').value);
      error.hidden = true;
      const meal = field('kind').value === 'meal';
      modes.forEach(btn => {
        const active = (btn.dataset.mode === 'units') === perUnit;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
      field('count').disabled = !perUnit;
      field('count').parentElement.hidden = !perUnit;
      form.querySelector('#count-label').textContent = meal ? 'Порций' : 'Количество';
      form.querySelector('#price-label').textContent = (!perUnit ? 'Сумма, ' : meal ? 'Цена за порцию, ' : 'Цена за единицу, ') + currency();
      form.querySelector('output').textContent = price > 0 && Number.isInteger(count) && count > 0 ? format(total({price,count})) : '—';
      const n = presentCount();
      present.hidden = !perUnit || !n || !!field('worker').value;
      present.textContent = `Взять количество по явке · ${n}`;
    };
    modes.forEach(btn => {
      btn.onclick = () => {
        const useUnits = btn.dataset.mode === 'units';
        if (perUnit === useUnits) return;
        const amount = parseSignedAmountInput(field('price').value);
        const count = Number(field('count').value);
        // При переходе к общей сумме сохраняем итог. При обратном переходе начинаем с одной единицы.
        if (!useUnits && amount > 0 && Number.isInteger(count) && count > 0) {
          field('price').value = String(total({price:amount,count})).replace('.', ',');
        }
        if (useUnits) field('count').value = 1;
        perUnit = useUnits;
        update();
        focusEntry('#cost-price');
      };
    });
    present.onclick = () => { field('count').value = presentCount(); update(); };
    form.oninput = update;
    form.onchange = update;
    form.onsubmit = e => {
      e.preventDefault();
      if (!form.isConnected || !sheetEl.classList.contains('open')) return;
      const price = parseSignedAmountInput(field('price').value);
      const count = quantity();
      const date = field('date').value;
      const invalid = msg => { error.textContent = msg; error.hidden = false; };
      if (!validDate(date)) return invalid('Проверьте дату');
      if (!(price > 0) || !/^\d+(?:[,.]\d{1,2})?$/.test(field('price').value.replace(/\s/g,''))) return invalid('Укажите положительную сумму с точностью до сотых');
      if (!Number.isInteger(count) || count < 1 || count > 100000 || price*count > 1e12) return invalid('Проверьте количество и сумму');
      const who = field('worker').value;
      const row = { id: id || uid('cost-'), kind: field('kind').value, date, price, count, currency: currency(),
        workerId: who, workerName: who ? field('worker').selectedOptions[0].textContent : '',
        note: field('note').value.trim(), createdAt: item?.createdAt || Date.now() };
      if (id) state.staffCosts = state.staffCosts.map(c=>c.id===id ? row : c);
      else state.staffCosts.push(row);
      if (!saveState()) return;
      staffDate = date;
      staffPanel = 'costs';
      closeSheet();
      renderStaff();
      showToast(`${kinds[row.kind][0]} · ${format(total(row))}`);
    };
    update();
    focusEntry('#cost-price');
  }

  async function remove(id) {
    const item = state.staffCosts.find(row => row.id === id);
    if (!item || !await confirmDialog({title:'Удалить расход команды?',text:`${dateRu(item.date)} · ${kinds[item.kind][0]} · ${format(total(item))}`})) return;
    state.staffCosts = state.staffCosts.filter(row => row.id !== id);
    if (!saveState()) return;
    closeSheet();
    renderStaff();
    showToast('Расход команды удалён');
  }

  function excelSheet() {
    const rows = state.staffCosts.slice().sort((a,b)=>a.date.localeCompare(b.date) || a.createdAt-b.createdAt)
      .map(item => [dateRu(item.date),kinds[item.kind][0],recipient(item),item.count,
        {v:item.price,s:2},{v:total(item),s:2},item.note]);
    rows.push([{v:'ИТОГО',s:5},'','','','',{v:sum(state.staffCosts),s:3},'']);
    return { name:'Расходы команды', columns:[
      {title:'Дата',width:14},{title:'Категория',width:18},{title:'Для кого',width:28},{title:'Количество',width:14},
      {title:'Цена, '+currency(),width:18},{title:'Итого, '+currency(),width:18},{title:'Комментарий',width:38}
    ], rows };
  }

  return { normalize, panel, open, remove, excelSheet };
})();
