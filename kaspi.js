/* Импорт выписок Kaspi Gold и Freedom (PDF) в «Учёт».
   Разбор полностью локальный: PDF читается через локальный pdf.js, данные никуда не отправляются. */
(function () {
  'use strict';

  const DATE_RE = /^(\d{2}\.\d{2}\.\d{2})(?:\s+(\d{1,2}:\d{2}(?::\d{2})?))?$/;
  const TIME_RE = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/;
  const AMOUNT_RE = /^([+-])\s*([\d\s\u00A0\u202F]+,\d{2})\s*₸$/;
  const INTERNAL_RE = /со своего счета|своего счета|на свои счета|на свой счет|между своими счетами|свои счета/i;

  // Категории определяются по словам в описании операции. ID совпадают со стандартными категориями приложения.
  const EXPENSE_RULES = [
    ['exp-food', /(магазин|продукт|супермаркет|market|food|magnum|small|galmart|anvar|ramstore|skif|toimart|gmfood|shagyn|шағын|дастархан|dastarkhan|молок|мясо|хлеб|колбас|овощ|фрукт|бакалея|азық)/i],
    ['exp-cafe', /(wolt|glovo|chocofood|chocofamily|coffee|кафе|ресторан|cafe|restaurant|burger|kfc|pizza|sushi|dodo|starbucks|falafel|shawarma|шаурм|выпечк|булочн|bakery|кондитер)/i],
    ['exp-communication', /(kcell|activ|beeline|tele2|altel|мобильн|связь|интернет|телефон|phone|тариф|tariff)/i],
    ['exp-transport', /(onay|онай|yandex\s*go|uber|такси|taxi|автобус|bus|metro|метро|азс|fuel|бензин|парков|parking|поезд|train|авиа|airline|ticket)/i],
    ['exp-utilities', /(kazakhtelecom|казахтелеком|электр|электроснаб|свет|вода|коммунал|отоплен|теплоснаб|газоснаб|домофон)/i],
    ['exp-health', /(аптек|apteka|pharmacy|клиник|clinic|больниц|hospital|стоматолог|медцентр|медицин|анализ|doctor)/i],
    ['exp-entertainment', /(кино|cinema|kinopoisk|ivi|netflix|spotify|music|игр|game|playstation|xbox|боулинг|театр|concert|концерт|развлеч)/i],
    ['exp-clothes', /(одежд|обув|zara|h&m|adidas|nike|puma|lamoda|wildberries|ozon|pinduoduo|aliexpress|bata|sneakers|кроссов|шопинг)/i],
    ['exp-education', /(курс|course|обучен|education|school|школ|универ|college|колледж|book|книг|udemy|coursera|skyeng|репетитор)/i],
  ];
  const INCOME_RULES = [
    ['inc-salary', /(зарплат|salary|аванс|оклад|заработн)/i],
    ['inc-business', /(бизнес|business|выручк)/i],
    ['inc-freelance', /(фриланс|freelance|гонорар|оплата за работ|заказ)/i],
    ['inc-gift', /(подар|gift)/i],
  ];

  function normalizeDate(raw) {
    const m = /^(\d{2})\.(\d{2})\.(\d{2})$/.exec(String(raw || '').trim());
    if (!m) return '';
    const day = Number(m[1]);
    const month = Number(m[2]);
    const year = 2000 + Number(m[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return '';
    const d = new Date(year, month - 1, day);
    if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return '';
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  /** Время операции в формате ЧЧ:ММ; секунды, если они есть в выписке, отбрасываются. */
  function normalizeTime(raw) {
    const m = TIME_RE.exec(String(raw || '').trim());
    if (!m) return '';
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (h > 23 || min > 59) return '';
    return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
  }

  /** Ячейка даты: «30.12.26» или «30.12.26 14:25». */
  function parseDateCell(raw) {
    const m = DATE_RE.exec(String(raw || '').replace(/\u00A0/g, ' ').trim());
    if (!m) return null;
    const date = normalizeDate(m[1]);
    if (!date) return null;
    return { date, time: m[2] ? normalizeTime(m[2]) : '' };
  }

  function parseAmount(raw) {
    const n = Number(String(raw || '').replace(/[\s\u00A0\u202F]/g, '').replace(',', '.'));
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
  }

  function isInternalTransfer(description) {
    return INTERNAL_RE.test(String(description || '').replace(/ё/gi, 'е'));
  }

  function guessCategory(description, type) {
    const text = String(description || '').toLowerCase().replace(/ё/g, 'е');
    const rules = type === 'income' ? INCOME_RULES : EXPENSE_RULES;
    for (const [id, re] of rules) {
      if (re.test(text)) return id;
    }
    return type === 'income' ? 'inc-other' : 'exp-other';
  }

  /** Разбирает текстовые элементы страниц PDF (координаты в пунктах). */
  function parsePages(pages) {
    const ops = [];
    (Array.isArray(pages) ? pages : []).forEach((items, pageIndex) => {
      const rows = new Map();
      for (const it of items || []) {
        const s = String(it.str || '').replace(/\u00A0/g, ' ').trim();
        const x = Number(it.x);
        const y = Number(it.y);
        if (!s || !Number.isFinite(x) || !Number.isFinite(y)) continue;
        const key = Math.round(y);
        if (!rows.has(key)) rows.set(key, []);
        rows.get(key).push({ s, x });
      }
      const sorted = [...rows.entries()]
        .sort((a, b) => b[0] - a[0])
        .map(([y, rowItems]) => ({ y, items: rowItems.sort((a, b) => a.x - b.x) }));

      let i = 0;
      while (i < sorted.length) {
        const row = sorted[i];
        let dateInfo = null;
        for (const it of row.items) {
          if (it.x >= 120) continue;
          dateInfo = parseDateCell(it.s);
          if (dateInfo) break;
        }
        const amountItem = row.items.find((it) => AMOUNT_RE.test(it.s));
        if (!dateInfo || !amountItem) { i++; continue; }
        const date = dateInfo.date;
        let opTime = dateInfo.time;
        if (!opTime) {
          for (const it of row.items) {
            if (it.x >= 130) continue;
            const t = normalizeTime(it.s);
            if (t) { opTime = t; break; }
          }
        }
        const am = amountItem.s.match(AMOUNT_RE);
        const amount = am ? parseAmount(am[2]) : 0;
        if (!date || !am || !(amount > 0)) { i++; continue; }
        const type = am[1] === '+' ? 'income' : 'expense';
        let operation = row.items.filter((it) => it.x >= 200 && it.x < 305).map((it) => it.s).join(' ').trim();
        let details = row.items.filter((it) => it.x >= 305).map((it) => it.s).join(' ').trim();
        let j = i + 1;
        while (j < sorted.length) {
          const r2 = sorted[j];
          const nextIsTx = r2.items.some((it) => it.x < 120 && parseDateCell(it.s)) && r2.items.some((it) => AMOUNT_RE.test(it.s));
          if (nextIsTx) break;
          if (row.y - r2.y > 40) break;
          const opAdd = r2.items.filter((it) => it.x >= 200 && it.x < 305).map((it) => it.s).join(' ').trim();
          const detAdd = r2.items.filter((it) => it.x >= 305).map((it) => it.s).join(' ').trim();
          if (opAdd) operation = `${operation} ${opAdd}`.trim();
          if (detAdd) details = `${details} ${detAdd}`.trim();
          if (!opTime) {
            for (const it of r2.items) {
              if (it.x >= 130) continue;
              const t = normalizeTime(it.s);
              if (t) { opTime = t; break; }
            }
          }
          j++;
        }
        const description = `${operation}${details ? ` ${details}` : ''}`.replace(/\s+/g, ' ').trim();
        if (description) {
          ops.push({
            date,
            ...(opTime ? { time: opTime } : {}),
            type,
            amount,
            operation,
            details,
            description,
            internal: isInternalTransfer(description),
            categoryId: guessCategory(description, type),
            page: pageIndex + 1,
          });
        }
        i = j;
      }
    });
    return ops;
  }

  // Freedom Super Card: дата расположена по центру строки, а описание бывает многострочным.
  // Объединяем соседние строки в каждой колонке до сопоставления с датами.
  function freedomCells(items) {
    const cells = [];
    for (const item of items.slice().sort((a, b) => b.y - a.y || a.x - b.x)) {
      const prev = cells[cells.length - 1];
      if (prev && prev.bottom - item.y < 16) {
        prev.text += ' ' + item.str;
        prev.bottom = item.y;
      } else {
        cells.push({ top: item.y, bottom: item.y, text: item.str });
      }
    }
    return cells.map(c => ({ y: (c.top + c.bottom) / 2, text: c.text.replace(/\s+/g, ' ').trim() }));
  }

  function parseFreedomPages(pages) {
    const ops = [];
    pages.forEach((items, i) => {
      const header = items.find(t => /^Валюта$/i.test(t.str.trim()) && t.x > 220 && t.x < 300);
      const dates = items.filter(t => t.x < 125 && /^\d\d\.\d\d\.20\d\d$/.test(t.str.trim()));
      if (!dates.length) return;
      const fail = () => { throw new Error(`Не удалось прочитать таблицу Freedom на стр. ${i + 1}. Импорт остановлен.`); };
      if (!header) fail();
      const body = items.filter(t => t.y < header.y - 4);
      const labels = freedomCells(body.filter(t => t.x >= 302 && t.x < 380));
      const details = freedomCells(body.filter(t => t.x >= 380));
      const cell = (cells, y) => cells.find(c => Math.abs(c.y - y) < 2)?.text || '';
      for (const anchor of dates.sort((a, b) => b.y - a.y)) {
        const date = normalizeDate(anchor.str.trim().replace(/\.20(\d\d)$/, '.$1'));
        const col = (l, r) => body.filter(t => t.x >= l && t.x < r && Math.abs(t.y - anchor.y) < 2)
          .sort((a, b) => a.x - b.x).map(t => t.str).join('').replace(/\s/g, '');
        const value = /^([+−-])(\d{1,3}(?:,\d{3})+|\d+)\.(\d\d)([₸$€₽]?)$/.exec(col(125, 263));
        const currency = col(263, 302);
        const operation = cell(labels, anchor.y);
        const detail = cell(details, anchor.y);
        if (!date || !value || !currency || !operation || !detail) fail();
        const amount = Number(value[2].replace(/,/g, '') + value[3]) / 100;
        if (!Number.isFinite(amount) || amount <= 0) fail();
        const type = value[1] === '+' ? 'income' : 'expense';
        const description = operation + ' ' + detail;
        const pending = /в обработке/i.test(operation);
        const internal = isInternalTransfer(description);
        ops.push({ date, amount, currency, type, operation, details: detail, description, internal,
          pending, categoryId: guessCategory(description, type), page: i + 1 });
      }
    });
    return ops;
  }

  function parseStatement(pages) {
    const first = (pages[0] || []).map(t => t.str.trim()).join(' ');
    const freedom = /bankffin\.kz|фридом банк казахстан/i.test(first);
    const bank = freedom ? 'freedom' : 'kaspi';
    const last4 = pages.slice(0, 2).flat().map(t => t.str.trim()).join(" ").match(/Номер карты\s*:\s*\*+(\d{4})(?!\d)/i)?.[1] || '';
    const ops = freedom ? parseFreedomPages(pages) : parsePages(pages);
    if (!ops.length) throw new Error('Нужна текстовая PDF-выписка Kaspi Gold или Freedom Super Card.');
    return { bank, last4, ops, pages: pages.length };
  }


  let pdfjsPromise = null;
  function loadPdfJs() {
    if (!pdfjsPromise) {
      pdfjsPromise = import(new URL('./vendor/pdf.min.mjs', document.baseURI).href)
        .then((mod) => {
          mod.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.min.mjs', document.baseURI).href;
          return mod;
        })
        .catch(() => {
          pdfjsPromise = null;
          throw new Error('Не удалось загрузить модуль чтения PDF');
        });
    }
    return pdfjsPromise;
  }

  async function parsePdf(file) {
    if (!file) throw new Error('Файл не выбран');
    if (file.size > 30 * 1024 * 1024) throw new Error('Файл слишком большой (больше 30 МБ)');
    const pdfjs = await loadPdfJs();
    const buffer = await file.arrayBuffer();
    let doc;
    try {
      doc = await pdfjs.getDocument({ data: new Uint8Array(buffer) }).promise;
    } catch (err) {
      throw new Error('Не удалось открыть PDF. Выберите выписку Kaspi Gold или Freedom Super Card');
    }
    const pageCount = doc.numPages;
    if (pageCount > 80) { await doc.destroy(); throw new Error('Слишком много страниц в выписке'); }
    const pages = [];
    try {
      for (let p = 1; p <= pageCount; p++) {
        const page = await doc.getPage(p);
        const content = await page.getTextContent();
        pages.push(content.items
          .filter((it) => it && typeof it.str === 'string' && it.str.trim())
          .map((it) => ({ str: it.str, x: it.transform[4], y: it.transform[5] })));
      }
    } finally {
      try { await doc.destroy(); } catch (err) { /* ignore */ }
    }
    return parseStatement(pages);
  }

  window.KaspiImport = { parsePdf, parsePages, parseStatement, parseFreedomPages, normalizeDate, guessCategory, isInternalTransfer };
})();
