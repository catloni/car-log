/* ---------- render ---------- */
function renderHeader() {
var c = state.car;
var bits = [c.model, c.plate].filter(Boolean).join(" • ");
$("#carLine").textContent = (c.name || "سيارتي") + (bits ? " • " + bits : "");
}
function compressImage(file, cb) {
var reader = new FileReader();
reader.onload = function () {
var img = new Image();
img.onload = function () {
var max = 900;
var r = Math.min(1, max / Math.max(img.width, img.height));
var c = document.createElement("canvas");
c.width = Math.round(img.width * r);
c.height = Math.round(img.height * r);
c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
try { cb(c.toDataURL("image/jpeg", 0.68)); } catch (e2) { cb(""); }
};
img.onerror = function () { cb(""); };
img.src = reader.result;
};
reader.onerror = function () { cb(""); };
reader.readAsDataURL(file);
}
function openViewer(url) {
if (!url) return;
$("#viewerImg").src = url;
$("#viewer").hidden = false;
}
var INV = {
r: { input: "#r-invoice", btn: "#r-invBtn", prev: "#r-invPrev", clear: "#r-invClear" },
p: { input: "#p-invoice", btn: "#p-invBtn", prev: "#p-invPrev", clear: "#p-invClear" },
s: { input: "#d-invoice", btn: "#d-invBtn", prev: "#d-invPrev", clear: "#d-invClear" }
};
function setInvPreview(which, url) {
var c = INV[which], img = $(c.prev), clr = $(c.clear);
if (!img || !clr) return;
if (url) { img.src = url; img.hidden = false; clr.hidden = false; }
else { img.removeAttribute("src"); img.hidden = true; clr.hidden = true; }
}
function clearInv(which) {
var c = INV[which], btn = $(c.btn);
invData[which] = "";
setInvPreview(which, "");
if (btn) btn.textContent = "📷 إضافة صورة";
}
function bindInvoice(which) {
var c = INV[which], input = $(c.input), btn = $(c.btn), prev = $(c.prev), clr = $(c.clear);
if (!input || !btn || !prev || !clr) return;
btn.onclick = function () { input.click(); };
input.onchange = function (e) {
var f = e.target.files && e.target.files[0];
e.target.value = "";
if (!f) return;
toast("جاري تجهيز الصورة…");
compressImage(f, function (url) {
if (!url) return toast("تعذّر قراءة الصورة");
invData[which] = url;
setInvPreview(which, url);
var b = $(c.btn);
if (b) b.textContent = "📷 تغيير الصورة";
toast("تمت إضافة الصورة ✓");
});
};
clr.onclick = function () { clearInv(which); };
prev.onclick = function () { openViewer(invData[which] || prev.getAttribute("src") || ""); };
}
function renderStats() {
var rows = [
["إجمالي المصروفات", fmtMoney(totalSpend())],
["هذا الشهر", fmtMoney(monthSpend())]
];
$("#stats").innerHTML = rows.map(function (r) {
return '<div class="stat"><span>' + r[0] + "</span><b>" + r[1] + "</b></div>";
}).join("");
}
function remCard(title, icon, st) {
return (
'<div class="rem tone-' + st.tone + '">' +
'<div class="rem-top"><h3>' + icon + " " + title + '</h3><span class="badge">' + st.badge + "</span></div>" +
'<div class="big">' + st.big + "</div>" +
'<div class="sub">' + st.sub + "</div>" +
"</div>"
);
}
function renderReminders() {
$("#reminders").innerHTML =
remCard("تغيير الزيت", "🛢️", oilStatus()) +
remCard("الفحص الدوري", "📋", inspectionStatus()) +
remCard("الصيانة الدورية", "🔧", serviceStatus());
}
function recentList() {
var items = [];
state.records.forEach(function (r) {
var t = typeOf(r.type);
items.push({
kind: "rec", id: r.id, date: r.date || "", created: r.created || 0,
title: t.icon + " " + t.label, cost: r.cost, note: r.note || r.vendor || ""
});
});
state.parts.forEach(function (p) {
items.push({
kind: "part", id: p.id, date: p.installDate || "", created: p.created || 0,
title: "🧩 " + p.name, cost: p.cost, note: ""
});
});
items.sort(function (a, b) {
if (a.date === b.date) return b.created - a.created;
return a.date < b.date ? 1 : -1;
});
return items;
}
function renderRecent() {
var list = recentList().slice(0, 4);
if (!list.length) {
$("#recent").innerHTML = '<div class="empty">ما فيه شيء بعد — ابدأ من زر «تسجيل».</div>';
return;
}
$("#recent").innerHTML = list.map(function (it) {
return (
'<div class="item" data-open="' + it.kind + ":" + esc(it.id) + '"><div><div class="t">' + esc(it.title) + "</div>" +
'<div class="s">' + fmtDate(it.date) + (it.note ? " • " + esc(it.note) : "") + "</div></div>" +
'<div class="m">' + fmtMoney(it.cost) + "</div></div>"
);
}).join("");
}
function renderTypeChips() {
$("#typeChips").innerHTML = TYPES.map(function (t) {
return '<button type="button" data-type="' + t.id + '"' + (t.id === pickedType ? ' class="on"' : "") + ">" + t.icon + " " + t.label + "</button>";
}).join("");
}
function renderParts() {
var list = state.parts.slice().sort(function (a, b) {
var da = a.installDate || "", db = b.installDate || "";
if (da === db) return (b.created || 0) - (a.created || 0);
return da < db ? 1 : -1;
});
if (!list.length) {
$("#partList").innerHTML = '<div class="empty">ما فيه قطع مسجّلة.</div>';
return;
}
$("#partList").innerHTML = list.map(function (p) {
var sub = ["تركيب " + fmtDate(p.installDate)];
if (p.nextDate) {
var d = daysFromToday(p.nextDate);
var cls = d < 0 ? "late" : d <= 30 ? "soon" : "ok";
var txt = d < 0 ? "متأخر " + (-d) + " يوم" : "باقي " + d + " يوم";
sub.push("تغيير " + fmtDate(p.nextDate) + ' <span class="pill ' + cls + '">' + txt + "</span>");
}
if (p.warranty || p.warrantyStart) {
var w = p.warranty ? daysFromToday(p.warranty) : null;
var label = p.warrantyStart && p.warranty
? "ضمان من " + fmtDate(p.warrantyStart) + " إلى " + fmtDate(p.warranty)
: p.warrantyStart ? "الضمان من " + fmtDate(p.warrantyStart) : "ضمان " + fmtDate(p.warranty);
sub.push(label + (w == null ? "" : ' <span class="pill ' + (w >= 0 ? "ok" : "late") + '">' + (w >= 0 ? "ساري" : "منتهي") + "</span>"));
}
return (
'<div class="item" data-id="' + esc(p.id) + '" data-open-part="' + esc(p.id) + '">' +
(p.invoice ? '<img class="thumb" alt="صورة الفاتورة" data-view-part="' + esc(p.id) + '" src="' + p.invoice + '">' : "") +
"<div><div class=\"t\">" + esc(p.name) + '</div><div class="s">' + sub.join("<br>") + "</div></div>" +
'<div class="end"><span class="m">' + (Number(p.cost) ? fmtMoney(p.cost) : "") + "</span>" +
'<button type="button" class="x" data-del-part="' + esc(p.id) + '">✕</button></div>' +
"</div>"
);
}).join("");
}
function renderFilterChips() {
var html = '<button type="button" data-filter=""' + (logFilter === "" ? ' class="on"' : "") + ">الكل</button>";
html += TYPES.map(function (t) {
return '<button type="button" data-filter="' + t.id + '"' + (t.id === logFilter ? ' class="on"' : "") + ">" + t.icon + " " + t.label + "</button>";
}).join("");
$("#filterChips").innerHTML = html;
}
function monthLabel(iso) {
var d = parseISO(iso);
if (!d) return "بدون تاريخ";
try {
return d.toLocaleDateString("ar-SA-u-ca-gregory-nu-latn", { month: "long", year: "numeric" });
} catch (e) { return iso.slice(0, 7); }
}
function fallbackDate(iso, created) {
if (iso) return iso;
if (!created) return "";
var d = new Date(created);
return isNaN(d.getTime()) ? "" : d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
}
function logItems() {
var items = [];
state.records.forEach(function (r) {
var t = typeOf(r.type);
var extra = [];
if (r.type === "oil" && Number(r.odometer)) extra.push(fmtNum(r.odometer) + " كم");
if (r.warrantyEnd) extra.push("ضمان إلى " + fmtDate(r.warrantyEnd));
if (r.vendor) extra.push(esc(r.vendor));
if (r.note) extra.push(esc(r.note));
items.push({
kind: "rec", type: r.type, id: r.id, date: fallbackDate(r.date, r.created), created: r.created || 0,
title: t.icon + " " + t.label, extra: extra, cost: r.cost, invoice: r.invoice
});
});
state.parts.forEach(function (p) {
var pdate = fallbackDate(p.installDate, p.created);
var extra = ["تركيب " + fmtDate(pdate)];
if (p.nextDate) extra.push("تغيير " + fmtDate(p.nextDate));
if (p.warranty) extra.push("ضمان إلى " + fmtDate(p.warranty));
else if (p.warrantyStart) extra.push("الضمان من " + fmtDate(p.warrantyStart));
items.push({
kind: "part", type: "parts", id: p.id, date: pdate, created: p.created || 0,
title: "🧩 " + p.name, extra: extra, cost: p.cost, invoice: p.invoice
});
});
items.sort(function (a, b) {
if (a.date === b.date) return b.created - a.created;
if (!a.date) return 1;
if (!b.date) return -1;
return a.date < b.date ? 1 : -1;
});
if (logFilter) items = items.filter(function (it) { return it.type === logFilter; });
return items;
}
function logItemHtml(it) {
var open = it.kind === "part" ? "data-open-part" : "data-open-rec";
var view = it.kind === "part" ? "data-view-part" : "data-view-rec";
var del = it.kind === "part" ? "data-del-part" : "data-del-rec";
return (
'<div class="item" data-id="' + esc(it.id) + '" ' + open + '="' + esc(it.id) + '">' +
(it.invoice ? '<img class="thumb" alt="صورة الفاتورة" ' + view + '="' + esc(it.id) + '" src="' + it.invoice + '">' : "") +
'<div><div class="t">' + esc(it.title) + "</div>" +
'<div class="s">' + fmtDate(it.date) + (it.extra.length ? " • " + it.extra.join(" • ") : "") + "</div></div>" +
'<div class="end"><span class="m">' + (Number(it.cost) ? fmtMoney(it.cost) : "") + "</span>" +
'<button type="button" class="x" ' + del + '="' + esc(it.id) + '">✕</button></div>' +
"</div>"
);
}
function renderLog() {
var items = logItems();
if (!items.length) {
$("#logList").innerHTML = '<div class="empty">ما فيه شيء مسجّل.</div>';
return;
}
var groups = [];
items.forEach(function (it) {
var key = it.date ? it.date.slice(0, 7) : "";
var g = groups[groups.length - 1];
if (!g || g.key !== key) {
g = { key: key, label: it.date ? monthLabel(it.date) : "بدون تاريخ", items: [] };
groups.push(g);
}
g.items.push(it);
});
$("#logList").innerHTML = groups.map(function (g) {
return (
'<div class="month">' +
'<h3 class="month-h">' + esc(g.label) + "</h3>" +
g.items.map(logItemHtml).join("") +
"</div>"
);
}).join("");
}
/* ---------- details sheet ---------- */
var sheet = null;
function findRec(id) { return state.records.filter(function (r) { return r.id === id; })[0] || null; }
function findPart(id) { return state.parts.filter(function (p) { return p.id === id; })[0] || null; }
function fld(label, type, id, val, full) {
return '<label' + (full ? ' class="full"' : "") + ">" + label +
'<input type="' + type + '" id="' + id + '" value="' + esc(val == null ? "" : val) + '"' +
(type === "number" ? ' inputmode="decimal"' : "") + " /></label>";
}
function invBlock() {
return '<div class="full"><span class="lbl">صورة الفاتورة</span><div class="inv-row">' +
'<button type="button" class="ghost sm" id="d-invBtn">📷 ' + (invData.s ? "تغيير الصورة" : "إضافة صورة") + "</button>" +
'<img id="d-invPrev" class="thumb" alt="صورة الفاتورة" hidden />' +
'<button type="button" class="ghost sm danger" id="d-invClear" hidden>حذف الصورة</button>' +
'</div><input type="file" id="d-invoice" accept="image/*" style="display:none" /></div>';
}
function openSheet(kind, id) {
sheet = { kind: kind, id: id };
renderSheet();
$("#sheet").hidden = false;
}
function closeSheet() {
sheet = null;
$("#sheet").hidden = true;
}
function renderSheet() {
if (!sheet) return;
var rec = sheet.kind === "rec" ? findRec(sheet.id) : null;
var part = sheet.kind === "part" ? findPart(sheet.id) : null;
var item = rec || part;
if (!item) { closeSheet(); return; }
invData.s = item.invoice || "";
var noWar = rec ? !!NO_WARRANTY[rec.type] : false;
$("#sh-title").textContent = rec ? typeOf(rec.type).icon + " " + typeOf(rec.type).label : "🧩 " + part.name;
var h = '<div class="fields">';
if (rec) {
h += '<label class="full">النوع<select id="d-type">' + TYPES.map(function (t) {
return '<option value="' + t.id + '"' + (t.id === rec.type ? " selected" : "") + ">" + t.icon + " " + t.label + "</option>";
}).join("") + "</select></label>";
h += fld("التاريخ", "date", "d-date", rec.date);
h += fld("المبلغ (" + state.settings.currency + ")", "number", "d-cost", rec.cost);
h += fld("المحل / الورشة", "text", "d-vendor", rec.vendor, true);
h += fld("ملاحظة", "text", "d-note", rec.note, true);
} else {
h += fld("اسم القطعة", "text", "d-name", part.name, true);
h += fld("تاريخ التركيب", "date", "d-install", part.installDate);
h += fld("التغيير القادم", "date", "d-next", part.nextDate);
h += fld("المبلغ (" + state.settings.currency + ")", "number", "d-cost", part.cost);
}
if (!noWar) {
h += fld("بداية الضمان", "date", "d-wstart", rec ? rec.warrantyStart : part.warrantyStart);
h += fld("نهاية الضمان", "date", "d-wend", rec ? rec.warrantyEnd : part.warranty);
h += invBlock();
}
h += "</div>";
$("#sh-body").innerHTML = h;
if (!noWar) { bindInvoice("s"); setInvPreview("s", invData.s); }
var sel = $("#d-type");
if (sel) sel.onchange = function () {
var r = findRec(sheet.id);
if (!r) return;
collectSheet(r, null);
r.type = sel.value;
if (NO_WARRANTY[r.type]) { r.warrantyStart = ""; r.warrantyEnd = ""; r.invoice = ""; invData.s = ""; }
save();
renderAll();
renderSheet();
toast("تم تغيير النوع ✓");
};
}
function collectSheet(rec, part) {
if (rec) {
rec.date = $("#d-date").value || rec.date;
rec.cost = Number($("#d-cost").value) || 0;
rec.vendor = $("#d-vendor").value.trim();
rec.note = $("#d-note").value.trim();
if (!NO_WARRANTY[rec.type]) {
rec.warrantyStart = $("#d-wstart").value || "";
rec.warrantyEnd = $("#d-wend").value || "";
rec.invoice = invData.s || "";
}
} else if (part) {
part.name = $("#d-name").value.trim() || part.name;
part.installDate = $("#d-install").value || part.installDate;
part.nextDate = $("#d-next").value || "";
part.cost = Number($("#d-cost").value) || 0;
part.warrantyStart = $("#d-wstart").value || "";
part.warranty = $("#d-wend").value || "";
part.invoice = invData.s || "";
}
}
function saveSheet() {
if (!sheet) return;
var rec = sheet.kind === "rec" ? findRec(sheet.id) : null;
var part = sheet.kind === "part" ? findPart(sheet.id) : null;
collectSheet(rec, part);
save();
renderAll();
closeSheet();
toast("تم حفظ التعديلات ✓");
}
function deleteSheet() {
if (!sheet) return;
if (!confirm("حذف هذا السجل؟")) return;
if (sheet.kind === "rec") state.records = state.records.filter(function (r) { return r.id !== sheet.id; });
else state.parts = state.parts.filter(function (p) { return p.id !== sheet.id; });
save();
renderAll();
closeSheet();
toast("تم الحذف");
}
function renderSettings() {
$("#s-name").value = state.car.name || "";
$("#s-model").value = state.car.model || "";
$("#s-plate").value = state.car.plate || "";
$("#s-odo").value = state.settings.currentOdo || 0;
$("#s-oilkm").value = state.settings.oilKm;
$("#s-oilmonths").value = state.settings.oilMonths;
$("#s-maintmonths").value = state.settings.maintMonths;
$("#s-inspectmonths").value = state.settings.inspectMonths;
$("#s-nextinsp").value = state.settings.nextInspection || "";
}
/* ---------- notifications ---------- */
function notifPerm() { return ("Notification" in window) ? Notification.permission : "unsupported"; }
function renderNotifBtn() {
var b = $("#notifBtn");
if (!b) return;
var on = !!state.settings.notifyOn && notifPerm() === "granted";
b.textContent = on ? "🔕 إيقاف التنبيهات" : "🔔 تفعيل تنبيهات المتصفح";
}
function dueList() {
var out = [];
var oil = oilStatus(), insp = inspectionStatus(), serv = serviceStatus();
if (oil.tone === "late" || oil.tone === "soon") out.push({ key: "oil", title: "🛢️ موعد تغيير الزيت", body: oil.big + " • " + oil.sub });
if (insp.tone === "late" || insp.tone === "soon") out.push({ key: "inspection", title: "📋 موعد الفحص الدوري", body: insp.big + " • " + insp.sub });
if (serv.tone === "late" || serv.tone === "soon") out.push({ key: "service", title: "🔧 موعد الصيانة الدورية", body: serv.big + " • " + serv.sub });
state.parts.forEach(function (p) {
if (!p.nextDate) return;
var d = daysFromToday(p.nextDate);
if (d == null || d > 30) return;
out.push({
key: "part:" + p.id,
title: "🧩 موعد تغيير " + p.name,
body: (d < 0 ? "متأخر " + (-d) + " يوم" : "باقي " + d + " يوم") + " • الموعد " + fmtDate(p.nextDate)
});
});
return out;
}
function legacyNotif(title, body, tag) {
try { new Notification(title, { body: body, tag: tag }); } catch (e) {}
}
function showNotif(title, body, tag) {
if (!("Notification" in window)) return;
if ("serviceWorker" in navigator) {
navigator.serviceWorker.getRegistration().then(function (reg) {
if (!reg) return legacyNotif(title, body, tag);
return reg.showNotification(title, { body: body, tag: tag });
}).catch(function () { legacyNotif(title, body, tag); });
return;
}
legacyNotif(title, body, tag);
}
var NOTIF_KEY = "car-notif-seen";
function checkNotifs() {
if (!state.settings.notifyOn || notifPerm() !== "granted") return false;
var seen = {};
try { seen = JSON.parse(localStorage.getItem(NOTIF_KEY) || "{}") || {}; } catch (e) {}
var today = todayISO(), sent = 0;
dueList().forEach(function (it) {
if (seen[it.key] === today) return;
showNotif(it.title, it.body, it.key);
seen[it.key] = today;
sent++;
});
try { localStorage.setItem(NOTIF_KEY, JSON.stringify(seen)); } catch (e) {}
return sent > 0;
}
/* ---------- calendar file ---------- */
function nextDay(iso) {
var d = parseISO(iso);
if (!d) return iso;
d.setDate(d.getDate() + 1);
return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
}
function icsEsc(s) {
return String(s == null ? "" : s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}
function calendarEvents() {
var ev = [], s = state.settings, name = state.car.name || "السيارة";
var oil = lastOf("oil");
if (oil) ev.push({ date: addMonths(oil.date, s.oilMonths), title: "تغيير زيت " + name, desc: "آخر تغيير " + fmtDate(oil.date) });
if (s.nextInspection) ev.push({ date: s.nextInspection, title: "فحص دوري " + name, desc: "الموعد المسجّل في الإعدادات" });
else {
var insp = lastOf("inspection");
if (insp) ev.push({ date: addMonths(insp.date, s.inspectMonths), title: "فحص دوري " + name, desc: "آخر فحص " + fmtDate(insp.date) });
}
var serv = lastOf("service");
if (serv) ev.push({ date: addMonths(serv.date, s.maintMonths), title: "صيانة دورية " + name, desc: "آخر صيانة " + fmtDate(serv.date) });
state.parts.forEach(function (p) {
if (p.nextDate) ev.push({ date: p.nextDate, title: "تغيير " + p.name, desc: "تم التركيب " + fmtDate(p.installDate) });
});
return ev.filter(function (e) { return /^\d{4}-\d{2}-\d{2}$/.test(e.date || ""); });
}
function downloadCalendar() {
var evs = calendarEvents();
if (!evs.length) return toast("ما فيه مواعيد — سجّل زيت أو فحص أول");
var stamp = new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
var lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Car Log//AR//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
evs.forEach(function (e, i) {
lines.push("BEGIN:VEVENT");
lines.push("UID:" + stamp + "-" + i + "@car-log");
lines.push("DTSTAMP:" + stamp);
lines.push("DTSTART;VALUE=DATE:" + e.date.replace(/-/g, ""));
lines.push("DTEND;VALUE=DATE:" + nextDay(e.date).replace(/-/g, ""));
lines.push("SUMMARY:" + icsEsc(e.title));
lines.push("DESCRIPTION:" + icsEsc(e.desc));
lines.push("BEGIN:VALARM");
lines.push("TRIGGER:-PT15H");
lines.push("ACTION:DISPLAY");
lines.push("DESCRIPTION:" + icsEsc(e.title));
lines.push("END:VALARM");
lines.push("END:VEVENT");
});
lines.push("END:VCALENDAR");
var blob = new Blob([lines.join("\r\n") + "\r\n"], { type: "text/calendar;charset=utf-8" });
var url = URL.createObjectURL(blob);
var a = document.createElement("a");
a.href = url;
a.download = "car-reminders-" + todayISO() + ".ics";
document.body.appendChild(a);
a.click();
a.remove();
setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
toast("تم تنزيل ملف التقويم ✓");
}
function renderAll() {
renderHeader();
renderStats();
renderReminders();
renderRecent();
renderParts();
renderLog();
renderSettings();
renderNotifBtn();
}
