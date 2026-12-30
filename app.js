'use strict';

/* ============================================================
   «Учёт» — финансы и работники
   Чистый JavaScript без зависимостей. Данные — в localStorage.
   ============================================================ */

const APP_VERSION = '1.9.1';
const STORAGE_KEY = 'uchet.v1';
const SEEN_VERSION_KEY = 'uchet.seenVersion';
const LOCK_KEY = 'uchet.lock';
const DEFAULT_ACCOUNT_ID = 'acc-main';
const EXPENSE = 'expense';
const INCOME = 'income';

const ACCOUNT_COLORS = ['#4f7cff', '#0ea5e9', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#64748b'];
const RECURRING_FREQUENCIES = [
  ['weekly', 'Раз в неделю'],
  ['monthly', 'Раз в месяц'],
  ['yearly', 'Раз в год'],
];

const WHATS_NEW = [
  { title: 'Итог месяца', text: 'Под общим балансом показана разница между доходами и расходами за месяц. От неё зависит цвет карточки.' },
  { title: 'Структура расходов', text: 'Наведите на сектор, чтобы узнать сумму и долю категории. Нажмите, чтобы посмотреть операции.' },
  { title: 'Счета', text: 'Переводы и загрузка выписок собраны в разделе «Счета». Повторить операцию можно в её карточке.' },
];

const CURRENCIES = [
  { symbol: '₸', code: 'KZT' },
  { symbol: '₽', code: 'RUB' },
  { symbol: '$', code: 'USD' },
];

const DEFAULT_CATEGORIES = [
  { id: 'exp-food', type: EXPENSE, name: 'Продукты', icon: 'cart', color: '#20b89d' },
  { id: 'exp-cafe', type: EXPENSE, name: 'Кафе и рестораны', icon: 'coffee', color: '#f6af48' },
  { id: 'exp-transport', type: EXPENSE, name: 'Транспорт', icon: 'car', color: '#508afa' },
  { id: 'exp-home', type: EXPENSE, name: 'Жильё', icon: 'home', color: '#7967f3' },
  { id: 'exp-utilities', type: EXPENSE, name: 'Коммуналка', icon: 'bulb', color: '#f48367' },
  { id: 'exp-health', type: EXPENSE, name: 'Здоровье', icon: 'pill', color: '#e36980' },
  { id: 'exp-entertainment', type: EXPENSE, name: 'Развлечения', icon: 'film', color: '#b57bc4' },
  { id: 'exp-clothes', type: EXPENSE, name: 'Одежда', icon: 'shirt', color: '#e88eb9' },
  { id: 'exp-education', type: EXPENSE, name: 'Образование', icon: 'book', color: '#56bfc7' },
  { id: 'exp-communication', type: EXPENSE, name: 'Связь и интернет', icon: 'smartphone', color: '#5460bb' },
  { id: 'exp-other', type: EXPENSE, name: 'Другое', icon: 'box', color: '#8994a9' },
  { id: 'inc-salary', type: INCOME, name: 'Зарплата', icon: 'briefcase', color: '#10b981' },
  { id: 'inc-business', type: INCOME, name: 'Бизнес', icon: 'store', color: '#0ea5e9' },
  { id: 'inc-freelance', type: INCOME, name: 'Фриланс', icon: 'laptop', color: '#8b5cf6' },
  { id: 'inc-gift', type: INCOME, name: 'Подарок', icon: 'gift', color: '#ec4899' },
  { id: 'inc-other', type: INCOME, name: 'Прочее', icon: 'coins', color: '#22c55e' },
];

const STATUS_LIST = [
  { key: 'present', label: 'На работе', glyph: '✓', color: '#10b981', tile: 'Смен' },
  { key: 'absent', label: 'Отсутствует', glyph: '✕', color: '#ef4444', tile: 'Пропусков' },
  { key: 'dayoff', label: 'Выходной', glyph: '–', color: '#64748b', tile: 'Выходных' },
  { key: 'sick', label: 'Больничный', glyph: '+', color: '#f59e0b', tile: 'Больничных' },
  { key: 'vacation', label: 'Отпуск', glyph: '☀', color: '#3b82f6', tile: 'Отпуск' },
];
const STATUS_MAP = Object.fromEntries(STATUS_LIST.map((s) => [s.key, s]));

const WORKER_COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#8b5cf6', '#14b8a6'];
const CATEGORY_COLORS = ['#ef4444', '#f97316', '#f59e0b', '#22c55e', '#10b981', '#14b8a6', '#06b6d4', '#0ea5e9', '#3b82f6', '#6366f1', '#8b5cf6', '#d946ef', '#ec4899', '#64748b'];
const CATEGORY_ICONS = ['cart', 'burger', 'coffee', 'car', 'bus', 'fuel', 'home', 'bulb', 'pill', 'film', 'gamepad', 'shirt', 'book', 'smartphone', 'gift', 'plane', 'paw', 'card', 'box', 'coins', 'briefcase', 'store', 'laptop', 'gradCap', 'ball', 'dumbbell', 'music', 'receipt', 'baby', 'umbrella', 'heart', 'star', 'tag'];
const CATEGORY_ICON_LABELS = {
  cart: 'Корзина', burger: 'Еда', coffee: 'Кофе', car: 'Автомобиль', bus: 'Автобус', fuel: 'Топливо',
  home: 'Дом', bulb: 'Свет', pill: 'Аптека', film: 'Кино', gamepad: 'Игры', shirt: 'Одежда',
  book: 'Книги', smartphone: 'Связь', gift: 'Подарок', plane: 'Поездка', paw: 'Питомцы', card: 'Карта',
  box: 'Коробка', coins: 'Деньги', briefcase: 'Работа', store: 'Магазин', laptop: 'Ноутбук',
  gradCap: 'Учёба', ball: 'Спорт', dumbbell: 'Тренировка', music: 'Музыка', receipt: 'Чек', baby: 'Ребёнок',
  umbrella: 'Страхование', heart: 'Любовь', star: 'Избранное', tag: 'Другое',
};
// Старые данные хранили эмодзи в поле icon — переводим их в имена SVG-иконок.
const LEGACY_EMOJI_ICONS = {
  '\u{1F6D2}': 'cart', '\u{1F354}': 'burger', '\u2615': 'coffee', '\u{1F697}': 'car', '\u{1F68C}': 'bus',
  '\u26FD': 'fuel', '\u{1F3E0}': 'home', '\u{1F4A1}': 'bulb', '\u{1F48A}': 'pill', '\u{1F3AC}': 'film',
  '\u{1F3AE}': 'gamepad', '\u{1F455}': 'shirt', '\u{1F4DA}': 'book', '\u{1F4F1}': 'smartphone',
  '\u{1F381}': 'gift', '\u2708': 'plane', '\u{1F43E}': 'paw', '\u{1F4B3}': 'card', '\u{1F4E6}': 'box',
  '\u{1F4B0}': 'coins', '\u{1F4BC}': 'briefcase', '\u{1F3EA}': 'store', '\u{1F4BB}': 'laptop',
  '\u{1F393}': 'gradCap', '\u26BD': 'ball', '\u{1F3CB}': 'dumbbell', '\u{1F3B5}': 'music',
  '\u{1F9FE}': 'receipt', '\u{1F37C}': 'baby', '\u2602': 'umbrella', '\u2764': 'heart', '\u2B50': 'star',
  '\u{1F3F7}': 'tag',
};

const MONTHS_NOM = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const WEEKDAYS_SHORT = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const WEEKDAYS_FULL = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];

const ICON_PATHS = {
  eye: '<path d="M2 12Q12-3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="m3 3 18 18M9 5q7-2 13 7l-3 4M5 8l-3 4q6 10 14 6"/>',
  dots: '<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></g>',
  home: '<path d="M3.5 10.5 12 3.5l8.5 7"/><path d="M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5"/><path d="M9.5 21v-6h5v6"/>',
  wallet: '<path d="M3.5 7.5a2.5 2.5 0 0 1 2.5-2.5h11"/><rect x="3.5" y="7.5" width="17" height="12.5" rx="3"/><path d="M16 13.75h2.2"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M2.8 20c.5-3.4 3-5.2 6.2-5.2s5.7 1.8 6.2 5.2"/><path d="M16 5.2a3 3 0 0 1 0 5.8"/><path d="M18 14.9c1.8.5 3 1.9 3.3 4.1"/>',
  settings: '<path d="M4 7h9"/><circle cx="17" cy="7" r="2.5"/><path d="M20 17h-9"/><circle cx="7" cy="17" r="2.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chevronLeft: '<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>',
  chevronRight: '<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  trash: '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6.5 7l.9 12.2a1.6 1.6 0 0 0 1.6 1.5h6a1.6 1.6 0 0 0 1.6-1.5L17.5 7"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
  edit: '<path d="M4 20h4.2L19 9.2a2 2 0 0 0 0-2.8l-1.4-1.4a2 2 0 0 0-2.8 0L4 15.8V20z"/><path d="m13.5 6.5 4 4"/>',
  download: '<path d="M12 3.5v11.5"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M4.5 20h15"/>',
  upload: '<path d="M12 15.5V4"/><path d="m7.5 8.5 4.5-4.5 4.5 4.5"/><path d="M4.5 20h15"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17"/><path d="M8 3v4M16 3v4"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  arrowUp: '<path d="M12 19V5"/><path d="m6 11 6-6 6 6"/>',
  arrowDown: '<path d="M12 5v14"/><path d="m6 13 6 6 6-6"/>',
  transfer: '<path d="M4 9h14l-3-3"/><path d="M20 15H6l3 3"/>',
  budget: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  repeat: '<path d="M17 3l3 3-3 3"/><path d="M4 11V9a3 3 0 0 1 3-3h13"/><path d="M7 21l-3-3 3-3"/><path d="M20 13v2a3 3 0 0 1-3 3H4"/>',
  bell: '<path d="M18 9a6 6 0 0 0-12 0c0 7-2 7-2 9h16c0-2-2-2-2-9"/><path d="M10 21h4"/>',
  lock: '<rect x="5" y="10" width="14" height="10" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15.5 15.5 5 5"/>',
  sparkles: '<path d="M11 3.5 12.7 8.8 18 10.5l-5.3 1.7L11 17.5l-1.7-5.3L4 10.5l5.3-1.7L11 3.5z"/><path d="M19 16v4M17 18h4"/>',
  phone: '<path d="M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 5 5l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2z"/>',
  chart: '<path d="M5 20v-7"/><path d="M12 20V5"/><path d="M19 20v-11"/>',
  table: '<rect x="3.5" y="4" width="17" height="16" rx="2.5"/><path d="M3.5 9.5h17M3.5 14.5h17M9.5 9.5V20"/>',
  cart: '<circle cx="9" cy="20" r="1.4" fill="currentColor"/><circle cx="18" cy="20" r="1.4" fill="currentColor"/><path d="M2.5 3.5h2.2l2.3 11.2a2 2 0 0 0 2 1.6h8.4a2 2 0 0 0 2-1.6L21 7H6"/>',
  burger: '<path d="M4 9.5a8 8 0 0 1 16 0V10H4z"/><path d="M3.5 13h17"/><path d="M4.5 16h15v1.2a3.2 3.2 0 0 1-3.2 3.2H7.7a3.2 3.2 0 0 1-3.2-3.2z"/>',
  coffee: '<path d="M4 8.5h13v5.5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 10h2a2.7 2.7 0 0 1 0 5.4h-2"/><path d="M8 3.5v2M12 3.5v2"/>',
  car: '<path d="M4 16.5v-4l1.8-4.2A2 2 0 0 1 7.6 7h8.8a2 2 0 0 1 1.8 1.3L20 12.5v4"/><path d="M3.5 16.5h17"/><circle cx="7.5" cy="16.5" r="1.8"/><circle cx="16.5" cy="16.5" r="1.8"/><path d="M5.5 12.5h13"/>',
  bus: '<rect x="4" y="4" width="16" height="13" rx="2.5"/><path d="M4 10.5h16"/><circle cx="7.5" cy="17.5" r="1.6"/><circle cx="16.5" cy="17.5" r="1.6"/><path d="M7 10.5v2M17 10.5v2"/>',
  fuel: '<path d="M4 20V5.5A1.5 1.5 0 0 1 5.5 4h6A1.5 1.5 0 0 1 13 5.5V20"/><path d="M2.5 20h12"/><path d="M13 8h2.5l2.5 2.5v6a1.5 1.5 0 0 1-3 0V13h-2"/><rect x="6" y="7.5" width="5" height="3.5" rx="1"/>',
  bulb: '<path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.3 1 2.1h5c0-.8.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  pill: '<rect x="8" y="3.5" width="8" height="17" rx="4"/><path d="M8 12h8"/>',
  film: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M8 5v14M16 5v14M3.5 9.5H8M3.5 14.5H8M16 9.5h4.5M16 14.5h4.5"/>',
  gamepad: '<path d="M7.5 8.5h9a4.5 4.5 0 0 1 4.4 5.4l-.5 2.3a2.6 2.6 0 0 1-4.6 1l-1.6-1.9H9.8l-1.6 1.9a2.6 2.6 0 0 1-4.6-1l-.5-2.3A4.5 4.5 0 0 1 7.5 8.5z"/><path d="M7.5 11v3M6 12.5h3"/><circle cx="16" cy="11.5" r=".7" fill="currentColor"/><circle cx="17.5" cy="13.5" r=".7" fill="currentColor"/>',
  shirt: '<path d="M8 4.5 4 6.5 3 10l3.5 1.5V20h11v-8.5L21 10l-1-3.5-4-2"/><path d="M8 4.5a4 4 0 0 0 8 0"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19a2 2 0 0 1 2-2h13"/><path d="M8 7.5h8"/>',
  smartphone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
  gift: '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v7.5A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V12"/><path d="M12 8v13"/><path d="M12 8c-1.5-3-5.5-3.5-5.5-1S10 8 12 8zm0 0c1.5-3 5.5-3.5 5.5-1S14 8 12 8z"/>',
  plane: '<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/>',
  paw: '<circle cx="7" cy="9" r="1.7"/><circle cx="12" cy="6.5" r="1.7"/><circle cx="17" cy="9" r="1.7"/><path d="M8.5 14.5c-2.5 1.2-3 4.5-.3 5.3 1.3.4 2.5-.3 3.8-.3s2.5.7 3.8.3c2.7-.8 2.2-4.1-.3-5.3-1.5-.7-3-1.7-3.5-2.5-.5.8-2 1.8-3.5 2.5z"/>',
  card: '<rect x="2.5" y="5" width="19" height="14" rx="2.8"/><path d="M2.5 9.5h19"/><path d="M6 15h4"/>',
  box: '<path d="m3.5 7.5 8.5-4 8.5 4v9l-8.5 4-8.5-4z"/><path d="M3.5 7.5 12 11.5l8.5-4"/><path d="M12 11.5v9"/>',
  coins: '<circle cx="9" cy="9" r="5.5"/><circle cx="15" cy="15" r="5.5"/>',
  briefcase: '<rect x="2.5" y="7" width="19" height="13" rx="2.5"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7"/><path d="M2.5 12.5h19"/>',
  store: '<path d="M4 9.5 5.5 4h13L20 9.5"/><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5 12v8h14v-8"/><path d="M9.5 20v-5h5v5"/>',
  laptop: '<rect x="4" y="5" width="16" height="11" rx="2"/><path d="M2.5 19h19l-1.5-3h-16z"/>',
  gradCap: '<path d="m2.5 9 9.5-5 9.5 5-9.5 5z"/><path d="M6 11.2V16c2 2 10 2 12 0v-4.8"/><path d="M21.5 9v6"/>',
  ball: '<circle cx="12" cy="12" r="8.5"/><path d="m12 8 2.6 1.9-1 3.1h-3.2l-1-3.1z"/><path d="m12 3.5-1.2 3.2M4 9.5l3.6.5M20 9.5l-3.6.5M6.8 19l2-3.2M17.2 19l-2-3.2"/>',
  dumbbell: '<path d="M6.5 8v8M3.5 9.5v5M17.5 8v8M20.5 9.5v5"/><path d="M6.5 12h11"/>',
  music: '<path d="M9 17.5V5.5l10-2v12"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15.5" r="2.5"/>',
  receipt: '<path d="M5 3.5h14v17l-2.3-1.5L14.3 20.5 12 19l-2.3 1.5L7.3 19 5 20.5z"/><path d="M8.5 8h7M8.5 12h7"/>',
  baby: '<path d="M9 8.5h6v9a2.5 2.5 0 0 1-2.5 2.5h-1A2.5 2.5 0 0 1 9 17.5z"/><path d="M10 8.5V6h4v2.5"/><path d="M10.5 3.5h3v2.5h-3z"/><path d="M9 12h6"/>',
  umbrella: '<path d="M3 12a9 9 0 0 1 18 0z"/><path d="M12 12v6.5a2 2 0 0 1-4 0"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10.1A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 7.5 2.9C19.5 15.4 12 20 12 20z"/>',
  star: '<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z"/>',
  tag: '<path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.2 8.2a1.5 1.5 0 0 1 0 2.1l-6.6 6.6a1.5 1.5 0 0 1-2.1 0z"/><circle cx="8" cy="8" r="1.3" fill="currentColor"/>',
};

/* ============================================================
   Утилиты
   ============================================================ */

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const pad2 = (n) => String(n).padStart(2, '0');
const uid = (prefix) => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

function plural(n, one, few, many) {
  n = Math.abs(Number(n) || 0);
  const n10 = n % 10;
  const n100 = n % 100;
  if (n10 === 1 && n100 !== 11) return one;
  if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few;
  return many;
}

function hexToRgba(hex, alpha) {
  let h = String(hex || '').replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  if (!Number.isFinite(n)) return `rgba(100,116,139,${alpha})`;
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function dateToStr(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function todayStr() { return dateToStr(new Date()); }
function parseDateStr(s) {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12);
}
function addDaysStr(s, delta) {
  const d = parseDateStr(s);
  d.setDate(d.getDate() + delta);
  return dateToStr(d);
}
function monthOf(dateStr) { return String(dateStr).slice(0, 7); }
function currentMonth() { return todayStr().slice(0, 7); }
function shiftMonth(ym, delta) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}
function monthLabel(ym) {
  const [y, m] = ym.split('-').map(Number);
  return capitalize(`${MONTHS_NOM[m - 1]} ${y}`);
}
function dateTitle(dateStr) {
  const t = todayStr();
  if (dateStr === t) return 'Сегодня';
  if (dateStr === addDaysStr(t, -1)) return 'Вчера';
  const d = parseDateStr(dateStr);
  const sameYear = dateStr.slice(0, 4) === t.slice(0, 4);
  return `${d.getDate()} ${MONTHS_GEN[d.getMonth()]}${sameYear ? '' : ' ' + d.getFullYear()}`;
}
function dateShort(dateStr) {
  const d = parseDateStr(dateStr);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}, ${WEEKDAYS_SHORT[d.getDay()]}`;
}
function fullDateLabel(dateStr) {
  const d = parseDateStr(dateStr);
  const sameYear = dateStr.slice(0, 4) === todayStr().slice(0, 4);
  return capitalize(`${WEEKDAYS_FULL[d.getDay()]}, ${d.getDate()} ${MONTHS_GEN[d.getMonth()]}${sameYear ? '' : ' ' + d.getFullYear()}`);
}
function staffDateMain(dateStr) {
  if (dateStr === todayStr()) return 'Сегодня';
  const d = parseDateStr(dateStr);
  const sameYear = dateStr.slice(0, 4) === todayStr().slice(0, 4);
  return `${d.getDate()} ${MONTHS_GEN[d.getMonth()]}${sameYear ? '' : ' ' + d.getFullYear()}`;
}
function staffDateSub(dateStr) {
  const d = parseDateStr(dateStr);
  if (dateStr === todayStr()) return `${WEEKDAYS_FULL[d.getDay()]}, ${d.getDate()} ${MONTHS_GEN[d.getMonth()]}`;
  return WEEKDAYS_FULL[d.getDay()];
}

function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}
function firstName(name) {
  return String(name || '').trim().split(/\s+/)[0] || '';
}

function icon(name, cls = '') {
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ''}</svg>`;
}

function categoryIconName(raw) {
  const val = String(raw ?? '').replace(/\uFE0F/g, '').trim();
  if (CATEGORY_ICONS.includes(val)) return val;
  return LEGACY_EMOJI_ICONS[val] || 'tag';
}

/* ============================================================
   Состояние
   ============================================================ */

function defaultState() {
  return {
    settings: { currency: '₸', theme: 'system', newYear: false, backupReminder: true, lastBackupAt: 0 },
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c, custom: false })),
    accounts: [{ id: DEFAULT_ACCOUNT_ID, name: 'Основной счёт', initialBalance: 0, color: '#4f7cff', createdAt: 0 }],
    transactions: [],
    transfers: [],
    budgets: {},
    recurring: [],
    workers: [],
    attendance: [],
    staffCosts: [],
  };
}

function normalizeState(raw) {
  const base = defaultState();
  if (!raw || typeof raw !== 'object') return base;
  const s = {
    settings: { ...base.settings, ...(raw.settings && typeof raw.settings === 'object' ? raw.settings : {}) },
    categories: [],
    accounts: [],
    transactions: [],
    transfers: [],
    budgets: {},
    recurring: [],
    workers: [],
    attendance: [],
    staffCosts: [],
  };

  // Категории: стандартные всегда присутствуют и идут первыми, пользовательские — после них
  const seenCat = new Set();
  const customCats = [];
  for (const c of Array.isArray(raw.categories) ? raw.categories : []) {
    if (!c || !c.id || !c.name || ![EXPENSE, INCOME].includes(c.type) || seenCat.has(c.id)) continue;
    if (base.categories.some((d) => d.id === c.id)) continue;
    seenCat.add(c.id);
    customCats.push({
      id: String(c.id),
      type: c.type,
      name: String(c.name).slice(0, 40),
      icon: categoryIconName(c.icon),
      color: /^#[0-9a-fA-F]{6}$/.test(c.color) ? c.color : '#64748b',
      custom: true,
    });
  }
  s.categories = [...base.categories, ...customCats];
  const catType = new Map(s.categories.map((c) => [c.id, c.type]));

  // Счета и карты
  const seenAccounts = new Set();
  for (const a of Array.isArray(raw.accounts) ? raw.accounts : []) {
    if (!a || !a.name) continue;
    let id = a.id ? String(a.id) : uid('acc-');
    if (seenAccounts.has(id)) id = uid('acc-');
    seenAccounts.add(id);
    const initialBalance = Number(a.initialBalance);
    s.accounts.push({
      id,
      name: String(a.name).slice(0, 40),
      initialBalance: Number.isFinite(initialBalance) ? Math.round(initialBalance * 100) / 100 : 0,
      color: /^#[0-9a-fA-F]{6}$/.test(a.color) ? a.color : ACCOUNT_COLORS[s.accounts.length % ACCOUNT_COLORS.length],
      createdAt: Number.isFinite(Number(a.createdAt)) ? Number(a.createdAt) : 0,
    });
  }
  if (!s.accounts.length) {
    s.accounts.push({ id: DEFAULT_ACCOUNT_ID, name: 'Основной счёт', initialBalance: 0, color: '#4f7cff', createdAt: 0 });
  }
  const accountIds = new Set(s.accounts.map((a) => a.id));
  const defaultAccountId = s.accounts[0].id;

  // Операции
  const seenTx = new Set();
  for (const t of Array.isArray(raw.transactions) ? raw.transactions : []) {
    if (!t) continue;
    const type = t.type === INCOME ? INCOME : EXPENSE;
    const amount = Number(t.amount);
    if (!Number.isFinite(amount) || amount <= 0) continue;
    let id = t.id ? String(t.id) : uid('t-');
    if (seenTx.has(id)) id = uid('t-');
    seenTx.add(id);
    let categoryId = String(t.categoryId || '');
    if (!catType.has(categoryId) || catType.get(categoryId) !== type) {
      categoryId = type === INCOME ? 'inc-other' : 'exp-other';
    }
    const date = /^\d{4}-\d{2}-\d{2}$/.test(t.date) ? t.date : todayStr();
    const time = normalizeTime(t.time);
    const accountId = accountIds.has(String(t.accountId || '')) ? String(t.accountId) : defaultAccountId;
    const origCurrency = CURRENCIES.some((c) => c.symbol === t.origCurrency) ? t.origCurrency : '';
    const origAmount = Number(t.origAmount);
    const rate = Number(t.rate);
    s.transactions.push({
      id,
      type,
      amount: Math.round(amount * 100) / 100,
      categoryId,
      date,
      accountId,
      ...(time ? { time } : {}),
      note: typeof t.note === 'string' ? t.note.slice(0, 200) : '',
      createdAt: Number.isFinite(Number(t.createdAt)) ? Number(t.createdAt) : 0,
      ...(t.demo ? { demo: true } : {}),
      ...(typeof t.bankKey === 'string' && t.bankKey ? { bankKey: t.bankKey } : {}),
      ...(origCurrency && Number.isFinite(origAmount) && origAmount > 0 && Number.isFinite(rate) && rate > 0
        ? { origCurrency, origAmount: Math.round(origAmount * 100) / 100, rate }
        : {}),
    });
  }

  // Переводы между своими счетами
  const seenTransfer = new Set();
  for (const tr of Array.isArray(raw.transfers) ? raw.transfers : []) {
    if (!tr) continue;
    const fromAccountId = String(tr.fromAccountId || '');
    const toAccountId = String(tr.toAccountId || '');
    const amount = Number(tr.amount);
    if (!accountIds.has(fromAccountId) || !accountIds.has(toAccountId) || fromAccountId === toAccountId) continue;
    if (!Number.isFinite(amount) || !(amount > 0)) continue;
    let id = tr.id ? String(tr.id) : uid('tr-');
    if (seenTransfer.has(id)) id = uid('tr-');
    seenTransfer.add(id);
    const date = /^\d{4}-\d{2}-\d{2}$/.test(tr.date) ? tr.date : todayStr();
    const time = normalizeTime(tr.time);
    s.transfers.push({
      id,
      fromAccountId,
      toAccountId,
      ...(Array.isArray(tr.bankKeys) ? { bankKeys: tr.bankKeys.filter(k => typeof k === 'string').slice(0, 2) } : {}),
      amount: Math.round(amount * 100) / 100,
      date,
      ...(time ? { time } : {}),
      note: typeof tr.note === 'string' ? tr.note.slice(0, 200) : '',
      createdAt: Number.isFinite(Number(tr.createdAt)) ? Number(tr.createdAt) : 0,
    });
  }

  // Бюджеты по категориям расходов
  const rawBudgets = raw.budgets && typeof raw.budgets === 'object' && !Array.isArray(raw.budgets) ? raw.budgets : {};
  for (const [categoryId, rawLimit] of Object.entries(rawBudgets)) {
    if (!catType.has(categoryId) || catType.get(categoryId) !== EXPENSE) continue;
    const limit = Number(rawLimit);
    if (!Number.isFinite(limit) || !(limit > 0)) continue;
    s.budgets[categoryId] = Math.round(limit * 100) / 100;
  }

  // Регулярные платежи
  const seenRecurring = new Set();
  for (const r of Array.isArray(raw.recurring) ? raw.recurring : []) {
    if (!r) continue;
    const type = r.type === INCOME ? INCOME : EXPENSE;
    const amount = Number(r.amount);
    if (!Number.isFinite(amount) || !(amount > 0)) continue;
    let categoryId = String(r.categoryId || '');
    if (!catType.has(categoryId) || catType.get(categoryId) !== type) {
      categoryId = type === INCOME ? 'inc-other' : 'exp-other';
    }
    const accountId = accountIds.has(String(r.accountId || '')) ? String(r.accountId) : defaultAccountId;
    const frequency = RECURRING_FREQUENCIES.some(([key]) => key === r.frequency) ? r.frequency : 'monthly';
    const nextDate = /^\d{4}-\d{2}-\d{2}$/.test(r.nextDate) ? r.nextDate : todayStr();
    let id = r.id ? String(r.id) : uid('rec-');
    if (seenRecurring.has(id)) id = uid('rec-');
    seenRecurring.add(id);
    s.recurring.push({
      id,
      type,
      amount: Math.round(amount * 100) / 100,
      categoryId,
      accountId,
      note: typeof r.note === 'string' ? r.note.slice(0, 200) : '',
      frequency,
      nextDate,
      active: r.active !== false,
      createdAt: Number.isFinite(Number(r.createdAt)) ? Number(r.createdAt) : 0,
    });
  }

  // Сотрудники
  const seenWorkers = new Set();
  for (const w of Array.isArray(raw.workers) ? raw.workers : []) {
    if (!w || !w.name) continue;
    let id = w.id ? String(w.id) : uid('w-');
    if (seenWorkers.has(id)) id = uid('w-');
    seenWorkers.add(id);
    s.workers.push({
      id,
      name: String(w.name).slice(0, 60),
      role: typeof w.role === 'string' ? w.role.slice(0, 60) : '',
      phone: typeof w.phone === 'string' ? w.phone.slice(0, 30) : '',
      color: /^#[0-9a-fA-F]{6}$/.test(w.color) ? w.color : WORKER_COLORS[s.workers.length % WORKER_COLORS.length],
      dailyRate: (() => {
        const r = Number(w.dailyRate);
        return Number.isFinite(r) && r > 0 ? Math.round(r * 100) / 100 : 0;
      })(),
      createdAt: Number.isFinite(Number(w.createdAt)) ? Number(w.createdAt) : 0,
      ...(w.demo ? { demo: true } : {}),
    });
  }
  const workerIds = new Set(s.workers.map((w) => w.id));

  // Отметки явки (одна отметка на сотрудника в день)
  const seenAtt = new Set();
  for (const a of Array.isArray(raw.attendance) ? raw.attendance : []) {
    if (!a || !workerIds.has(a.workerId) || !STATUS_MAP[a.status] || !/^\d{4}-\d{2}-\d{2}$/.test(a.date)) continue;
    const key = `${a.workerId}|${a.date}`;
    if (seenAtt.has(key)) continue;
    seenAtt.add(key);
    s.attendance.push({
      id: a.id ? String(a.id) : uid('a-'),
      workerId: a.workerId,
      date: a.date,
      status: a.status,
      dayPart: a.status === 'present' ? (a.dayPart === 'half' ? 'half' : 'full') : null,
      note: typeof a.note === 'string' ? a.note.slice(0, 200) : '',
      updatedAt: Number.isFinite(Number(a.updatedAt)) ? Number(a.updatedAt) : 0,
      ...(a.demo ? { demo: true } : {}),
    });
  }

  if (!CURRENCIES.some((c) => c.symbol === s.settings.currency)) s.settings.currency = '₸';
  s.staffCosts = StaffCosts.normalize(raw.staffCosts, s.settings.currency);
  if (!['system', 'light', 'dark', 'mono'].includes(s.settings.theme)) s.settings.theme = 'system';
  if (typeof s.settings.newYear !== 'boolean') s.settings.newYear = base.settings.newYear;
  if (typeof s.settings.backupReminder !== 'boolean') s.settings.backupReminder = true;
  if (!Number.isFinite(Number(s.settings.lastBackupAt))) s.settings.lastBackupAt = 0;
  return s;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    return normalizeState(JSON.parse(raw));
  } catch (err) {
    return defaultState();
  }
}

// Держим последний успешно записанный снимок. При ошибке черновик формы остаётся на экране.
function saveState() {
  try {
    const next = JSON.stringify(state);
    localStorage.setItem(STORAGE_KEY, next);
    savedSnapshot = next;
    return true;
  } catch (err) {
    state = JSON.parse(savedSnapshot);
    showToast(err.name === 'QuotaExceededError'
      ? 'Не сохранено. Освободите место и повторите попытку.'
      : 'Не сохранено. Проверьте доступ к хранилищу браузера.');
    return false;
  }
}

let state = loadState();
let savedSnapshot = JSON.stringify(state);

/* ============================================================
   Деньги и категории
   ============================================================ */

function symbol() { return state.settings.currency || '₸'; }
function amt(t) { return Number(t.amount) || 0; }

function nowTimeStr() {
  const d = new Date();
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function normalizeTime(v) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(v || '').trim());
  if (!m) return '';
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return '';
  return `${pad2(h)}:${pad2(min)}`;
}

/** Разбирает время, введённое вручную: 09:30, 9:30, 0930. Возвращает '' для пустого, null для неверного. */
function parseTimeInput(value) {
  let s = String(value == null ? '' : value).trim();
  if (!s) return '';
  s = s.replace(/[.,]/g, ':').replace(/\s+/g, '');
  const colon = /^(\d{1,2}):(\d{1,2})(?::\d{1,2})?$/.exec(s);
  if (colon) {
    const h = Number(colon[1]);
    const m = Number(colon[2]);
    return h <= 23 && m <= 59 ? `${pad2(h)}:${pad2(m)}` : null;
  }
  if (/^\d{1,4}$/.test(s)) {
    let h;
    let m;
    if (s.length <= 2) {
      h = Number(s);
      m = 0;
    } else if (s.length === 3) {
      h = Number(s.slice(0, 1));
      m = Number(s.slice(1));
    } else {
      h = Number(s.slice(0, 2));
      m = Number(s.slice(2));
    }
    return h <= 23 && m <= 59 ? `${pad2(h)}:${pad2(m)}` : null;
  }
  return null;
}

function txTime(t) { return normalizeTime(t && t.time); }

function currencyBySymbol(sym) { return CURRENCIES.find((c) => c.symbol === sym) || null; }

function txAmountParts(t) {
  const base = symbol();
  const orig = CURRENCIES.some((c) => c.symbol === t.origCurrency) ? t.origCurrency : '';
  const origAmount = Number(t.origAmount);
  const rate = Number(t.rate);
  if (orig && orig !== base && Number.isFinite(origAmount) && origAmount > 0 && Number.isFinite(rate) && rate > 0) {
    return { amount: round2(origAmount), cur: orig, converted: true };
  }
  return { amount: amt(t), cur: base, converted: false };
}

function fmtNum(n) {
  const v = Math.round((Number(n) || 0) * 100) / 100;
  const isInt = Math.abs(v - Math.round(v)) < 1e-9;
  return new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: isInt ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(v));
}
function money(n) {
  const v = Math.round((Number(n) || 0) * 100) / 100;
  return `${v < 0 ? '−' : ''}${fmtNum(v)} ${symbol()}`;
}
function moneyShort(n) {
  const v = Math.abs(Number(n) || 0);
  const sign = Number(n) < 0 ? '−' : '';
  if (v >= 1000000) {
    const num = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(v / 1000000);
    return `${sign}${num} млн ${symbol()}`;
  }
  return `${sign}${fmtNum(v)} ${symbol()}`;
}
function formatSigned(n) {
  const v = Math.round((Number(n) || 0) * 100) / 100;
  if (v > 0) return `+${fmtNum(v)} ${symbol()}`;
  if (v < 0) return `−${fmtNum(-v)} ${symbol()}`;
  return `0 ${symbol()}`;
}

function catById(id) { return state.categories.find((c) => c.id === id) || null; }
function catForTx(tx) {
  return catById(tx.categoryId)
    || catById(tx.type === INCOME ? 'inc-other' : 'exp-other')
    || { id: 'unknown', name: 'Без категории', icon: 'tag', color: '#64748b', type: tx.type };
}

/** Нормализованный «продавец» из описания банковской операции. */
function merchantKeyFromText(text) {
  return String(text || '').toLowerCase().replace(/ё/g, 'е').replace(/[«»"'`]/g, '').replace(/\s+/g, ' ').trim();
}

/** Ключ продавца только для операций из выписки: у них есть bankKey. */
function txMerchantKey(t) {
  return t && t.bankKey ? merchantKeyFromText(t.note) : '';
}

/** Другие операции из выписки с тем же описанием и тем же типом. */
function merchantSiblings(tx) {
  const key = txMerchantKey(tx);
  if (!key) return [];
  return state.transactions.filter((t) => t.id !== tx.id && t.type === tx.type && txMerchantKey(t) === key);
}

/** Категория, которую пользователь уже назначал такому же продавцу (чаще всего, при равенстве — свежая). */
function merchantKnownCategory(type, key) {
  if (!key) return '';
  const counts = new Map();
  const latest = new Map();
  for (const t of state.transactions) {
    if (t.type !== type || txMerchantKey(t) !== key) continue;
    const cat = catById(t.categoryId);
    if (!cat || cat.type !== type) continue;
    counts.set(cat.id, (counts.get(cat.id) || 0) + 1);
    const at = Number(t.createdAt) || 0;
    if (at >= (latest.get(cat.id) || -Infinity)) latest.set(cat.id, at);
  }
  let best = '';
  let bestCount = -1;
  let bestAt = -Infinity;
  for (const [id, n] of counts) {
    const at = latest.get(id) || 0;
    if (n > bestCount || (n === bestCount && at > bestAt)) {
      best = id;
      bestCount = n;
      bestAt = at;
    }
  }
  return best;
}

/* ---------- Счета, переводы, бюджеты, регулярные платежи ---------- */

function accountById(id) {
  return state.accounts.find((a) => a.id === id) || null;
}

function accountTitle(id) {
  const a = accountById(id);
  return a ? a.name : 'Без счёта';
}

/** Остаток счёта: начальный остаток + доходы − расходы + входящие переводы − исходящие. */
function accountBalance(id) {
  const a = accountById(id);
  if (!a) return 0;
  let bal = Number(a.initialBalance) || 0;
  for (const t of state.transactions) {
    if (t.accountId !== id) continue;
    bal += t.type === INCOME ? amt(t) : -amt(t);
  }
  for (const tr of state.transfers) {
    if (tr.fromAccountId === id) bal -= Number(tr.amount) || 0;
    if (tr.toAccountId === id) bal += Number(tr.amount) || 0;
  }
  return round2(bal);
}

function totalAccountsBalance() {
  return round2(state.accounts.reduce((sum, a) => sum + accountBalance(a.id), 0));
}

function budgetLimit(categoryId) {
  const v = Number(state.budgets && state.budgets[categoryId]);
  return Number.isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : 0;
}

function budgetRowsForMonth(ym) {
  const rows = [];
  for (const c of state.categories) {
    if (c.type !== EXPENSE) continue;
    const limit = budgetLimit(c.id);
    if (!(limit > 0)) continue;
    const spent = round2(state.transactions.reduce((sum, t) => (
      t.type === EXPENSE && t.categoryId === c.id && String(t.date || '').slice(0, 7) === ym ? sum + amt(t) : sum
    ), 0));
    rows.push({ category: c, limit, spent, left: round2(limit - spent), pct: spent / limit * 100 });
  }
  return rows;
}

function recurringById(id) {
  return state.recurring.find((r) => r.id === id) || null;
}

function recurringFrequencyLabel(frequency) {
  const row = RECURRING_FREQUENCIES.find(([key]) => key === frequency);
  return row ? row[1] : 'Раз в месяц';
}

function recurringTitle(r) {
  const cat = catById(r.categoryId);
  return String(r.note || '').trim() || (cat ? cat.name : (r.type === INCOME ? 'Доход' : 'Расход'));
}

function addMonthsToDate(dateStr, months) {
  const [y, m, d] = String(dateStr).split('-').map(Number);
  const total = y * 12 + (m - 1) + months;
  const ny = Math.floor(total / 12);
  const nm = ((total % 12) + 12) % 12;
  const maxDay = new Date(ny, nm + 1, 0).getDate();
  return `${ny}-${pad2(nm + 1)}-${pad2(Math.min(d, maxDay))}`;
}

function nextRecurringDate(dateStr, frequency) {
  if (frequency === 'weekly') return addDaysStr(dateStr, 7);
  if (frequency === 'yearly') return addMonthsToDate(dateStr, 12);
  return addMonthsToDate(dateStr, 1);
}

function dueRecurring(upcomingDays = 3) {
  const limit = addDaysStr(todayStr(), upcomingDays);
  return state.recurring
    .filter((r) => r.active && r.nextDate <= limit)
    .slice()
    .sort((a, b) => String(a.nextDate).localeCompare(String(b.nextDate)) || (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0));
}

function txForMonth(ym) { return state.transactions.filter((t) => t.date.slice(0, 7) === ym); }
function sumTx(list, type) { return list.filter((t) => t.type === type).reduce((s, t) => s + amt(t), 0); }
function sortTxDesc(list) {
  return list.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))
    || txTime(b).localeCompare(txTime(a))
    || (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
}
function groupByDate(list) {
  const map = new Map();
  for (const t of list) {
    if (!map.has(t.date)) map.set(t.date, []);
    map.get(t.date).push(t);
  }
  return [...map.entries()];
}
function categoryStats(list, type) {
  const map = new Map();
  for (const t of list) {
    if (t.type !== type) continue;
    const c = catForTx(t);
    if (!map.has(c.id)) map.set(c.id, { id: c.id, name: c.name, icon: c.icon, color: c.color, value: 0, count: 0 });
    const cur = map.get(c.id);
    cur.value += amt(t);
    cur.count += 1;
  }
  return [...map.values()].sort((a, b) => b.value - a.value);
}

/* ============================================================
   Посещаемость
   ============================================================ */

function attRecord(workerId, date) {
  return state.attendance.find((a) => a.workerId === workerId && a.date === date) || null;
}
function setAttendance(workerId, date, status, note, dayPart) {
  const idx = state.attendance.findIndex((a) => a.workerId === workerId && a.date === date);
  if (!STATUS_MAP[status]) {
    if (idx >= 0) state.attendance.splice(idx, 1);
    return;
  }
  const dp = status === 'present' ? (dayPart === 'half' ? 'half' : 'full') : null;
  if (idx >= 0) {
    state.attendance[idx].status = status;
    state.attendance[idx].note = note || '';
    state.attendance[idx].dayPart = dp;
    state.attendance[idx].updatedAt = Date.now();
  } else {
    state.attendance.push({ id: uid('a-'), workerId, date, status, note: note || '', dayPart: dp, updatedAt: Date.now() });
  }
}
function attendanceStats(workerId, ym) {
  const counts = { present: 0, absent: 0, dayoff: 0, sick: 0, vacation: 0 };
  for (const a of state.attendance) {
    if (a.workerId === workerId && a.date.slice(0, 7) === ym && counts[a.status] !== undefined) counts[a.status] += 1;
  }
  return counts;
}

/* ---------- Зарплата сотрудников ---------- */
function workerRate(w) {
  const r = Number(w && w.dailyRate);
  return Number.isFinite(r) && r > 0 ? Math.round(r * 100) / 100 : 0;
}

/** Начисление за одну отметку: только статус «На работе»; полдня = 50% ставки. */
function attEarn(rec, w) {
  if (!rec || !w || rec.status !== 'present') return 0;
  const k = rec.dayPart === 'half' ? 50 : 100;
  return Math.round(workerRate(w) * k) / 100;
}

function attLabel(rec) {
  if (!rec) return '';
  if (rec.status === 'present' && rec.dayPart === 'half') return 'Полдня';
  return (STATUS_MAP[rec.status] || STATUS_MAP.present).label;
}

/** Итоги одного сотрудника за месяц: полные дни, полдня, смены и заработок. */
function earningsForWorkerMonth(workerId, ym) {
  const w = state.workers.find((x) => x.id === workerId);
  const res = { full: 0, half: 0, shifts: 0, earned: 0 };
  if (!w) return res;
  for (const a of state.attendance) {
    if (a.workerId !== workerId || a.status !== 'present' || a.date.slice(0, 7) !== ym) continue;
    if (a.dayPart === 'half') res.half += 1;
    else res.full += 1;
    res.shifts += 1;
    res.earned += attEarn(a, w);
  }
  res.earned = Math.round(res.earned * 100) / 100;
  return res;
}

/** Итоги одного сотрудника за всё время. */
function workerTotals(workerId) {
  const w = state.workers.find((x) => x.id === workerId);
  const res = { full: 0, half: 0, shifts: 0, earned: 0 };
  if (!w) return res;
  for (const a of state.attendance) {
    if (a.workerId !== workerId || a.status !== 'present') continue;
    if (a.dayPart === 'half') res.half += 1;
    else res.full += 1;
    res.shifts += 1;
    res.earned += attEarn(a, w);
  }
  res.earned = Math.round(res.earned * 100) / 100;
  return res;
}

/** Ведомость по всем сотрудникам за месяц. */
function payrollForMonth(ym) {
  const rows = state.workers.map((w) => ({ worker: w, ...earningsForWorkerMonth(w.id, ym) }));
  const total = Math.round(rows.reduce((s, r) => s + r.earned, 0) * 100) / 100;
  const full = rows.reduce((s, r) => s + r.full, 0);
  const half = rows.reduce((s, r) => s + r.half, 0);
  return { rows, total, full, half };
}

/* ============================================================
   Тема
   ============================================================ */

const mediaDark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
let themeAnimTimer = null;

function applyTheme() {
  const pref = state.settings.theme || 'system';
  const dark = pref === 'dark' || (pref === 'system' && !!(mediaDark && mediaDark.matches));
  const next = pref === 'mono' ? 'mono' : (dark ? 'dark' : 'light');
  const prev = document.documentElement.dataset.theme;
  if (prev && prev !== next) {
    document.documentElement.classList.add('theme-transition');
    if (themeAnimTimer) clearTimeout(themeAnimTimer);
    themeAnimTimer = setTimeout(() => {
      themeAnimTimer = null;
      document.documentElement.classList.remove('theme-transition');
    }, 430);
  }
  document.documentElement.dataset.theme = next;
  document.documentElement.style.colorScheme = next === 'dark' ? 'dark' : 'light';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', next === 'dark' ? '#101218' : next === 'mono' ? '#f2f2f2' : '#f5f6fa');
}

/* ============================================================
   Новогодний режим: гирлянда и снегопад
   ============================================================ */

const nyGarlandEl = document.getElementById('ny-garland');
const nySnowCanvas = document.getElementById('ny-snow');
let nySnowCtx = null;
let nySnowRaf = null;
let nySnowRunning = false;
let nySnowLastTs = 0;
let nySnowFlakes = [];
let nySnowW = 0;
let nySnowH = 0;
let nySnowDpr = 1;

function buildGarland() {
  if (!nyGarlandEl) return;
  const colors = ['#ff5d6c', '#ffd166', '#4ade80', '#60a5fa', '#f472b6', '#22d3ee', '#fb923c'];
  const xs = [62.5, 125, 187.5, 250, 312.5, 375, 437.5];
  const bulbs = xs.map((x, i) => {
    const y = x % 125 === 0 ? 8 : 20.5;
    const color = colors[i % colors.length];
    return `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + 8}" stroke="var(--ny-wire)" stroke-width="1.6" stroke-linecap="round"></line><circle class="ny-bulb" cx="${x}" cy="${y + 14}" r="6.2" fill="${color}" style="--bulb:${color};--delay:${(-(i * 0.35)).toFixed(2)}s"></circle>`;
  }).join('');
  nyGarlandEl.innerHTML = `<svg viewBox="0 0 500 58" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 6 Q62.5 34 125 8 Q187.5 34 250 8 Q312.5 34 375 8 Q437.5 34 500 8" fill="none" stroke="var(--ny-wire)" stroke-width="2" stroke-linecap="round"></path>
    ${bulbs}
  </svg>`;
}

function applyNewYearMode() {
  const on = !!state.settings.newYear;
  document.documentElement.dataset.newyear = on ? 'on' : 'off';
  syncSnow();
}

function nyResizeSnow() {
  if (!nySnowCanvas) return;
  nySnowDpr = Math.min(2, window.devicePixelRatio || 1);
  nySnowW = window.innerWidth;
  nySnowH = window.innerHeight;
  nySnowCanvas.width = Math.round(nySnowW * nySnowDpr);
  nySnowCanvas.height = Math.round(nySnowH * nySnowDpr);
  if (nySnowCtx) nySnowCtx.setTransform(nySnowDpr, 0, 0, nySnowDpr, 0, 0);
}

function nyMakeFlakes() {
  const count = Math.min(80, Math.max(30, Math.round(nySnowW / 12)));
  nySnowFlakes = Array.from({ length: count }, () => {
    const r = 1.3 + Math.random() * 3.0;
    return {
      x: Math.random() * nySnowW,
      y: Math.random() * nySnowH,
      r,
      speed: 0.35 + Math.random() * 0.85 + r * 0.1,
      drift: -0.3 + Math.random() * 0.6,
      sway: 0.4 + Math.random() * 0.8,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.35 + Math.random() * 0.5,
    };
  });
}

function nyStartSnow() {
  if (!nySnowCanvas || prefersReducedMotion) return;
  nySnowCtx = nySnowCanvas.getContext('2d');
  if (!nySnowCtx) return;
  nyResizeSnow();
  nyMakeFlakes();
  nySnowRunning = true;
  nySnowLastTs = 0;
  nySnowRaf = requestAnimationFrame(nySnowTick);
}

function nyStopSnow() {
  if (nySnowRaf !== null) cancelAnimationFrame(nySnowRaf);
  nySnowRaf = null;
  nySnowRunning = false;
  if (nySnowCtx && nySnowCanvas) nySnowCtx.clearRect(0, 0, nySnowCanvas.width, nySnowCanvas.height);
}

function syncSnow() {
  const on = document.documentElement.dataset.newyear === 'on' && !prefersReducedMotion && !document.hidden;
  if (on) {
    if (!nySnowRunning) nyStartSnow();
  } else if (nySnowRunning) {
    nyStopSnow();
  }
}

function nySnowTick(ts) {
  nySnowRaf = null;
  if (document.documentElement.dataset.newyear !== 'on' || prefersReducedMotion || document.hidden) {
    nySnowRunning = false;
    return;
  }
  if (!nySnowLastTs) nySnowLastTs = ts;
  const dt = Math.min(50, ts - nySnowLastTs);
  nySnowLastTs = ts;
  if (!nySnowCtx) { nySnowRunning = false; return; }
  nySnowCtx.clearRect(0, 0, nySnowW, nySnowH);
  const dark = document.documentElement.dataset.theme === 'dark';
  const mono = document.documentElement.dataset.theme === 'mono';
  nySnowCtx.save();
  nySnowCtx.shadowColor = mono ? 'rgba(60, 60, 60, .35)' : dark ? 'rgba(190, 215, 255, .45)' : 'rgba(80, 95, 150, .35)';
  nySnowCtx.shadowBlur = 4;
  for (const f of nySnowFlakes) {
    f.y += f.speed * dt * 0.06;
    f.x += f.drift * dt * 0.02 + Math.sin(ts * 0.001 * f.sway + f.phase) * 0.25;
    if (f.y > nySnowH + 8) { f.y = -8; f.x = Math.random() * nySnowW; }
    if (f.x < -10) f.x = nySnowW + 8;
    else if (f.x > nySnowW + 10) f.x = -8;
    nySnowCtx.globalAlpha = f.alpha;
    nySnowCtx.fillStyle = dark ? '#f5f9ff' : '#ffffff';
    nySnowCtx.beginPath();
    nySnowCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    nySnowCtx.fill();
  }
  nySnowCtx.restore();
  nySnowRunning = true;
  nySnowRaf = requestAnimationFrame(nySnowTick);
}

window.addEventListener('resize', () => {
  if (nySnowRunning) {
    nyResizeSnow();
    nyMakeFlakes();
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) nyStopSnow();
  else syncSnow();
});

/* ============================================================
   Тосты, диалоги, шторки
   ============================================================ */

const sheetEl = document.getElementById('sheet');
const backdropEl = document.getElementById('sheet-backdrop');
const confirmEl = document.getElementById('confirm');
const toastEl = document.getElementById('toast');
const importInput = document.getElementById('import-file');
const kaspiInput = document.getElementById('kaspi-file');
let sheetCloseTimer = null;
let sheetAnimTimer = null;
let toastTimer = null;
let confirmState = null;
let deferredPrompt = null;
let lastAddedTxId = null;
let lastAddedWorkerId = null;
let lastAddedCategoryId = null;
let balancePulse = false;
let kaspiPreview = null;

function showToast(msg) {
  undoLast = null;
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('show');
    toastTimer = null;
  }, 2400);
}

function hideToast() {
  undoLast = null;
  toastEl?.querySelector('button')?.remove();
  if (toastEl) toastEl.classList.remove('show');
  if (toastTimer) {
    clearTimeout(toastTimer);
    toastTimer = null;
  }
}

function confirmDialog(opts = {}) {
  return new Promise((resolve) => {
    confirmState = { resolve };
    document.getElementById('confirm-title').textContent = opts.title || '';
    document.getElementById('confirm-text').textContent = opts.text || '';
    const ok = document.getElementById('confirm-ok');
    ok.textContent = opts.okText || 'Удалить';
    ok.className = 'btn ' + (opts.danger === false ? 'primary' : 'danger');
    document.getElementById('confirm-cancel').textContent = opts.cancelText || 'Отмена';
    confirmEl.classList.add('open');
    confirmEl.setAttribute('aria-hidden', 'false');
  });
}
function settleConfirm(value) {
  if (!confirmState) return;
  const { resolve } = confirmState;
  confirmState = null;
  confirmEl.classList.remove('open');
  confirmEl.setAttribute('aria-hidden', 'true');
  resolve(value);
}

function openSheet(html, opts = {}) {
  if (sheetCloseTimer) { clearTimeout(sheetCloseTimer); sheetCloseTimer = null; }
  const wasOpen = sheetEl.classList.contains('open');
  if (undoLast) hideToast();
  sheetEl.innerHTML = html;
  sheetEl.setAttribute('aria-label', sheetEl.querySelector('h3')?.textContent || 'Форма');
  document.getElementById('app').inert = true;
  sheetEl.scrollTop = 0;
  backdropEl.classList.add('open');
  document.body.classList.add('no-scroll');
  if (wasOpen) {
    if (sheetAnimTimer) clearTimeout(sheetAnimTimer);
    sheetEl.classList.remove('sheet-anim');
    void sheetEl.offsetWidth;
    sheetEl.classList.add('sheet-anim');
    sheetAnimTimer = setTimeout(() => {
      sheetAnimTimer = null;
      sheetEl.classList.remove('sheet-anim');
    }, 390);
  } else {
    sheetEl.classList.remove('sheet-anim');
    sheetEl.classList.add('open');
  }
  if (opts.focus) {
    setTimeout(() => {
      const el = sheetEl.querySelector(opts.focus);
      if (el) {
        try { el.focus({ preventScroll: true }); } catch (err) { el.focus(); }
      }
    }, 460);
  }
}

function closeSheet() {
  // Если отметка открыта из карточки сотрудника — возвращаемся в карточку, а не закрываем всё
  if (statusForm && statusForm.returnDetail) {
    const f = statusForm;
    statusForm = null;
    openWorkerDetail(f.workerId, f.returnMonth || f.date.slice(0, 7));
    return;
  }
  if (catForm && catForm.importReturn) {
    const returnToImport = !!kaspiPreview;
    catForm = null;
    if (returnToImport) {
      openKaspiPreview();
      return;
    }
  }
  if (sheetReturn) {
    const back = sheetReturn;
    sheetReturn = null;
    back();
    return;
  }
  statusForm = null;
  if (homeDonutSel) { homeDonutSel = null; applyDonutSelection('home'); }
  if (financeDonutSel) { financeDonutSel = null; applyDonutSelection('finance'); }
  document.getElementById('app').inert = false;
  sheetEl.classList.remove('open');
  sheetEl.classList.remove('sheet-anim');
  if (sheetAnimTimer) { clearTimeout(sheetAnimTimer); sheetAnimTimer = null; }
  backdropEl.classList.remove('open');
  document.body.classList.remove('no-scroll');
  if (sheetCloseTimer) clearTimeout(sheetCloseTimer);
  sheetCloseTimer = setTimeout(() => {
    sheetCloseTimer = null;
    if (!sheetEl.classList.contains('open')) sheetEl.innerHTML = '';
  }, 480);
}

let sheetDrag = null;

function sheetDragFinish(close) {
  if (!sheetDrag) return;
  const drag = sheetDrag;
  sheetDrag = null;
  window.removeEventListener('pointermove', sheetDragMove);
  window.removeEventListener('pointerup', sheetDragEnd);
  window.removeEventListener('pointercancel', sheetDragEnd);
  try { sheetEl.releasePointerCapture(drag.pointerId); } catch (err) { /* ignore */ }
  sheetEl.classList.remove('dragging');
  backdropEl.classList.remove('dragging');
  sheetEl.style.transform = '';
  backdropEl.style.opacity = '';
  if (drag.started && close) closeSheet();
}

function sheetDragMove(e) {
  if (!sheetDrag || e.pointerId !== sheetDrag.pointerId) return;
  const dx = e.clientX - sheetDrag.startX;
  const dy = e.clientY - sheetDrag.startY;
  if (!sheetDrag.started) {
    if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
    if (dy <= 0 || Math.abs(dx) > Math.abs(dy)) {
      sheetDragFinish(false);
      return;
    }
    sheetDrag.started = true;
    sheetEl.classList.add('dragging');
    backdropEl.classList.add('dragging');
  }
  e.preventDefault();
  const d = Math.max(0, dy);
  sheetDrag.dy = d;
  sheetEl.style.transform = `translate(-50%, ${d}px)`;
  const h = window.innerHeight || 1;
  backdropEl.style.opacity = String(Math.max(0, 1 - d / (h * 0.6)));
}

function sheetDragEnd(e) {
  if (!sheetDrag || (e && e.pointerId !== undefined && e.pointerId !== sheetDrag.pointerId)) return;
  const drag = sheetDrag;
  const h = sheetEl.getBoundingClientRect().height || 1;
  const threshold = Math.min(180, Math.max(90, h * 0.26));
  sheetDragFinish(drag.started && drag.dy > threshold);
}

function sheetDragStart(e) {
  if (!sheetEl.classList.contains('open') || sheetDrag) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  const target = e.target;
  if (!target || !target.closest) return;
  if (target.closest('button, a, input, textarea, select, label, [role="button"], [contenteditable="true"]')) return;
  const handle = target.closest('.sheet-grip, .sheet-head');
  // За ручку и шапку тянем всегда; за содержимое — только мышью и только с самого верха.
  if (!handle && !(sheetEl.scrollTop <= 0 && e.pointerType !== 'touch')) return;
  sheetDrag = { pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, dy: 0, started: false };
  window.addEventListener('pointermove', sheetDragMove, { passive: false });
  window.addEventListener('pointerup', sheetDragEnd);
  window.addEventListener('pointercancel', sheetDragEnd);
  try { sheetEl.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
}

/* ============================================================
   Общие элементы разметки
   ============================================================ */

function emptyHtml(iconName, title, text, extra = '') {
  return `<div class="empty">
    <span class="empty-ic">${icon(iconName)}</span>
    <div class="empty-title">${esc(title)}</div>
    <div class="empty-text">${esc(text)}</div>
    ${extra}
  </div>`;
}

function txRowHtml(t, recent = false) {
  const c = catForTx(t);
  const isIncome = t.type === INCOME;
  const note = String(t.note || '').trim();
  const time = txTime(t);
  const shown = txAmountParts(t);
  const subParts = [];
  if (recent === true && t.date !== todayStr()) subParts.push(`<span class="tx-time">${esc(dateShort(t.date))}</span>`);
  else if (time) subParts.push(`<span class="tx-time">${esc(time)}</span>`);
  if (state.accounts.length > 1) subParts.push(`<span class="tx-account-name">${esc(accountTitle(t.accountId))}</span>`);
  if (note) subParts.push(`<span class="tx-note">${esc(note)}</span>`);
  return `<button class="tx${t.id === lastAddedTxId ? ' newly-added' : ''}" type="button" data-action="edit-tx" data-id="${esc(t.id)}">
    <span class="tx-ic" style="background:${hexToRgba(c.color, .16)};color:${c.color}">${icon(categoryIconName(c.icon))}</span>
    <span class="tx-body">
      <span class="tx-title">${esc(c.name)}</span>
      ${subParts.length ? `<span class="tx-meta">${subParts.join('')}</span>` : ''}
    </span>
    <span class="tx-amt-wrap">
      <span class="tx-amt ${isIncome ? 'income' : ''}">${isIncome ? '+' : '−'}${fmtNum(shown.amount)} ${esc(shown.cur)}</span>
      ${shown.converted ? `<span class="tx-base">≈ ${fmtNum(amt(t))} ${esc(symbol())}</span>` : ''}
    </span>
  </button>`;
}

function lightenHex(hex, amount) {
  let h = String(hex || '').replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  if (!Number.isFinite(n)) return hex;
  const mix = (v) => Math.round(v + (255 - v) * amount);
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/* ---------- Живая волновая диаграмма ---------- */
const DONUT_BASE_OUT = 86;
const DONUT_BASE_IN = 60;
const reduceMotionQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
let prefersReducedMotion = !!(reduceMotionQuery && reduceMotionQuery.matches);
let waveRaf = null;
let wavePhase = 0;
let lastWavePaint = 0;

/** Радиусы внешней и внутренней границы волны в точке theta. */
function donutWaveRadii(theta, seed, phase, lift) {
  const outAmp = 7.8 + lift * 1.4;
  const inAmp = 3.9 + lift * 1.2;
  const out = DONUT_BASE_OUT + outAmp * (
    0.55 * Math.sin(3 * theta + phase + seed)
    + 0.30 * Math.sin(5 * theta - phase * 0.65 + seed * 1.6 + 1.3)
    + 0.15 * Math.sin(2 * theta + phase * 0.4 + seed * 0.4 + 0.7)
  );
  const inn = DONUT_BASE_IN - inAmp * (
    0.6 * Math.sin(4 * theta - phase * 0.8 + seed * 0.8 + 0.4)
    + 0.4 * Math.sin(6 * theta + phase * 0.55 + seed * 1.5 + 2.0)
  );
  return [Math.max(48, inn - lift * 1.5), Math.min(99.5, out + lift * 1.5)];
}

/** Путь одного волнистого сектора-кольца между углами a0 и a1 (в долях круга). */
function waveSegmentPath(a0, a1, seed, phase, lift, n) {
  const base = -Math.PI / 2;
  const gap = n > 1 ? Math.min(0.020, (a1 - a0) * 0.22) : 0;
  let s = base + a0 + gap;
  let e = base + a1 - gap;
  if (e <= s) { s = base + a0; e = base + a1; }
  const span = e - s;
  if (span <= 0.0001) return '';

  const [inS, outS] = donutWaveRadii(s, seed, phase, lift);
  const [inE, outE] = donutWaveRadii(e, seed, phase, lift);
  // Скругляем все четыре угла сектора. Радиус ограничиваем толщиной кольца
  // и длиной дуги, чтобы тонкие секторы не превращались в «каплю».
  const midOut = (outS + outE) / 2;
  const midIn = (inS + inE) / 2;
  const thickness = Math.max(0, Math.min(outS - inS, outE - inE));
  const rc = Math.min(8, span * midOut * 0.32, span * midIn * 0.32, thickness * 0.42);

  const pt = (r, th) => [100 + r * Math.cos(th), 100 + r * Math.sin(th)];
  const pOutS = pt(outS, s);
  const pOutE = pt(outE, e);
  const pInS = pt(inS, s);
  const pInE = pt(inE, e);
  const trimOutS = pt(outS - rc, s);
  const trimOutE = pt(outE - rc, e);
  const trimInS = pt(inS + rc, s);
  const trimInE = pt(inE + rc, e);

  const steps = Math.max(6, Math.ceil((span / (2 * Math.PI)) * 140));
  const outerPts = [];
  const outerFrom = s + rc / Math.max(1, outS);
  const outerTo = e - rc / Math.max(1, outE);
  for (let i = 0; i <= steps; i++) {
    const th = outerFrom + ((outerTo - outerFrom) * i) / steps;
    const [, out] = donutWaveRadii(th, seed, phase, lift);
    outerPts.push(pt(out, th));
  }
  const innerPts = [];
  const innerFrom = e - rc / Math.max(1, inE);
  const innerTo = s + rc / Math.max(1, inS);
  for (let i = 0; i <= steps; i++) {
    const th = innerFrom + ((innerTo - innerFrom) * i) / steps;
    const [inn] = donutWaveRadii(th, seed, phase, lift);
    innerPts.push(pt(inn, th));
  }

  const f = (p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`;
  let d = `M${f(trimOutS)} Q${f(pOutS)} ${f(outerPts[0])}`;
  for (let i = 1; i < outerPts.length; i++) d += ` L${f(outerPts[i])}`;
  d += ` Q${f(pOutE)} ${f(trimOutE)} L${f(trimInE)} Q${f(pInE)} ${f(innerPts[0])}`;
  for (let i = 1; i < innerPts.length; i++) d += ` L${f(innerPts[i])}`;
  d += ` Q${f(pInS)} ${f(trimInS)} Z`;
  return d;
}

/** Полупрозрачный фоновый слой-волна, медленно плывущий вокруг кольца. */
function waveHaloPath(index, phase) {
  const base = -Math.PI / 2;
  const steps = 90;
  const seed = index * 1.9 + 0.6;
  const direction = index === 0 ? 0.85 : -0.7;
  const pts = [];
  for (let i = 0; i < steps; i++) {
    const th = base + (i / steps) * Math.PI * 2;
    const out = 86 + (11.5 + index * 2.4) * (
      0.55 * Math.sin(3 * th + phase * direction + seed)
      + 0.30 * Math.sin(5 * th - phase * 0.5 + seed * 1.5 + 1.1)
      + 0.15 * Math.sin(2 * th + phase * 0.3 + 0.5)
    );
    pts.push([100 + out * Math.cos(th), 100 + out * Math.sin(th)]);
  }
  for (let i = steps - 1; i >= 0; i--) {
    const th = base + (i / steps) * Math.PI * 2;
    const inn = 62 - (5.8 + index * 1.2) * (
      0.6 * Math.sin(4 * th - phase * 0.7 + seed)
      + 0.4 * Math.sin(6 * th + phase * 0.45 + 1.7)
    );
    pts.push([100 + Math.max(46, inn) * Math.cos(th), 100 + Math.max(46, inn) * Math.sin(th)]);
  }
  return 'M' + pts.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join(' L') + ' Z';
}

/** Статичная зона нажатия для сектора (не движется, поэтому по ней легко попасть). */
function donutHitPath(a0, a1) {
  const base = -Math.PI / 2;
  const s = base + a0;
  const e = base + a1;
  const rOut = 97;
  const rIn = 53;
  const steps = Math.max(2, Math.ceil(((a1 - a0) / (2 * Math.PI)) * 72));
  const pts = [];
  for (let i = 0; i <= steps; i++) { const th = s + ((e - s) * i) / steps; pts.push([100 + rOut * Math.cos(th), 100 + rOut * Math.sin(th)]); }
  for (let i = steps; i >= 0; i--) { const th = s + ((e - s) * i) / steps; pts.push([100 + rIn * Math.cos(th), 100 + rIn * Math.sin(th)]); }
  return 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L') + ' Z';
}

function updateWaveDonuts(phase) {
  document.querySelectorAll('[data-donut-wrap]').forEach((wrap) => {
    if (!wrap.offsetParent) return;
    const box = wrap.getBoundingClientRect();
    if (box.bottom < 0 || box.top > innerHeight) return;
    wrap.querySelectorAll('.donut-seg').forEach((path) => {
      const a0 = Number(path.dataset.start);
      const a1 = Number(path.dataset.end);
      const seed = Number(path.dataset.seed) || 0;
      const idx = Number(path.dataset.index) || 0;
      const n = Number(path.dataset.n) || 1;
      const lift = path.matches('.selected,.hovered') ? 1 : 0;
      path.setAttribute('d', waveSegmentPath(a0, a1, seed, phase + idx * 0.22, lift, n));
    });
    wrap.querySelectorAll('.donut-halo').forEach((halo, idx) => {
      halo.setAttribute('d', waveHaloPath(idx, phase + idx * 1.9));
    });
  });
}

function waveTick(ts) {
  waveRaf = null;
  if (!document.hidden && !sheetEl.classList.contains('open') && ts - lastWavePaint >= 32) {
    const dt = Math.min(64, ts - lastWavePaint);
    lastWavePaint = ts;
    wavePhase += dt * .00064;
    updateWaveDonuts(wavePhase);
  }
  if (!prefersReducedMotion) waveRaf = requestAnimationFrame(waveTick);
}

function ensureWaveAnimation() {
  updateWaveDonuts(wavePhase);
  if (!prefersReducedMotion && waveRaf === null) {
    waveRaf = requestAnimationFrame(waveTick);
  }
}

function buildDonut(items, total, centerLabel, size = 192, key = 'donut') {
  const n = items.length;
  const defs = `<defs>${items.map((it, i) => `<linearGradient id="dg-${key}-${i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${it.color}"/><stop offset="1" stop-color="${lightenHex(it.color, .28)}"/></linearGradient>`).join('')}</defs>`;
  let acc = 0;
  const segs = [];
  const hits = [];
  items.forEach((it, i) => {
    const frac = total > 0 ? it.value / total : 0;
    const a0 = acc * 2 * Math.PI;
    acc += frac;
    const a1 = acc * 2 * Math.PI;
    const seed = i * 0.55 + 0.25;
    const pct = frac * 100;
    const pctText = pct > 0 && pct < 1 ? '&lt;1%' : Math.round(pct) + '%';
    const label = `${it.name}: ${money(it.value)}, ${pctText}`;
    segs.push(`<path class="donut-seg" d="${waveSegmentPath(a0, a1, seed, 0, 0, n)}" fill="url(#dg-${key}-${i})" stroke="url(#dg-${key}-${i})" data-donut-pick data-donut="${key}" data-cat-id="${esc(it.id)}" data-start="${a0.toFixed(6)}" data-end="${a1.toFixed(6)}" data-seed="${seed}" data-index="${i}" data-n="${n}" role="button" tabindex="0" aria-pressed="false" aria-label="${esc(label)}"></path>`);
    hits.push(`<path class="donut-hit" d="${donutHitPath(a0, a1)}" data-donut-pick data-donut="${key}" data-cat-id="${esc(it.id)}" aria-hidden="true" tabindex="-1" focusable="false"></path>`);
  });
  const halos = n > 1
    ? `<g class="donut-halo-group" aria-hidden="true"><path class="donut-halo halo-a" fill="${items[0].color}" d="${waveHaloPath(0, 0)}"></path><path class="donut-halo halo-b" fill="${items[1].color}" d="${waveHaloPath(1, 0)}"></path></g>`
    : '';
  return `<div class="donut-wrap" data-donut-wrap="${key}" style="width:${size}px;height:${size}px;max-width:100%">
    <svg viewBox="0 0 200 200" role="group" aria-label="${esc(centerLabel)} по категориям">
      ${defs}
      <circle opacity="${n ? 0 : 1}" class="donut-track" cx="100" cy="100" r="74" fill="none" stroke="rgba(128,128,128,.12)" stroke-width="26"></circle>
      ${halos}
      <g class="donut-waves">${segs.join('')}</g>
      <g class="donut-hits">${hits.join('')}</g>
    </svg>
    <div class="donut-center">
      <span class="donut-kicker" data-donut-kicker hidden></span>
      <span class="donut-total" data-donut-total>${esc(moneyShort(total))}</span>
      <span class="donut-sub" data-donut-sub>${esc(centerLabel)}</span>
    </div>
  </div>`;
}

function legendRow(c, total) {
  const pct = total > 0 ? (c.value / total) * 100 : 0;
  const pctText = pct > 0 && pct < 1 ? '&lt;1%' : Math.round(pct) + '%';
  return `<button class="legend-row legend-btn" type="button" data-donut-pick data-donut="home" data-cat-id="${esc(c.id)}" aria-pressed="false">
    <span class="legend-dot" style="background:${c.color}"></span>
    <span class="legend-name">${esc(c.name)}</span>
    <span class="legend-pct">${pctText}</span>
    <span class="legend-amt">${esc(money(c.value))}</span>
  </button>`;
}

/** Выделяет выбранную категорию на кольце и в списке, обновляет центр диаграммы. */
function applyDonutSelection(which, preview = null) {
  const data = which === 'home' ? homeDonutData : financeDonutData;
  const sel = preview || (which === 'home' ? homeDonutSel : financeDonutSel);
  const cat = data && sel ? (data.items.find((c) => c.id === sel) || null) : null;
  document.querySelectorAll(`[data-donut-pick][data-donut="${which}"]`).forEach((el) => {
    const on = !!cat && el.dataset.catId === cat.id;
    el.classList.toggle('selected', on);
    el.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  const wrap = document.querySelector(`[data-donut-wrap="${which}"]`);
  if (!wrap || !data) return;
  wrap.classList.toggle('has-selection', !!cat);
  wrap.classList.toggle('preview', !!preview);
  const kicker = wrap.querySelector('[data-donut-kicker]');
  const totalEl = wrap.querySelector('[data-donut-total]');
  const subEl = wrap.querySelector('[data-donut-sub]');
  if (cat) {
    const pct = data.total > 0 ? (cat.value / data.total) * 100 : 0;
    const pctText = pct > 0 && pct < 1 ? '<1%' : Math.round(pct) + '%';
    if (kicker) { kicker.hidden = false; kicker.textContent = cat.name; }
    if (totalEl) totalEl.textContent = moneyShort(cat.value);
    if (subEl) subEl.textContent = `${pctText} · ${cat.count} ${plural(cat.count, 'операция', 'операции', 'операций')}`;
  } else {
    if (kicker) kicker.hidden = true;
    if (totalEl) totalEl.textContent = moneyShort(data.total);
    if (subEl) subEl.textContent = data.label;
  }
  updateWaveDonuts(wavePhase);
}

function handleDonutPick(which, catId) {
  if (!catId) return;
  if (which === 'home') homeDonutSel = catId;
  else if (which === 'finance') financeDonutSel = catId;
  else return;
  applyDonutSelection(which);
  const selected = which === 'home' ? homeDonutSel : financeDonutSel;
  if (selected === catId) openCategoryOpsSheet(which, catId);
}

/** Список операций выбранной категории (по нажатию на сектор, легенду или строку). */
function openCategoryOpsSheet(which, catId) {
  const data = which === 'home' ? homeDonutData : financeDonutData;
  const cat = data ? data.items.find((c) => c.id === catId) : null;
  if (!cat) return;
  let list;
  let periodLabel;
  let type;
  if (which === 'home') {
    const ym = currentMonth();
    periodLabel = monthLabel(ym);
    type = EXPENSE;
    list = state.transactions.filter((t) => t.type === EXPENSE && t.categoryId === catId && t.date.slice(0, 7) === ym);
  } else {
    const range = getFinanceRange();
    periodLabel = range.label;
    type = financeChartType;
    list = txInRange(state.transactions, range.start, range.end).filter((t) => t.type === type && t.categoryId === catId);
  }
  const sorted = sortTxDesc(list);
  const total = round2(sorted.reduce((s, t) => s + amt(t), 0));
  const typeLabel = type === INCOME ? 'Доходы' : 'Расходы';
  const rows = sorted.map((t) => {
    const time = txTime(t);
    const shown = txAmountParts(t);
    return `<button class="cat-op" type="button" data-action="edit-tx" data-id="${esc(t.id)}" aria-label="Изменить операцию: ${esc(dateTitle(t.date))}${time ? `, ${esc(time)}` : ''}, ${esc(money(amt(t)))}">
      <span class="cat-op-main">
        <span class="cat-op-date">${esc(dateTitle(t.date))}${time ? ` · ${esc(time)}` : ''}</span>
        <span class="cat-op-note">${esc(t.note || 'Без комментария')}</span>
      </span>
      <span class="tx-amt-wrap">
        <span class="tx-amt ${t.type === INCOME ? 'income' : ''}">${t.type === INCOME ? '+' : '−'}${fmtNum(shown.amount)} ${esc(shown.cur)}</span>
        ${shown.converted ? `<span class="tx-base">≈ ${fmtNum(amt(t))} ${esc(symbol())}</span>` : ''}
      </span>
    </button>`;
  }).join('');
  openSheet(`
    <div class="sheet-grip"></div>
    <div class="sheet-head">
      <h3>Операции категории</h3>
      <button class="icon-btn" type="button" data-action="close-sheet" aria-label="Закрыть">${icon('x')}</button>
    </div>
    <div class="cat-ops-head">
      <span class="cat-bubble" style="background:${hexToRgba(cat.color, .16)};color:${cat.color}">${icon(categoryIconName(cat.icon))}</span>
      <div class="cat-ops-info">
        <div class="cat-ops-name">${esc(cat.name)}</div>
        <div class="card-sub">${esc(periodLabel)} · ${sorted.length} ${plural(sorted.length, 'операция', 'операции', 'операций')}</div>
      </div>
      <div class="cat-ops-total ${type === INCOME ? 'income' : ''}">${esc(money(total))}</div>
    </div>
    ${sorted.length ? `<div class="cat-ops-list">${rows}</div>` : `<div class="card">${emptyHtml('wallet', 'Операций нет', 'В выбранном периоде у этой категории нет операций.')}</div>`}
    <div class="cat-ops-hint">${typeLabel} за период: ${esc(money(total))}. Нажмите на операцию, чтобы изменить её.</div>
    <div class="sheet-actions">
      <button class="btn soft grow" type="button" data-action="close-sheet">Закрыть</button>
    </div>
  `);
}

/* ============================================================
   Экран «Обзор»
   ============================================================ */

const DEFAULT_SHORTCUTS = ['exp-food', 'exp-cafe', 'exp-transport', 'exp-health', 'exp-other'];
let editingShortcuts = null;
let weekOffset = 0;
let maskBalance = false;
let dashboardDate = '';

function shortcuts() {
  const saved = state.settings.shortcuts;
  const ids = Array.isArray(saved) ? saved : DEFAULT_SHORTCUTS;
  const valid = [...new Set(ids)].filter(id => catById(id)?.type === EXPENSE).slice(0, 5);
  return valid.length ? valid : DEFAULT_SHORTCUTS;
}

function shortcutTile(c) {
  return `<span class="shortcut-tile" style="--tint:${c.color}">${icon(categoryIconName(c.icon))}</span>`;
}

function shortcutChoices() {
  return state.categories.filter(c => c.type === EXPENSE).map(c => {
    const index = editingShortcuts.indexOf(c.id);
    return `<button type="button" class="pin-choice" data-action="pin-toggle" data-id="${esc(c.id)}" aria-pressed="${index !== -1}">
      ${shortcutTile(c)}<span>${esc(c.name)}</span><b>${index >= 0 ? index + 1 : icon('plus')}</b></button>`;
  }).join('');
}

function configureShortcuts() {
  editingShortcuts = shortcuts();
  openSheet(`<div class="sheet-grip"></div><div class="sheet-head"><h3>Частые расходы</h3>
    <button class="icon-btn" data-action="close-sheet" aria-label="Закрыть">${icon('x')}</button></div>
    <p class="sheet-hint">Выберите до пяти категорий в том порядке, в котором хотите видеть их в начале списка.</p>
    <div id="pin-choices">${shortcutChoices()}</div>
    <div class="sheet-actions fixed-actions">
      <button type="button" class="btn soft" data-action="pin-defaults">Сбросить</button>
      <button type="button" class="btn primary grow" data-action="pin-save">Сохранить</button>
    </div>`);
}

function renderWeek() {
  const end = addDaysStr(todayStr(), weekOffset * 7);
  const start = addDaysStr(end, -6);
  const days = Array.from({ length: 7 }, (_, i) => addDaysStr(start, i));
  const totals = new Map(days.map(date => [date, 0]));
  for (const t of state.transactions) {
    if (t.type === EXPENSE && totals.has(t.date)) totals.set(t.date, totals.get(t.date) + amt(t));
  }
  const max = Math.max(...totals.values(), 1);
  const sum = round2([...totals.values()].reduce((a, b) => a + b, 0));
  const range = days.map(parseDateStr);
  const short = d => `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
  const period = `${monthOf(start) === monthOf(end) ? range[0].getDate() : short(range[0])}–${short(range[6])}${end.slice(0,4) !== todayStr().slice(0,4) ? ' ' + end.slice(0,4) : ''}`;
  return `<div class="week-top">
      <h2>За 7 дней</h2>
      <div class="week-nav">
        <button type="button" data-action="week-prev" aria-label="На неделю назад">${icon('chevronLeft')}</button>
        <button type="button" data-action="week-today" title="Последние 7 дней">${esc(period)}</button>
        <button type="button" data-action="week-next" aria-label="На неделю вперёд" ${weekOffset === 0 ? 'disabled' : ''}>${icon('chevronRight')}</button>
      </div>
    </div>
    <div class="week-sum" data-sum="${esc(money(sum))}">${esc(money(sum))}</div>
    <div class="week-plot">
      ${days.map((date,i) => {
        const amount = totals.get(date);
        const title = `${fullDateLabel(date)} · ${money(amount)}`;
        return `<button class="week-day" type="button" data-action="show-day" data-date="${date}" data-amount="${esc(money(amount))}" aria-label="${esc(title)}" ${date === todayStr() ? 'aria-current="date"' : ''}>
          <span class="week-lane"><i style="height:${amount ? Math.max(6,amount/max*100) : 0}%"></i></span>
          <span>${capitalize(WEEKDAYS_SHORT[range[i].getDay()])}</span></button>`;
      }).join('')}
    </div>`;
}

function previewWeekDay(el) {
  const total = document.querySelector('#week-card .week-sum');
  if (total) total.textContent = el ? `${el.dataset.amount} · ${dateTitle(el.dataset.date)}` : total.dataset.sum;
}

function openDay(date) {
  const items = sortTxDesc(state.transactions.filter(t => t.date === date));
  const dayIncome = sumTx(items, INCOME);
  const dayExpense = sumTx(items, EXPENSE);
  openSheet(`<div class="sheet-grip"></div>
    <div class="sheet-head"><h3>${esc(fullDateLabel(date))}</h3>
    <button type="button" class="icon-btn" data-action="close-sheet" aria-label="Закрыть">${icon('x')}</button></div>
    ${items.length ? `<div class="day-summary"><div>Расходы<b>${esc(money(dayExpense))}</b></div>
      <div>Доходы<b>${esc(money(dayIncome))}</b></div></div>
      <div class="day-list">${items.map(t=>txRowHtml(t)).join('')}</div>` : '<p class="empty-title">За этот день записей пока нет</p>'}
    <div class="sheet-actions fixed-actions">
      <button type="button" class="btn primary grow" data-action="add-tx" data-date="${date}">${icon('plus')}Добавить за этот день</button>
    </div>`);
}

function renderHome() {
  const el = document.getElementById('view-home');
  const today = todayStr();
  dashboardDate = today;
  const ym = currentMonth();
  const month = MONTHS_NOM[+ym.slice(-2) - 1];
  const monthTx = txForMonth(ym);
  const inc = round2(sumTx(monthTx, INCOME));
  const exp = round2(sumTx(monthTx, EXPENSE));
  const net = round2(inc - exp);
  const tone = net > 0 ? 'surplus' : net < 0 ? 'deficit' : 'neutral';
  const strength = inc + exp ? Math.pow(Math.abs(net) / (inc + exp), .85) : 0;
  const balance = money(totalAccountsBalance());
  const expCats = categoryStats(monthTx, EXPENSE);
  homeDonutData = exp > 0 ? { total: exp, label: 'За месяц', items: expCats } : null;
  if (!expCats.some(c=>c.id === homeDonutSel)) homeDonutSel = null;
  const show = str => maskBalance ? '••••••' : esc(str);
  const recent = sortTxDesc(state.transactions).slice(0,5);
  el.innerHTML = `<header class="page-head overview-head">
    <h1>${capitalize(month)} <span>${ym.slice(0,4)}</span></h1>
    <button class="text-link" data-action="open-accounts">${icon('wallet')} Счета ${icon('chevronRight')}</button>
  </header>
  <div class="overview">
    <section class="position-card${balancePulse ? ' changed' : ''}" data-balance-tone="${tone}" style="--strength:${strength.toFixed(3)}" aria-label="Баланс">
      <button class="balance-visibility" data-action="balance-visibility" aria-pressed="${maskBalance}" aria-label="${maskBalance ? 'Показать баланс' : 'Скрыть баланс'}">На всех счетах ${icon(maskBalance ? 'eyeOff' : 'eye')}</button>
      <div class="net-worth${balance.length > 12 ? ' long' : ''}">${show(balance)}</div>
      <div class="monthly-change"><b>${show(formatSigned(net))}</b> за ${month}</div>
      <div class="month-totals">
        <button data-action="month-filter" data-type="income"><span>${icon('arrowUp')} Доходы</span><b>${show(money(inc))}</b></button>
        <button data-action="month-filter" data-type="expense"><span>${icon('arrowDown')} Расходы</span><b>${show(money(exp))}</b></button>
      </div>
    </section>
    <section class="card distribution">
      <div class="panel-head"><h2>Структура расходов</h2>
        <button class="text-link" data-action="go-finance-current" data-panel="analysis">Детали ${icon('chevronRight')}</button>
      </div>
      ${buildDonut(expCats,exp,'За месяц',340,'home')}
      ${exp > 0 ? `<div class="legend">${expCats.slice(0,5).map(c=>legendRow(c,exp)).join('')}
        ${expCats.length > 5 ? `<button class="legend-rest" data-action="go-finance-current" data-panel="analysis">Ещё ${expCats.length-5} ${plural(expCats.length-5,'категория','категории','категорий')}<span>${esc(money(expCats.slice(5).reduce((s,c)=>s+c.value,0)))}</span></button>` : ''}
      </div>` : `<p class="no-expense">Здесь появится разбивка по категориям после первого расхода.</p>`}
    </section>
    <section class="card activity">
      <div class="panel-head"><h2>Последние операции</h2>
        ${recent.length ? `<button class="text-link" data-action="go-finance-current" data-panel="all">Все ${icon('chevronRight')}</button>` : ''}
      </div>
      ${recent.length ? recent.map(t=>txRowHtml(t,true)).join('') : `<p>Пока нет операций. Внесите первую через «+» или <button class="inline-import" data-action="statement-picker">загрузите выписку</button>.</p>`}
    </section>
  </div>`;
  balancePulse = false;
  applyDonutSelection('home');
  ensureWaveAnimation();
}

/* ============================================================
   Экран «Финансы»
   ============================================================ */

/* ---------- Периоды и аналитика финансов ---------- */

function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
function daysBetween(a, b) {
  const d1 = parseDateStr(a);
  const d2 = parseDateStr(b);
  return Math.round((d2 - d1) / 86400000);
}
function lastDayOfMonth(ym) {
  const [y, m] = ym.split('-').map(Number);
  return `${ym}-${pad2(new Date(y, m, 0).getDate())}`;
}
function dateRuShort(dateStr) {
  const d = parseDateStr(dateStr);
  const sameYear = dateStr.slice(0, 4) === todayStr().slice(0, 4);
  return `${d.getDate()} ${MONTHS_GEN[d.getMonth()]}${sameYear ? '' : ' ' + d.getFullYear()}`;
}
function txInRange(list, start, end) {
  return list.filter((t) => t.date >= start && t.date <= end);
}

/** Выбранный период: месяц, год или произвольный диапазон + предыдущий период для сравнения. */
function getFinanceRange() {
  const today = todayStr();
  if (financeMode === 'year') {
    const y = financeYear;
    return {
      mode: 'year',
      start: `${y}-01-01`,
      end: `${y}-12-31`,
      label: `${y} год`,
      prevLabel: `${y - 1} год`,
      prevStart: `${y - 1}-01-01`,
      prevEnd: `${y - 1}-12-31`,
      granularity: 'month',
    };
  }
  if (financeMode === 'custom') {
    let s = financeFrom;
    let e = financeTo;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) s = `${currentMonth()}-01`;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(e || '')) e = today;
    if (s > e) { const tmp = s; s = e; e = tmp; }
    const days = daysBetween(s, e) + 1;
    const prevEnd = addDaysStr(s, -1);
    const prevStart = addDaysStr(prevEnd, -(days - 1));
    const granularity = days <= 31 ? 'day' : days <= 180 ? 'week' : days <= 730 ? 'month' : 'year';
    return {
      mode: 'custom',
      start: s,
      end: e,
      label: days <= 1 ? dateRuShort(s) : `${dateRuShort(s)} — ${dateRuShort(e)}`,
      prevLabel: `${dateRuShort(prevStart)} — ${dateRuShort(prevEnd)}`,
      prevStart,
      prevEnd,
      granularity,
    };
  }
  const ym = financeMonth;
  const prevYm = shiftMonth(ym, -1);
  return {
    mode: 'month',
    start: `${ym}-01`,
    end: lastDayOfMonth(ym),
    label: monthLabel(ym),
    prevLabel: monthLabel(prevYm),
    prevStart: `${prevYm}-01`,
    prevEnd: lastDayOfMonth(prevYm),
    granularity: 'day',
  };
}

/** Сколько дней периода уже наступило (для среднего расхода в день). */
function activeDaysInRange(range) {
  const today = todayStr();
  const end = range.end < today ? range.end : today;
  if (range.start > end) return 0;
  return daysBetween(range.start, end) + 1;
}

/** Разбивка операций на интервалы: дни / недели / месяцы / годы. */
function buildFinanceBuckets(range, list) {
  const buckets = [];
  const push = (key, start, end, label, longLabel) => {
    buckets.push({ key, start, end, label, longLabel, income: 0, expense: 0, count: 0 });
  };
  if (range.granularity === 'day') {
    const cur = parseDateStr(range.start);
    const end = parseDateStr(range.end);
    while (cur <= end) {
      const ds = dateToStr(cur);
      push(ds, ds, ds, String(cur.getDate()), `${cur.getDate()} ${MONTHS_GEN[cur.getMonth()]}`);
      cur.setDate(cur.getDate() + 1);
    }
  } else if (range.granularity === 'week') {
    const cur = parseDateStr(range.start);
    const end = parseDateStr(range.end);
    while (cur <= end) {
      const s = dateToStr(cur);
      const eObj = new Date(cur.getTime());
      eObj.setDate(eObj.getDate() + 6);
      let e = dateToStr(eObj);
      if (e > range.end) e = range.end;
      push(s, s, e, `${cur.getDate()} ${MONTHS_SHORT[cur.getMonth()]}`, `${dateRuShort(s)} — ${dateRuShort(e)}`);
      cur.setDate(cur.getDate() + 7);
    }
  } else if (range.granularity === 'month') {
    let ym = range.start.slice(0, 7);
    const endYm = range.end.slice(0, 7);
    const multiYear = range.start.slice(0, 4) !== range.end.slice(0, 4);
    let guard = 0;
    while (ym <= endYm && guard++ < 600) {
      const sRaw = `${ym}-01`;
      const eRaw = lastDayOfMonth(ym);
      const s = sRaw < range.start ? range.start : sRaw;
      const e = eRaw > range.end ? range.end : eRaw;
      push(ym, s, e, MONTHS_SHORT[Number(ym.slice(5, 7)) - 1] + (multiYear ? ` ${ym.slice(2, 4)}` : ''), monthLabel(ym));
      ym = shiftMonth(ym, 1);
    }
  } else {
    const y1 = Number(range.start.slice(0, 4));
    const y2 = Number(range.end.slice(0, 4));
    for (let y = y1; y <= y2; y++) {
      const sRaw = `${y}-01-01`;
      const eRaw = `${y}-12-31`;
      push(String(y), sRaw < range.start ? range.start : sRaw, eRaw > range.end ? range.end : eRaw, String(y), `${y} год`);
    }
  }
  for (const t of list) {
    const b = buckets.find((x) => t.date >= x.start && t.date <= x.end);
    if (!b) continue;
    if (t.type === INCOME) b.income += amt(t);
    else b.expense += amt(t);
    b.count += 1;
  }
  return buckets;
}

function pctBadge(cur, prev, goodWhenUp) {
  if (!(prev > 0)) return '<span class="sum-delta flat">—</span>';
  const pct = ((cur - prev) / prev) * 100;
  if (Math.abs(pct) < 0.05) return '<span class="sum-delta flat">0%</span>';
  const up = pct > 0;
  const good = up === goodWhenUp;
  const abs = Math.abs(pct);
  const txt = abs >= 100 ? String(Math.round(abs)) : (Math.round(abs * 10) / 10).toString().replace('.', ',');
  return `<span class="sum-delta ${good ? 'good' : 'bad'}" title="По сравнению с предыдущим периодом">${up ? '▲' : '▼'} ${txt}%</span>`;
}

/** Подробный список категорий с долей, количеством операций и полосой. */
function breakdownList(cats, total) {
  return `<div class="brk-list">${cats.map((c) => {
    const pct = total > 0 ? (c.value / total) * 100 : 0;
    const pctText = pct > 0 && pct < 1 ? '&lt;1%' : Math.round(pct) + '%';
    return `<button class="brk-row" type="button" data-donut-pick data-donut="finance" data-cat-id="${esc(c.id)}" aria-pressed="false">
      <span class="brk-dot" style="background:${c.color}"></span>
      <span class="brk-main">
        <span class="brk-top">
          <span class="brk-name"><span class="em" style="color:${c.color}">${icon(categoryIconName(c.icon), 'ic-sm')}</span><span>${esc(c.name)}</span></span>
          <span class="brk-amt">${esc(money(c.value))}</span>
        </span>
        <span class="brk-sub"><span>${c.count} ${plural(c.count, 'операция', 'операции', 'операций')}</span><span>${pctText}</span></span>
        <span class="brk-bar"><i style="width:${Math.min(100, Math.max(2, pct)).toFixed(1)}%;background:${c.color}"></i></span>
      </span>
    </button>`;
  }).join('')}</div>`;
}

/** Столбчатая диаграмма динамики за выбранный период (один показатель: расходы или доходы). */
function renderTrendChart(range, buckets) {
  const type = financeTrendType;
  const values = buckets.map((b) => (type === INCOME ? b.income : b.expense));
  const total = values.reduce((s, v) => s + v, 0);
  const unit = type === INCOME ? 'доходов' : 'расходов';
  if (!(total > 0)) return `<div class="trend-empty">За выбранный период ${unit} нет</div>`;
  const max = Math.max(...values);
  const n = buckets.length;
  const labelEvery = n <= 12 ? 1 : n <= 16 ? 2 : Math.ceil(n / 8);
  const today = todayStr();
  const bars = buckets.map((b, i) => {
    const v = values[i];
    const h = v > 0 ? Math.max(5, Math.round((v / max) * 100)) : 0;
    const showLabel = labelEvery === 1 || i % labelEvery === 0 || i === n - 1;
    const isCurrent = b.start <= today && today <= b.end;
    const tip = `${b.longLabel}: ${type === INCOME ? 'доходы' : 'расходы'} ${money(v)}`;
    return `<div class="tcol ${isCurrent ? 'current' : ''}">
      <div class="tbars"><div class="tbar ${type} ${v === 0 ? 'zero' : ''}" style="height:${v > 0 ? h : 2}%" title="${esc(tip)}"></div></div>
      <span class="tlabel">${showLabel ? esc(b.label) : ''}</span>
    </div>`;
  }).join('');
  const maxIdx = values.indexOf(max);
  const avg = total / n;
  return `<div class="trend trend-single" role="img" aria-label="График ${type === INCOME ? 'доходов' : 'расходов'} по периодам">${bars}</div>
    <div class="chart-foot">
      <span>Максимум: <b>${esc(money(max))}</b>${buckets[maxIdx] ? ` · ${esc(buckets[maxIdx].longLabel)}` : ''}</span>
      <span>В среднем: <b>${esc(money(avg))}</b></span>
    </div>`;
}

/** График накопленного баланса (нарастающим итогом) за период. */
function renderBalanceChart(range, buckets, inc, exp) {
  if (!buckets.some((b) => b.count > 0)) return '';
  let cum = 0;
  const pts = buckets.map((b) => {
    cum += b.income - b.expense;
    return { value: round2(cum) };
  });
  const W = 320;
  const H = 148;
  const PL = 8;
  const PR = 8;
  const PT = 14;
  const PB = 10;
  const vals = pts.map((p) => p.value).concat([0]);
  let min = Math.min(...vals);
  let max = Math.max(...vals);
  if (min === max) { min -= 1; max += 1; }
  const pad = (max - min) * 0.12;
  min -= pad;
  max += pad;
  const y = (v) => PT + ((max - v) / (max - min)) * (H - PT - PB);
  const xs = pts.length === 1 ? [PL, W - PR] : pts.map((_, i) => PL + (i * (W - PL - PR)) / (pts.length - 1));
  const ys = pts.length === 1 ? [pts[0].value, pts[0].value] : pts.map((p) => p.value);
  const line = xs.map((x, i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y(ys[i]).toFixed(1)}`).join(' ');
  const area = `${line} L${xs[xs.length - 1].toFixed(1)} ${(H - PB).toFixed(1)} L${xs[0].toFixed(1)} ${(H - PB).toFixed(1)} Z`;
  const zeroY = Math.max(PT, Math.min(H - PB, y(0)));
  const lastV = ys[ys.length - 1];
  return `<div class="bal-chart">
      <svg class="bal-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="График накопления за период">
        <defs>
          <linearGradient id="balFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" style="stop-color:var(--primary);stop-opacity:.32"/>
            <stop offset="55%" style="stop-color:#ff9fc4;stop-opacity:.14"/>
            <stop offset="100%" style="stop-color:#ff9fc4;stop-opacity:0"/>
          </linearGradient>
          <linearGradient id="balStroke" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" style="stop-color:var(--primary)"/>
            <stop offset="100%" style="stop-color:#ff8fb3"/>
          </linearGradient>
        </defs>
        <line class="bal-zero" x1="${PL}" x2="${W - PR}" y1="${zeroY.toFixed(1)}" y2="${zeroY.toFixed(1)}"/>
        <path class="bal-area" d="${area}"/>
        <path class="bal-line" d="${line}"/>
        <circle class="bal-dot" cx="${xs[xs.length - 1].toFixed(1)}" cy="${y(lastV).toFixed(1)}" r="4"/>
      </svg>
      <div class="bal-labels"><span>${esc(dateRuShort(range.start))}</span><span>${esc(dateRuShort(range.end))}</span></div>
      <div class="chart-foot">
        <span>Доходы: <b>${esc(money(inc))}</b></span>
        <span>Расходы: <b>${esc(money(exp))}</b></span>
      </div>
    </div>`;
}

function applyFinancePreset(preset) {
  const today = todayStr();
  if (preset === '7') {
    financeFrom = addDaysStr(today, -6);
    financeTo = today;
  } else if (preset === '30') {
    financeFrom = addDaysStr(today, -29);
    financeTo = today;
  } else if (preset === 'quarter') {
    const now = new Date();
    const qm = Math.floor(now.getMonth() / 3) * 3 + 1;
    financeFrom = `${now.getFullYear()}-${pad2(qm)}-01`;
    financeTo = today;
  } else if (preset === 'halfyear') {
    financeFrom = `${shiftMonth(currentMonth(), -5)}-01`;
    financeTo = today;
  } else if (preset === 'all') {
    const dates = state.transactions.map((t) => t.date).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));
    if (dates.length) {
      const min = dates.reduce((a, b) => (a < b ? a : b));
      const max = dates.reduce((a, b) => (a > b ? a : b));
      financeFrom = min;
      financeTo = max > today ? max : today;
    } else {
      financeFrom = addDaysStr(today, -29);
      financeTo = today;
    }
  }
}

function visibleTransactions(tx) {
  const query = financeSearch.trim().toLowerCase();
  return tx.filter(t => (financeFilterType === 'all' || t.type === financeFilterType)
    && (financeFilterCat === 'all' || t.categoryId === financeFilterCat)
    && (!query || [t.note, catForTx(t).name, accountTitle(t.accountId), t.amount]
      .join(' ').toLowerCase().includes(query)));
}

function journalHtml(tx) {
  // Фильтры операций
  const periodCats = state.categories.filter((c) => (financeFilterType === 'all' || c.type === financeFilterType) && tx.some((t) => t.categoryId === c.id));
  if (financeFilterCat !== 'all' && !periodCats.some((c) => c.id === financeFilterCat)) financeFilterCat = 'all';
  const filtered = visibleTransactions(tx);
  const filtersActive = !!financeSearch || financeFilterType !== 'all' || financeFilterCat !== 'all';
  const fInc = round2(sumTx(filtered, INCOME));
  const fExp = round2(sumTx(filtered, EXPENSE));
  const filtersHtml = tx.length ? `<div class="filters">
      <div class="filter-chips">
        <button class="fchip ${financeFilterType === 'all' ? 'active' : ''}" type="button" data-action="finance-filter-type" data-type="all">Все</button>
        <button class="fchip ${financeFilterType === EXPENSE ? 'active' : ''}" type="button" data-action="finance-filter-type" data-type="expense">Расходы</button>
        <button class="fchip ${financeFilterType === INCOME ? 'active' : ''}" type="button" data-action="finance-filter-type" data-type="income">Доходы</button>
        ${filtersActive ? `<button class="fchip fchip-reset" type="button" data-action="finance-reset-filters">Сбросить</button>` : ''}
      </div>
      <select id="finance-cat-filter" class="input select-input" aria-label="Фильтр по категории">
        <option value="all">Все категории</option>
        ${periodCats.map((c) => `<option value="${esc(c.id)}" ${financeFilterCat === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
      </select>
      <div class="filter-sum">Показано: <b>${filtered.length}</b> из ${tx.length} · Расходы <b>${esc(money(fExp))}</b> · Доходы <b>${esc(money(fInc))}</b></div>
    </div>` : '';

  const sorted = sortTxDesc(filtered);
  let txHtml;
  if (sorted.length) {
    txHtml = groupByDate(sorted).map(([date, list]) => {
      const net = list.reduce((s, t) => s + (t.type === INCOME ? amt(t) : -amt(t)), 0);
      return `<div class="tx-group">
        <div class="tx-date-row">
          <span class="tx-date">${esc(dateTitle(date))}</span>
          <span class="tx-day-sum">Итог ${esc(formatSigned(net))}</span>
        </div>
        <div class="card tx-card">${list.map(t => txRowHtml(t)).join('')}</div>
      </div>`;
    }).join('');
  } else if (tx.length) {
    txHtml = `<div class="card">${emptyHtml('wallet', 'Ничего не найдено', 'По выбранным фильтрам операций нет. Измените фильтр или период.', `<button class="btn soft small" type="button" data-action="finance-reset-filters">${icon('x')}<span>Сбросить фильтры</span></button>`)}</div>`;
  } else {
    txHtml = `<div class="card">${emptyHtml('wallet', 'Операций за период нет', 'Добавьте расход или доход — они появятся здесь, сгруппированные по датам.', `<button class="btn soft small" type="button" data-action="add-tx" data-type="expense">${icon('plus')}<span>Добавить операцию</span></button>`)}</div>`;
  }

  return `${filtersHtml}${txHtml}`;
}

function renderFinance(onlyJournal = false) {
  const el = document.getElementById('view-finance');
  if (!el) return;
  const range = getFinanceRange();
  if (range.mode === 'custom') {
    financeFrom = range.start;
    financeTo = range.end;
  }
  const tx = txInRange(state.transactions, range.start, range.end);
  if (onlyJournal) {
    // Сохраняем фокус и позицию курсора при наборе с экранной клавиатуры.
    el.querySelector('.journal-content').innerHTML = journalHtml(tx);
    return;
  }
  const inc = round2(sumTx(tx, INCOME));
  const exp = round2(sumTx(tx, EXPENSE));
  const bal = round2(inc - exp);
  const prevTx = txInRange(state.transactions, range.prevStart, range.prevEnd);
  const pInc = round2(sumTx(prevTx, INCOME));
  const pExp = round2(sumTx(prevTx, EXPENSE));
  const pBal = round2(pInc - pExp);
  const prevHas = prevTx.length > 0;

  const incCount = tx.filter((t) => t.type === INCOME).length;
  const expCount = tx.filter((t) => t.type === EXPENSE).length;
  const activeDays = activeDaysInRange(range);
  const avgPerDay = activeDays > 0 ? exp / activeDays : null;
  const avgCheck = expCount > 0 ? exp / expCount : null;
  const savingsRate = inc > 0 ? ((inc - exp) / inc) * 100 : null;
  const savingsText = savingsRate === null
    ? '—'
    : `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }).format(Math.round(savingsRate * 10) / 10)}%`;
  const avgPerDaySub = activeDays > 0
    ? `за ${activeDays} ${plural(activeDays, 'день', 'дня', 'дней')}`
    : 'период ещё не наступил';

  // Текущий режим периода и навигация
  const isIncomeChart = financeChartType === INCOME;
  const chartLabel = isIncomeChart ? 'Доходы' : 'Расходы';
  const cats = categoryStats(tx, financeChartType);
  const total = round2(cats.reduce((s, c) => s + c.value, 0));
  financeDonutData = cats.length && total > 0 ? { total, label: chartLabel, items: cats } : null;
  if (financeDonutSel && !(financeDonutData && financeDonutData.items.some((c) => c.id === financeDonutSel))) financeDonutSel = null;

  let periodNav;
  if (range.mode === 'year') {
    const curYear = new Date().getFullYear();
    periodNav = `<div class="month-nav">
      <button class="round-btn" type="button" data-action="finance-prev-year" aria-label="Предыдущий год">${icon('chevronLeft')}</button>
      <div class="month-center">
        <div class="month-label">${financeYear} год</div>
        ${financeYear === curYear ? '' : `<button class="mini-link" type="button" data-action="finance-cur-year">Текущий год</button>`}
      </div>
      <button class="round-btn" type="button" data-action="finance-next-year" aria-label="Следующий год">${icon('chevronRight')}</button>
    </div>`;
  } else if (range.mode === 'custom') {
    periodNav = `<div class="card range-card">
      <div class="range-inputs">
        <label class="range-field" for="finance-from"><span>С</span><input type="date" id="finance-from" class="input" value="${esc(financeFrom)}"></label>
        <label class="range-field" for="finance-to"><span>По</span><input type="date" id="finance-to" class="input" value="${esc(financeTo)}"></label>
      </div>
      <div class="chips range-presets">
        <button class="chip" type="button" data-action="finance-preset" data-preset="7">7 дней</button>
        <button class="chip" type="button" data-action="finance-preset" data-preset="30">30 дней</button>
        <button class="chip" type="button" data-action="finance-preset" data-preset="quarter">Квартал</button>
        <button class="chip" type="button" data-action="finance-preset" data-preset="halfyear">Полгода</button>
        <button class="chip" type="button" data-action="finance-preset" data-preset="all">Всё время</button>
      </div>
      <div class="range-info">Выбран период: <b>${esc(range.label)}</b></div>
    </div>`;
  } else {
    const isCurrent = financeMonth === currentMonth();
    periodNav = `<div class="month-nav">
      <button class="round-btn" type="button" data-action="finance-prev-month" aria-label="Предыдущий месяц">${icon('chevronLeft')}</button>
      <div class="month-center">
        <div class="month-label">${esc(monthLabel(financeMonth))}</div>
        ${isCurrent ? '' : `<button class="mini-link" type="button" data-action="finance-cur-month">Текущий месяц</button>`}
      </div>
      <button class="round-btn" type="button" data-action="finance-next-month" aria-label="Следующий месяц">${icon('chevronRight')}</button>
    </div>`;
  }

  let chartHtml;
  if (cats.length && total > 0) {
    chartHtml = `${buildDonut(cats, total, chartLabel, 294, 'finance')}${breakdownList(cats, total)}<div class="donut-hint">Нажмите на сектор или категорию, чтобы увидеть подробности</div>`;
  } else {
    chartHtml = `<div class="empty compact">
      <span class="empty-ic">${isIncomeChart ? icon('arrowUp') : icon('chart')}</span>
      <div class="empty-title">${isIncomeChart ? 'Доходов пока нет' : 'Расходов пока нет'}</div>
      <div class="empty-text">Добавьте операцию за выбранный период, и здесь появится диаграмма по категориям.</div>
      <button class="btn soft small" type="button" data-action="add-tx" data-type="${isIncomeChart ? 'income' : 'expense'}">${icon('plus')}<span>Добавить ${isIncomeChart ? 'доход' : 'расход'}</span></button>
    </div>`;
  }

  const buckets = buildFinanceBuckets(range, tx);
  const isTrendIncome = financeTrendType === INCOME;
  const granularityText = { day: 'по дням', week: 'по неделям', month: 'по месяцам', year: 'по годам' }[range.granularity];
  const hasAnyTx = buckets.some((b) => b.count > 0);

  const metricsHtml = `<section class="card metrics-card" aria-label="Показатели периода">
    <div class="card-title" style="margin-bottom:10px">Показатели периода</div>
    <div class="metrics-grid">
      <div class="metric">
        <span class="metric-val">${tx.length}</span>
        <span class="metric-lab">Операций</span>
        <span class="metric-sub">${expCount} расх. · ${incCount} дох.</span>
      </div>
      <div class="metric">
        <span class="metric-val">${avgPerDay === null ? '—' : esc(money(round2(avgPerDay)))}</span>
        <span class="metric-lab">Средний расход в день</span>
        <span class="metric-sub">${esc(avgPerDaySub)}</span>
      </div>
      <div class="metric">
        <span class="metric-val">${avgCheck === null ? '—' : esc(money(round2(avgCheck)))}</span>
        <span class="metric-lab">Средний расход</span>
        <span class="metric-sub">на одну операцию</span>
      </div>
      <div class="metric">
        <span class="metric-val ${savingsRate === null ? '' : savingsRate >= 0 ? 'good' : 'bad'}">${esc(savingsText)}</span>
        <span class="metric-lab">Норма сбережений</span>
        <span class="metric-sub">от доходов периода</span>
      </div>
    </div>
  </section>`;

  el.innerHTML = `
    <header class="page-head">
      <div>
        <h1>Финансы</h1>
      </div>
      <button class="accounts-link" type="button" data-action="open-accounts">${icon('wallet')}Счета</button>
    </header>

    <div class="stack">
      <div class="seg seg-period" role="tablist" aria-label="Период учёта">
        <button class="seg-btn ${range.mode === 'month' ? 'active' : ''}" type="button" role="tab" data-action="finance-mode" data-mode="month" aria-selected="${range.mode === 'month'}">Месяц</button>
        <button class="seg-btn ${range.mode === 'year' ? 'active' : ''}" type="button" role="tab" data-action="finance-mode" data-mode="year" aria-selected="${range.mode === 'year'}">Год</button>
        <button class="seg-btn ${range.mode === 'custom' ? 'active' : ''}" type="button" role="tab" data-action="finance-mode" data-mode="custom" aria-selected="${range.mode === 'custom'}">Период</button>
      </div>

      ${periodNav}

      <section class="card summary-card" aria-label="Итоги периода">
        <div class="summary-row">
          <div class="sum-col">
            <span class="sum-label">Доходы</span>
            <span class="sum-val income">${esc(formatSigned(inc))}</span>
            ${prevHas ? pctBadge(inc, pInc, true) : ''}
          </div>
          <div class="sum-divider"></div>
          <div class="sum-col">
            <span class="sum-label">Расходы</span>
            <span class="sum-val expense">${esc(formatSigned(-exp))}</span>
            ${prevHas ? pctBadge(exp, pExp, false) : ''}
          </div>
          <div class="sum-divider"></div>
          <div class="sum-col">
            <span class="sum-label">Баланс</span>
            <span class="sum-val ${bal > 0 ? 'income' : bal < 0 ? 'expense' : ''}">${esc(formatSigned(bal))}</span>
            ${prevHas ? pctBadge(bal, pBal, true) : ''}
          </div>
        </div>
        <div class="summary-foot">${prevHas ? `Сравнение с предыдущим периодом: ${esc(range.prevLabel)}` : 'В предыдущем периоде операций нет — сравнивать не с чем'}</div>
      </section>

      <div class="seg finance-panels">
        <button class="seg-btn ${financePanel === 'journal' ? 'active' : ''}" type="button" data-action="finance-panel" data-panel="journal" aria-pressed="${financePanel === 'journal'}">${icon('table')}Операции</button>
        <button class="seg-btn ${financePanel === 'analysis' ? 'active' : ''}" type="button" data-action="finance-panel" data-panel="analysis" aria-pressed="${financePanel === 'analysis'}">${icon('chart')}Аналитика</button>
      </div>
      <div class="stack analysis" ${financePanel === 'journal' ? 'hidden' : ''}>
      ${metricsHtml}

      <section class="card">
        <div class="card-head">
          <div class="card-title">Структура</div>
          <div class="seg seg-chart" role="tablist" aria-label="Тип диаграммы">
            <button class="seg-btn expense ${isIncomeChart ? '' : 'active'}" type="button" data-action="chart-type" data-type="expense">Расходы</button>
            <button class="seg-btn income ${isIncomeChart ? 'active' : ''}" type="button" data-action="chart-type" data-type="income">Доходы</button>
          </div>
        </div>
        ${chartHtml}
      </section>

      <section class="card trend-card">
        <div class="card-head">
          <div>
            <div class="card-title">Динамика</div>
            <div class="card-sub">${isTrendIncome ? 'Доходы' : 'Расходы'} ${granularityText}</div>
          </div>
          <div class="seg seg-trend" role="tablist" aria-label="Тип графика динамики">
            <button class="seg-btn expense ${isTrendIncome ? '' : 'active'}" type="button" data-action="trend-type" data-type="expense">Расходы</button>
            <button class="seg-btn income ${isTrendIncome ? 'active' : ''}" type="button" data-action="trend-type" data-type="income">Доходы</button>
          </div>
        </div>
        ${renderTrendChart(range, buckets)}
      </section>

      ${hasAnyTx ? `<section class="card bal-card">
        <div class="card-head">
          <div>
            <div class="card-title">Накопление за период</div>
            <div class="card-sub">Баланс нарастающим итогом</div>
          </div>
          <div class="bal-head-val ${bal >= 0 ? 'pos' : 'neg'}">${esc(formatSigned(bal))}</div>
        </div>
        ${renderBalanceChart(range, buckets, inc, exp)}
      </section>` : ''}

      <section class="card" id="week-card" aria-label="Расходы за семь дней">${renderWeek()}</section>
      </div>
      <section class="section journal" ${financePanel === 'analysis' ? 'hidden' : ''}>
        <div class="section-head">
          <h2>Операции</h2>
          <div class="head-actions">
            <button class="mini-link" type="button" data-action="export-excel-finance" data-scope="filtered" title="Скачать показанные операции">В Excel</button>
            <button class="mini-link" type="button" data-action="add-tx" data-type="expense">+ Добавить</button>
          </div>
        </div>
        ${tx.length ? `<label class="journal-search">${icon('search')}<input type="search" id="finance-search" placeholder="Поиск по операциям" aria-label="Поиск по операциям" value="${esc(financeSearch)}"></label>` : ''}
        <div class="journal-content">${journalHtml(tx)}</div>
      </section>
    </div>`;
  applyDonutSelection('finance');
  animateBalanceLine(el);
}

/** Плавно прорисовывает линию графика накопления от начала к концу. */
function animateBalanceLine(scope) {
  const line = scope.querySelector('.bal-line');
  if (!line || typeof line.getTotalLength !== 'function') return;
  const len = Math.ceil(line.getTotalLength());
  if (!len) return;
  line.style.transition = 'none';
  line.style.strokeDasharray = String(len);
  line.style.strokeDashoffset = String(len);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      line.style.transition = '';
      line.style.strokeDashoffset = '0';
    });
  });
}

/* ============================================================
   Экран «Кадры»
   ============================================================ */

function statusPillHtml(worker, date) {
  const rec = attRecord(worker.id, date);
  if (!rec) {
    return `<button class="status-pill none" type="button" data-action="open-worker-status" data-worker="${esc(worker.id)}" data-date="${esc(date)}">${icon('plus')}<span>Отметить</span></button>`;
  }
  const st = STATUS_MAP[rec.status] || STATUS_MAP.present;
  const half = rec.status === 'present' && rec.dayPart === 'half';
  return `<button class="status-pill" type="button" data-action="open-worker-status" data-worker="${esc(worker.id)}" data-date="${esc(date)}" style="color:${st.color};background:${hexToRgba(st.color, .15)}"><span class="glyph">${half ? '½' : st.glyph}</span><span>${esc(attLabel(rec))}</span></button>`;
}

function renderStaff() {
  updateFab();
  const el = document.getElementById('view-staff');
  if (!el) return;
  const date = staffDate;
  const isToday = date === todayStr();
  const workers = state.workers;
  const counts = { present: 0, absent: 0, dayoff: 0, sick: 0, vacation: 0, none: 0, half: 0 };
  for (const w of workers) {
    const rec = attRecord(w.id, date);
    if (rec && counts[rec.status] !== undefined) {
      counts[rec.status] += 1;
      if (rec.status === 'present' && rec.dayPart === 'half') counts.half += 1;
    } else counts.none += 1;
  }
  if (date !== pendingStaffDate || !counts.none) pendingStaffDate = null;
  const chips = STATUS_LIST.filter((st) => counts[st.key] > 0).map((st) => {
    const halfChip = st.key === 'present' && counts.half > 0
      ? `<span class="stat-chip" style="color:var(--amber);background:rgba(245,158,11,.16)"><i class="dot"></i>из них полдня · ${counts.half}</span>`
      : '';
    return `<span class="stat-chip" style="color:${st.color};background:${hexToRgba(st.color, .15)}"><i class="dot"></i>${st.label} · ${counts[st.key]}</span>${halfChip}`;
  }).join('')
    + (counts.none > 0 ? `<button type="button" class="stat-chip pending" data-action="filter-pending" aria-pressed="${!!pendingStaffDate}">${pendingStaffDate ? 'Показать всех' : `Без отметки · ${counts.none}`}</button>` : '');

  let content;
  if (workers.length === 0) {
    content = `<div class="card">${emptyHtml('users', 'Пока нет сотрудников', 'Добавьте сотрудников — и сможете отмечать, кто вышел на работу, кто отсутствует, болеет или в отпуске.', `<button class="btn primary small" type="button" data-action="add-worker">${icon('plus')}<span>Добавить сотрудника</span></button>`)}</div>`;
  } else {
    const shownWorkers = pendingStaffDate ? workers.filter(w => !attRecord(w.id, date)) : workers;
    const rows = shownWorkers.map((w) => `<div class="worker-row${w.id === lastAddedWorkerId ? ' newly-added' : ''}">
        <button class="worker-main" type="button" data-action="open-worker" data-id="${esc(w.id)}" aria-label="${esc(w.name)} — открыть карточку">
          <span class="avatar" style="background:${w.color}">${esc(initials(w.name))}</span>
          <span class="worker-info">
            <span class="worker-name">${esc(w.name)}</span>
            <span class="worker-role">${esc(w.role || 'Сотрудник')}</span>
          </span>
        </button>
        ${statusPillHtml(w, date)}
      </div>`).join('');
    content = `<div class="card worker-card">${rows}</div>`;
  }

  // Ведомость зарплат за месяц выбранной даты
  const payMonth = monthOf(date);
  const payY = Number(payMonth.slice(0, 4));
  const payM = Number(payMonth.slice(5, 7));
  const payMonthTitle = MONTHS_NOM[payM - 1] + (payY === new Date().getFullYear() ? '' : ' ' + payY);
  const pay = payrollForMonth(payMonth);
  let payrollHtml = '';
  if (workers.length > 0) {
    const payRows = pay.rows.map((r) => {
      const w = r.worker;
      const rate = workerRate(w);
      const parts = [];
      if (r.full > 0) parts.push(`${r.full} полн.`);
      if (r.half > 0) parts.push(`${r.half} ${plural(r.half, 'полдня', 'полдня', 'полдней')}`);
      if (r.shifts === 0) parts.push('нет смен');
      parts.push(rate > 0 ? `${fmtNum(rate)} ${symbol()}/день` : 'ставка не задана');
      return `<button class="payroll-row" type="button" data-action="open-worker" data-id="${esc(w.id)}" aria-label="${esc(w.name)} — открыть карточку">
        <span class="avatar avatar-sm" style="background:${w.color}">${esc(initials(w.name))}</span>
        <span class="payroll-info">
          <span class="payroll-name">${esc(w.name)}</span>
          <span class="payroll-sub">${esc(parts.join(' · '))}</span>
        </span>
        <span class="payroll-amt ${r.earned > 0 ? 'has' : ''}">${esc(money(r.earned))}</span>
      </button>`;
    }).join('');
    payrollHtml = `<section class="section">
        <div class="section-head">
          <h2>Зарплата за ${esc(payMonthTitle)}</h2>
          <button class="mini-link" type="button" data-action="export-excel-staff" title="Скачать кадровый отчёт и расходы команды в Excel">В Excel</button>
        </div>
        <div class="card payroll-card">
          <div class="payroll-list">${payRows}</div>
          <div class="payroll-total"><span>Итого за ${esc(payMonthTitle)}</span><b>${esc(money(pay.total))}</b></div>
          <div class="payroll-note">Полдня оплачиваются по половине ставки. Начисления не списываются со счетов.</div>
        </div>
      </section>`;
  }

  el.innerHTML = `
    <header class="page-head">
      <div>
        <h1>Кадры</h1>
      </div>
    </header>

    <div class="seg staff-switch">
      <button type="button" class="seg-btn ${staffPanel==='attendance'?'active':''}" data-action="staff-panel" data-panel="attendance" aria-pressed="${staffPanel==='attendance'}">Явка и зарплата</button>
      <button type="button" class="seg-btn ${staffPanel==='costs'?'active':''}" data-action="staff-panel" data-panel="costs" aria-pressed="${staffPanel==='costs'}">Расходы команды</button>
    </div>
    <div class="stack">
      <div class="date-nav">
        <button class="round-btn" type="button" data-action="staff-prev-day" aria-label="Предыдущий день">${icon('chevronLeft')}</button>
        <label class="date-pick" title="Выбрать дату">
          <input type="date" id="staff-date-input" value="${esc(date)}" aria-label="Выбрать день">
          <span class="date-pick-text">
            <span class="date-pick-main">${esc(staffDateMain(date))}</span>
            <span class="date-pick-sub">${esc(staffDateSub(date))}</span>
          </span>
          <span class="date-pick-ic">${icon('calendar')}</span>
        </label>
        <button class="round-btn" type="button" data-action="staff-next-day" aria-label="Следующий день">${icon('chevronRight')}</button>
      </div>

      ${isToday ? '' : `<button class="today-link" type="button" data-action="staff-today">Вернуться к сегодняшнему дню</button>`}

      ${staffPanel === 'costs' ? StaffCosts.panel(date) : `<section class="section">
        <div class="section-head">
          <h2>Явка</h2>
          <button class="btn soft small" type="button" data-action="mark-all" ${counts.none ? '' : 'disabled'} title="Отметить всех неотмеченных сотрудников как вышедших на работу">${icon('check')}<span>${counts.none === workers.length ? 'Отметить всех' : 'Отметить остальных'}</span></button>
        </div>
        <div class="stack">
          ${workers.length ? `<div class="chips">${chips}</div>` : ''}
          ${content}
        </div>
      </section>
      ${payrollHtml}`}
    </div>`;
}

/* ============================================================
   Экран «Настройки»
   ============================================================ */

function hasMonetaryData() {
  return state.transactions.length > 0 || state.transfers.length > 0
    || state.accounts.some(a => a.initialBalance !== 0)
    || state.workers.some(w => workerRate(w) > 0)
    || state.recurring.length > 0 || Object.keys(state.budgets).length > 0;
}

function renderSettings() {
  const el = document.getElementById('view-settings');
  if (!el) return;
  const theme = state.settings.theme || 'system';
  const currency = state.settings.currency || '₸';
  const newYear = !!state.settings.newYear;
  const expCount = state.categories.filter((c) => c.type === EXPENSE).length;
  const incCount = state.categories.filter((c) => c.type === INCOME).length;
  const currencyLocked = hasMonetaryData();
  const hasDemo = state.transactions.some((t) => t.demo) || state.workers.some((w) => w.demo);

  el.innerHTML = `
    <header class="page-head">
      <div>
        <h1>Настройки</h1>
      </div>
    </header>

    <div class="stack">
      <div class="stack">
      <section class="card settings-card">
        <div class="card-title">Внешний вид</div>
        <div class="theme-grid" role="group" aria-label="Тема оформления">
          ${[['system', 'Система', 'theme-system'], ['light', 'Светлая', 'theme-light'], ['dark', 'Тёмная', 'theme-dark'], ['mono', 'Монохром', 'theme-mono']].map(([v, l, sw]) => `<button class="theme-opt ${theme === v ? 'active' : ''}" type="button" data-action="set-theme" data-value="${v}" aria-pressed="${theme === v}"><span class="theme-swatch ${sw}" aria-hidden="true"></span><span class="theme-opt-label">${l}</span></button>`).join('')}
        </div>

      </section>

      <section class="card settings-card ny-setting-card">
        <div class="ny-setting">
          <div class="ny-setting-info">
            <div class="card-title">Новогодний режим</div>
            <div class="card-note" style="margin-top:4px">Гирлянда и снегопад</div>
          </div>
          <button class="switch ${newYear ? 'on' : ''}" type="button" role="switch" aria-checked="${newYear}" aria-label="Новогодний режим" data-action="toggle-newyear"><span class="switch-knob"></span></button>
        </div>
      </section>

      <section class="card settings-card">
        <div class="card-title">Основная валюта</div>
        ${currencyLocked ? '<p class="currency-note">Валюта закреплена для уже внесённых сумм. При добавлении операции можно указать другую валюту и курс.</p>' : ''}
        <div class="currency-grid">
          ${CURRENCIES.map((c) => `<button class="cur-btn ${currency === c.symbol ? 'active' : ''}" type="button" data-action="set-currency" ${currencyLocked && c.symbol !== currency ? 'disabled' : ''} data-value="${esc(c.symbol)}"><span class="cur-symbol">${esc(c.symbol)}</span><span class="cur-code">${c.code}</span></button>`).join('')}
        </div>
      </section>

      </div>
      <div class="stack">
      <section class="card list-card">
        <button class="row-btn" type="button" data-action="configure-shortcuts">
          <span class="row-ic">${icon('settings')}</span>
          <span class="row-text"><span class="row-title">Частые расходы</span><span class="row-sub">Первые категории в форме операции</span></span>
          <span class="row-chev">${icon('chevronRight')}</span>
        </button>
        <button class="row-btn" type="button" data-action="open-categories" data-type="expense">
          <span class="row-ic violet">${icon('wallet')}</span>
          <span class="row-text"><span class="row-title">Категории расходов</span><span class="row-sub">${expCount} ${plural(expCount, 'категория', 'категории', 'категорий')}</span></span>
          <span class="row-chev">${icon('chevronRight')}</span>
        </button>
        <button class="row-btn" type="button" data-action="open-categories" data-type="income">
          <span class="row-ic green">${icon('arrowUp')}</span>
          <span class="row-text"><span class="row-title">Категории доходов</span><span class="row-sub">${incCount} ${plural(incCount, 'категория', 'категории', 'категорий')}</span></span>
          <span class="row-chev">${icon('chevronRight')}</span>
        </button>
      </section>

      <section class="card list-card">
        <button class="row-btn" type="button" data-action="export">
          <span class="row-ic green">${icon('download')}</span>
          <span class="row-text"><span class="row-title">Экспорт резервной копии</span><span class="row-sub">Скачать все данные в файл .json</span></span>
          <span class="row-chev">${icon('chevronRight')}</span>
        </button>
        <button class="row-btn" type="button" data-action="export-excel-finance">
          <span class="row-ic green">${icon('table')}</span>
          <span class="row-text"><span class="row-title">Экспорт финансов в Excel</span><span class="row-sub">Все операции за всё время · .xlsx</span></span>
          <span class="row-chev">${icon('chevronRight')}</span>
        </button>
        <button class="row-btn" type="button" data-action="export-excel-staff">
          <span class="row-ic violet">${icon('table')}</span>
          <span class="row-text"><span class="row-title">Кадры в Excel</span><span class="row-sub">Явка, зарплата и расходы команды</span></span>
          <span class="row-chev">${icon('chevronRight')}</span>
        </button>
        <button class="row-btn" type="button" data-action="import">
          <span class="row-ic violet">${icon('upload')}</span>
          <span class="row-text"><span class="row-title">Импорт из файла</span><span class="row-sub">Восстановить данные из копии</span></span>
          <span class="row-chev">${icon('chevronRight')}</span>
        </button>
        <button class="row-btn" type="button" data-action="import-kaspi">
          <span class="row-ic kaspi-ic"><img src="icons/kaspi.svg" alt=""></span>
          <span class="row-text"><span class="row-title">Импорт выписки Kaspi</span><span class="row-sub">Заполнить операции из PDF Kaspi Gold</span></span>
          <span class="row-chev">${icon('chevronRight')}</span>
        </button>
        <button class="row-btn" type="button" data-action="import-freedom">
          <span class="row-ic freedom-ic">${icon('card')}</span>
          <span class="row-text"><span class="row-title">Импорт выписки Freedom</span><span class="row-sub">PDF Super Card · сверка переводов с Kaspi</span></span>
          <span class="row-chev">${icon('chevronRight')}</span>
        </button>
        <button class="row-btn" type="button" data-action="whats-new">
          <span class="row-ic violet">${icon('table')}</span>
          <span class="row-text"><span class="row-title">Что нового</span><span class="row-sub">Обзор и расходы команды</span></span>
          <span class="row-chev">${icon('chevronRight')}</span>
        </button>
        ${deferredPrompt ? `<button class="row-btn" type="button" data-action="install-app">
          <span class="row-ic violet">${icon('table')}</span>
          <span class="row-text"><span class="row-title">Установить приложение</span><span class="row-sub">Добавить иконку на главный экран</span></span>
          <span class="row-chev">${icon('chevronRight')}</span>
        </button>` : ''}
        ${hasDemo
    ? `<button class="row-btn" type="button" data-action="demo-remove">
            <span class="row-ic red">${icon('trash')}</span>
            <span class="row-text"><span class="row-title">Удалить демо-данные</span><span class="row-sub">Останутся только ваши записи</span></span>
            <span class="row-chev">${icon('chevronRight')}</span>
          </button>`
    : `<button class="row-btn" type="button" data-action="demo-add">
            <span class="row-ic violet">${icon('table')}</span>
            <span class="row-text"><span class="row-title">Добавить демо-данные</span><span class="row-sub">Примеры операций и сотрудников для знакомства</span></span>
            <span class="row-chev">${icon('chevronRight')}</span>
          </button>`}
        <button class="row-btn danger" type="button" data-action="reset-all">
          <span class="row-ic red">${icon('trash')}</span>
          <span class="row-text"><span class="row-title">Сбросить все данные</span><span class="row-sub">Удалить всё без возможности восстановления</span></span>
          <span class="row-chev">${icon('chevronRight')}</span>
        </button>
      </section>

      <section class="card about-card">
        <div>
          <div class="about-name">Учёт</div>
          <div class="about-ver">Версия ${APP_VERSION} · офлайн-приложение</div>

          <div class="about-foot">Данные хранятся в этом браузере. Для переноса на другое устройство сохраните резервную копию.</div>
        </div>
      </section>
      </div>
    </div>`;
}

/* ============================================================
   Общая отрисовка и навигация
   ============================================================ */

let activeView = 'home';
let financePanel = 'journal';
let financeSearch = '';
let financeMode = 'month';
let financeMonth = currentMonth();
let financeYear = new Date().getFullYear();
let financeFrom = `${currentMonth()}-01`;
let financeTo = todayStr();
let financeChartType = EXPENSE;
let financeTrendType = EXPENSE;
let financeFilterType = 'all';
let financeFilterCat = 'all';
let homeDonutSel = null;
let financeDonutSel = null;
let homeDonutData = null;
let financeDonutData = null;
let staffDate = todayStr();
let pendingStaffDate = null;
let staffPanel = 'attendance';

function resetFinancePeriod() {
  financeSearch = '';
  financePanel = 'journal';
  financeMode = 'month';
  financeMonth = currentMonth();
  financeYear = new Date().getFullYear();
  financeFrom = `${currentMonth()}-01`;
  financeTo = todayStr();
  financeFilterType = 'all';
  financeFilterCat = 'all';
  homeDonutSel = null;
  financeDonutSel = null;
}

function updateFab() {
  const fab = document.getElementById('fab');
  if (!fab) return;
  if (activeView === 'settings') {
    fab.classList.add('hidden');
    return;
  }
  fab.classList.remove('hidden');
  const staff = activeView === 'staff';
  const cost = staff && staffPanel === 'costs';
  fab.dataset.action = cost ? 'new-cost' : staff ? 'add-worker' : 'add-tx';
  fab.dataset.type = staff ? '' : 'expense';
  const label = cost ? 'Расход команды' : staff ? 'Сотрудник' : 'Операция';
  fab.setAttribute('aria-label',cost ? 'Добавить расход команды' : staff ? 'Добавить сотрудника' : 'Добавить операцию');
  fab.querySelector('span').textContent = label;
}

function switchView(name, opts = {}) {
  if (!['home', 'finance', 'staff', 'settings'].includes(name)) return;
  activeView = name;
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.dataset.view === name));
  document.querySelectorAll('.tab').forEach((t) => {
    const on = t.dataset.view === name;
    t.classList.toggle('active', on);
    if (on) t.setAttribute('aria-current', 'page');
    else t.removeAttribute('aria-current');
  });
  updateFab();
  ensureWaveAnimation();
  if (opts.scroll !== false) window.scrollTo(0, 0);
}

function renderAll() {
  renderHome();
  renderFinance();
  renderStaff();
  renderSettings();
  updateFab();
}

/* ============================================================
   Шторка: операция (расход / доход)
   ============================================================ */

let txForm = null;
const lastCat = { expense: null, income: null };
let lastAccountId = null;
let accountForm = null;
let transferForm = null;
let sheetReturn = null;

function parseExchangeRate(raw) {
  const value = String(raw).trim().replace(',', '.');
  const n = Number(value);
  return /^(?:\d+\.?\d*|\.\d+)$/.test(value) && n > 0 && n <= 1e9 ? n : NaN;
}

function parseAmountInput(raw) {
  if (typeof raw !== 'string' && typeof raw !== 'number') return NaN;
  let s = String(raw).replace(/\s+/g, '').replace(/,/g, '.').replace(/[^\d.]/g, '');
  if (!s) return NaN;
  const parts = s.split('.');
  if (parts.length > 2) s = parts[0] + '.' + parts.slice(1).join('');
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}

/** Сумма со знаком (например, начальный остаток кредитной карты). */
function parseSignedAmountInput(raw) {
  if (typeof raw !== 'string' && typeof raw !== 'number') return NaN;
  let s = String(raw).replace(/\s+/g, '').replace(/,/g, '.');
  if (!/^[−-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)) return NaN;
  const negative = /^-/.test(s) || /^−/.test(s);
  s = s.replace(/[^\d.]/g, '');
  const parts = s.split('.');
  if (parts.length > 2) s = parts[0] + '.' + parts.slice(1).join('');
  const n = Number(s);
  if (!Number.isFinite(n)) return NaN;
  return (negative ? -1 : 1) * Math.round(n * 100) / 100;
}

function focusEntry(selector) {
  const input = sheetEl.querySelector(selector);
  if (!input) return;
  input.focus({preventScroll:true});
  input.select();
}

function showTxCategory() {
  const c = catById(txForm.selectedCat);
  if (!c) return;
  sheetEl.querySelector('.category-summary').innerHTML = `${shortcutTile(c)}<b>${esc(c.name)}</b>${icon('chevronRight')}`;
}

function setDateSummary() {
  const summary = sheetEl.querySelector('.date-summary');
  if (summary) summary.textContent = dateTitle(txForm.date) + (txForm.time ? ' · ' + txForm.time : '');
}

function repeatOperation(id) {
  const source = state.transactions.find(t => t.id === id);
  if (!source) return;
  openTxSheet({id, repeat:true});
}

function openStatementPicker() {
  openSheet(`<div class="sheet-grip"></div>
    <div class="sheet-head"><h3>Выписка банка</h3>
      <button class="icon-btn" type="button" data-action="close-sheet" aria-label="Закрыть">${icon('x')}</button></div>
    <p class="sheet-hint">Выберите PDF из Kaspi Gold или Freedom Super Card. Перед сохранением можно проверить все строки и совпадения.</p>
    <button class="btn primary statement-select" type="button" data-action="choose-statement">${icon('upload')}Выбрать PDF</button>`);
}

let undoLast = null;
function showUndo(message, undo) {
  showToast(message);
  undoLast = undo;
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.action = 'undo-last';
  button.textContent = 'Отменить';
  toastEl.appendChild(button);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 5500);
}

function refreshDay() {
  if (!dashboardDate || document.hidden || sheetEl.classList.contains('open') || confirmState) return;
  const now = todayStr();
  if (now === dashboardDate) return;
  if (staffDate === dashboardDate) staffDate = now;
  if (financeMode === 'month' && financeMonth === monthOf(dashboardDate)) financeMonth = monthOf(now);
  weekOffset = 0;
  renderAll();
}

function renderTxCats() {
  const f = txForm;
  if (!f) return '';
  const cats = state.categories.filter((c) => c.type === f.type);
  if (f.type === EXPENSE) {
    const priority = new Map(shortcuts().map((id, index) => [id,index]));
    cats.sort((a,b) => (priority.get(a.id) ?? 5) - (priority.get(b.id) ?? 5));
  }
  return cats.map((c) => {
    const sel = c.id === f.selectedCat;
    const style = sel ? `border-color:${c.color};background:${hexToRgba(c.color, .12)}` : '';
    return `<button class="cat-opt ${sel ? 'selected' : ''}" type="button" data-action="pick-cat" data-id="${esc(c.id)}" style="${style}" aria-pressed="${sel}">
      <span class="cat-bubble" style="background:${hexToRgba(c.color, .16)};color:${c.color}">${icon(categoryIconName(c.icon))}</span>
      <span class="cat-name">${esc(c.name)}</span>
    </button>`;
  }).join('');
}

function renderTxSheet() {
  const f = txForm;
  if (!f) return;
  const isEdit = !!f.editingId;
  const isIncome = f.type === INCOME;
  const title = isEdit ? 'Изменить операцию' : 'Новая операция';
  const today = todayStr();
  const yest = addDaysStr(today, -1);
  const baseCur = symbol();
  const cur = currencyBySymbol(f.currency) ? f.currency : baseCur;
  const editingTx = isEdit ? state.transactions.find((t) => t.id === f.editingId) : null;
  const sameCount = editingTx ? merchantSiblings(editingTx).length : 0;
  openSheet(`
    <div class="sheet-grip"></div>
    <div class="sheet-head">
      <h3>${title}</h3>
      <button class="icon-btn" type="button" data-action="close-sheet" aria-label="Закрыть">${icon('x')}</button>
    </div>
    <div class="seg seg-type" role="tablist" aria-label="Тип операции">
      <button class="seg-btn expense ${isIncome ? '' : 'active'}" type="button" role="tab" data-action="tx-type" data-type="expense">Расход</button>
      <button class="seg-btn income ${isIncome ? 'active' : ''}" type="button" role="tab" data-action="tx-type" data-type="income">Доход</button>
    </div>
    <div class="amount-box" id="tx-amount-box">
      <input id="tx-amount" type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="0" value="${esc(f.amount)}" aria-label="Сумма">
      <select id="tx-currency" aria-label="Валюта операции">
        ${CURRENCIES.map(c => `<option value="${esc(c.symbol)}" ${c.symbol === cur ? 'selected' : ''}>${esc(c.symbol)} · ${esc(c.code)}</option>`).join('')}
      </select>
    </div>
    <div class="field-error" id="tx-error" hidden></div>
    <div class="rate-box" id="tx-rate-box" ${cur === baseCur ? 'hidden' : ''}>
      <label class="field-label" for="tx-rate" id="tx-rate-label">Курс к ${esc(baseCur)}</label>
      <div class="rate-row">
        <span id="tx-rate-from">1 ${esc(cur)} =</span>
        <input id="tx-rate" class="input" type="text" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(f.rate || '')}" aria-label="Курс валюты">
        <span id="tx-rate-to">${esc(baseCur)}</span>
      </div>
      <div class="card-note" id="tx-base-preview"></div>
    </div>
    <details class="entry-category" ${f.expand ? 'open' : ''}>
      <summary class="category-summary" aria-label="Выбрать категорию"></summary>
      <div class="cat-grid" id="tx-cats">${renderTxCats()}</div>
    </details>
    <label class="entry-account">${icon('wallet')}
      <select id="tx-account" aria-label="Счёт операции">
        ${state.accounts.map(a=>`<option value="${esc(a.id)}" ${a.id===f.accountId?'selected':''}>${esc(a.name)}</option>`).join('')}
      </select>
    </label>
    ${sameCount ? `<div class="card-note" style="margin-top:6px">Таких же операций из выписки: ещё ${sameCount}. При смене категории она применится ко всем.</div>` : ''}
    <details class="entry-date">
      <summary>${icon('calendar')}<span class="date-summary"></span>${icon('chevronRight')}</summary>
    <div class="datetime-row">
      <input type="date" id="tx-date" class="input" value="${esc(f.date)}">
      <input id="tx-time" class="input time-input" type="text" inputmode="numeric" autocomplete="off" maxlength="5" placeholder="ЧЧ:ММ" value="${esc(f.time || '')}" aria-label="Время в 24-часовом формате, часы и минуты">
    </div>
    <div class="date-presets">
      <button class="chip ${f.date === today ? 'active' : ''}" type="button" data-action="tx-date-chip" data-date="${today}">Сегодня</button>
      <button class="chip ${f.date === yest ? 'active' : ''}" type="button" data-action="tx-date-chip" data-date="${yest}">Вчера</button>
      <button class="chip" type="button" data-action="tx-time-now">Сейчас</button>
    </div>
    </details>
    <label class="entry-note">${icon('edit')}<input type="text" id="tx-note" maxlength="200" placeholder="Комментарий" aria-label="Комментарий" value="${esc(f.note)}" autocomplete="off"></label>
    ${isEdit ? `<button type="button" class="text-link duplicate" data-action="repeat-tx" data-id="${esc(f.editingId)}">${icon('repeat')} Повторить сегодня</button>` : ''}
    <div class="sheet-actions">
      ${isEdit ? `<button class="btn danger-ghost" type="button" data-action="delete-tx" aria-label="Удалить операцию">${icon('trash')}<span>Удалить</span></button>` : ''}
      <button class="btn primary grow" type="button" data-action="save-tx">${isEdit ? 'Сохранить' : 'Добавить'}</button>
    </div>
  `);
  showTxCategory();
  setDateSummary();
  updateTxCurrencyUI();
}

function openTxSheet(opts = {}) {
  const editing = opts.id ? state.transactions.find((t) => t.id === opts.id) : null;
  if (opts.id && !editing) return;
  let type = editing ? editing.type : (opts.type === INCOME ? INCOME : EXPENSE);
  if (editing) {
    const baseCur = symbol();
    const origOk = currencyBySymbol(editing.origCurrency) && Number(editing.origAmount) > 0 && Number(editing.rate) > 0 && editing.origCurrency !== baseCur;
    txForm = {
      editingId: editing.id,
      type,
      amount: String(origOk ? editing.origAmount : editing.amount).replace('.', ','),
      date: editing.date,
      time: normalizeTime(editing.time),
      currency: origOk ? editing.origCurrency : baseCur,
      rate: origOk ? String(editing.rate).replace('.', ',') : '',
      note: editing.note || '',
      selectedCat: editing.categoryId,
      accountId: accountById(editing.accountId) ? editing.accountId : (state.accounts[0] ? state.accounts[0].id : ''),
    };
  } else {
    const cats = state.categories.filter((c) => c.type === type);
    let sel = opts.category || lastCat[type] || (type === EXPENSE ? shortcuts()[0] : null);
    if (!cats.some((c) => c.id === sel)) sel = cats[0] ? cats[0].id : null;
    const preferred = lastAccountId || state.settings.recentAccountId;
    const accountId = accountById(preferred) ? preferred : state.accounts[0].id;
    txForm = { editingId: null, type, amount: '', date: opts.date || todayStr(), time: nowTimeStr(), currency: symbol(), rate: '', note: '', selectedCat: sel, accountId };
  }
  if (opts.repeat && editing) {
    txForm.editingId = null;
    txForm.date = todayStr();
    txForm.time = nowTimeStr();
  }
  txForm.expand = !!opts.expand;
  renderTxSheet();
  focusEntry('#tx-amount');
}

function updateTxCurrencyUI() {
  if (!txForm) return;
  const baseCur = symbol();
  const cur = currencyBySymbol(txForm.currency) ? txForm.currency : baseCur;
  const curEl = sheetEl.querySelector('#tx-amount-cur');
  if (curEl) curEl.textContent = cur;
  const box = sheetEl.querySelector('#tx-rate-box');
  const foreign = cur !== baseCur;
  if (box) box.hidden = !foreign;
  if (!foreign) return;
  const fromEl = sheetEl.querySelector('#tx-rate-from');
  if (fromEl) fromEl.textContent = `1 ${cur} =`;
  const toEl = sheetEl.querySelector('#tx-rate-to');
  if (toEl) toEl.textContent = baseCur;
  const label = sheetEl.querySelector('#tx-rate-label');
  if (label) label.textContent = `Курс к ${baseCur}`;
  const prev = sheetEl.querySelector('#tx-base-preview');
  if (prev) {
    const amount = parseAmountInput(txForm.amount || '');
    const rate = parseExchangeRate(txForm.rate || '');
    prev.textContent = amount > 0 && rate > 0
      ? `Итого в ${baseCur}: ${fmtNum(Math.round(amount * rate * 100) / 100)} ${baseCur}`
      : `Укажите курс: 1 ${cur} = ? ${baseCur}`;
  }
}

function showTxError(msg, focusSel = '#tx-amount') {
  const err = sheetEl.querySelector('#tx-error');
  const box = sheetEl.querySelector('#tx-amount-box');
  const rateEl = sheetEl.querySelector('#tx-rate');
  const timeEl = sheetEl.querySelector('#tx-time');
  const input = sheetEl.querySelector(focusSel);
  if (err) { err.textContent = msg; err.hidden = false; }
  if (box) box.classList.toggle('invalid', focusSel === '#tx-amount');
  if (rateEl) rateEl.classList.toggle('invalid', focusSel === '#tx-rate');
  if (timeEl) timeEl.classList.toggle('invalid', focusSel === '#tx-time');
  if (focusSel === '#tx-time') sheetEl.querySelector('.entry-date').open = true;
  if (input) input.focus();
}
function hideTxError() {
  const err = sheetEl.querySelector('#tx-error');
  const box = sheetEl.querySelector('#tx-amount-box');
  const rateEl = sheetEl.querySelector('#tx-rate');
  const timeEl = sheetEl.querySelector('#tx-time');
  if (err) { err.hidden = true; err.textContent = ''; }
  if (box) box.classList.remove('invalid');
  if (rateEl) rateEl.classList.remove('invalid');
  if (timeEl) timeEl.classList.remove('invalid');
}

function setTxType(type) {
  if (!txForm || txForm.type === type || (type !== INCOME && type !== EXPENSE)) return;
  txForm.type = type;
  const cats = state.categories.filter((c) => c.type === type);
  let sel = lastCat[type];
  if (!cats.some((c) => c.id === sel)) sel = cats[0] ? cats[0].id : null;
  txForm.selectedCat = sel;
  txForm.expand = true;
  renderTxSheet();
}

function syncDateChips() {
  if (!txForm) return;
  setDateSummary();
  const today = todayStr();
  const yest = addDaysStr(today, -1);
  sheetEl.querySelectorAll('[data-action="tx-date-chip"]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.date === txForm.date);
  });
  const di = sheetEl.querySelector('#tx-date');
  if (di && di.value !== txForm.date) di.value = txForm.date;
}

function saveTx() {
  if (!txForm) return;
  const baseCur = symbol();
  const cur = currencyBySymbol(txForm.currency) ? txForm.currency : baseCur;
  if (!/^\d*(?:[,.]\d{1,2})?$/.test(txForm.amount.replace(/\s/g,''))) { showTxError('Проверьте сумму и разделитель'); return; }
  const entered = parseAmountInput(txForm.amount);
  if (!(entered > 0)) { showTxError('Введите сумму больше нуля'); return; }
  let rate = 1;
  if (cur !== baseCur) {
    rate = parseExchangeRate(txForm.rate);
    if (!(rate > 0)) { showTxError(`Введите курс: 1 ${cur} = ? ${baseCur}`, '#tx-rate'); return; }
    if (rate > 1e9) { showTxError('Слишком большой курс', '#tx-rate'); return; }
  }
  const amount = round2(cur === baseCur ? entered : entered * rate);
  if (amount <= 0) { showTxError('Сумма после пересчёта меньше 0,01', '#tx-rate'); return; }
  if (entered > 1e12 || amount > 1e12) { showTxError('Слишком большая сумма', cur === baseCur ? '#tx-amount' : '#tx-rate'); return; }
  const cats = state.categories.filter((c) => c.type === txForm.type);
  let catId = txForm.selectedCat;
  if (!cats.some((c) => c.id === catId)) catId = cats[0] ? cats[0].id : null;
  if (!catId) { showTxError('Выберите категорию'); return; }
  const date = /^\d{4}-\d{2}-\d{2}$/.test(txForm.date) ? txForm.date : todayStr();
  const isEdit = !!txForm.editingId;
  const rawTime = String(txForm.time || '').trim();
  const parsedTime = rawTime ? parseTimeInput(rawTime) : '';
  if (parsedTime === null) {
    showTxError('Введите время в формате ЧЧ:ММ, например 09:30', '#tx-time');
    return;
  }
  const time = parsedTime || (!isEdit ? nowTimeStr() : '');
  const note = String(txForm.note || '').trim().slice(0, 200);
  const wasIncome = txForm.type === INCOME;
  const foreign = cur !== baseCur;
  const accountId = sheetEl.querySelector('#tx-account').value;
  if (!accountById(accountId)) { showTxError('Выберите счёт', '#tx-account'); return; }
  let savedTxId;
  let groupUpdated = 0;
  if (isEdit) {
    const tx = state.transactions.find((t) => t.id === txForm.editingId);
    if (!tx) { closeSheet(); return; }
    const oldType = tx.type;
    const oldCategoryId = tx.categoryId;
    const oldMerchantKey = txMerchantKey(tx);
    tx.type = txForm.type;
    tx.amount = amount;
    tx.categoryId = catId;
    tx.date = date;
    tx.accountId = accountId;
    if (time) tx.time = time; else delete tx.time;
    tx.note = note;
    delete tx.origAmount;
    delete tx.origCurrency;
    delete tx.rate;
    if (foreign) {
      tx.origAmount = round2(entered);
      tx.origCurrency = cur;
      tx.rate = rate;
    }
    if (catId !== oldCategoryId && oldType === tx.type && oldMerchantKey) {
      for (const other of state.transactions) {
        if (other.id === tx.id || other.type !== oldType || txMerchantKey(other) !== oldMerchantKey) continue;
        other.categoryId = catId;
        groupUpdated += 1;
      }
    }
    savedTxId = tx.id;
  } else {
    savedTxId = uid('t-');
    state.transactions.push({
      id: savedTxId,
      type: txForm.type,
      amount,
      categoryId: catId,
      date,
      accountId,
      ...(time ? { time } : {}),
      note,
      createdAt: Date.now(),
      ...(foreign ? { origAmount: round2(entered), origCurrency: cur, rate } : {}),
    });
  }
  if (!isEdit) state.settings.recentAccountId = accountId;
  if (!saveState()) return;
  lastAddedTxId = savedTxId;
  balancePulse = true;
  setTimeout(() => { if (lastAddedTxId === savedTxId) lastAddedTxId = null; }, 1400);
  lastCat[txForm.type] = catId;
  lastAccountId = accountId;
  txForm = null;
  closeSheet();
  renderAll();
  if (isEdit && groupUpdated > 0) {
    showToast(`Категория применена ко всем таким операциям (${groupUpdated + 1})`);
  } else {
    if (isEdit) showToast('Изменения сохранены');
    else showUndo(`${wasIncome ? 'Доход' : 'Расход'} · ${money(amount)}`, () => {
      state.transactions = state.transactions.filter(t => t.id !== savedTxId);
      if (!saveState()) return;
      renderAll();
      showToast('Добавление отменено');
    });
  }
}

async function deleteTx() {
  if (!txForm || !txForm.editingId) return;
  const ok = await confirmDialog({
    title: 'Удалить операцию?',
    text: 'Операция будет удалена без возможности восстановления.',
    okText: 'Удалить',
    danger: true,
  });
  if (!ok) return;
  state.transactions = state.transactions.filter((t) => t.id !== txForm.editingId);
  if (lastAddedTxId === txForm.editingId) lastAddedTxId = null;
  balancePulse = true;
  if (!saveState()) return;
  closeSheet();
  renderAll();
  showToast('Операция удалена');
}

/* ============================================================
   Счета и переводы между своими счетами
   ============================================================ */

function openAccountsSheet() {
  sheetReturn = null;
  const rows = state.accounts.map((a) => {
    const bal = accountBalance(a.id);
    const count = state.transactions.filter((t) => t.accountId === a.id).length;
    return `<button class="account-row" type="button" data-action="edit-account" data-id="${esc(a.id)}">
      <span class="account-dot" style="background:${a.color}"></span>
      <span class="account-info">
        <span class="account-name">${esc(a.name)}</span>
        <span class="account-sub">${count ? `${count} ${plural(count, 'операция', 'операции', 'операций')}` : 'Нет операций'}</span>
      </span>
      <span class="account-bal ${bal < 0 ? 'neg' : ''}">${esc(money(bal))}</span>
    </button>`;
  }).join('');
  const transfers = state.transfers.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))
    || (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
  const transferRows = transfers.map((tr) => `<button class="transfer-row" type="button" data-action="edit-transfer" data-id="${esc(tr.id)}">
    <span class="transfer-date">${esc(dateRuShort(tr.date))}</span>
    <span class="transfer-main">
      <span class="transfer-route">${esc(accountTitle(tr.fromAccountId))} → ${esc(accountTitle(tr.toAccountId))}</span>
      <span class="transfer-sub">${esc(tr.note || 'Перевод между своими счетами')}</span>
    </span>
    <span class="transfer-amt">${esc(money(tr.amount))}</span>
  </button>`).join('');
  openSheet(`
    <div class="sheet-grip"></div>
    <div class="sheet-head">
      <h3>Счета и карты</h3>
      <button class="icon-btn" type="button" data-action="close-sheet" aria-label="Закрыть">${icon('x')}</button>
    </div>
    <div class="card-sub">Остатки в основной валюте: ${esc(symbol())}</div>
    <div class="accounts-list">${rows}</div>
    <button class="text-link load-bank" type="button" data-action="statement-picker">${icon('upload')} Загрузить выписку</button>
    <div class="sheet-actions">
      <button class="btn soft" type="button" data-action="add-account">${icon('plus')}<span>Добавить счёт</span></button>
      <button class="btn primary grow" type="button" data-action="add-transfer">${icon('transfer')}<span>Перевести</span></button>
    </div>
    ${transferRows ? `<div class="field-label" style="margin-top:14px">Переводы между счетами</div>
      <div class="transfers-list">${transferRows}</div>` : ''}
    <div class="sheet-hint">К начальному остатку прибавляются доходы и входящие переводы, вычитаются расходы и исходящие переводы. Переводы между своими счетами не попадают в доходы и расходы.</div>
  `);
}

function openAccountForm(id = null, opts = {}) {
  sheetReturn = opts.returnAccounts ? () => openAccountsSheet() : null;
  const editing = id ? accountById(id) : null;
  accountForm = {
    startTransfer: !!opts.startTransfer,
    id: editing ? editing.id : null,
    color: editing && /^#[0-9a-fA-F]{6}$/.test(editing.color) ? editing.color : ACCOUNT_COLORS[state.accounts.length % ACCOUNT_COLORS.length],
  };
  openSheet(`
    <div class="sheet-grip"></div>
    <div class="sheet-head">
      <h3>${editing ? 'Счёт' : 'Новый счёт'}</h3>
      <button class="icon-btn" type="button" data-action="close-sheet" aria-label="Закрыть">${icon('x')}</button>
    </div>
    <label class="field-label" for="account-name">Название</label>
    <input id="account-name" class="input" type="text" maxlength="40" placeholder="Например: Kaspi Gold" autocomplete="off" value="${editing ? esc(editing.name) : ''}">
    <div class="field-error" id="account-error" hidden></div>
    <label class="field-label" for="account-balance">Начальный остаток</label>
    <input id="account-balance" class="input" type="text" inputmode="decimal" autocomplete="off" placeholder="0" value="${editing ? esc(String(editing.initialBalance).replace('.', ',')) : ''}">
    <div class="card-note" style="margin-top:6px">Можно указать отрицательный остаток. ${editing ? 'Изменение остатка не меняет операции.' : ''}</div>
    <div class="field-label">Цвет</div>
    <div class="color-grid">
      ${ACCOUNT_COLORS.map((c) => `<button class="color-opt ${c === accountForm.color ? 'selected' : ''}" type="button" data-action="pick-account-color" data-color="${c}" style="background:${c}" aria-label="Цвет ${c}"></button>`).join('')}
    </div>
    <div class="sheet-actions">
      ${editing && state.accounts.length > 1 ? `<button class="btn danger-ghost" type="button" data-action="delete-account" aria-label="Удалить счёт">${icon('trash')}<span>Удалить</span></button>` : ''}
      <button class="btn primary grow" type="button" data-action="save-account">${editing ? 'Сохранить' : 'Добавить счёт'}</button>
    </div>
  `, { focus: '#account-name' });
}

function saveAccount() {
  if (!accountForm) return;
  const nameEl = sheetEl.querySelector('#account-name');
  const balEl = sheetEl.querySelector('#account-balance');
  const errEl = sheetEl.querySelector('#account-error');
  const name = String(nameEl ? nameEl.value : '').trim().replace(/\s+/g, ' ');
  const showErr = (msg, el) => {
    if (errEl) { errEl.textContent = msg; errEl.hidden = false; }
    if (el) { el.classList.add('invalid'); el.focus(); }
  };
  if (!name) { showErr('Введите название счёта', nameEl); return; }
  if (state.accounts.some((a) => a.id !== accountForm.id && a.name.toLowerCase() === name.toLowerCase())) {
    showErr('Счёт с таким названием уже есть', nameEl); return;
  }
  const rawBalance = String(balEl ? balEl.value : '').trim();
  const initial = rawBalance === '' ? 0 : parseSignedAmountInput(rawBalance);
  if (!Number.isFinite(initial)) { showErr('Введите корректный остаток', balEl); return; }
  if (Math.abs(initial) > 1e15) { showErr('Слишком большая сумма', balEl); return; }
  if (accountForm.id) {
    const a = accountById(accountForm.id);
    if (!a) { closeSheet(); return; }
    a.name = name.slice(0, 40);
    a.initialBalance = round2(initial);
    a.color = accountForm.color;
  } else {
    state.accounts.push({ id: uid('acc-'), name: name.slice(0, 40), initialBalance: round2(initial), color: accountForm.color, createdAt: Date.now() });
  }
  const wasEdit = !!accountForm.id;
  const startTransfer = accountForm.startTransfer;
  if (!saveState()) return;
  accountForm = null;
  renderAll();
  sheetReturn = null;
  if (startTransfer) openTransferForm();
  else openAccountsSheet();
  showToast(wasEdit ? 'Счёт сохранён' : 'Счёт добавлен');
}

async function deleteAccount() {
  if (!accountForm || !accountForm.id) return;
  const id = accountForm.id;
  if (state.accounts.length <= 1) { showToast('Должен остаться хотя бы один счёт'); return; }
  const usedTx = state.transactions.some((t) => t.accountId === id);
  const usedTr = state.transfers.some((tr) => tr.fromAccountId === id || tr.toAccountId === id);
  const usedRec = state.recurring.some((r) => r.accountId === id);
  if (usedTx || usedTr || usedRec) {
    showToast('Счёт используется. Перенесите операции и удалите связанные переводы и регулярные платежи.');
    return;
  }
  const a = accountById(id);
  const ok = await confirmDialog({ title: 'Удалить счёт?', text: `Счёт «${a ? a.name : ''}» будет удалён.`, okText: 'Удалить', danger: true });
  if (!ok) return;
  state.accounts = state.accounts.filter((x) => x.id !== id);
  if (lastAccountId === id) lastAccountId = null;
  if (!saveState()) return;
  accountForm = null;
  renderAll();
  sheetReturn = null;
  openAccountsSheet();
  showToast('Счёт удалён');
}

function openTransferForm(id = null, opts = {}) {
  const editing = id ? state.transfers.find((tr) => tr.id === id) : null;
  if (!editing && state.accounts.length < 2) {
    showToast('Добавьте второй счёт, чтобы делать переводы');
    openAccountForm(null, { returnAccounts: !!opts.returnAccounts, startTransfer: !opts.returnAccounts });
    return;
  }
  if (!editing && !opts.returnAccounts) sheetReturn = null;
  transferForm = { editingId: editing ? editing.id : null, returnAccounts: !!opts.returnAccounts };
  if (opts.returnAccounts) sheetReturn = () => openAccountsSheet();
  const from = editing ? editing.fromAccountId : state.accounts[0].id;
  const to = editing ? editing.toAccountId : (state.accounts.find((a) => a.id !== from) || state.accounts[0]).id;
  const optsFor = (selected) => state.accounts.map((a) => `<option value="${esc(a.id)}" ${a.id === selected ? 'selected' : ''}>${esc(a.name)} — ${esc(money(accountBalance(a.id)))}</option>`).join('');
  openSheet(`
    <div class="sheet-grip"></div>
    <div class="sheet-head">
      <h3>${editing ? 'Изменить перевод' : 'Перевод между счетами'}</h3>
      <button class="icon-btn" type="button" data-action="close-sheet" aria-label="Закрыть">${icon('x')}</button>
    </div>
    <label class="field-label" for="transfer-from">Со счёта</label>
    <select id="transfer-from" class="input select-input">${optsFor(from)}</select>
    <label class="field-label" for="transfer-to">На счёт</label>
    <select id="transfer-to" class="input select-input">${optsFor(to)}</select>
    <label class="field-label" for="transfer-amount">Сумма</label>
    <div class="amount-box" id="transfer-amount-box">
      <input id="transfer-amount" type="text" inputmode="decimal" autocomplete="off" placeholder="0" value="${editing ? esc(String(editing.amount).replace('.', ',')) : ''}" aria-label="Сумма перевода">
      <span class="amount-cur">${esc(symbol())}</span>
    </div>
    <div class="field-error" id="transfer-error" hidden></div>
    <label class="field-label" for="transfer-date">Дата</label>
    <input id="transfer-date" class="input" type="date" value="${esc(editing ? editing.date : todayStr())}">
    <label class="field-label" for="transfer-note">Комментарий</label>
    <input id="transfer-note" class="input" type="text" maxlength="200" placeholder="Необязательно" autocomplete="off" value="${esc(editing ? editing.note || '' : '')}">
    <div class="sheet-actions">
      ${editing ? `<button class="btn danger-ghost" type="button" data-action="delete-transfer" aria-label="Удалить перевод">${icon('trash')}<span>Удалить</span></button>` : ''}
      <button class="btn primary grow" type="button" data-action="save-transfer">${editing ? 'Сохранить' : 'Перевести'}</button>
    </div>
  `);
}

function saveTransfer() {
  if (!transferForm) return;
  const from = (sheetEl.querySelector('#transfer-from') || {}).value || '';
  const to = (sheetEl.querySelector('#transfer-to') || {}).value || '';
  const amountEl = sheetEl.querySelector('#transfer-amount');
  const dateEl = sheetEl.querySelector('#transfer-date');
  const noteEl = sheetEl.querySelector('#transfer-note');
  const errEl = sheetEl.querySelector('#transfer-error');
  const showErr = (msg) => {
    if (errEl) { errEl.textContent = msg; errEl.hidden = false; }
    const box = sheetEl.querySelector('#transfer-amount-box');
    if (box && amountEl) { box.classList.add('invalid'); amountEl.focus(); }
  };
  if (!accountById(from) || !accountById(to)) { showErr('Выберите счёт'); return; }
  if (from === to) { showErr('Счёт отправки и получения должны быть разными'); return; }
  const amount = parseSignedAmountInput(amountEl ? amountEl.value : '');
  if (!(amount > 0)) { showErr('Введите сумму больше нуля'); return; }
  if (amount > 1e12) { showErr('Слишком большая сумма'); return; }
  const date = /^\d{4}-\d{2}-\d{2}$/.test(dateEl ? dateEl.value : '') ? dateEl.value : todayStr();
  const note = String(noteEl ? noteEl.value : '').trim().slice(0, 200);
  if (transferForm.editingId) {
    const tr = state.transfers.find((x) => x.id === transferForm.editingId);
    if (!tr) { closeSheet(); return; }
    tr.fromAccountId = from;
    tr.toAccountId = to;
    tr.amount = round2(amount);
    tr.date = date;
    tr.note = note;
  } else {
    state.transfers.push({ id: uid('tr-'), fromAccountId: from, toAccountId: to, amount: round2(amount), date, note, createdAt: Date.now() });
  }
  const back = transferForm.returnAccounts;
  if (!saveState()) return;
  transferForm = null;
  renderAll();
  sheetReturn = null;
  if (back) openAccountsSheet(); else closeSheet();
  showToast('Перевод сохранён');
}

async function deleteTransfer() {
  if (!transferForm || !transferForm.editingId) return;
  const ok = await confirmDialog({
    title: 'Удалить перевод?',
    text: 'Перевод будет удалён. Остатки счетов пересчитаются.',
    okText: 'Удалить',
    danger: true,
  });
  if (!ok) return;
  state.transfers = state.transfers.filter((tr) => tr.id !== transferForm.editingId);
  const back = transferForm.returnAccounts;
  if (!saveState()) return;
  transferForm = null;
  renderAll();
  sheetReturn = null;
  if (back) openAccountsSheet(); else closeSheet();
  showToast('Перевод удалён');
}

/* ============================================================
   Шторка: отметка явки
   ============================================================ */

let statusForm = null;

function openStatusSheet(workerId, date, opts = {}) {
  const w = state.workers.find((x) => x.id === workerId);
  if (!w || !/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return;
  const rec = attRecord(workerId, date);
  statusForm = {
    workerId,
    date,
    status: rec ? rec.status : 'present',
    note: rec ? (rec.note || '') : '',
    hadRecord: !!rec,
    dayPart: rec && rec.status === 'present' && rec.dayPart === 'half' ? 'half' : 'full',
    returnDetail: !!opts.returnDetail,
    returnMonth: opts.returnMonth || date.slice(0, 7),
  };
  renderStatusSheet();
}

function renderStatusSheet() {
  const f = statusForm;
  if (!f) return;
  const w = state.workers.find((x) => x.id === f.workerId);
  if (!w) { closeSheet(); return; }
  openSheet(`
    <div class="sheet-grip"></div>
    <div class="sheet-head">
      <h3>Отметка явки</h3>
      <button class="icon-btn" type="button" data-action="close-sheet" aria-label="Закрыть">${icon('x')}</button>
    </div>
    <div class="status-worker">
      <span class="avatar" style="background:${w.color}">${esc(initials(w.name))}</span>
      <div style="min-width:0">
        <div class="worker-name">${esc(w.name)}</div>
        <div class="card-sub">${esc(fullDateLabel(f.date))}</div>
      </div>
    </div>
    <div class="status-options" id="status-options">
      ${STATUS_LIST.map((st) => `<button class="status-opt ${f.status === st.key ? 'selected' : ''}" type="button" data-action="pick-status" data-status="${st.key}" aria-pressed="${f.status === st.key}">
        <span class="status-glyph" style="color:${st.color};background:${hexToRgba(st.color, .15)}">${st.glyph}</span>
        <span class="status-label">${st.label}</span>
        <span class="radio">${icon('check')}</span>
      </button>`).join('')}
    </div>
    <div class="daypart-box" id="daypart-box" ${f.status === 'present' ? '' : 'hidden'}>
      <div class="field-label" style="margin-top:16px">Сколько работал?</div>
      <div class="seg seg-daypart" role="tablist" aria-label="Продолжительность рабочего дня">
        <button class="seg-btn ${f.dayPart === 'full' ? 'active' : ''}" type="button" role="tab" data-action="pick-daypart" data-daypart="full" aria-selected="${f.dayPart === 'full'}">Весь день</button>
        <button class="seg-btn ${f.dayPart === 'half' ? 'active' : ''}" type="button" role="tab" data-action="pick-daypart" data-daypart="half" aria-selected="${f.dayPart === 'half'}">Полдня</button>
      </div>
      <div class="daypart-hint" id="daypart-hint">${esc(daypartHintText())}</div>
    </div>
    <label class="field-label" for="status-note">Комментарий</label>
    <input type="text" id="status-note" class="input" maxlength="200" placeholder="Например: смена до 18:00" value="${esc(f.note)}" autocomplete="off">
    <div class="sheet-actions">
      ${f.hadRecord ? `<button class="btn danger-ghost" type="button" data-action="clear-attendance">${icon('trash')}<span>Убрать</span></button>` : ''}
      <button class="btn primary grow" type="button" data-action="save-status">Сохранить</button>
    </div>
  `);
}

function pickStatus(key) {
  if (!statusForm || !STATUS_MAP[key]) return;
  statusForm.status = key;
  sheetEl.querySelectorAll('.status-opt').forEach((btn) => {
    const on = btn.dataset.status === key;
    btn.classList.toggle('selected', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  refreshDaypartUi();
}

function daypartHintText() {
  if (!statusForm) return '';
  const w = state.workers.find((x) => x.id === statusForm.workerId);
  if (!w || statusForm.status !== 'present') return '';
  if (workerRate(w) <= 0) return 'Ставка за день не указана — начисление 0 ₸. Задайте её в карточке сотрудника.';
  return `Начисление за этот день: ${money(attEarn({ status: 'present', dayPart: statusForm.dayPart }, w))}`;
}

function refreshDaypartUi() {
  if (!statusForm) return;
  const box = sheetEl.querySelector('#daypart-box');
  if (box) box.hidden = statusForm.status !== 'present';
  sheetEl.querySelectorAll('.seg-daypart .seg-btn').forEach((btn) => {
    const on = btn.dataset.daypart === statusForm.dayPart;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  const hint = sheetEl.querySelector('#daypart-hint');
  if (hint) hint.textContent = daypartHintText();
}

function pickDaypart(part) {
  if (!statusForm) return;
  statusForm.dayPart = part === 'half' ? 'half' : 'full';
  refreshDaypartUi();
}

function saveStatus() {
  if (!statusForm) return;
  const f = statusForm;
  const w = state.workers.find((x) => x.id === f.workerId);
  if (!w || !STATUS_MAP[f.status]) { closeSheet(); return; }
  const note = String(f.note || '').trim().slice(0, 200);
  setAttendance(f.workerId, f.date, f.status, note, f.dayPart);
  if (!saveState()) return;
  closeSheet();
  renderAll();
  showToast(`${firstName(w.name)}: ${attLabel({ status: f.status, dayPart: f.dayPart }).toLowerCase()}`);
}

function clearAttendance() {
  if (!statusForm) return;
  const f = statusForm;
  setAttendance(f.workerId, f.date, null);
  if (!saveState()) return;
  closeSheet();
  renderAll();
  showToast('Отметка убрана');
}

function markAllPresent() {
  const date = staffDate;
  let added = 0;
  for (const w of state.workers) {
    if (!attRecord(w.id, date)) {
      state.attendance.push({ id: uid('a-'), workerId: w.id, date, status: 'present', note: '', dayPart: 'full', updatedAt: Date.now() });
      added += 1;
    }
  }
  if (!added) { showToast('Все сотрудники уже отмечены'); return; }
  if (!saveState()) return;
  renderAll();
  showToast(`Отмечено: ${added} ${plural(added, 'сотрудник', 'сотрудника', 'сотрудников')}`);
}

/* ============================================================
   Шторка: сотрудник (форма, карточка, календарь)
   ============================================================ */

function openWorkerForm(id = null, opts = {}) {
  const w = id ? state.workers.find((x) => x.id === id) : null;
  if (id && !w) return;
  const isEdit = !!w;
  const returnMonth = opts.returnMonth || '';
  openSheet(`
    <div class="sheet-grip"></div>
    <div class="sheet-head">
      <h3>${isEdit ? 'Редактировать сотрудника' : 'Новый сотрудник'}</h3>
      <button class="icon-btn" type="button" data-action="close-sheet" aria-label="Закрыть">${icon('x')}</button>
    </div>
    <label class="field-label" for="wf-name">Имя и фамилия <span style="color:var(--red)">*</span></label>
    <input type="text" id="wf-name" class="input" maxlength="60" placeholder="Например: Айбек Нурланов" value="${esc(isEdit ? w.name : '')}" autocomplete="off">
    <label class="field-label" for="wf-role">Должность</label>
    <input type="text" id="wf-role" class="input" maxlength="60" placeholder="Например: Менеджер" value="${esc(isEdit ? w.role : '')}" autocomplete="off">
    <label class="field-label" for="wf-phone">Телефон</label>
    <input type="tel" id="wf-phone" class="input" maxlength="30" placeholder="+7 700 000 00 00" value="${esc(isEdit ? w.phone : '')}" autocomplete="off">
    <label class="field-label" for="wf-rate">Ставка за день, ${esc(symbol())}</label>
    <input type="text" id="wf-rate" class="input" inputmode="decimal" maxlength="14" placeholder="Например: 8 000" value="${esc(isEdit && workerRate(w) > 0 ? fmtNum(workerRate(w)) : '')}" autocomplete="off">
    <div class="card-note" style="margin-top:7px">За полный день начисляется вся ставка, за полдня — половина. При изменении ставки заработок пересчитывается по всем отметкам «На работе».</div>
    <div class="field-error" id="wf-error" hidden></div>
    <div class="sheet-actions">
      <button class="btn primary grow" type="button" data-action="save-worker" data-id="${isEdit ? esc(w.id) : ''}" data-return-month="${esc(returnMonth)}">${isEdit ? 'Сохранить' : 'Добавить'}</button>
    </div>
  `, { focus: isEdit ? null : '#wf-name' });
}

function saveWorker(btn) {
  const id = btn.dataset.id || '';
  const returnMonth = btn.dataset.returnMonth || '';
  const nameEl = sheetEl.querySelector('#wf-name');
  const roleEl = sheetEl.querySelector('#wf-role');
  const phoneEl = sheetEl.querySelector('#wf-phone');
  const rateEl = sheetEl.querySelector('#wf-rate');
  const errEl = sheetEl.querySelector('#wf-error');
  if (!nameEl) return;
  const name = String(nameEl.value || '').trim().replace(/\s+/g, ' ');
  if (!name) {
    if (errEl) { errEl.textContent = 'Введите имя сотрудника'; errEl.hidden = false; }
    nameEl.classList.add('invalid');
    nameEl.focus();
    return;
  }
  let rate = 0;
  const rateRaw = String((rateEl && rateEl.value) || '').trim();
  if (rateRaw) {
    const parsedRate = parseAmountInput(rateRaw);
    if (!Number.isFinite(parsedRate) || parsedRate > 1000000000) {
      if (errEl) { errEl.textContent = 'Введите корректную ставку за день'; errEl.hidden = false; }
      if (rateEl) { rateEl.classList.add('invalid'); rateEl.focus(); }
      return;
    }
    rate = Math.round(parsedRate * 100) / 100;
  }
  const role = String((roleEl && roleEl.value) || '').trim().slice(0, 60);
  const phone = String((phoneEl && phoneEl.value) || '').trim().slice(0, 30);
  if (id) {
    const w = state.workers.find((x) => x.id === id);
    if (!w) { closeSheet(); return; }
    w.name = name.slice(0, 60);
    w.role = role;
    w.phone = phone;
    w.dailyRate = rate;
    lastAddedWorkerId = w.id;
    setTimeout(() => { if (lastAddedWorkerId === w.id) lastAddedWorkerId = null; }, 1400);
    if (!saveState()) return;
    renderAll();
    showToast('Данные сотрудника обновлены');
    if (returnMonth) openWorkerDetail(id, returnMonth);
    else closeSheet();
  } else {
    const newWorkerId = uid('w-');
    state.workers.push({
      id: newWorkerId,
      name: name.slice(0, 60),
      role,
      phone,
      dailyRate: rate,
      color: WORKER_COLORS[state.workers.length % WORKER_COLORS.length],
      createdAt: Date.now(),
    });
    lastAddedWorkerId = newWorkerId;
    setTimeout(() => { if (lastAddedWorkerId === newWorkerId) lastAddedWorkerId = null; }, 1400);
    if (!saveState()) return;
    closeSheet();
    renderAll();
    showToast('Сотрудник добавлен');
  }
}

let detailWorkerId = null;
let detailMonth = null;

function openWorkerDetail(id, month) {
  const w = state.workers.find((x) => x.id === id);
  if (!w) return;
  detailWorkerId = id;
  detailMonth = /^\d{4}-\d{2}$/.test(month || '') ? month : monthOf(staffDate);
  renderWorkerDetail();
}

function renderWorkerDetail() {
  const w = state.workers.find((x) => x.id === detailWorkerId);
  if (!w) { closeSheet(); return; }
  const ym = detailMonth;
  const [y, m] = ym.split('-').map(Number);
  const stats = attendanceStats(w.id, ym);
  const pay = earningsForWorkerMonth(w.id, ym);
  const rate = workerRate(w);
  const today = todayStr();

  // Календарь
  const first = new Date(y, m - 1, 1);
  const offset = (first.getDay() + 6) % 7; // неделя с понедельника
  const dim = new Date(y, m, 0).getDate();
  let cells = '';
  for (let i = 0; i < offset; i++) cells += '<span class="cal-cell empty" aria-hidden="true"></span>';
  for (let d = 1; d <= dim; d++) {
    const ds = `${ym}-${pad2(d)}`;
    const rec = attRecord(w.id, ds);
    const st = rec ? STATUS_MAP[rec.status] : null;
    const dow = new Date(y, m - 1, d).getDay();
    const cls = ['cal-cell'];
    if (!rec) cls.push('no-mark');
    if (dow === 0 || dow === 6) cls.push('weekend');
    if (ds === today) cls.push('today');
    const style = st ? `background:${hexToRgba(st.color, .16)}` : '';
    const half = !!(rec && rec.status === 'present' && rec.dayPart === 'half');
    const title = `${d} ${MONTHS_GEN[m - 1]}${rec ? ' — ' + attLabel(rec) : ''}${rec && rec.note ? ' (' + rec.note + ')' : ''}`;
    const aria = rec
      ? `${d} ${MONTHS_GEN[m - 1]}: ${attLabel(rec)}${rec.note ? ', ' + rec.note : ''}. Изменить отметку`
      : `${d} ${MONTHS_GEN[m - 1]}: нет отметки. Отметить`;
    cells += `<button type="button" class="${cls.join(' ')}" style="${style}" data-action="worker-day-edit" data-worker="${esc(w.id)}" data-date="${ds}" title="${esc(title)}" aria-label="${esc(aria)}"><span>${d}</span>${st ? `<i class="cal-dot" style="background:${st.color}"></i>` : ''}${half ? '<span class="cal-half">½</span>' : ''}</button>`;
  }

  const recs = state.attendance
    .filter((a) => a.workerId === w.id && a.date.slice(0, 7) === ym)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const historyHtml = recs.length
    ? `<div class="history">${recs.map((a) => {
      const st = STATUS_MAP[a.status] || STATUS_MAP.present;
      const half = a.status === 'present' && a.dayPart === 'half';
      const earned = attEarn(a, w);
      return `<button class="history-row" type="button" data-action="worker-day-edit" data-worker="${esc(w.id)}" data-date="${esc(a.date)}" title="Изменить отметку за ${esc(dateShort(a.date))}" aria-label="Изменить отметку за ${esc(dateShort(a.date))}">
          <span class="history-date">${esc(dateShort(a.date))}</span>
          <span class="history-status" style="color:${st.color};background:${hexToRgba(st.color, .15)}">${half ? '½' : st.glyph} ${esc(attLabel(a))}</span>
          ${a.note ? `<span class="history-note">${esc(a.note)}</span>` : ''}
          ${earned > 0 ? `<span class="history-earn">${esc(money(earned))}</span>` : ''}
          <span class="history-edit">${icon('edit')}</span>
        </button>`;
    }).join('')}</div>`
    : '<div class="empty compact"><div class="empty-text">За этот месяц отметок нет</div></div>';

  const phoneHref = String(w.phone || '').replace(/[^\d+]/g, '');

  openSheet(`
    <div class="sheet-grip"></div>
    <div class="sheet-head">
      <h3>Сотрудник</h3>
      <button class="icon-btn" type="button" data-action="close-sheet" aria-label="Закрыть">${icon('x')}</button>
    </div>
    <div class="profile">
      <span class="avatar avatar-lg" style="background:${w.color}">${esc(initials(w.name))}</span>
      <div class="profile-info">
        <div class="profile-name">${esc(w.name)}</div>
        <div class="profile-role">${esc(w.role || 'Сотрудник')}</div>
        ${w.phone ? `<a class="profile-phone" href="tel:${esc(phoneHref)}">${icon('phone')}<span>${esc(w.phone)}</span></a>` : ''}
      </div>
      <div class="profile-actions">
        <button class="icon-btn" type="button" data-action="edit-worker" data-id="${esc(w.id)}" aria-label="Редактировать сотрудника">${icon('edit')}</button>
        <button class="icon-btn danger" type="button" data-action="delete-worker" data-id="${esc(w.id)}" aria-label="Удалить сотрудника">${icon('trash')}</button>
      </div>
    </div>

    <div class="month-nav" style="margin-top:8px">
      <button class="round-btn sm" type="button" data-action="worker-month-prev" aria-label="Предыдущий месяц">${icon('chevronLeft')}</button>
      <div class="month-label" style="font-size:15.5px">${esc(monthLabel(ym))}</div>
      <button class="round-btn sm" type="button" data-action="worker-month-next" aria-label="Следующий месяц">${icon('chevronRight')}</button>
    </div>

    <div class="pay-card">
      <div class="pay-item">
        <span class="pay-label">Ставка за день</span>
        <span class="pay-value">${rate > 0 ? esc(money(rate)) : 'не задана'}</span>
      </div>
      <div class="pay-divider"></div>
      <div class="pay-item">
        <span class="pay-label">Заработано за ${esc(MONTHS_NOM[m - 1])}</span>
        <span class="pay-value paid">${esc(money(pay.earned))}</span>
        <span class="pay-sub">${pay.full} полн. · ${pay.half} ${plural(pay.half, 'полдня', 'полдня', 'полдней')}</span>
      </div>
    </div>

    <div class="stat-tiles">
      ${STATUS_LIST.map((st) => `<div class="stat-tile"><span class="stat-val" style="color:${st.color}">${stats[st.key] || 0}</span><span class="stat-lab">${st.tile}</span></div>`).join('')}
    </div>

    <div class="cal" aria-label="Календарь посещаемости">
      <div class="cal-head">${['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((d) => `<span>${d}</span>`).join('')}</div>
      <div class="cal-grid">${cells}</div>
    </div>
    <div class="cal-hint">Нажмите на любой день, чтобы отметить явку или изменить её: статус, весь день / полдня, комментарий.</div>

    <div class="field-label" style="margin-top:16px">История за ${esc(MONTHS_NOM[m - 1])}</div>
    ${historyHtml}
  `);
}

async function deleteWorker(id) {
  const w = state.workers.find((x) => x.id === id);
  if (!w) return;
  const ok = await confirmDialog({
    title: 'Удалить сотрудника?',
    text: `«${w.name}» и все отметки о его посещаемости будут удалены.`,
    okText: 'Удалить',
    danger: true,
  });
  if (!ok) return;
  state.workers = state.workers.filter((x) => x.id !== id);
  state.attendance = state.attendance.filter((a) => a.workerId !== id);
  if (!saveState()) return;
  closeSheet();
  renderAll();
  showToast('Сотрудник удалён');
}

/* ============================================================
   Шторки: категории
   ============================================================ */

function openCategoriesSheet(type) {
  if (type !== INCOME && type !== EXPENSE) return;
  const cats = state.categories.filter((c) => c.type === type);
  const rows = cats.map((c) => {
    const count = state.transactions.filter((t) => t.categoryId === c.id).length;
    return `<div class="cat-row${c.id === lastAddedCategoryId ? ' newly-added' : ''}">
      <span class="cat-bubble" style="background:${hexToRgba(c.color, .16)};color:${c.color}">${icon(categoryIconName(c.icon))}</span>
      <div class="cat-row-info">
        <span class="cat-row-name">${esc(c.name)}</span>
        <span class="cat-row-sub">${count ? `${count} ${plural(count, 'операция', 'операции', 'операций')}` : 'Нет операций'}</span>
      </div>
      ${c.custom ? `<button class="icon-btn danger" type="button" data-action="delete-category" data-id="${esc(c.id)}" data-type="${type}" aria-label="Удалить категорию «${esc(c.name)}»">${icon('trash')}</button>` : ''}
    </div>`;
  }).join('');
  openSheet(`
    <div class="sheet-grip"></div>
    <div class="sheet-head">
      <h3>${type === INCOME ? 'Категории доходов' : 'Категории расходов'}</h3>
      <button class="icon-btn" type="button" data-action="close-sheet" aria-label="Закрыть">${icon('x')}</button>
    </div>
    <div class="sheet-hint">Стандартные категории изменить нельзя. Добавляйте свои — они сразу появятся при выборе категории.</div>
    <div class="cat-list">${rows}</div>
    <button class="add-cat-btn" type="button" data-action="add-category" data-type="${type}">${icon('plus')}<span>Добавить категорию</span></button>
  `);
}

async function deleteCategory(id, type) {
  const c = state.categories.find((x) => x.id === id);
  if (!c || !c.custom) return;
  const fallbackId = type === INCOME ? 'inc-other' : 'exp-other';
  const fb = catById(fallbackId);
  const used = state.transactions.filter((t) => t.categoryId === id).length;
  const verb = (used % 10 === 1 && used % 100 !== 11) ? 'перейдёт' : 'перейдут';
  const text = used
    ? `Категория «${c.name}» будет удалена. ${used} ${plural(used, 'операция', 'операции', 'операций')} ${verb} в «${fb ? fb.name : 'Прочее'}».`
    : `Категория «${c.name}» будет удалена.`;
  const ok = await confirmDialog({ title: 'Удалить категорию?', text, okText: 'Удалить', danger: true });
  if (!ok) return;
  for (const t of state.transactions) {
    if (t.categoryId === id) t.categoryId = fallbackId;
  }
  state.categories = state.categories.filter((x) => x.id !== id);
  if (!saveState()) return;
  renderAll();
  openCategoriesSheet(type);
  showToast('Категория удалена');
}

let catForm = null;

function openCategoryForm(type, opts = {}) {
  if (type !== INCOME && type !== EXPENSE) return;
  catForm = { type, icon: CATEGORY_ICONS[0], color: CATEGORY_COLORS[0], importReturn: opts.importReturn || null };
  openSheet(`
    <div class="sheet-grip"></div>
    <div class="sheet-head">
      <h3>Новая категория</h3>
      <button class="icon-btn" type="button" data-action="close-sheet" aria-label="Закрыть">${icon('x')}</button>
    </div>
    <div class="sheet-hint" style="margin:0 2px 10px">${type === INCOME ? 'Категория доходов' : 'Категория расходов'}${catForm.importReturn ? ' · после создания вернёмся к импорту' : ''}</div>
    <label class="field-label" for="cf-name">Название</label>
    <input type="text" id="cf-name" class="input" maxlength="24" placeholder="Например: Спорт" autocomplete="off">
    <div class="field-error" id="cf-error" hidden></div>
    <div class="field-label">Иконка</div>
    <div class="icon-grid">
      ${CATEGORY_ICONS.map((name) => `<button class="icon-opt ${name === catForm.icon ? 'selected' : ''}" type="button" data-action="pick-icon" data-icon="${name}" aria-label="${esc(CATEGORY_ICON_LABELS[name] || 'Иконка')}" title="${esc(CATEGORY_ICON_LABELS[name] || 'Иконка')}">${icon(name)}</button>`).join('')}
    </div>
    <div class="field-label">Цвет</div>
    <div class="color-grid">
      ${CATEGORY_COLORS.map((c) => `<button class="color-opt ${c === catForm.color ? 'selected' : ''}" type="button" data-action="pick-color" data-color="${c}" style="background:${c}" aria-label="Цвет ${c}"></button>`).join('')}
    </div>
    <div class="sheet-actions">
      <button class="btn primary grow" type="button" data-action="save-category">Добавить категорию</button>
    </div>
  `, { focus: '#cf-name' });
}

function saveCategory() {
  if (!catForm) return;
  const nameEl = sheetEl.querySelector('#cf-name');
  const errEl = sheetEl.querySelector('#cf-error');
  if (!nameEl) return;
  const name = String(nameEl.value || '').trim().replace(/\s+/g, ' ');
  if (!name) {
    if (errEl) { errEl.textContent = 'Введите название категории'; errEl.hidden = false; }
    nameEl.classList.add('invalid');
    nameEl.focus();
    return;
  }
  if (state.categories.some((c) => c.type === catForm.type && c.name.toLowerCase() === name.toLowerCase())) {
    if (errEl) { errEl.textContent = 'Такая категория уже есть'; errEl.hidden = false; }
    nameEl.classList.add('invalid');
    nameEl.focus();
    return;
  }
  const newCategoryId = uid('cat-');
  state.categories.push({
    id: newCategoryId,
    type: catForm.type,
    name: name.slice(0, 24),
    icon: catForm.icon,
    color: catForm.color,
    custom: true,
  });
  lastAddedCategoryId = newCategoryId;
  setTimeout(() => { if (lastAddedCategoryId === newCategoryId) lastAddedCategoryId = null; }, 1400);
  const type = catForm.type;
  const importReturn = catForm.importReturn;
  if (!saveState()) return;
  catForm = null;
  renderAll();
  if (importReturn) {
    let assigned = false;
    if (kaspiPreview) {
      for (const g of kaspiFrequentGroups()) {
        if (g.type === importReturn.groupType && g.key === importReturn.groupKey) {
          g.categoryId = newCategoryId;
          for (const op of g.ops) op.categoryId = newCategoryId;
          assigned = true;
        }
      }
      openKaspiPreview();
    } else {
      openCategoriesSheet(type);
    }
    showToast(assigned ? 'Категория добавлена и выбрана для импорта' : 'Категория добавлена');
    return;
  }
  openCategoriesSheet(type);
  showToast('Категория добавлена');
}

/* ============================================================
   Демо-данные, резервные копии, сброс
   ============================================================ */

function generateDemoData() {
  let seed = 20261229;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const roundTo = (n, step) => Math.round(n / step) * step;
  const curYm = currentMonth();
  const today = todayStr();

  for (let back = 5; back >= 0; back--) {
    const ym = shiftMonth(curYm, -back);
    const y = Number(ym.slice(0, 4));
    const m = Number(ym.slice(5, 7));
    const dim = new Date(y, m, 0).getDate();
    const limit = ym === curYm ? Number(today.slice(8, 10)) : dim;
    const addTx = (type, categoryId, amount, day, note) => {
      const d = Math.max(1, Math.min(limit, Math.round(day)));
      const date = `${ym}-${pad2(d)}`;
      let createdAt = new Date(y, m - 1, d, 9 + Math.floor(rnd() * 10), Math.floor(rnd() * 60)).getTime();
      // Для сегодняшнего дня не создаём операции «из будущего», чтобы новые записи были выше демо
      if (date === today) createdAt = Date.now() - 60000 - Math.floor(rnd() * 600000);
      state.transactions.push({
        id: uid('t-'),
        type,
        amount: Math.max(1, Math.round(amount * 100) / 100),
        categoryId,
        date,
        note,
        createdAt,
        demo: true,
        accountId: state.accounts[0].id,
      });
    };

    if (limit >= 5) addTx(INCOME, 'inc-salary', 380000 + roundTo((rnd() - 0.5) * 20000, 1000), 5, 'Зарплата');
    if (limit >= 10) addTx(INCOME, 'inc-business', 45000 + roundTo(rnd() * 30000, 1000), 10, 'Выручка');
    if (limit >= 22) addTx(INCOME, 'inc-business', 40000 + roundTo(rnd() * 30000, 1000), 22, 'Выручка');
    if (limit >= 15 && rnd() < 0.7) addTx(INCOME, 'inc-freelance', 25000 + roundTo(rnd() * 25000, 500), 15, 'Оплата заказа');
    if (limit >= 18 && rnd() < 0.4) addTx(INCOME, 'inc-gift', 10000 + roundTo(rnd() * 15000, 1000), 18, 'Подарок');

    if (limit >= 3) addTx(EXPENSE, 'exp-home', 75000, 3, 'Аренда квартиры');
    if (limit >= 8) addTx(EXPENSE, 'exp-utilities', 12000 + roundTo(rnd() * 6000, 500), 8, 'Коммунальные услуги');
    if (limit >= 12) addTx(EXPENSE, 'exp-communication', 3500, 12, 'Мобильная связь');
    for (let i = 0; i < 5; i++) addTx(EXPENSE, 'exp-food', 4000 + roundTo(rnd() * 14000, 500), 1 + Math.floor(rnd() * limit), pick(['Супермаркет', 'Продукты на неделю', 'Рынок', 'Магазин у дома']));
    for (let i = 0; i < 3; i++) addTx(EXPENSE, 'exp-cafe', 2000 + roundTo(rnd() * 6000, 500), 1 + Math.floor(rnd() * limit), pick(['Обед', 'Кофе с коллегами', 'Кафе', 'Доставка еды']));
    for (let i = 0; i < 3; i++) addTx(EXPENSE, 'exp-transport', 1200 + roundTo(rnd() * 5000, 500), 1 + Math.floor(rnd() * limit), pick(['Такси', 'Бензин', 'Автобус', 'Парковка']));
    if (rnd() < 0.8) addTx(EXPENSE, 'exp-health', 3500 + roundTo(rnd() * 9000, 500), 1 + Math.floor(rnd() * limit), pick(['Аптека', 'Витамины', 'Приём врача']));
    if (rnd() < 0.85) addTx(EXPENSE, 'exp-entertainment', 3000 + roundTo(rnd() * 10000, 500), 1 + Math.floor(rnd() * limit), pick(['Кино', 'Боулинг', 'Концерт', 'Подписка']));
    if (rnd() < 0.55) addTx(EXPENSE, 'exp-clothes', 8000 + roundTo(rnd() * 18000, 1000), 1 + Math.floor(rnd() * limit), pick(['Кроссовки', 'Куртка', 'Футболки']));
    if (rnd() < 0.35) addTx(EXPENSE, 'exp-education', 9000 + roundTo(rnd() * 12000, 1000), 1 + Math.floor(rnd() * limit), pick(['Курс английского', 'Книги']));
  }

  const demoWorkers = [
    { name: 'Айбек Нурланов', role: 'Управляющий', phone: '+7 700 111 22 33', color: '#6366f1', dailyRate: 12000 },
    { name: 'Динара Смагулова', role: 'Продавец-кассир', phone: '+7 701 222 33 44', color: '#0ea5e9', dailyRate: 8000 },
    { name: 'Ерлан Касымов', role: 'Курьер', phone: '+7 705 333 44 55', color: '#10b981', dailyRate: 7000 },
    { name: 'Алия Серикова', role: 'Бухгалтер', phone: '', color: '#ec4899', dailyRate: 10000 },
  ].map((w) => ({ id: uid('w-'), ...w, createdAt: Date.now(), demo: true }));
  state.workers.push(...demoWorkers);

  const start = parseDateStr(`${shiftMonth(curYm, -1)}-01`);
  const end = parseDateStr(today);
  for (const d = new Date(start.getTime()); d <= end; d.setDate(d.getDate() + 1)) {
    const ds = dateToStr(d);
    const dow = d.getDay();
    const isToday = ds === today;
    demoWorkers.forEach((w, i) => {
      let status = null;
      if (isToday) {
        if (i === 0 || i === 1) status = 'present';
        else if (i === 2) status = 'dayoff';
      } else if (dow === 0 || dow === 6) {
        status = 'dayoff';
      } else {
        const r = rnd();
        if (i === 3 && dow === 5) status = 'dayoff';
        else if (i === 1 && r < 0.06) status = 'sick';
        else if (i === 2 && r < 0.05) status = 'absent';
        else if (i === 0 && r < 0.05) status = 'vacation';
        else status = 'present';
      }
      if (!status) return;
      let dayPart = null;
      if (status === 'present') {
        if (isToday) dayPart = i === 1 ? 'half' : 'full';
        else dayPart = rnd() < 0.12 ? 'half' : 'full';
      }
      state.attendance.push({
        id: uid('a-'),
        workerId: w.id,
        date: ds,
        status,
        dayPart,
        note: isToday && i === 0 ? 'Смена 09:00–18:00' : (isToday && i === 1 ? 'Полдня: смена до 14:00' : ''),
        updatedAt: Date.now(),
        demo: true,
      });
    });
  }
}

async function addDemoData() {
  if (state.transactions.some((t) => t.demo) || state.workers.some((w) => w.demo)) {
    showToast('Демо-данные уже добавлены');
    return;
  }
  const ok = await confirmDialog({
    title: 'Добавить демо-данные?',
    text: 'Появятся примеры операций за последние 6 месяцев и четверо сотрудников с отметками. Их можно удалить в любой момент — ваши данные не пострадают.',
    okText: 'Добавить',
    danger: false,
  });
  if (!ok) return;
  generateDemoData();
  if (!saveState()) return;
  resetFinancePeriod();
  staffDate = todayStr();
  renderAll();
  switchView('home');
  showToast('Демо-данные добавлены');
}

async function removeDemoData() {
  if (!state.transactions.some((t) => t.demo) && !state.workers.some((w) => w.demo)) {
    showToast('Демо-данных нет');
    return;
  }
  const ok = await confirmDialog({
    title: 'Удалить демо-данные?',
    text: 'Исчезнут только примеры: демо-операции, демо-сотрудники и их отметки. Ваши собственные данные останутся.',
    okText: 'Удалить',
    danger: true,
  });
  if (!ok) return;
  const demoIds = new Set(state.workers.filter((w) => w.demo).map((w) => w.id));
  state.transactions = state.transactions.filter((t) => !t.demo);
  state.workers = state.workers.filter((w) => !w.demo);
  state.attendance = state.attendance.filter((a) => !a.demo && !demoIds.has(a.workerId));
  if (!saveState()) return;
  renderAll();
  showToast('Демо-данные удалены');
}

async function resetAll() {
  const ok = await confirmDialog({
    title: 'Сбросить все данные?',
    text: 'Все операции, счета, сотрудники, отметки и расходы команды будут удалены навсегда. Настройки темы и валюты сохранятся. Рекомендуем сначала сделать резервную копию.',
    okText: 'Удалить всё',
    danger: true,
  });
  if (!ok) return;
  const keepSettings = { ...state.settings };
  state = { ...defaultState(), settings: keepSettings };
  if (!saveState()) return;
  resetFinancePeriod();
  staffDate = todayStr();
  renderAll();
  showToast('Все данные удалены');
}

function exportData() {
  const payload = {
    app: 'uchet',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: state,
  };
  try {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `uchet-backup-${todayStr()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    showToast('Резервная копия сохранена');
  } catch (err) {
    showToast('Не удалось создать файл резервной копии');
  }
}

/* ============================================================
   Экспорт в Excel (.xlsx) — минимальный генератор без библиотек
   ============================================================ */

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function xmlEsc(value) {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function dateRu(dateStr) {
  const d = parseDateStr(dateStr);
  return `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()}`;
}

function xlsxColName(index) {
  let n = index + 1;
  let s = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function xlsxCellXml(value, col, row, style) {
  const ref = xlsxColName(col) + row;
  const sAttr = style ? ` s="${style}"` : '';
  if (typeof value === 'number' && Number.isFinite(value)) {
    return `<c r="${ref}"${sAttr}><v>${value}</v></c>`;
  }
  if (value === null || value === undefined || value === '') return '';
  return `<c r="${ref}"${sAttr} t="inlineStr"><is><t xml:space="preserve">${xmlEsc(value)}</t></is></c>`;
}

function xlsxSheetXml(sheet) {
  const cols = sheet.columns;
  let xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  xml += '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">';
  xml += '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>';
  xml += '<sheetFormatPr defaultRowHeight="15"/>';
  xml += '<cols>' + cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.width || 16}" customWidth="1"/>`).join('') + '</cols>';
  xml += '<sheetData>';
  xml += `<row r="1" ht="24" customHeight="1">${cols.map((c, i) => xlsxCellXml(c.title, i, 1, 1)).join('')}</row>`;
  sheet.rows.forEach((row, ri) => {
    const r = ri + 2;
    const cells = row.map((cell, ci) => {
      if (cell && typeof cell === 'object' && !Array.isArray(cell)) return xlsxCellXml(cell.v, ci, r, cell.s || 0);
      return xlsxCellXml(cell, ci, r, 0);
    }).join('');
    xml += `<row r="${r}">${cells}</row>`;
  });
  xml += '</sheetData>';
  if (sheet.rows.length > 0) {
    const lastCol = xlsxColName(cols.length - 1);
    const lastRow = sheet.rows.length + 1;
    xml += `<autoFilter ref="A1:${lastCol}${lastRow}"/>`;
  }
  xml += '</worksheet>';
  return xml;
}

function xlsxStylesXml() {
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
    + '<fonts count="3">'
    + '<font><sz val="11"/><color rgb="FF1F2430"/><name val="Calibri"/><family val="2"/></font>'
    + '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>'
    + '<font><b/><sz val="11"/><color rgb="FF1F2430"/><name val="Calibri"/><family val="2"/></font>'
    + '</fonts>'
    + '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF5B5BD6"/><bgColor indexed="64"/></patternFill></fill></fills>'
    + '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
    + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
    + '<cellXfs count="6">'
    + '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
    + '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>'
    + '<xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'
    + '<xf numFmtId="4" fontId="2" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>'
    + '<xf numFmtId="1" fontId="2" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>'
    + '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>'
    + '</cellXfs>'
    + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>'
    + '</styleSheet>';
}

/** ZIP-архив без сжатия (method 0) — валидный контейнер для .xlsx. */
function buildZip(files) {
  const enc = new TextEncoder();
  const chunks = [];
  const central = [];
  let offset = 0;
  const now = new Date();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const dosDate = ((Math.max(1980, now.getFullYear()) - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  for (const f of files) {
    const nameBytes = enc.encode(f.name);
    const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
    const crc = crc32(data);
    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    local.set(nameBytes, 30);
    chunks.push(local, data);
    const cd = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cd.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    cd.set(nameBytes, 46);
    central.push(cd);
    offset += local.length + data.length;
  }
  const centralSize = central.reduce((s, c) => s + c.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);
  return new Blob([...chunks, ...central, eocd], { type: XLSX_MIME });
}

/** Собирает книгу .xlsx из набора листов. */
function buildXlsxBlob(sheets) {
  const sheetOverrides = sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('');
  const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
    + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
    + '<Default Extension="xml" ContentType="application/xml"/>'
    + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
    + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
    + sheetOverrides + '</Types>';
  const rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
    + '</Relationships>';
  const workbook = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'
    + sheets.map((s, i) => `<sheet name="${xmlEsc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')
    + '</sheets></workbook>';
  const wbRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')
    + `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`
    + '</Relationships>';

  const files = [
    { name: '[Content_Types].xml', data: contentTypes },
    { name: '_rels/.rels', data: rootRels },
    { name: 'xl/workbook.xml', data: workbook },
    { name: 'xl/_rels/workbook.xml.rels', data: wbRels },
    { name: 'xl/styles.xml', data: xlsxStylesXml() },
    ...sheets.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: xlsxSheetXml(s) })),
  ];
  return buildZip(files);
}

/** Отдельный отчёт: только доходы и расходы. */
function buildFinanceSheets(transactions = state.transactions) {
  const curSym = symbol();
  const txSorted = transactions.slice().sort((a, b) => String(a.date).localeCompare(String(b.date))
    || txTime(a).localeCompare(txTime(b))
    || (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0));
  const incomeTotal = Math.round(sumTx(transactions, INCOME) * 100) / 100;
  const expenseTotal = Math.round(sumTx(transactions, EXPENSE) * 100) / 100;
  const txRows = txSorted.map((t) => {
    const c = catForTx(t);
    return [dateRu(t.date), t.type === INCOME ? 'Доход' : 'Расход', c.name, { v: Math.round(amt(t) * 100) / 100, s: 2 }, t.note || ''];
  });
  txRows.push(['', '', { v: 'Итого доходы', s: 5 }, { v: incomeTotal, s: 3 }, '']);
  txRows.push(['', '', { v: 'Итого расходы', s: 5 }, { v: expenseTotal, s: 3 }, '']);
  txRows.push(['', '', { v: 'Баланс', s: 5 }, { v: Math.round((incomeTotal - expenseTotal) * 100) / 100, s: 3 }, '']);
  return [{
    name: 'Доходы и расходы',
    columns: [
      { title: 'Дата', width: 12 }, { title: 'Тип', width: 10 }, { title: 'Категория', width: 24 },
      { title: `Сумма, ${curSym}`, width: 14 }, { title: 'Комментарий', width: 34 },
    ],
    rows: txRows,
  }];
}

/** Отдельный отчёт: сотрудники, явка и зарплата (без операций). */
function buildStaffSheets() {
  const curSym = symbol();
  const workerMap = new Map(state.workers.map((w) => [w.id, w]));

  // Сотрудники (за всё время)
  const workerRows = [];
  const allTotals = { shifts: 0, full: 0, half: 0, earned: 0 };
  for (const w of state.workers) {
    const tot = workerTotals(w.id);
    allTotals.shifts += tot.shifts;
    allTotals.full += tot.full;
    allTotals.half += tot.half;
    allTotals.earned = Math.round((allTotals.earned + tot.earned) * 100) / 100;
    workerRows.push([w.name, w.role || '', w.phone || '', { v: workerRate(w), s: 2 }, tot.shifts, tot.full, tot.half, { v: tot.earned, s: 2 }]);
  }
  workerRows.push([{ v: 'ИТОГО', s: 5 }, '', '', '', { v: allTotals.shifts, s: 4 }, { v: allTotals.full, s: 4 }, { v: allTotals.half, s: 4 }, { v: allTotals.earned, s: 3 }]);

  // Явка
  const attSorted = state.attendance.filter((a) => workerMap.has(a.workerId)).slice().sort((a, b) => {
    const byDate = String(a.date).localeCompare(String(b.date));
    if (byDate !== 0) return byDate;
    return workerMap.get(a.workerId).name.localeCompare(workerMap.get(b.workerId).name, 'ru');
  });
  const attRows = attSorted.map((a) => {
    const w = workerMap.get(a.workerId);
    const st = STATUS_MAP[a.status] || STATUS_MAP.present;
    const part = a.status === 'present' ? (a.dayPart === 'half' ? 'Полдня' : 'Полный день') : '—';
    return [dateRu(a.date), w.name, st.label, part, { v: workerRate(w), s: 2 }, { v: Math.round(attEarn(a, w) * 100) / 100, s: 2 }, a.note || ''];
  });

  // Зарплата по месяцам
  const monthMap = new Map();
  for (const a of state.attendance) {
    if (a.status !== 'present') continue;
    const w = workerMap.get(a.workerId);
    if (!w) continue;
    const ym = a.date.slice(0, 7);
    if (!monthMap.has(ym)) monthMap.set(ym, new Map());
    const byWorker = monthMap.get(ym);
    if (!byWorker.has(w.id)) byWorker.set(w.id, { full: 0, half: 0, earned: 0 });
    const r = byWorker.get(w.id);
    if (a.dayPart === 'half') r.half += 1;
    else r.full += 1;
    r.earned = Math.round((r.earned + attEarn(a, w)) * 100) / 100;
  }
  const monthRows = [];
  const grand = { full: 0, half: 0, earned: 0 };
  for (const ym of [...monthMap.keys()].sort()) {
    const byWorker = monthMap.get(ym);
    for (const w of state.workers) {
      const r = byWorker.get(w.id);
      if (!r || (r.full === 0 && r.half === 0)) continue;
      monthRows.push([monthLabel(ym), w.name, { v: workerRate(w), s: 2 }, r.full, r.half, { v: r.earned, s: 2 }]);
      grand.full += r.full;
      grand.half += r.half;
      grand.earned = Math.round((grand.earned + r.earned) * 100) / 100;
    }
  }
  monthRows.push([{ v: 'ИТОГО', s: 5 }, '', '', { v: grand.full, s: 4 }, { v: grand.half, s: 4 }, { v: grand.earned, s: 3 }]);

  return [
    {
      name: 'Сотрудники',
      columns: [
        { title: 'Сотрудник', width: 26 }, { title: 'Должность', width: 20 }, { title: 'Телефон', width: 18 },
        { title: `Ставка за день, ${curSym}`, width: 16 }, { title: 'Смен всего', width: 11 },
        { title: 'Полных дней', width: 12 }, { title: 'Полдней', width: 9 }, { title: `Заработано всего, ${curSym}`, width: 18 },
      ],
      rows: workerRows,
    },
    {
      name: 'Явка',
      columns: [
        { title: 'Дата', width: 12 }, { title: 'Сотрудник', width: 24 }, { title: 'Статус', width: 14 },
        { title: 'Часть дня', width: 13 }, { title: `Ставка за день, ${curSym}`, width: 15 },
        { title: `Начислено, ${curSym}`, width: 15 }, { title: 'Комментарий', width: 30 },
      ],
      rows: attRows,
    },
    {
      name: 'Зарплата по месяцам',
      columns: [
        { title: 'Месяц', width: 16 }, { title: 'Сотрудник', width: 26 },
        { title: `Ставка за день, ${curSym}`, width: 15 }, { title: 'Полных дней', width: 12 },
        { title: 'Полдней', width: 10 }, { title: `Начислено, ${curSym}`, width: 16 },
      ],
      rows: monthRows,
    },
    StaffCosts.excelSheet(),
  ];
}

function downloadXlsx(blob, filename, okMessage) {
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    showToast(okMessage);
  } catch (err) {
    showToast('Не удалось создать файл Excel');
  }
}

/** Excel только с финансами: один лист «Доходы и расходы». */
function exportFinanceExcel(filtered = false) {
  try {
    const range = getFinanceRange();
    const list = filtered
      ? visibleTransactions(txInRange(state.transactions, range.start, range.end))
      : state.transactions;
    if (!list.length) { showToast('Нет операций для выгрузки'); return; }
    downloadXlsx(buildXlsxBlob(buildFinanceSheets(list)), `uchet-finansy-${todayStr()}.xlsx`, 'Excel: доходы и расходы сохранены');
  } catch (err) {
    showToast('Не удалось создать файл Excel');
  }
}

/** Отчёт по сотрудникам, явке, зарплате и расходам команды. */
function exportStaffExcel() {
  try {
    downloadXlsx(buildXlsxBlob(buildStaffSheets()), `uchet-kadry-${todayStr()}.xlsx`, 'Кадровый отчёт сохранён');
  } catch (err) {
    showToast('Не удалось создать файл Excel');
  }
}

async function handleImportFile(file) {
  if (!file) return;
  let text;
  try { text = await file.text(); } catch (err) { showToast('Не удалось прочитать файл'); return; }
  let parsed;
  try { parsed = JSON.parse(text); } catch (err) { showToast('Файл повреждён или не является резервной копией'); return; }
  const data = parsed && parsed.app === 'uchet' && parsed.data ? parsed.data : (parsed && Array.isArray(parsed.transactions) ? parsed : null);
  if (!data || !Array.isArray(data.transactions)) { showToast('Не удалось распознать резервную копию'); return; }
  const ok = await confirmDialog({
    title: 'Импорт данных',
    text: 'Текущие данные будут заменены данными из файла. Продолжить?',
    okText: 'Импортировать',
    danger: false,
  });
  if (!ok) return;
  try {
    state = normalizeState(data);
  } catch (err) {
    showToast('Ошибка в данных резервной копии');
    return;
  }
  if (!saveState()) return;
  applyTheme();
  applyNewYearMode();
  resetFinancePeriod();
  staffDate = todayStr();
  renderAll();
  showToast('Данные восстановлены из копии');
}

const STATEMENT_LABELS = { kaspi: 'Kaspi Gold', freedom: 'Freedom', deposit: 'Kaspi Депозит', red: 'Kaspi Red' };

function statementRate() {
  return symbol() === '₸' ? 1 : parseExchangeRate(kaspiPreview.rate);
}

function statementAccount(kind, suffix = '') {
  const label = STATEMENT_LABELS[kind];
  const name = suffix ? `${label} •${suffix}` : label;
  const match = state.accounts.find(a => a.name.toLowerCase() === name.toLowerCase())
    || state.accounts.find(a => a.name.toLowerCase() === label.toLowerCase());
  return { id: match ? match.id : uid('acc-'), name };
}

function statementOptions(choice, selected = choice.id) {
  const all = state.accounts.slice();
  if (!accountById(choice.id)) all.push({ ...choice, name: '＋ Создать · ' + choice.name });
  return all.map(a => `<option value="${esc(a.id)}" ${selected === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('');
}

// Привязка к строкам выписки хранится и после объединения двух операций в один перевод.
function statementRows(parsed) {
  const { bank, last4 } = parsed;
  const used = new Map();
  for (const t of state.transactions) if (t.bankKey) used.set(t.bankKey, t.accountId);
  for (const tr of state.transfers) {
    for (const k of tr.bankKeys || []) used.set(k, k.includes('|income|') ? tr.toAccountId : tr.fromAccountId);
  }
  const occurrences = new Map();
  return parsed.ops.map((op, index) => {
    const text = op.description.replace(/\s+/g, ' ').trim().toLowerCase();
    const base = `${op.date}|${op.type}|${op.amount.toFixed(2)}|${text}`;
    const n = (occurrences.get(base) || 0) + 1;
    occurrences.set(base, n);
    const key = `${bank}:${last4 ? last4 + '|' : ''}${base}#${n}`;
    const prior = used.get(key) || (bank === 'kaspi' && used.get(`kaspi:${base}#${n}`));
    const known = merchantKnownCategory(op.type, merchantKeyFromText(op.description));
    const own = op.internal && bank === 'kaspi'
      ? (/kaspi депозит/i.test(text) ? 'deposit' : /kaspi red/i.test(text) ? 'red' : '') : '';
    return { ...op, unsupported: !!op.currency && op.currency !== 'KZT', index, key, prior, already: !!prior, own, categoryId: known || op.categoryId };
  });
}

function bankPair(op, t, preview) {
  if (t.type === op.type || t.date !== op.date || !t.bankKey) return '';
  const otherBank = preview.bank === 'kaspi' ? 'freedom' : 'kaspi';
  if (!t.bankKey.startsWith(otherBank + ':')) return '';
  const kaspi = preview.bank === 'kaspi' ? op.description : t.note;
  const freedom = preview.bank === 'freedom' ? op.description : t.note;
  const kaspiType = preview.bank === 'kaspi' ? op.type : t.type;
  if (kaspiType === EXPENSE) {
    if (!/^Перевод На карту .*Freedom/i.test(kaspi) || !/^Пополнение Перевод с карты на карту/i.test(freedom)) return '';
    const dest = kaspi.match(/\*+(\d{4})(?!\d)/)?.[1];
    const card = preview.bank === 'freedom' ? preview.last4 : t.bankKey.match(/^freedom:(\d{4})\|/)?.[1];
    if (dest && card) return dest === card ? 'card' : '';
  } else if (!/^Пополнение С карты другого банка/i.test(kaspi) || !/^Перевод Перевод с карты на карту/i.test(freedom)) {
    return '';
  }
  return 'review';
}

// Только точные суммы и даты. Каждая ранее внесённая строка участвует максимум в одной паре.
function planStatement() {
  const p = kaspiPreview;
  const rate = statementRate();
  const reserved = new Set();
  for (const op of p.ops) {
    op.match = null;
    op.route = null;
    if (op.already || op.pending || op.unsupported || !(rate > 0)) continue;
    const amount = round2(op.amount * rate);
    const ownId = p.targets[op.own]?.selected;
    if (op.internal && p.skipInternal && !ownId) continue;
    if (op.internal && p.skipInternal) op.route = ownId;
    const outgoing = op.type === EXPENSE;
    const candidate = /^(Перевод|Пополнение С карты другого банка|Пополнение Перевод с карты на карту|Поступление со своего счета)/i.test(op.description);
    if (!candidate) continue;
    const prior = state.transfers.filter(tr =>
      tr.date === op.date && tr.amount === amount && !reserved.has(tr.id)
      && (outgoing ? tr.fromAccountId : tr.toAccountId) === p.accountId
      && (!op.route || (outgoing ? tr.toAccountId : tr.fromAccountId) === op.route)
      && !(tr.bankKeys || []).some(k => k.includes('|' + op.type + '|')));
    if (prior.length) {
      const tr = prior[0];
      op.match = { id: tr.id, kind: 'manual', accountId: outgoing ? tr.toAccountId : tr.fromAccountId };
    } else if (!op.internal) {
      const pairs = state.transactions.filter(t => t.amount === amount && !reserved.has(t.id)
        && (t.origCurrency === '₸' ? t.origAmount : t.amount) === op.amount && bankPair(op, t, p));
      if (pairs.length) {
        const t = pairs[0];
        const kind = pairs.length === 1 ? bankPair(op, t, p) : 'review';
        op.match = { id: t.id, accountId: t.accountId, kind };
      }
    }
    if (op.match) {
      reserved.add(op.match.id);
      if (op.decisionFor !== op.match.id) {
        op.decisionFor = op.match.id;
        op.decision = op.match.kind === 'card' ? 'join' : '';
      }
    }
  }
}

function statementAction(op) {
  if (op.already || op.pending || op.unsupported) return 'skip';
  if (op.match && !op.decision) return 'ask';
  if (op.match && op.decision === 'join') return op.match.kind === 'manual' ? 'link' : 'pair';
  if (op.route) return 'own';
  if (op.internal && kaspiPreview.skipInternal) return 'skip';
  return 'transaction';
}

function kaspiSelectedOps() {
  return kaspiPreview ? kaspiPreview.ops.filter(op => statementAction(op) === 'transaction') : [];
}

function statementError() {
  const p = kaspiPreview;
  if (!(statementRate() > 0)) return 'Укажите курс тенге';
  if (p.ops.some(op => statementAction(op) === 'ask')) return 'Проверьте совпадения переводов';
  if (p.ops.some(op => (statementAction(op) === 'pair' && op.match.accountId === p.accountId)
      || (statementAction(op) === 'own' && op.route === p.accountId))) return 'Выберите разные счета для перевода';
  return '';
}

function renderTransferReview() {
  const p = kaspiPreview;
  const host = sheetEl.querySelector('#transfer-review');
  const matches = p.ops.filter(o => o.match);
  host.hidden = !matches.length;
  if (!matches.length) return;
  host.innerHTML = `<div class="review-title">Совпадения переводов · ${matches.length}</div>
    <p>При объединении обе записи станут одним переводом без дохода и расхода. Если карта не указана, проверьте отправителя и получателя.</p>
    ${matches.map(op => {
      const account = accountTitle(op.match.accountId);
      const hint = op.match.kind === 'card' ? 'Совпала карта' : op.match.kind === 'manual' ? 'Уже есть перевод' : 'Карта не указана';
      const label = op.type === EXPENSE ? 'На ' + account : 'Из ' + account;
      return `<label class="review-pair"><span><b>${esc(dateRu(op.date))} · ${esc(fmtNum(op.amount))} ₸</b>
        <small>${esc(label)} · ${hint}</small></span>
        <select class="input" id="statement-pair-${op.index}" data-pair="${op.index}">
          <option value="">Выбрать</option>
          <option value="join" ${op.decision === 'join' ? 'selected' : ''}>${op.match.kind === 'manual' ? 'Связать' : 'Объединить'}</option>
          <option value="keep" ${op.decision === 'keep' ? 'selected' : ''}>Отдельно</option>
        </select></label>`;
    }).join('')}`;
}




function kaspiCounts(ops) {
  let inc = 0;
  let exp = 0;
  for (const op of ops) {
    if (op.type === INCOME) inc++;
    else exp++;
  }
  return { inc, exp };
}

/** Частые операции выписки (2+ раза) — для них удобно выбрать категорию сразу. */
function kaspiFrequentGroups() {
  if (!kaspiPreview) return [];
  const groups = new Map();
  for (const op of kaspiSelectedOps()) {
    const key = merchantKeyFromText(op.description);
    if (!key) continue;
    const groupKey = `${op.type}|${key}`;
    if (!groups.has(groupKey)) {
      groups.set(groupKey, { key, type: op.type, label: String(op.description || ''), ops: [] });
    }
    groups.get(groupKey).ops.push(op);
  }
  return [...groups.values()]
    .filter((g) => g.ops.length >= 2)
    .sort((a, b) => b.ops.length - a.ops.length || a.label.localeCompare(b.label));
}

function renderKaspiGroups() {
  if (!kaspiPreview) return;
  const host = sheetEl.querySelector('#kaspi-groups');
  const block = sheetEl.querySelector('#kaspi-groups-block');
  if (!host || !block) return;
  const groups = kaspiFrequentGroups();
  kaspiPreview.groups = groups;
  block.hidden = groups.length === 0;
  const sig = groups.map((g) => `${g.type}|${g.key}|${g.ops.length}`).join('\n');
  if (host.dataset.sig === sig) return;
  host.dataset.sig = sig;
  host.innerHTML = groups.map((g, idx) => {
    const cats = state.categories.filter((c) => c.type === g.type);
    let catId = g.ops[0] ? g.ops[0].categoryId : '';
    if (!cats.some((c) => c.id === catId)) catId = cats[0] ? cats[0].id : '';
    g.categoryId = catId;
    return `<div class="kaspi-group">
      <div class="kaspi-group-info">
        <span class="kaspi-group-name">${esc(g.label)}</span>
        <span class="kaspi-group-count">${g.ops.length} ${plural(g.ops.length, 'операция', 'операции', 'операций')}</span>
      </div>
      <select id="kaspi-group-cat-${idx}" class="input select-input kaspi-group-cat" data-kaspi-group="${idx}" aria-label="Категория для «${esc(g.label)}»">
        ${cats.map((c) => `<option value="${esc(c.id)}" ${c.id === catId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
        <option value="__new__">＋ Новая категория…</option>
      </select>
    </div>`;
  }).join('');
}

function statementMeta(op) {
  if (op.already) return 'Уже учтено';
  if (op.pending) return 'В обработке · пропущено';
  if (op.unsupported) return 'Другая валюта · пропущено';
  const action = statementAction(op);
  if (action === 'skip') return 'Внутренний перевод · пропущено';
  if (action === 'pair' || action === 'link' || action === 'own') return 'Перевод между счетами';
  if (action === 'ask') return 'Нужно проверить перевод';
  return catById(op.categoryId)?.name || 'Без категории';
}

function refreshKaspiOpMeta() {
  if (!kaspiPreview) return;
  for (const el of sheetEl.querySelectorAll('[data-op-meta]')) {
    el.textContent = statementMeta(kaspiPreview.ops[Number(el.dataset.opMeta)]);
  }
}

function updateKaspiPreview(replan = true) {
  const p = kaspiPreview;
  if (!p) return;
  if (replan) {
    planStatement();
    renderTransferReview();
  }
  const regular = kaspiSelectedOps();
  const counts = kaspiCounts(regular);
  const internal = p.ops.filter(o => ['pair','own','link'].includes(statementAction(o))).length;
  const already = p.ops.filter(o => o.already).length;
  const omitted = p.ops.filter(o => !o.already && statementAction(o) === 'skip').length;
  const pending = p.ops.filter(o => o.pending || o.unsupported);
  const summary = sheetEl.querySelector('#kaspi-summary');
  summary.textContent = `Доходы · ${counts.inc}   Расходы · ${counts.exp}   Переводы · ${internal}`
    + (already ? `. Уже учтено · ${already}` : '')
    + (omitted ? `. Пропущено · ${omitted}` : '');
  const alert = sheetEl.querySelector('#statement-alert');
  const error = statementError();
  alert.textContent = [error, ...pending.map(o =>
    `${dateRu(o.date)} · ${fmtNum(o.amount)} ${o.currency} — ${o.pending ? 'в обработке' : 'валюта отличается от KZT'}, не импортируется.`
  )].filter(Boolean).join(' ');
  alert.hidden = !alert.textContent;
  const btn = sheetEl.querySelector('#kaspi-import-go');
  const total = regular.length + internal;
  btn.textContent = total || error ? `Импортировать · ${total}` : 'Нет новых операций';
  btn.disabled = !total || !!error;
  refreshKaspiOpMeta();
  renderKaspiGroups();
}

function statementTotals(ops) {
  // Сверка с выпиской до исключения пар и уже загруженных строк.
  const posted = ops.filter(op => !op.pending && !op.unsupported);
  const total = type => posted.reduce((sum, op) =>
    op.type === type ? sum + Math.round(op.amount * 100) : sum, 0);
  const income = total(INCOME);
  const expense = total(EXPENSE);
  const refund = posted.filter(op => op.operation === 'Покупка' && op.type === INCOME)
    .reduce((sum, op) => sum + Math.round(op.amount * 100), 0);
  return `<div class="statement-totals">
      <div>Зачислено<b>+${esc(fmtNum(income / 100))} ₸</b></div>
      <div>Списано<b>−${esc(fmtNum(expense / 100))} ₸</b></div>
    </div>
    <p class="card-sub">По всей выписке с учётом переводов. Изменение за период ${income > expense ? '+' : income < expense ? '−' : ''}${esc(fmtNum((income - expense) / 100))} ₸.</p>
    ${refund ? `<p class="card-sub">Зачисления включают положительные операции «Покупка» на ${esc(fmtNum(refund / 100))} ₸.</p>` : ''}`;
}



function openKaspiPreview() {
  if (!kaspiPreview) return;
  const p = kaspiPreview;
  const title = STATEMENT_LABELS[p.bank];
  const baseCur = symbol();
  const rows = p.ops.map(op => {
    const sign = op.type === INCOME ? '+' : '−';
    const cur = op.currency && op.currency !== 'KZT' ? op.currency : '₸';
    return `<div class="kaspi-op${op.already || op.pending || op.unsupported ? ' already' : ''}" data-op-index="${op.index}">
      <span class="kaspi-op-date">${esc(dateRu(op.date))}${op.time ? `<span class="kaspi-op-time">${esc(op.time)}</span>` : ''}</span>
      <span class="kaspi-op-main">
        <span class="kaspi-op-desc" title="${esc(op.description)}">${esc(op.description)}</span>
        <span class="kaspi-op-meta" data-op-meta="${op.index}"></span>
      </span>
      <span class="kaspi-op-amt ${op.type === INCOME ? 'income' : 'expense'}">${sign}${esc(fmtNum(op.amount))} ${esc(cur)}</span>
    </div>`;
  }).join('');
  const owned = p.ops.filter(op => op.internal && !op.already);
  openSheet(`
    <div class="sheet-grip"></div>
    <div class="sheet-head">
      <h3>Выписка ${title}</h3>
      <button class="icon-btn" type="button" data-action="close-sheet" aria-label="Закрыть">${icon('x')}</button>
    </div>
    <div class="card-sub statement-file">${esc(p.fileName)} · ${p.ops.length} ${plural(p.ops.length, 'строка', 'строки', 'строк')}</div>
    ${statementTotals(p.ops)}
    <label class="field-label" for="kaspi-account">Счёт для выписки</label>
    <select class="input select-input" id="kaspi-account">
      ${statementOptions(p.choice, p.accountId)}
    </select>
    ${baseCur !== '₸' ? `<div class="kaspi-rate-row">
      <span>Курс 1 ₸ =</span>
      <input id="kaspi-rate" class="input" type="text" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(p.rate || '')}" aria-label="Курс тенге к основной валюте">
      <span>${esc(baseCur)}</span>
    </div>` : ''}
    ${owned.length ? `<div class="own-transfers">
      <label class="kaspi-skip"><input type="checkbox" id="kaspi-skip-internal" ${p.skipInternal ? 'checked' : ''}>
      <span>Исключить свои переводы из доходов и расходов · ${owned.length}</span></label>
      <div id="own-targets" ${p.skipInternal ? '' : 'hidden'}>
        ${Object.entries(p.targets).map(([kind, choice]) => `<label class="review-pair"><span>${STATEMENT_LABELS[kind]} · ${owned.filter(o => o.own === kind).length}</span>
          <select class="input" id="statement-own-${kind}" data-own="${kind}"><option value="">Пропустить</option>${statementOptions(choice, choice.selected)}</select></label>`).join('')}
        <p>Для выбранных счетов появятся переводы. Новые счета создаются с нулевым начальным остатком. Если счёт не указан, его строки пропускаются.</p>
      </div>
    </div>` : ''}
    <div id="transfer-review" hidden></div>
    <div class="kaspi-summary" id="kaspi-summary" aria-live="polite"></div>
    <div class="statement-alert" id="statement-alert" role="status" hidden></div>
    <div class="kaspi-groups-block" id="kaspi-groups-block" hidden>
      <div class="field-label">Частые операции — выберите категорию</div>
      <div class="kaspi-groups" id="kaspi-groups"></div>
    </div>
    <div class="kaspi-ops" id="kaspi-ops">${rows}</div>
    <div class="sheet-actions statement-actions">
      <button class="btn ghost" type="button" data-action="close-sheet">Отмена</button>
      <button class="btn primary grow" type="button" id="kaspi-import-go" data-action="kaspi-import-go">Импортировать</button>
    </div>
  `);
  updateKaspiPreview();
}

async function handleKaspiFile(file) {
  if (!file) return;
  showToast('Читаю выписку…');
  let parsed;
  try {
    parsed = await window.KaspiImport.parsePdf(file);
  } catch (err) {
    showToast(err?.message || 'Не удалось прочитать PDF');
    return;
  }
  const { bank, last4 } = parsed;
  const ops = statementRows(parsed);
  const choice = statementAccount(bank, last4);
  const previous = ops.find(op => op.prior)?.prior;
  const targets = {};
  for (const op of ops) {
    if (!op.own || op.already || targets[op.own]) continue;
    const target = statementAccount(op.own);
    targets[op.own] = { ...target, selected: target.id };
  }
  kaspiPreview = { bank, last4, ops, choice, targets, accountId: previous || choice.id,
    fileName: file.name || 'Выписка', skipInternal: true, rate: symbol() === '₸' ? '1' : '' };
  hideToast();
  openKaspiPreview();
}

function importKaspiOps() {
  const p = kaspiPreview;
  if (!p || statementError()) return;
  const selected = p.ops.filter(op => statementAction(op) !== 'skip');
  if (!selected.length) return;
  const rate = statementRate();
  if (selected.some(op => round2(op.amount * rate) <= 0)) {
    showToast('После пересчёта есть нулевые суммы. Проверьте курс.');
    return;
  }
  const started = Date.now();
  const accountId = p.accountId;
  const create = (a, color) => {
    if (!accountById(a.id)) state.accounts.push({ id: a.id, name: a.name, color, initialBalance: 0, createdAt: started });
  };
  if (accountId === p.choice.id) create(p.choice, p.bank === 'kaspi' ? '#ef4444' : '#16a36d');
  const merged = new Set();
  let transfers = 0;
  selected.forEach((op, idx) => {
    const action = statementAction(op);
    const amount = round2(op.amount * rate);
    const createdAt = started + selected.length - idx;
    if (action === 'link') {
      const tr = state.transfers.find(t => t.id === op.match.id);
      tr.bankKeys = [...(tr.bankKeys || []), op.key];
      transfers++;
      return;
    }
    if (action === 'pair' || action === 'own') {
      const other = action === 'pair' ? op.match.accountId : op.route;
      const bankKeys = [op.key];
      if (action === 'pair') {
        const original = state.transactions.find(t => t.id === op.match.id);
        bankKeys.push(original.bankKey);
        merged.add(original.id);
      } else if (other === p.targets[op.own].id) {
        create(p.targets[op.own], op.own === 'red' ? '#ec4899' : '#6366f1');
      }
      const outgoing = op.type === EXPENSE;
      state.transfers.push({ id: uid('tr-'), date: op.date, amount, bankKeys, createdAt,
        fromAccountId: outgoing ? accountId : other,
        toAccountId: outgoing ? other : accountId,
        note: action === 'pair' ? 'Kaspi Gold ↔ Freedom' : op.description.slice(0, 200) });
      transfers++;
      return;
    }
    const categoryId = catById(op.categoryId) ? op.categoryId : (op.type === INCOME ? 'inc-other' : 'exp-other');
    state.transactions.push({
      id: uid('t-'), type: op.type, amount, categoryId, date: op.date,
      ...(op.time ? { time: op.time } : {}),
      note: op.description.slice(0, 200), createdAt, accountId, bankKey: op.key,
      ...(symbol() !== '₸' ? { origAmount: op.amount, origCurrency: '₸', rate } : {}),
    });
  });
  state.transactions = state.transactions.filter(t => !merged.has(t.id));
  if (!saveState()) return;
  kaspiPreview = null;
  closeSheet();
  renderAll();
  showToast(`Добавлено операций · ${selected.length - transfers}. Учтено переводов · ${transfers}`);
}



function setSeenVersion() {
  try { localStorage.setItem(SEEN_VERSION_KEY, APP_VERSION); } catch (err) { /* ignore */ }
}

function openWhatsNew() {
  setSeenVersion();
  openSheet(`
    <div class="sheet-grip"></div>
    <div class="sheet-head">
      <h3>Что нового</h3>
      <button class="icon-btn" type="button" data-action="close-sheet" aria-label="Закрыть">${icon('x')}</button>
    </div>
    <div class="update-hero">
      <span class="update-ic">${icon('table')}</span>
      <div>
        <div class="update-version">Версия ${esc(APP_VERSION)}</div>
        <div class="card-sub">Обновления приложения «Учёт»</div>
      </div>
    </div>
    <div class="update-list">
      ${WHATS_NEW.map((item) => `<div class="update-item">
        <div class="update-item-title">${esc(item.title)}</div>
        <div class="update-item-text">${esc(item.text)}</div>
      </div>`).join('')}
    </div>
    <div class="sheet-actions">
      <button class="btn primary grow" type="button" data-action="close-sheet">Понятно</button>
    </div>
  `);
}

async function installApp() {
  if (!deferredPrompt) { showToast('Установка недоступна в этом браузере'); return; }
  const promptEvent = deferredPrompt;
  deferredPrompt = null;
  try {
    promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice && choice.outcome === 'accepted') showToast('Приложение устанавливается…');
  } catch (err) { /* ignore */ }
  renderSettings();
}

/* ============================================================
   Обработчики событий
   ============================================================ */

document.addEventListener('click', (e) => {
  const target = e.target instanceof Element ? e.target : null;
  if (!target) return;
  const donutPick = target.closest('[data-donut-pick]');
  if (donutPick && !donutPick.disabled) {
    handleDonutPick(donutPick.dataset.donut, donutPick.dataset.catId);
    return;
  }
  // Клик по пустому месту (фон, заголовок, центр диаграммы) сбрасывает выбранную категорию.
  // Пока открыта шторка операций, выбор сохраняется.
  if ((homeDonutSel || financeDonutSel) && !sheetEl.classList.contains('open')) {
    if (homeDonutSel) { homeDonutSel = null; applyDonutSelection('home'); }
    if (financeDonutSel) { financeDonutSel = null; applyDonutSelection('finance'); }
  }
  const el = target.closest('[data-action]');
  if (!el || el.disabled) return;
  const action = el.dataset.action;

  switch (action) {
    case 'balance-visibility':
      maskBalance = !maskBalance;
      renderHome();
      document.querySelector('.balance-visibility').focus({preventScroll:true});
      break;
    case 'month-filter':
      resetFinancePeriod();
      financeFilterType = el.dataset.type;
      renderFinance();
      switchView('finance');
      break;
    case 'week-prev':
    case 'week-today':
    case 'week-next':
      weekOffset = action === 'week-today' ? 0 : Math.min(0,weekOffset + (action === 'week-prev' ? -1 : 1));
      document.getElementById('week-card').innerHTML = renderWeek();
      break;
    case 'show-day':
      openDay(el.dataset.date);
      break;
    case 'repeat-tx':
      repeatOperation(el.dataset.id);
      break;
    case 'configure-shortcuts':
      configureShortcuts();
      break;
    case 'pin-toggle':
    case 'pin-defaults': {
      if (!editingShortcuts) break;
      const key = el.dataset.id;
      if (action === 'pin-defaults') editingShortcuts = DEFAULT_SHORTCUTS.slice();
      else if (editingShortcuts.includes(key)) editingShortcuts = editingShortcuts.filter(id => id !== key);
      else if (editingShortcuts.length < 5) editingShortcuts.push(key);
      else { showToast('Уберите одну категорию, чтобы добавить другую'); break; }
      const grid = document.getElementById('pin-choices');
      grid.innerHTML = shortcutChoices();
      sheetEl.querySelector('[data-action="pin-save"]').disabled = !editingShortcuts.length;
      if (key) [...grid.children].find(btn=>btn.dataset.id===key)?.focus({preventScroll:true});
      break;
    }
    case 'pin-save':
      if (!editingShortcuts?.length) break;
      state.settings.shortcuts = editingShortcuts.slice();
      if (!saveState()) return;
      closeSheet();
      renderHome();
      break;
    case 'statement-picker':
      openStatementPicker();
      break;
    case 'choose-statement':
      kaspiInput.click();
      break;
    case 'staff-panel':
      staffPanel = el.dataset.panel;
      renderStaff();
      break;
    case 'new-cost':
      StaffCosts.open(null,el.dataset.kind);
      break;
    case 'edit-cost':
      StaffCosts.open(el.dataset.id);
      break;
    case 'delete-cost':
      StaffCosts.remove(el.dataset.id);
      break;
    case 'cost-day':
      staffDate = el.dataset.date;
      renderStaff();
      document.querySelector('.costs-day')?.scrollIntoView({block:'nearest'});
      break;
    case 'undo-last': {
      const undo = undoLast;
      hideToast();
      if (undo) undo();
      break;
    }
    case 'switch-view':
      if (el.dataset.view) switchView(el.dataset.view);
      break;
    case 'go-finance-current':
      resetFinancePeriod();
      if (el.dataset.panel === 'all') {
        financeMode = 'custom';
        applyFinancePreset('all');
      } else if (el.dataset.panel === 'analysis') {
        financePanel = 'analysis';
        financeChartType = EXPENSE;
      }
      renderFinance();
      switchView('finance');
      break;
    case 'finance-panel':
      financePanel = el.dataset.panel;
      renderFinance();
      break;
    case 'filter-pending':
      pendingStaffDate = pendingStaffDate ? null : staffDate;
      renderStaff();
      break;
    case 'go-staff-today':
      staffPanel = 'attendance';
      pendingStaffDate = null;
      staffDate = todayStr();
      switchView('staff');
      renderStaff();
      break;
    case 'go-staff-add':
      staffPanel = 'attendance';
      staffDate = todayStr();
      switchView('staff');
      renderStaff();
      openWorkerForm();
      break;
    case 'open-accounts':
      openAccountsSheet();
      break;
    case 'add-account':
    case 'edit-account':
      openAccountForm(el.dataset.id, { returnAccounts: true });
      break;
    case 'pick-account-color':
      if (accountForm && ACCOUNT_COLORS.includes(el.dataset.color)) {
        accountForm.color = el.dataset.color;
        sheetEl.querySelectorAll('.color-opt').forEach(b => b.classList.toggle('selected', b === el));
      }
      break;
    case 'save-account': saveAccount(); break;
    case 'delete-account': deleteAccount(); break;
    case 'add-transfer':
    case 'edit-transfer':
      openTransferForm(el.dataset.id, { returnAccounts: true });
      break;
    case 'save-transfer': saveTransfer(); break;
    case 'delete-transfer': deleteTransfer(); break;
    case 'add-tx':
      openTxSheet({ type: el.dataset.type === 'income' ? INCOME : EXPENSE, category: el.dataset.category, date: el.dataset.date, expand: el.dataset.expand === 'yes' });
      break;
    case 'edit-tx':
      openTxSheet({ id: el.dataset.id });
      break;
    case 'tx-type':
      setTxType(el.dataset.type);
      break;
    case 'pick-cat':
      if (txForm) {
        txForm.selectedCat = el.dataset.id;
        const grid = sheetEl.querySelector('#tx-cats');
        if (grid) grid.innerHTML = renderTxCats();
        showTxCategory();
        sheetEl.querySelector('.entry-category').open = false;
        if (!txForm.amount) focusEntry('#tx-amount');
        hideTxError();
      }
      break;
    case 'tx-date-chip':
      if (txForm) {
        txForm.date = el.dataset.date;
        syncDateChips();
      }
      break;
    case 'tx-time-now':
      if (txForm) {
        txForm.time = nowTimeStr();
        const timeInput = sheetEl.querySelector('#tx-time');
        if (timeInput) timeInput.value = txForm.time;
        setDateSummary();
      }
      break;
    case 'save-tx':
      saveTx();
      break;
    case 'delete-tx':
      deleteTx();
      break;
    case 'pick-status':
      pickStatus(el.dataset.status);
      break;
    case 'pick-daypart':
      pickDaypart(el.dataset.daypart);
      break;
    case 'save-status':
      saveStatus();
      break;
    case 'clear-attendance':
      clearAttendance();
      break;
    case 'open-worker-status':
      openStatusSheet(el.dataset.worker, el.dataset.date);
      break;
    case 'worker-day-edit':
      if (el.dataset.worker && el.dataset.date) {
        openStatusSheet(el.dataset.worker, el.dataset.date, { returnDetail: true, returnMonth: detailMonth });
      }
      break;
    case 'mark-all':
      markAllPresent();
      break;
    case 'open-worker':
      openWorkerDetail(el.dataset.id);
      break;
    case 'add-worker':
      openWorkerForm();
      break;
    case 'edit-worker':
      openWorkerForm(el.dataset.id, { returnMonth: detailMonth });
      break;
    case 'delete-worker':
      deleteWorker(el.dataset.id);
      break;
    case 'save-worker':
      saveWorker(el);
      break;
    case 'worker-month-prev':
      if (detailWorkerId && detailMonth) openWorkerDetail(detailWorkerId, shiftMonth(detailMonth, -1));
      break;
    case 'worker-month-next':
      if (detailWorkerId && detailMonth) openWorkerDetail(detailWorkerId, shiftMonth(detailMonth, 1));
      break;
    case 'staff-prev-day':
      staffDate = addDaysStr(staffDate, -1);
      renderStaff();
      break;
    case 'staff-next-day':
      staffDate = addDaysStr(staffDate, 1);
      renderStaff();
      break;
    case 'staff-today':
      staffDate = todayStr();
      renderStaff();
      break;
    case 'finance-prev-month':
      financeMode = 'month';
      financeMonth = shiftMonth(financeMonth, -1);
      renderFinance();
      break;
    case 'finance-next-month':
      financeMode = 'month';
      financeMonth = shiftMonth(financeMonth, 1);
      renderFinance();
      break;
    case 'finance-cur-month':
      financeMode = 'month';
      financeMonth = currentMonth();
      renderFinance();
      break;
    case 'finance-mode':
      if (['month', 'year', 'custom'].includes(el.dataset.mode)) {
        financeMode = el.dataset.mode;
        if (financeMode === 'custom' && (!financeFrom || !financeTo)) {
          financeFrom = `${currentMonth()}-01`;
          financeTo = todayStr();
        }
        renderFinance();
      }
      break;
    case 'finance-prev-year':
      financeMode = 'year';
      financeYear -= 1;
      renderFinance();
      break;
    case 'finance-next-year':
      financeMode = 'year';
      financeYear += 1;
      renderFinance();
      break;
    case 'finance-cur-year':
      financeMode = 'year';
      financeYear = new Date().getFullYear();
      renderFinance();
      break;
    case 'finance-preset':
      financeMode = 'custom';
      applyFinancePreset(el.dataset.preset);
      renderFinance();
      break;
    case 'trend-type':
      if (el.dataset.type === INCOME || el.dataset.type === EXPENSE) {
        financeTrendType = el.dataset.type;
        renderFinance();
      }
      break;
    case 'finance-filter-type':
      if (['all', INCOME, EXPENSE].includes(el.dataset.type)) {
        financeFilterType = el.dataset.type;
        renderFinance();
      }
      break;
    case 'finance-reset-filters':
      financeSearch = '';
      financeFilterType = 'all';
      financeFilterCat = 'all';
      renderFinance();
      break;
    case 'chart-type':
      if (el.dataset.type === INCOME || el.dataset.type === EXPENSE) {
        financeChartType = el.dataset.type;
        renderFinance();
      }
      break;
    case 'set-theme':
      if (['system', 'light', 'dark', 'mono'].includes(el.dataset.value)) {
        state.settings.theme = el.dataset.value;
        if (!saveState()) return;
        applyTheme();
        renderSettings();
      }
      break;
    case 'toggle-newyear':
      state.settings.newYear = !state.settings.newYear;
      if (!saveState()) return;
      applyNewYearMode();
      renderAll();
      showToast(state.settings.newYear ? 'Новогодний режим включён' : 'Новогодний режим выключен');
      break;
    case 'set-currency':
      if (CURRENCIES.some((c) => c.symbol === el.dataset.value)) {
        if (el.dataset.value === symbol()) break;
        if (hasMonetaryData()) {
          showToast('Основная валюта закреплена. Другую валюту можно выбрать в операции.');
          break;
        }
        state.settings.currency = el.dataset.value;
        if (!saveState()) return;
        renderAll();
        showToast(`Валюта: ${el.dataset.value}`);
      }
      break;
    case 'open-categories':
      openCategoriesSheet(el.dataset.type);
      break;
    case 'add-category':
      openCategoryForm(el.dataset.type);
      break;
    case 'delete-category':
      deleteCategory(el.dataset.id, el.dataset.type);
      break;
    case 'pick-icon':
      if (catForm) {
        catForm.icon = el.dataset.icon;
        sheetEl.querySelectorAll('.icon-opt').forEach((b) => b.classList.toggle('selected', b.dataset.icon === catForm.icon));
      }
      break;
    case 'pick-color':
      if (catForm) {
        catForm.color = el.dataset.color;
        sheetEl.querySelectorAll('.color-opt').forEach((b) => b.classList.toggle('selected', b.dataset.color === catForm.color));
      }
      break;
    case 'save-category':
      saveCategory();
      break;
    case 'export':
      exportData();
      break;
    case 'export-excel-finance':
      exportFinanceExcel(el.dataset.scope === 'filtered');
      break;
    case 'export-excel-staff':
      exportStaffExcel();
      break;
    case 'import':
      importInput.click();
      break;
    case 'import-freedom':
    case 'import-kaspi':
      if (kaspiInput) kaspiInput.click();
      break;
    case 'whats-new':
      openWhatsNew();
      break;
    case 'kaspi-import-go':
      importKaspiOps();
      break;
    case 'demo-add':
      addDemoData();
      break;
    case 'demo-remove':
      removeDemoData();
      break;
    case 'reset-all':
      resetAll();
      break;
    case 'install-app':
      installApp();
      break;
    case 'close-sheet':
      closeSheet();
      break;
    default:
      break;
  }
});

function previewCategory(e) {
  if (e.pointerType === 'touch') return;
  const item = e.target.closest?.('[data-donut-pick]');
  if (!item || item.contains(e.relatedTarget)) return;
  const leaving = e.type.endsWith('out');
  applyDonutSelection(item.dataset.donut, leaving ? null : item.dataset.catId);
}
for (const eventName of ['pointerover','pointerout','focusin','focusout']) {
  document.addEventListener(eventName, previewCategory);
}

document.addEventListener('input', (e) => {
  const t = e.target;
  if (!t || !t.id) return;
  if (t.id === 'finance-search') {
    financeSearch = t.value;
    renderFinance(true);
  } else if (t.id === 'tx-amount' && txForm) {
    const clean = String(t.value || '').replace(/[^\d.,\s]/g, '');
    if (t.value !== clean) t.value = clean;
    txForm.amount = clean;
    hideTxError();
    updateTxCurrencyUI();
  } else if (t.id === 'tx-rate' && txForm) {
    const clean = String(t.value || '').replace(/[^\d.,\s]/g, '');
    if (t.value !== clean) t.value = clean;
    txForm.rate = clean;
    t.classList.remove('invalid');
    const err = sheetEl.querySelector('#tx-error');
    if (err) err.hidden = true;
    updateTxCurrencyUI();
  } else if (t.id === 'tx-time' && txForm) {
    const clean = String(t.value || '').replace(/[^\d:.,\s]/g, '');
    if (t.value !== clean) t.value = clean;
    txForm.time = clean;
    t.classList.remove('invalid');
    const err = sheetEl.querySelector('#tx-error');
    if (err) err.hidden = true;
  } else if (t.id === 'kaspi-rate' && kaspiPreview) {
    const clean = String(t.value || '').replace(/[^\d.,\s]/g, '');
    if (t.value !== clean) t.value = clean;
    kaspiPreview.rate = clean;
    t.classList.remove('invalid');
    updateKaspiPreview();
  } else if (t.id === 'tx-note' && txForm) {
    txForm.note = t.value;
  } else if (t.id === 'tx-date' && txForm) {
    txForm.date = t.value || todayStr();
    syncDateChips();
  } else if (t.id === 'status-note' && statusForm) {
    statusForm.note = t.value;
  } else if (t.id === 'wf-rate') {
    const clean = String(t.value || '').replace(/[^\d.,\s]/g, '');
    if (t.value !== clean) t.value = clean;
    t.classList.remove('invalid');
    const err = sheetEl.querySelector('#wf-error');
    if (err) err.hidden = true;
  } else if (t.id === 'wf-name' || t.id === 'wf-role' || t.id === 'wf-phone') {
    t.classList.remove('invalid');
    const err = sheetEl.querySelector('#wf-error');
    if (err) err.hidden = true;
  } else if (t.id === 'cf-name') {
    t.classList.remove('invalid');
    const err = sheetEl.querySelector('#cf-error');
    if (err) err.hidden = true;
  }
});

document.addEventListener('change', (e) => {
  const t = e.target;
  if (!t || !t.id) return;
  if (t.id === 'staff-date-input') {
    if (t.value && /^\d{4}-\d{2}-\d{2}$/.test(t.value)) {
      staffDate = t.value;
      renderStaff();
    }
  } else if (t.id === 'tx-date' && txForm) {
    txForm.date = t.value || todayStr();
    syncDateChips();
  } else if (t.id === 'tx-time' && txForm) {
    const parsed = parseTimeInput(t.value);
    if (parsed === null) {
      txForm.time = String(t.value || '').trim();
      t.classList.add('invalid');
      showTxError('Введите время в формате ЧЧ:ММ, например 09:30', '#tx-time');
    } else {
      t.value = parsed;
      txForm.time = parsed;
      setDateSummary();
      hideTxError();
    }
  } else if (t.id === 'tx-account' && txForm) {
    txForm.accountId = t.value;
  } else if (t.id === 'kaspi-account' && kaspiPreview) {
    kaspiPreview.accountId = t.value;
    updateKaspiPreview();
  } else if (kaspiPreview && t.dataset.own) {
    kaspiPreview.targets[t.dataset.own].selected = t.value;
    updateKaspiPreview();
  } else if (kaspiPreview && t.dataset.pair !== undefined) {
    kaspiPreview.ops[Number(t.dataset.pair)].decision = t.value;
    updateKaspiPreview(false);
  } else if (t.id === 'tx-currency' && txForm) {
    if (currencyBySymbol(t.value)) txForm.currency = t.value;
    hideTxError();
    updateTxCurrencyUI();
  } else if (t.id === 'finance-from' || t.id === 'finance-to') {
    const v = t.value;
    if (/^\d{4}-\d{2}-\d{2}$/.test(v || '')) {
      if (t.id === 'finance-from') financeFrom = v;
      else financeTo = v;
      if (financeFrom > financeTo) {
        const tmp = financeFrom;
        financeFrom = financeTo;
        financeTo = tmp;
      }
      renderFinance();
    } else {
      renderFinance();
    }
  } else if (t.id === 'finance-cat-filter') {
    financeFilterCat = t.value || 'all';
    renderFinance();
  } else if (t.id === 'import-file') {
    const file = t.files && t.files[0];
    t.value = '';
    handleImportFile(file);
  } else if (t.id === 'kaspi-file') {
    const file = t.files && t.files[0];
    t.value = '';
    handleKaspiFile(file);
  } else if (t.id === 'kaspi-skip-internal') {
    if (kaspiPreview) {
      kaspiPreview.skipInternal = t.checked;
      sheetEl.querySelector('#own-targets').hidden = !t.checked;
      updateKaspiPreview();
    }
  } else if (t.dataset && t.dataset.kaspiGroup !== undefined && kaspiPreview) {
    const group = (kaspiPreview.groups || [])[Number(t.dataset.kaspiGroup)];
    if (group && t.value === '__new__') {
      t.value = group.categoryId || (group.ops[0] && group.ops[0].categoryId) || '';
      openCategoryForm(group.type, { importReturn: { groupType: group.type, groupKey: group.key } });
      return;
    }
    const cat = catById(t.value);
    if (group && cat && cat.type === group.type) {
      for (const op of group.ops) op.categoryId = t.value;
      group.categoryId = t.value;
      refreshKaspiOpMeta();
    }
  }
});

document.addEventListener('keydown', (e) => {
  if (e.isComposing || confirmState && e.key !== 'Escape') return;
  if (e.key === 'Enter' && !e.repeat && sheetEl.classList.contains('open') && ['tx-amount','tx-note'].includes(e.target.id)) {
    e.preventDefault();
    saveTx();
    return;
  }
  if ((e.key === 'Enter' || e.key === ' ') && e.target instanceof Element) {
    const pick = e.target.closest('[data-donut-pick]');
    if (pick && pick.tagName !== 'BUTTON') {
      e.preventDefault();
      handleDonutPick(pick.dataset.donut, pick.dataset.catId);
      return;
    }
  }
  if (e.key !== 'Escape') return;
  if (confirmState) settleConfirm(false);
  else if (sheetEl.classList.contains('open')) closeSheet();
});

if (backdropEl) backdropEl.addEventListener('click', closeSheet);
if (sheetEl) sheetEl.addEventListener('pointerdown', sheetDragStart);

document.getElementById('confirm-ok').addEventListener('click', () => settleConfirm(true));
document.getElementById('confirm-cancel').addEventListener('click', () => settleConfirm(false));
confirmEl.addEventListener('click', (e) => {
  if (e.target === confirmEl) settleConfirm(false);
});

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  if (activeView === 'settings') renderSettings();
});
window.addEventListener('appinstalled', () => {
  deferredPrompt = null;
  showToast('Приложение установлено');
  renderSettings();
});
if (mediaDark) {
  const onScheme = () => { if (state.settings.theme === 'system') applyTheme(); };
  if (mediaDark.addEventListener) mediaDark.addEventListener('change', onScheme);
  else if (mediaDark.addListener) mediaDark.addListener(onScheme);
}

/* ============================================================
   Запуск
   ============================================================ */

function handleLaunchAction() {
  let action = '';
  try { action = new URLSearchParams(location.search).get('action') || ''; } catch (err) { action = ''; }
  if (!action) return;
  if (action === 'expense') openTxSheet({ type: EXPENSE });
  else if (action === 'income') openTxSheet({ type: INCOME });
  else if (action === 'staff') {
    staffDate = todayStr();
    switchView('staff');
    renderStaff();
  }
  try { history.replaceState(null, '', location.pathname + location.hash); } catch (err) { /* ignore */ }
}

function init() {
  applyTheme();
  buildGarland();
  applyNewYearMode();
  renderAll();
  switchView('home', { scroll: false });
  ensureWaveAnimation();
  for (const name of ['pointerover','focusin','pointerout','focusout']) {
    document.addEventListener(name, e => {
      const day = e.target.closest?.('.week-day');
      if (!day || day.contains(e.relatedTarget)) return;
      previewWeekDay(name.endsWith('out') ? null : day);
    });
  }
  document.addEventListener('visibilitychange', refreshDay);
  setInterval(refreshDay, 60000);
  if (reduceMotionQuery && reduceMotionQuery.addEventListener) {
    reduceMotionQuery.addEventListener('change', (e) => {
      prefersReducedMotion = e.matches;
      if (prefersReducedMotion) {
        if (waveRaf !== null) { cancelAnimationFrame(waveRaf); waveRaf = null; }
        updateWaveDonuts(wavePhase);
      } else {
        ensureWaveAnimation();
      }
      syncSnow();
    });
  }
  handleLaunchAction();
  // Новости доступны в настройках и не перекрывают ввод.
  setSeenVersion();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
}

init();
