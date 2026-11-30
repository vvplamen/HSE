/**
 * Регистър на преминалите обучение по ЗБР – бекенд в Google Apps Script.
 * Записва всеки предаден тест като ред в листа „Резултати“ на тази Google таблица.
 * Инсталация: виж README.md, стъпка 2.
 */

// Трябва да съвпада с token в config.js на сайта.
const TOKEN = 'smeni-tozi-kod';

// Верните отговори (позиция на верния отговор за всеки въпрос) се пазят и тук.
// Генерират се автоматично от build.js – не ги редактирайте на ръка.
// Верните отговори се пазят и тук, за да се пресмята резултатът на сървъра,
// а не да се приема този, който изпраща браузърът.
const KEYS = {
  'pue-fall-from-height': {
    1: [2, 0, 3, 1, 2, 3, 0, 1, 3, 2],
    2: [3, 1, 0, 2, 1, 3, 2, 0, 1, 3]
  },
  'pue-moving-machinery': {
    1: [1, 3, 1, 2, 3, 0, 1, 2, 0, 0],
    2: [0, 0, 3, 2, 0, 1, 3, 1, 2, 1]
  },
  'pue-mobile-equipment': {
    1: [1, 1, 0, 3, 2, 0, 1, 3, 0, 2],
    2: [3, 1, 0, 1, 0, 2, 2, 3, 0, 1]
  },
  'pue-fatal-road-crash': {
    1: [0, 1, 2, 0, 1, 1, 3, 3, 2, 0],
    2: [1, 2, 0, 0, 3, 0, 2, 1, 3, 1]
  },
  'pue-hot-meal': {
    1: [0, 0, 3, 2, 1, 2, 0, 3, 1, 1],
    2: [0, 2, 3, 0, 2, 0, 1, 1, 3, 1]
  },
  'pue-coal-mill-explosion': {
    1: [1, 3, 1, 0, 3, 2, 1, 2, 0, 0],
    2: [1, 0, 2, 3, 1, 0, 0, 3, 1, 2]
  },
  'pue-liquid-fuel-fire': {
    1: [3, 3, 1, 0, 0, 1, 0, 2, 2, 1],
    2: [2, 1, 2, 3, 0, 1, 1, 3, 0, 0]
  },
  'pue-material-engulfment': {
    1: [3, 1, 0, 0, 3, 0, 1, 2, 2, 1],
    2: [1, 0, 3, 2, 2, 1, 1, 0, 0, 3]
  },
  'pue-structural-collapse': {
    1: [3, 1, 1, 0, 2, 0, 2, 1, 3, 0],
    2: [0, 0, 1, 0, 1, 3, 2, 1, 2, 3]
  },
  'pue-pollution': {
    1: [0, 1, 0, 2, 0, 1, 2, 1, 3, 3],
    2: [0, 1, 0, 3, 2, 2, 3, 1, 1, 0]
  }
};
const PASS_RATIO = 0.8;

const SHEET = 'Резултати';
const HEADERS = ['№ запис', 'Дата и час', 'Модул', 'Ниво', 'Име и фамилия',
  'Дружество', 'Локация', 'Верни', 'От общо', 'Резултат %', 'Издържан (1 = да)', 'Опит №', 'Отговори'];

/** Пуснете веднъж ръчно от редактора (Run → setup), за да създаде листовете. */
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET) || ss.insertSheet(SHEET);
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#f5cf0a');
    sh.setFrozenRows(1);
  }
  let sum = ss.getSheetByName('Обобщение') || ss.insertSheet('Обобщение');
  sum.clear();
  sum.getRange('A1').setValue('Обобщение по дружество и ниво (всички предадени опити, вкл. повторните)').setFontWeight('bold');
  sum.getRange('A3').setFormula(
    "=QUERY(Резултати!A:M, \"select F, D, count(A), sum(K) where A is not null group by F, D " +
    "label count(A) 'Предадени тестове', sum(K) 'Издържани'\", 1)");
}

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.token !== TOKEN) return out({ ok: false, error: 'token' });

    const key = (KEYS[d.course] || {})[d.level];
    if (!key) return out({ ok: false, error: 'course' });

    const name = clean(d.name, 80);
    const company = clean(d.company, 80);
    if (!name || !company) return out({ ok: false, error: 'missing' });
    if (!Array.isArray(d.answers) || d.answers.length !== key.length) return out({ ok: false, error: 'answers' });

    const score = key.reduce((n, k, i) => n + (Number(d.answers[i]) === k ? 1 : 0), 0);
    const passed = score >= Math.ceil(key.length * PASS_RATIO);

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET);
      // Брой предишни опити на същия човек за същия модул и ниво.
      const rows = sh.getLastRow() > 1 ? sh.getRange(2, 3, sh.getLastRow() - 1, 3).getValues() : [];
      const attempt = rows.filter(r => r[0] === d.course && Number(r[1]) === Number(d.level) &&
        String(r[2]).toLowerCase() === name.toLowerCase()).length + 1;
      const id = Utilities.formatDate(new Date(), 'Europe/Sofia', 'yyMMdd') + '-' +
        Utilities.getUuid().slice(0, 6).toUpperCase();
      sh.appendRow([id, new Date(), d.course, Number(d.level), name, company,
        clean(d.site, 80), score, key.length, Math.round(100 * score / key.length), passed ? 1 : 0, attempt,
        d.answers.join(',')]);
      return out({ ok: true, id: id, score: score, total: key.length, passed: passed, attempt: attempt });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return out({ ok: false, error: String(err) });
  }
}

function doGet() {
  return out({ ok: true, service: 'hse-training-register' });
}

// Текстът се записва като текст: премахват се знаци, с които таблицата би го приела за формула.
function clean(v, max) {
  return String(v == null ? '' : v).replace(/^[=+\-@\s]+/, '').trim().slice(0, max);
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
