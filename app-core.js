var KEY = "car-tracker-v1";
var PAGE_KEY = "car-v2-page";
var TYPES = [
{ id: "oil",        label: "زيت",       icon: "🛢️" },
{ id: "service",    label: "صيانة",     icon: "🔧" },
{ id: "inspection", label: "فحص",       icon: "📋" },
{ id: "repair",     label: "إصلاح",     icon: "🛠️" },
{ id: "parts",      label: "قطع غيار",  icon: "⚙️" },
{ id: "fuel",       label: "وقود",      icon: "⛽" },
{ id: "insurance",  label: "تأمين",     icon: "🛡️" },
{ id: "other",      label: "أخرى",      icon: "🧾" }
];
var DEFAULTS = {
car: { name: "سيارتي", model: "", plate: "" },
settings: { oilKm: 5000, oilMonths: 6, maintMonths: 6, inspectMonths: 12, currentOdo: 0, nextInspection: "", currency: "ر.س", notifyOn: false },
records: [],
parts: []
};
function clone(o) { return JSON.parse(JSON.stringify(o)); }
var state = load();
function load() {
try {
var raw = localStorage.getItem(KEY);
if (!raw) return clone(DEFAULTS);
var p = JSON.parse(raw) || {};
return {
car: Object.assign({}, DEFAULTS.car, p.car || {}),
settings: Object.assign({}, DEFAULTS.settings, p.settings || {}),
records: Array.isArray(p.records) ? p.records : [],
parts: Array.isArray(p.parts) ? p.parts : []
};
} catch (e) { return clone(DEFAULTS); }
}
function save() {
try { localStorage.setItem(KEY, JSON.stringify(state)); }
catch (e) { toast("تعذّر الحفظ — يمكن الصور كبيرة"); }
}
var $ = function (s) { return document.querySelector(s); };
var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
/* ---------- helpers ---------- */
function pad(n) { return (n < 10 ? "0" : "") + n; }
function todayISO() {
var d = new Date();
return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
}
function parseISO(s) {
if (!s) return null;
var d = new Date(s + "T00:00:00");
return isNaN(d.getTime()) ? null : d;
}
function addMonths(iso, m) {
var d = parseISO(iso);
if (!d) return "";
var day = d.getDate();
d.setDate(1);
d.setMonth(d.getMonth() + Number(m || 0));
var last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
d.setDate(Math.min(day, last));
return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
}
function daysFromToday(iso) {
var d = parseISO(iso);
if (!d) return null;
return Math.round((d - parseISO(todayISO())) / 86400000);
}
function fmtDate(iso) {
var d = parseISO(iso);
if (!d) return "—";
try {
return d.toLocaleDateString("ar-SA-u-ca-gregory-nu-latn", { day: "numeric", month: "short", year: "numeric" });
} catch (e) { return iso; }
}
function fmtNum(n) { return (Number(n) || 0).toLocaleString("en-US"); }
function fmtMoney(n) { return fmtNum(n) + " " + state.settings.currency; }
function esc(s) {
return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
});
}
function typeOf(id) {
for (var i = 0; i < TYPES.length; i++) if (TYPES[i].id === id) return TYPES[i];
return TYPES[TYPES.length - 1];
}
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function sorted() {
return state.records.slice().sort(function (a, b) {
if (a.date === b.date) return (b.created || 0) - (a.created || 0);
return a.date < b.date ? 1 : -1;
});
}
function lastOf(type) {
var list = sorted().filter(function (r) { return r.type === type; });
return list.length ? list[0] : null;
}
function currentOdo() {
var v = Number(state.settings.currentOdo) || 0;
state.records.forEach(function (r) {
var o = Number(r.odometer) || 0;
if (o > v) v = o;
});
return v;
}
function totalSpend() {
var t = state.records.reduce(function (s, r) { return s + (Number(r.cost) || 0); }, 0);
return state.parts.reduce(function (s, p) { return s + (Number(p.cost) || 0); }, t);
}
function monthSpend() {
var pre = todayISO().slice(0, 7);
var t = state.records.reduce(function (s, r) {
return (r.date || "").slice(0, 7) === pre ? s + (Number(r.cost) || 0) : s;
}, 0);
return state.parts.reduce(function (s, p) {
return (p.installDate || "").slice(0, 7) === pre ? s + (Number(p.cost) || 0) : s;
}, t);
}
/* ---------- statuses ---------- */
function dateStatus(due, extra, span) {
var days = daysFromToday(due);
if (days == null) return null;
var tone = days < 0 ? "late" : days <= 30 ? "soon" : "ok";
return {
tone: tone,
badge: tone === "late" ? "متأخر" : tone === "soon" ? "قريب" : "تمام",
big: days >= 0 ? "باقي " + days + " يوم" : "متأخر " + (-days) + " يوم",
sub: "الموعد " + fmtDate(due) + (extra ? " • " + extra : "")
};
}
function oilStatus() {
var s = state.settings, last = lastOf("oil");
if (!last) return { tone: "neutral", badge: "غير مسجّل", big: "سجّل تغيير الزيت", sub: "بنحسب لك الموعد القادم بعد أول تسجيل." };
var interval = Number(s.oilKm) || 5000;
var lastOdo = Number(last.odometer) || 0;
var remain = lastOdo + interval - currentOdo();
var due = addMonths(last.date, s.oilMonths);
var left = daysFromToday(due);
var tone = (remain <= 0 || (left != null && left < 0)) ? "late" : (remain <= 500 || (left != null && left <= 30)) ? "soon" : "ok";
return {
tone: tone,
badge: tone === "late" ? "متأخر" : tone === "soon" ? "قريب" : "تمام",
big: remain > 0 ? "باقي " + fmtNum(remain) + " كم" : "تجاوزت " + fmtNum(-remain) + " كم",
sub: "آخر تغيير " + fmtDate(last.date) + " • الموعد " + fmtDate(due)
};
}
function inspectionStatus() {
var s = state.settings, st = null;
if (s.nextInspection) {
st = dateStatus(s.nextInspection, "تاريخ مُدخل يدوياً");
} else {
var last = lastOf("inspection");
if (!last) return { tone: "neutral", badge: "غير مسجّل", big: "ما فيه فحص مسجّل", sub: "سجّل فحص أو اكتب تاريخه في الإعدادات." };
st = dateStatus(addMonths(last.date, s.inspectMonths), "آخر فحص " + fmtDate(last.date));
}
return st || { tone: "neutral", badge: "—", big: "—", sub: "" };
}
function serviceStatus() {
var last = lastOf("service");
if (!last) return { tone: "neutral", badge: "غير مسجّل", big: "ما فيه صيانة مسجّلة", sub: "سجّل أول صيانة دورية." };
var st = dateStatus(addMonths(last.date, state.settings.maintMonths), "آخر صيانة " + fmtDate(last.date));
return st || { tone: "neutral", badge: "—", big: "—", sub: "" };
}
