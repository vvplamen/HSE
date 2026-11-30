{
const CFG = window.TRAINING_CONFIG || {};
const MODS = window.MODULES || [];
const byId = id => MODS.find(m => m.id === id);
const app = document.getElementById("app"), prog = document.getElementById("prog"), foot = document.getElementById("foot");
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const img = (m, n) => `img/${m.id}/${n}.jpg`;
const MONTHS = ["ЯНУАРИ", "ФЕВРУАРИ", "МАРТ", "АПРИЛ", "МАЙ", "ЮНИ", "ЮЛИ", "АВГУСТ", "СЕПТЕМВРИ", "ОКТОМВРИ", "НОЕМВРИ", "ДЕКЕМВРИ"];

// Разместване на верните отговори на зададените позиции (същите позиции са в KEYS в Code.gs).
const place = (q, pos) => { const o = q[1].splice(q[2], 1)[0]; q[1].splice(pos, 0, o); q[2] = pos; };
MODS.forEach(m => {
  m.t1.forEach((q, i) => place(q, m.pos1[i]));
  m.t2.forEach((q, i) => place(q, m.pos2[i]));
  m.cc.forEach((c, i) => { const x = [c.mq.q, c.mq.o, c.mq.a]; place(x, m.mpos[i]); c.mq.a = m.mpos[i]; });
  m.levels = {
    1: { name: "Ниво 1 · За всички служители", short: "Ниво 1", test: m.t1, dur: m.dur[1],
      steps: [["why", "Защо е важно"], ["what", "Какво е критична контрола"], ...m.cc.map(c => ["e" + c.no, "КК " + c.no + " · " + c.short]), ["rules", "Запомни"], ["test", "Тест"], ["cert", "Удостоверение"]] },
    2: { name: "Ниво 2 · За ръководители и ЗБР", short: "Ниво 2", test: m.t2, dur: m.dur[2],
      steps: [["ccm", "Как работи CCM"], ...m.cc.map(c => ["m" + c.no, "КК " + c.no + " · " + c.short]), ["ver", "Проверка на контролите"], ["gap", "Къде сме"], ["test", "Тест"], ["cert", "Удостоверение"]] }
  };
});

// ---------- състояние ----------
const K = "hse-ccm-bg-v3";
let S = { mod: null, lvl: 0, step: 0, who: { name: "", company: "", site: "" }, m: {} };
try { const r = localStorage.getItem(K); if (r) S = Object.assign(S, JSON.parse(r)); } catch (e) {}
const save = () => { try { localStorage.setItem(K, JSON.stringify(S)); } catch (e) {} };
const MS = id => (S.m[id] = S.m[id] || { done: { 1: [], 2: [] }, ans: {}, gap: {}, res: {} });
const M = () => byId(S.mod);
const LV = () => M().levels[S.lvl];
const scoreOf = (t, r) => t.reduce((n, q, i) => n + (r.a[i] === q[2] ? 1 : 0), 0);
const need = t => Math.ceil(t.length * .8);
const passed = (m, l) => { const r = MS(m.id).res["t" + l]; return !!(r && r.sub && scoreOf(m.levels[l].test, r) >= need(m.levels[l].test)); };
const status = (m, l) => passed(m, l) ? "done" : (MS(m.id).done[l].length ? "prog" : "none");

const unlocked = i => LV().steps.slice(0, i).every(s => MS(S.mod).done[S.lvl].includes(s[0]));
const firstOpen = () => { const st = LV().steps, d = MS(S.mod).done[S.lvl]; const i = st.findIndex(s => !d.includes(s[0])); return i < 0 ? st.length - 1 : i; };
const needMini = () => { const id = LV().steps[S.step][0]; return /^e\d$/.test(id) && MS(S.mod).ans["m" + id[1]] == null; };

// ---------- общи части ----------
const poster = (m, c) => `<figure class="poster"><img src="${img(m, "cc" + c.no)}" alt="Илюстрация към критична контрола ${c.no}: ${esc(c.name)}"><figcaption class="cap"><b>КК ${c.no} · ${c.name}.</b> ${c.def}</figcaption></figure>`;
const mini = (m, c) => { const q = c.mq, k = "m" + c.no, a = MS(m.id).ans[k];
  return `<div class="quiz" data-k="${k}"><div class="kicker">Провери се</div><div class="q">${q.q}</div><div class="opts">${q.o.map((o, i) => `<button class="opt ${a != null ? (i === q.a ? "ok" : (i === a ? "no" : "")) : ""}" data-i="${i}" type="button">${o}</button>`).join("")}</div><div class="fb">${a != null ? `<b class="${a === q.a ? "ok" : "no"}">${a === q.a ? "Вярно." : "Не съвсем."}</b> ${q.e}` : ""}</div></div>`; };
const stats = arr => `<div class="stats">${arr.map(s => `<div class="stat"><b>${s[0]}</b><span>${s[1]}</span></div>`).join("")}</div>`;
const syncLine = r => { const s = r.sync || {};
  if (CFG.preview) return "";
  if (!CFG.endpoint) return `<p class="note">Регистърът още не е свързан (липсва адрес в config.js), затова резултатът не е записан.</p>`;
  if (s.st === "ok") return `<p class="sync ok">Записано в регистъра на обучените. № ${esc(s.id)}</p>`;
  if (s.st === "wait") return `<p class="sync">Записва се в регистъра…</p>`;
  return `<p class="sync no">Резултатът още не е записан в регистъра (няма връзка).<br><button class="btn ghost" id="resend" type="button">Опитай пак</button></p>`; };

// ---------- изгледи ----------
const V = {
  why: m => `<div class="kicker">Ниво 1 · Стъпка 1</div><h1>${m.why.title}</h1>${stats(m.why.stats)}
    <div class="two photo">${m.why.img ? `<figure><img src="${img(m, m.why.img)}" alt="${esc(m.why.alt || "")}"><figcaption>${m.why.cap}</figcaption></figure>` : poster(m, m.cc[0])}<div>${m.why.paras.map(p => `<p>${p}</p>`).join("")}</div></div>`,
  what: m => `<div class="kicker">Ниво 1 · Стъпка 2</div><h2>Приоритетно нежелано събитие и критична контрола</h2>
    <p>${m.whatDef || `<b>Приоритетно нежелано събитие (ПНЕ)</b> е събитие, което може да доведе до смърт${m.what || ""}. „${m.title}“ е едно от тях.`}</p>
    <p><b>Критична контрола</b> е мярката, която спира ПНЕ. Тя е задължителна. Не зависи от решението на ръководителя, от бързината или от това „колко кратка е задачата“.</p>
    <div class="tiles n${m.cc.length}">${m.cc.map(c => `<div class="tile"><img src="${img(m, "cc" + c.no)}" alt=""><div><small>КК ${c.no}</small>${c.short}</div></div>`).join("")}</div>
    <p class="lead">${m.whatLead}</p>`,
  rules: m => `<div class="kicker">Ниво 1 · Запомни</div><h2>${m.rules.title}</h2><ul class="checks">${m.rules.items.map(x => `<li>${x}</li>`).join("")}</ul>
    <div class="stop"><b>Ако отговорът на който и да е въпрос е „не“, работата не започва.</b> ${m.rules.stop || "Спри, обезопаси мястото и съобщи на прекия си ръководител или на екипа по ЗБР."}</div>`,
  ccm: m => `<div class="kicker">Ниво 2 · Стъпка 1</div><h1>Управление на критичните контроли (CCM): ${m.title.toLowerCase()}</h1>${stats(m.ccm.stats)}
    ${m.ccm.paras.map(p => `<p>${p}</p>`).join("")}
    <p><b>Критичните контроли не са предмет на местен избор.</b> Те са задължителни, а целта на CCM е вниманието на организацията да се насочи към тяхното ефективно прилагане и да няма повторения.</p>
    <p>За всяка контрола в следващите стъпки ще видите: целта, изискванията за ефективност, какво в системата за управление я поддържа, какво да проверите на място, целевото изпълнение и кога работата спира. Отбележете и докъде е вашето звено.</p>`,
  ver: m => `<div class="kicker">Ниво 2 · Проверка</div><h2>Проверка на критичните контроли: всяко тримесечие, на място</h2>
    <p>Тримесечната проверка е активно наблюдение: доколко изискванията за ефективност от обобщените листове се изпълняват на практика. Въпросите са предварително зададени в iCare.</p>
    <div class="cycle"><div><b>1. Избери</b>контролата и мястото на обекта, които ще проверяваш.</div><div><b>2. Отиди и виж</b>лично, на самото място.</div><div><b>3. Оцени</b>и обсъди с хората дали контролата е налице и работи.</div><div><b>4. Реагирай</b>договори действие, получи ангажимент и го документирай.</div></div>
    <p><b>iCare е единственият източник на истина</b> за тримесечните проверки. Не се водят паралелни таблици.</p>
    <h3>Отчитане и измерване</h3>
    <div class="pair"><div class="box r"><h4>Очакваното изпълнение не е постигнато</h4>Контролата не работи. Пропускът трябва да се разбере и да доведе до действие, регистрирано и проследено.</div><div class="box g"><h4>Действителното изпълнение постоянно съответства на очакваното</h4>Контролата е ефективна. Обсъдете и защо някои контроли работят постоянно добре.</div></div>
    <p style="margin-top:16px">Не е реалистично да очакваме съвършенство. Очакването да няма никакви пропуски подкопава достоверността на отчитането. <b>Приемете червеното</b>: червените и жълтите оценки показват къде действието има най-голям ефект. Направете резултатите тема на месечната среща.</p>`,
  gap: m => { const lab = { f: "Пълно съответствие", p: "Частично", n: "Несъответствие" }, g = MS(m.id).gap;
    return `<div class="kicker">Ниво 2 · Къде сме</div><h2>Къде е вашето звено</h2><p>Вашата самооценка по контролите. Тя остава само в този браузър и служи за подготовка на тримесечната проверка в iCare.</p>
    ${m.cc.map(c => `<div class="sumrow"><span><b>КК ${c.no}</b> · ${c.name}</span><span class="pill ${g[c.no] || "x"}">${g[c.no] ? lab[g[c.no]] : "Не е оценено"}</span></div>`).join("")}
    <h3>Следващи стъпки</h3><ul class="checks"><li>Изберете контролите с частично съответствие или несъответствие за следващата тримесечна проверка.</li><li>Отидете на място, оценете и регистрирайте действията в iCare.</li><li>Използвайте обобщените листове, плакатите и ръководствата от интранет страницата на Група HSE за CCM${m.std ? ", както и " + m.std : ""}.</li></ul>`; },
  test: m => { const L = LV(), t = L.test, r = MS(m.id).res["t" + S.lvl];
    if (r && r.sub) { const sc = scoreOf(t, r), ok = sc >= need(t);
      return `<div class="kicker">Тест · Резултат</div><div class="score">${sc} / ${t.length}</div>${syncLine(r)}<p class="lead">${ok ? "Издържахте. Продължете към удостоверението." : `Нужни са поне ${need(t)} верни отговора. Прегледайте обясненията и опитайте отново.`}</p>
      ${t.map((q, i) => `<div class="quiz"><div class="q">${i + 1}. ${q[0]}</div><div class="fb"><b class="${r.a[i] === q[2] ? "ok" : "no"}">${r.a[i] === q[2] ? "Вярно." : "Грешно."}</b> Верният отговор: ${q[1][q[2]]}. ${q[3]}</div></div>`).join("")}
      ${ok ? "" : `<p style="margin-top:16px"><button class="btn" id="retry" type="button">Опитай отново</button></p>`}`; }
    const a = (r && r.a) || [], n = a.filter(x => x != null).length;
    return `<div class="kicker">Тест</div><h2>Финален тест: ${t.length} въпроса</h2><p>За успешно завършване са нужни поне ${need(t)} верни отговора. ${CFG.preview ? "Данните по-долу се изписват на удостоверението." : "Резултатът се записва в регистъра на обучените с данните по-долу."}</p>
    <div class="quiz"><div class="q">Вашите данни</div><div class="who">
      <div class="field"><label for="w-name">Име и фамилия *</label><input id="w-name" data-w="name" value="${esc(S.who.name)}" autocomplete="name"></div>
      <div class="field"><label for="w-co">Дружество *</label><select id="w-co" data-w="company"><option value="">Изберете…</option>${(CFG.companies || []).map(c => `<option ${S.who.company === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></div>
      <div class="field wide"><label for="w-site">Локация</label><input id="w-site" data-w="site" value="${esc(S.who.site)}" placeholder="напр. завод Бели Извор, кариера, офис София"></div>
    </div><p class="note">Данните се използват само за отчитане на обучението по здраве и безопасност при работа.</p></div>
    ${t.map((q, i) => `<div class="quiz" data-t="${i}"><div class="q">${i + 1}. ${q[0]}</div><div class="opts">${q[1].map((o, j) => `<button class="opt ${a[i] === j ? "sel" : ""}" type="button" aria-pressed="${a[i] === j}" data-j="${j}">${o}</button>`).join("")}</div></div>`).join("")}
    <p style="margin-top:18px"><button class="btn" id="submit" type="button" ${n < t.length ? "disabled" : ""}>Предай теста (${n}/${t.length})</button> <span class="note" id="whyno"></span></p>`; },
  cert: m => { const r = MS(m.id).res["t" + S.lvl];
    if (!passed(m, S.lvl)) return `<h2>Удостоверение</h2><p>Удостоверението се отваря след издържан тест.</p>`;
    setTimeout(() => certCanvas(m, S.lvl, r).then(c => { const el = document.getElementById("certimg"); if (el) el.src = c.toDataURL("image/png"); }), 0);
    return `<div class="kicker">Удостоверение</div><h2>Поздравления, ${esc(r.who.name)}!</h2>${syncLine(r)}
    <div class="certwrap"><img id="certimg" alt="Удостоверение за завършено обучение"></div>
    <div class="certbtns"><button class="btn" id="dlpdf" type="button">Свали като PDF</button><button class="btn ghost" id="dlpng" type="button">Свали като картинка (PNG)</button></div><p class="note" id="dlmsg"></p>`; }
};
m_cc_views();
function m_cc_views() {
  V.e = (m, c) => `<div class="kicker">Ниво 1 · Критична контрола ${c.no} от ${m.cc.length}</div><h2>${c.name}</h2><p class="lead">${c.def}</p>
    <div class="cc">${poster(m, c)}<div><h3 style="margin-top:0">Какво трябва да е налице</h3><ul class="checks">${c.checks.map(x => `<li>${x}</li>`).join("")}</ul><div class="docs">${c.docs.map(d => `<span>${d}</span>`).join("")}</div><div class="stop"><b>СПРИ РАБОТА,</b> ако ${c.stop}</div></div></div>${mini(m, c)}`;
  V.m = (m, c) => { const g = MS(m.id).gap[c.no];
    return `<div class="kicker">Ниво 2 · КК ${c.no} от ${m.cc.length}</div><h2>КК ${c.no} · ${c.name}</h2>
    <div class="cc">${poster(m, c)}<div><h3 style="margin-top:0">Цел по отношение на ПНЕ</h3><p>${c.obj}</p><div class="pair one"><div class="box g"><h4>Целево изпълнение</h4>${c.target}</div><div class="box r"><h4>Сигнал за спиране, преглед или разследване</h4>${c.trig}</div></div></div></div>
    <h3>Изисквания за ефективност и какво да проверите</h3><div class="scroll"><table class="stack"><thead><tr><th>Изискване за ефективност</th><th>Какво в системата за управление го поддържа</th><th>Какво да проверите при проверка</th></tr></thead><tbody>${c.rows.map(r => `<tr>${r.map((x, i) => `<td data-l="${["Изискване", "Система за управление", "Какво да проверите"][i]}">${x}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
    ${c.faq.length ? `<h3>Често задавани въпроси</h3>${c.faq.map(f => `<details><summary>${f[0]}</summary><p>${f[1]}</p></details>`).join("")}` : ""}
    <div class="quiz"><div class="q">Самооценка: доколко вашето звено изпълнява КК ${c.no} днес?</div><div class="seg" data-g="${c.no}">${[["f", "Пълно съответствие"], ["p", "Частично"], ["n", "Несъответствие"]].map(([k, l]) => `<button type="button" data-v="${k}" aria-pressed="${g === k}">${l}</button>`).join("")}</div><p class="note" style="margin-top:8px">Няма срам в частичното съответствие. Целта е да видим пропуските и да ги затворим.</p></div>`; };
}
const view = (m, id) => { if (/^e\d$/.test(id)) return V.e(m, m.cc[+id[1] - 1]); if (/^m\d$/.test(id)) return V.m(m, m.cc[+id[1] - 1]); return V[id](m); };

// ---------- каталог и начален екран на модул ----------
const badge = (m, l) => { const s = status(m, l); return `<span class="lv ${s}">${l === 1 ? "Ниво 1" : "Ниво 2"}${s === "done" ? " ✓" : s === "prog" ? " …" : ""}</span>`; };
function catalogView() {
  return `<section class="cat"><div class="cathead"><div><div class="kicker">Интерактивно обучение по ЗБР</div><h1>Критични контроли за приоритетните нежелани събития</h1></div>
  <p class="lead">Изберете тема. Всяка има ниво 1 за всички служители и ниво 2 за ръководители и ЗБР.</p></div>
  <div class="grid">${MODS.map(m => `<button class="mod" type="button" data-mod="${m.id}"><img src="${img(m, m.hero)}" alt=""><span class="mt">${m.title}</span><span class="ms">${badge(m, 1)}${badge(m, 2)}</span></button>`).join("")}</div></section>`;
}
function modHomeView(m) {
  return `<section class="home"><div class="hl"><button class="back" type="button" id="tocat">← Всички теми</button>
  <div class="kicker">ПНЕ · ${m.cc.length} критични контроли</div><h1>${m.title}</h1><p class="lead">${m.tagline} Изберете нивото си.</p>
  <div class="paths">${[1, 2].map(n => { const L = m.levels[n], d = MS(m.id).done[n].length, st = status(m, n);
    return `<div class="path"><div><h3>${L.name}</h3><div class="meta">${n === 1 ? `За всички на обектите · около ${L.dur} мин · ${m.cc.length} контроли, кратки проверки, тест` : `За ръководители, собственици на ПНЕ и ЗБР, след ниво 1 · около ${L.dur} мин · самооценка, iCare, тест`}</div>${d ? `<div class="meta"><b>${st === "done" ? "Завършено ✓" : `Завършени стъпки: ${d} от ${L.steps.length}`}</b></div>` : ""}</div><button class="btn" data-go="${n}" type="button">${st === "done" ? "Преглед" : d ? "Продължи" : "Започни"}</button></div>`; }).join("")}</div>
  <p class="note" style="margin:0">Напредъкът се пази в този браузър${CFG.preview ? "" : ", а резултатът от теста – в регистъра на обучените"}. Източник: материали на Група HSE, Holcim.</p>
  </div><div class="hr"><img src="${img(m, m.hero)}" alt=""></div></section>`;
}

// ---------- рендиране ----------
function setHd() { document.documentElement.style.setProperty("--hd", (document.querySelector(".top").offsetHeight + document.querySelector(".bar").offsetHeight) + "px"); }
function render() {
  setHd();
  const m = S.mod && byId(S.mod);
  if (!m) { S.mod = null; S.lvl = 0; }
  document.getElementById("crumb").textContent = m ? "Критични контроли · " + m.title : "Критични контроли";
  foot.hidden = !(m && S.lvl);
  if (!m) { prog.style.width = "0"; app.innerHTML = catalogView(); return; }
  if (!S.lvl) { prog.style.width = "0"; app.innerHTML = modHomeView(m); return; }
  if (!unlocked(S.step)) S.step = firstOpen();
  const L = LV(), st = L.steps, cur = st[S.step], d = MS(m.id).done[S.lvl];
  prog.style.width = Math.round(100 * (S.step + 1) / st.length) + "%";
  const canNext = !needMini() && S.step < st.length - 1 && !(cur[0] === "test" && !passed(m, S.lvl));
  foot.innerHTML = m.src;
  app.innerHTML = `<div class="wrap"><nav class="rail" aria-label="Стъпки"><h4>${m.title}<br>${L.name}</h4>${st.map((s, i) => `<button type="button" data-s="${i}" ${unlocked(i) ? "" : 'disabled title="Завършете предишните стъпки"'} class="${d.includes(s[0]) ? "done" : ""}" aria-current="${i === S.step}"><span class="n">${d.includes(s[0]) ? "✓" : i + 1}</span>${s[1]}</button>`).join("")}</nav>
  <main><div class="note" style="margin-bottom:8px">${m.title} · ${L.short} · Стъпка ${S.step + 1} от ${st.length}</div>${view(m, cur[0])}
  <div class="nav"><button class="btn ghost" id="prev" type="button">${S.step ? "← Назад" : "← Към темата"}</button>${needMini() ? `<span class="note" style="align-self:center">Отговорете на въпроса „Провери се“, за да продължите.</span>` : ""}${S.step < st.length - 1 ? `<button class="btn" id="next" type="button" ${canNext ? "" : "disabled"}>Напред →</button>` : `<button class="btn" id="fin" type="button">Към темата</button>`}</div></main></div>`;
}
function mark() { const id = LV().steps[S.step][0], d = MS(S.mod).done[S.lvl]; if (!d.includes(id)) d.push(id); }
function go(i) { S.step = i; save(); render(); window.scrollTo({ top: 0 }); }
function openMod(id) { S.mod = id; S.lvl = 0; S.step = 0; save(); try { history.replaceState(null, "", id ? "#" + id : location.pathname + location.search); } catch (e) {} render(); window.scrollTo({ top: 0 }); }
const keep = f => { const y = window.scrollY; f(); window.scrollTo({ top: y }); };

// ---------- регистър ----------
async function send(mid, k) {
  const m = byId(mid), r = MS(mid).res[k];
  if (CFG.preview || !CFG.endpoint || !r || !r.sub || (r.sync && r.sync.st === "ok")) return;
  r.sync = { st: "wait" }; save(); if (S.mod === mid) keep(render);
  try {
    const res = await fetch(CFG.endpoint, { method: "POST", body: JSON.stringify({ token: CFG.token, course: m.course, level: +k.slice(1), answers: r.a, name: r.who.name, company: r.who.company, site: r.who.site, submittedAt: r.iso }) });
    const j = await res.json(); r.sync = j.ok ? { st: "ok", id: j.id } : { st: "err", e: j.error };
  } catch (e) { r.sync = { st: "err" }; }
  save(); if (S.mod === mid) keep(render);
}

// ---------- удостоверение ----------
const loadImg = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
async function certCanvas(m, lvl, r) {
  try { await Promise.all(["700 80px 'Noto Sans'", "400 120px 'Noto Sans'", "400 40px 'Noto Sans'"].map(f => document.fonts.load(f, "АаBb"))); } catch (e) {}
  const [logo, pic] = await Promise.all([loadImg("img/logo.png"), loadImg("img/cert-banner.jpg")]);
  const W = 2200, H = 1700, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d"), F = "'Noto Sans',Arial,sans-serif";
  x.fillStyle = "#fff"; x.fillRect(0, 0, W, H);
  const bx = 100, by = 100, bw = W - 200, bh = 470;
  const g = x.createLinearGradient(bx, 0, bx + bw, 0); g.addColorStop(0, "#f3f6f9"); g.addColorStop(1, "#dfe6ee"); x.fillStyle = g; x.fillRect(bx, by, bw, bh);
  if (pic) { const pw = 1080, r0 = pw / bh, ri = pic.width / pic.height; let sw = pic.width, sh = pic.height, sx = 0, sy = 0;
    if (ri > r0) { sw = sh * r0; sx = (pic.width - sw) / 2; } else { sh = sw / r0; sy = (pic.height - sh) / 2; }
    x.drawImage(pic, sx, sy, sw, sh, bx + bw - pw, by, pw, bh);
    const fg = x.createLinearGradient(bx + bw - pw, 0, bx + bw - pw + 300, 0); fg.addColorStop(0, "#e7edf3"); fg.addColorStop(1, "rgba(231,237,243,0)"); x.fillStyle = fg; x.fillRect(bx + bw - pw, by, 300, bh); }
  if (logo) { const lw = 700, lh = lw * logo.height / logo.width; x.drawImage(logo, 220, by + 130, lw, lh); }
  x.fillStyle = "#1f3d6b"; x.font = "400 42px " + F; x.textAlign = "right"; x.fillText("Обучение по здраве и безопасност", 920, by + 370); x.textAlign = "left";
  const bar = x.createLinearGradient(bx, 0, bx + bw, 0); bar.addColorStop(0, "#8dc63f"); bar.addColorStop(.45, "#00aeef"); bar.addColorStop(1, "#1f3d6b"); x.fillStyle = bar; x.fillRect(bx, by + bh, bw, 18);
  x.strokeStyle = "#1f3d6b"; x.lineWidth = 4; x.strokeRect(bx, by, bw, H - 200);
  x.textAlign = "center"; const cx = W / 2;
  x.fillStyle = "#4d4d4d"; x.font = "700 96px " + F; x.fillText("Сертификат за завършено обучение", cx, 760);
  const nm = r.who.name; let fs = 130; x.font = `400 ${fs}px ${F}`; while (x.measureText(nm).width > 1700 && fs > 70) { fs -= 6; x.font = `400 ${fs}px ${F}`; }
  x.fillStyle = "#111"; x.fillText(nm, cx, 990); x.fillStyle = "#c8ccd0"; x.fillRect(300, 1040, W - 600, 3);
  x.fillStyle = "#555"; x.font = "400 40px " + F; x.fillText("успешно завърши обучението", cx, 1120);
  const course = "Критични контроли: " + m.title.toLowerCase() + " · " + m.levels[lvl].short; fs = 70; x.font = `400 ${fs}px ${F}`; while (x.measureText(course).width > 1800 && fs > 44) { fs -= 4; x.font = `400 ${fs}px ${F}`; }
  x.fillStyle = "#111"; x.fillText(course, cx, 1240);
  const d = new Date(r.iso || Date.now());
  x.fillStyle = "#666"; x.font = "400 44px " + F;
  x.fillText(`РЕЗУЛТАТ: ${scoreOf(m.levels[lvl].test, r)} ОТ ${m.levels[lvl].test.length}`, cx, 1350);
  x.fillText(`${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()} Г.`, cx, 1440);
  const meta = [r.who.company, r.who.site, r.sync && r.sync.id ? "№ " + r.sync.id : ""].filter(Boolean).join("  ·  ");
  if (meta) { x.font = "400 34px " + F; x.fillStyle = "#888"; x.fillText(meta, cx, 1530); }
  return c;
}
function pdfFromJpeg(jpeg, w, h) {
  const enc = s => new TextEncoder().encode(s), parts = [], offs = []; let len = 0;
  const add = p => { const b = typeof p === "string" ? enc(p) : p; parts.push(b); len += b.length; };
  const obj = (n, body) => { offs[n] = len; add(`${n} 0 obj\n`); body(); add("\nendobj\n"); };
  add("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  obj(1, () => add("<</Type/Catalog/Pages 2 0 R>>"));
  obj(2, () => add("<</Type/Pages/Kids[3 0 R]/Count 1>>"));
  obj(3, () => add("<</Type/Page/Parent 2 0 R/MediaBox[0 0 792 612]/Resources<</XObject<</Im0 4 0 R>>>>/Contents 5 0 R>>"));
  obj(4, () => { add(`<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpeg.length}>>\nstream\n`); add(jpeg); add("\nendstream"); });
  const cs = "q 792 0 0 612 0 0 cm /Im0 Do Q"; obj(5, () => add(`<</Length ${cs.length}>>\nstream\n${cs}\nendstream`));
  const xref = len; add(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map(n => String(offs[n]).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, { type: "application/pdf" });
}
async function downloadCert(kind) {
  const m = M(), r = MS(m.id).res["t" + S.lvl], msg = document.getElementById("dlmsg");
  const c = await certCanvas(m, S.lvl, r);
  let blob = kind === "pdf" ? pdfFromJpeg(new Uint8Array(await (await new Promise(res => c.toBlob(res, "image/jpeg", .92))).arrayBuffer()), c.width, c.height) : await new Promise(res => c.toBlob(res, "image/png"));
  const name = `sertifikat-${m.id}-nivo${S.lvl}-${(r.who.name || "").trim().replace(/\s+/g, "-")}.${kind}`;
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}

// ---------- събития ----------
const whoOk = () => S.who.name.trim().length > 2 && S.who.company;
const onWho = e => { const w = e.target.dataset && e.target.dataset.w; if (!w) return; S.who[w] = e.target.value.slice(0, 80); save(); const n = document.getElementById("whyno"); if (n) n.textContent = whoOk() ? "" : "Попълнете име и дружество."; };
app.addEventListener("input", onWho); app.addEventListener("change", onWho);
document.getElementById("home").addEventListener("click", () => openMod(null));
app.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return; const m = M();
  if (b.dataset.mod) { openMod(b.dataset.mod); return; }
  if (b.id === "tocat") { openMod(null); return; }
  if (b.dataset.go) { S.lvl = +b.dataset.go; S.step = firstOpen(); save(); render(); window.scrollTo({ top: 0 }); return; }
  if (b.dataset.s != null) { if (unlocked(+b.dataset.s)) go(+b.dataset.s); return; }
  if (b.id === "prev") { if (S.step) go(S.step - 1); else { S.lvl = 0; save(); render(); } return; }
  if (b.id === "next") { if (needMini()) return; mark(); go(S.step + 1); return; }
  if (b.id === "fin") { mark(); S.lvl = 0; save(); render(); window.scrollTo({ top: 0 }); return; }
  const ms = m && MS(m.id);
  const qz = b.closest(".quiz[data-k]"); if (qz && b.dataset.i != null) { if (ms.ans[qz.dataset.k] == null) { ms.ans[qz.dataset.k] = +b.dataset.i; save(); keep(render); } return; }
  const tq = b.closest(".quiz[data-t]"); if (tq && b.dataset.j != null) { const k = "t" + S.lvl; ms.res[k] = ms.res[k] || { a: [] }; ms.res[k].a[+tq.dataset.t] = +b.dataset.j; save(); keep(render); return; }
  if (b.id === "submit") { if (!whoOk()) { document.getElementById("whyno").textContent = "Попълнете име и дружество."; document.getElementById(S.who.name.trim().length > 2 ? "w-co" : "w-name").focus(); return; }
    const k = "t" + S.lvl, now = new Date(); Object.assign(ms.res[k], { sub: true, iso: now.toISOString(), who: Object.assign({}, S.who) }); save(); render(); window.scrollTo({ top: 0 }); send(m.id, k); return; }
  if (b.id === "resend") { send(m.id, "t" + S.lvl); return; }
  if (b.id === "retry") { ms.res["t" + S.lvl] = { a: [] }; save(); render(); window.scrollTo({ top: 0 }); return; }
  if (b.id === "dlpdf") { downloadCert("pdf"); return; }
  if (b.id === "dlpng") { downloadCert("png"); return; }
  const sg = b.closest(".seg[data-g]"); if (sg) { ms.gap[sg.dataset.g] = b.dataset.v; save(); keep(render); return; }
});
document.addEventListener("keydown", e => { if (!S.lvl || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return; if (e.key === "ArrowRight") { const n = document.getElementById("next"); if (n && !n.disabled) n.click(); } if (e.key === "ArrowLeft" && S.step) document.getElementById("prev").click(); });
addEventListener("resize", setHd);
addEventListener("hashchange", () => { const id = location.hash.slice(1); if (byId(id) && S.mod !== id) openMod(id); });
{ const id = location.hash.slice(1); if (byId(id) && S.mod !== id) { S.mod = id; S.lvl = 0; } }
render();
MODS.forEach(m => ["t1", "t2"].forEach(k => { const r = MS(m.id).res[k]; if (r && r.sub && (!r.sync || r.sync.st !== "ok")) send(m.id, k); }));
}
