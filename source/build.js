// Сглобява модулите: позиции на верните отговори, modules/*.js, Code.gs, index.html.
const fs = require("fs"), path = require("path");
const ORDER = ["fah", "energy", "mobile", "road", "hotmeal", "coalmill", "fuelfire", "engulf", "collapse", "pollution"];
const OUT = process.argv[2] || path.join(__dirname, "..");
const mods = [];
global.M = m => mods.push(m);
for (const id of ORDER) { const f = path.join(__dirname, "modules", id + ".js"); if (fs.existsSync(f)) eval(fs.readFileSync(f, "utf8")); }
let seed = 7;
const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
function positions(n, opts) {
  for (;;) {
    const base = []; for (let i = 0; i < n; i++) base.push(i % opts);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [base[i], base[j]] = [base[j], base[i]]; }
    let ok = true; for (let i = 2; i < n; i++) if (base[i] === base[i - 1] && base[i] === base[i - 2]) ok = false;
    if (ok) return base;
  }
}
const keys = {};
fs.mkdirSync(path.join(OUT, "modules"), { recursive: true });
for (const m of mods) {
  const opts = Math.min(...m.t1.map(q => q[1].length), ...m.t2.map(q => q[1].length));
  m.pos1 = m.pos1 || positions(m.t1.length, opts);
  m.pos2 = m.pos2 || positions(m.t2.length, opts);
  m.mpos = m.mpos || m.cc.map((c, i) => (i + 1 + c.no) % c.mq.o.length);
  for (const [t, l] of [[m.t1, 1], [m.t2, 2]]) t.forEach((q, i) => { if (q[2] >= q[1].length || q.length !== 4) throw new Error(`${m.id} t${l} q${i + 1} malformed`); });
  m.cc.forEach(c => ["name", "short", "def", "checks", "docs", "stop", "mq", "obj", "rows", "target", "trig", "faq"].forEach(k => { if (c[k] == null) throw new Error(`${m.id} cc${c.no} missing ${k}`); }));
  for (const im of [...m.cc.map(c => "cc" + c.no), m.hero, m.why.img].filter(Boolean)) if (!fs.existsSync(path.join(OUT, "img", m.id, im + ".jpg"))) throw new Error(`${m.id} missing image ${im}`);
  keys[m.course] = { 1: m.pos1, 2: m.pos2 };
  fs.writeFileSync(path.join(OUT, "modules", m.id + ".js"), "(window.MODULES = window.MODULES || []).push(" + JSON.stringify(m) + ");\n");
}
fs.mkdirSync(path.join(OUT, "apps-script"), { recursive: true });
const ks = "{\n" + Object.entries(keys).map(([c, k]) => `  '${c}': {\n    1: [${k[1].join(", ")}],\n    2: [${k[2].join(", ")}]\n  }`).join(",\n") + "\n}";
fs.writeFileSync(path.join(OUT, "apps-script", "Code.gs"), fs.readFileSync(path.join(__dirname, "Code.template.gs"), "utf8").replace("/*KEYS*/{}", ks));
require("child_process").execSync(`cd ${OUT} && python3 ${path.join(__dirname, "mkindex.py")} ${mods.map(m => m.id).join(",")}`);
console.log(mods.map(m => `${m.id}: cc ${m.cc.length}, t1 ${m.pos1.join("")}, t2 ${m.pos2.join("")}`).join("\n"));
