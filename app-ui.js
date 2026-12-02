/* ---------- toast ---------- */
var toastTimer;
function toast(msg) {
var el = $("#toast");
el.textContent = msg;
el.classList.add("on");
clearTimeout(toastTimer);
toastTimer = setTimeout(function () { el.classList.remove("on"); }, 2200);
}
/* ---------- pages ---------- */
function showPage(name) {
var pages = $$(".page");
for (var i = 0; i < pages.length; i++) {
pages[i].classList.toggle("on", pages[i].getAttribute("data-page") === name);
}
$$("#nav button").forEach(function (b) {
b.classList.toggle("on", b.getAttribute("data-page") === name);
});
try { localStorage.setItem(PAGE_KEY, name); } catch (e) {}
window.scrollTo(0, 0);
}
/* ---------- state of the form ---------- */
var pickedType = "oil";
var logFilter = "";
var invData = { r: "", p: "", s: "" };
var NO_WARRANTY = { oil: 1, fuel: 1, inspection: 1 };
function syncWarrantyFields() {
var off = !!NO_WARRANTY[pickedType];
["#wStartField", "#wEndField", "#invField"].forEach(function (s) {
var el = $(s);
if (el) el.hidden = off;
});
if (off) {
$("#r-wstart").value = "";
$("#r-wend").value = "";
clearInv("r");
}
}
function syncOdoField() {
var el = $("#odoField");
if (el) el.hidden = pickedType !== "oil";
}
/* ---------- events ---------- */
$("#nav").addEventListener("click", function (e) {
var b = e.target.closest("button[data-page]");
if (b) showPage(b.getAttribute("data-page"));
});
$("#typeChips").addEventListener("click", function (e) {
var b = e.target.closest("button[data-type]");
if (!b) return;
pickedType = b.getAttribute("data-type");
renderTypeChips();
syncOdoField();
syncWarrantyFields();
});
$("#addRec").addEventListener("click", function () {
var costVal = $("#r-cost").value;
if (costVal === "") return toast("اكتب المبلغ");
var rec = {
id: uid(),
type: pickedType,
date: $("#r-date").value || todayISO(),
odometer: pickedType === "oil" ? (Number($("#r-odo").value) || 0) : 0,
cost: Number(costVal) || 0,
vendor: $("#r-vendor").value.trim(),
note: $("#r-note").value.trim(),
warrantyStart: NO_WARRANTY[pickedType] ? "" : ($("#r-wstart").value || ""),
warrantyEnd: NO_WARRANTY[pickedType] ? "" : ($("#r-wend").value || ""),
invoice: NO_WARRANTY[pickedType] ? "" : invData.r,
created: Date.now()
};
state.records.push(rec);
if (rec.odometer > (Number(state.settings.currentOdo) || 0)) state.settings.currentOdo = rec.odometer;
save();
renderAll();
$("#r-cost").value = "";
$("#r-vendor").value = "";
$("#r-note").value = "";
$("#r-wstart").value = "";
$("#r-wend").value = "";
clearInv("r");
toast("تم الحفظ ✓");
showPage("home");
});
$("#addPart").addEventListener("click", function () {
var name = $("#p-name").value.trim();
if (!name) return toast("اكتب اسم القطعة");
state.parts.push({
id: uid(),
name: name,
installDate: $("#p-install").value || todayISO(),
nextDate: $("#p-next").value || "",
warrantyStart: $("#p-wstart").value || "",
warranty: $("#p-warranty").value || "",
invoice: invData.p,
cost: Number($("#p-cost").value) || 0,
created: Date.now()
});
save();
renderAll();
["#p-name", "#p-next", "#p-wstart", "#p-warranty", "#p-cost"].forEach(function (s) { $(s).value = ""; });
clearInv("p");
$("#p-install").value = todayISO();
toast("تم حفظ القطعة ✓");
});
$("#partList").addEventListener("click", function (e) {
var v = e.target.closest("[data-view-part]");
if (v) {
var pid = v.getAttribute("data-view-part");
var pfound = state.parts.filter(function (p) { return p.id === pid; })[0];
return openViewer(pfound && pfound.invoice);
}
var b = e.target.closest("[data-del-part]");
if (b) {
if (!confirm("حذف القطعة؟")) return;
var id = b.getAttribute("data-del-part");
state.parts = state.parts.filter(function (p) { return p.id !== id; });
save();
renderAll();
toast("تم الحذف");
return;
}
var o = e.target.closest("[data-open-part]");
if (o) openSheet("part", o.getAttribute("data-open-part"));
});
$("#filterChips").addEventListener("click", function (e) {
var b = e.target.closest("button[data-filter]");
if (!b) return;
logFilter = b.getAttribute("data-filter");
renderFilterChips();
renderLog();
});
$("#logList").addEventListener("click", function (e) {
var v = e.target.closest("[data-view-rec],[data-view-part]");
if (v) {
var isPart = v.hasAttribute("data-view-part");
var vid = v.getAttribute(isPart ? "data-view-part" : "data-view-rec");
var found = isPart ? findPart(vid) : findRec(vid);
return openViewer(found && found.invoice);
}
var b = e.target.closest("[data-del-rec],[data-del-part]");
if (b) {
var delPart = b.hasAttribute("data-del-part");
if (!confirm(delPart ? "حذف مشترى الضمان؟" : "حذف العملية؟")) return;
var id = b.getAttribute(delPart ? "data-del-part" : "data-del-rec");
if (delPart) state.parts = state.parts.filter(function (p) { return p.id !== id; });
else state.records = state.records.filter(function (r) { return r.id !== id; });
save();
renderAll();
toast("تم الحذف");
return;
}
var o = e.target.closest("[data-open-rec],[data-open-part]");
if (o) {
var openPart = o.hasAttribute("data-open-part");
openSheet(openPart ? "part" : "rec", o.getAttribute(openPart ? "data-open-part" : "data-open-rec"));
}
});
$("#recent").addEventListener("click", function (e) {
var o = e.target.closest("[data-open]");
if (!o) return;
var bits = o.getAttribute("data-open").split(":");
openSheet(bits[0], bits[1]);
});
$("#saveSet").addEventListener("click", function () {
state.car.name = $("#s-name").value.trim() || "سيارتي";
state.car.model = $("#s-model").value.trim();
state.car.plate = $("#s-plate").value.trim();
state.settings.currentOdo = Number($("#s-odo").value) || 0;
state.settings.oilKm = Number($("#s-oilkm").value) || 5000;
state.settings.oilMonths = Number($("#s-oilmonths").value) || 6;
state.settings.maintMonths = Number($("#s-maintmonths").value) || 6;
state.settings.inspectMonths = Number($("#s-inspectmonths").value) || 12;
state.settings.nextInspection = $("#s-nextinsp").value || "";
save();
renderAll();
toast("تم حفظ الإعدادات ✓");
});
$("#exportBtn").addEventListener("click", function () {
var blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
var url = URL.createObjectURL(blob);
var a = document.createElement("a");
a.href = url;
a.download = "car-backup-" + todayISO() + ".json";
document.body.appendChild(a);
a.click();
a.remove();
setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
toast("تم التصدير");
});
$("#importBtn").addEventListener("click", function () { $("#importFile").click(); });
$("#importFile").addEventListener("change", function (e) {
var file = e.target.files && e.target.files[0];
if (!file) return;
var reader = new FileReader();
reader.onload = function () {
try {
var p = JSON.parse(reader.result);
if (!p || typeof p !== "object") throw new Error("bad");
if (!confirm("استبدال البيانات الحالية بالنسخة المستوردة؟")) return;
state = {
car: Object.assign({}, DEFAULTS.car, p.car || {}),
settings: Object.assign({}, DEFAULTS.settings, p.settings || {}),
records: Array.isArray(p.records) ? p.records : [],
parts: Array.isArray(p.parts) ? p.parts : []
};
save();
renderAll();
toast("تم الاستيراد ✓");
} catch (err) { toast("الملف غير صالح"); }
};
reader.readAsText(file);
e.target.value = "";
});
$("#resetBtn").addEventListener("click", function () {
if (!confirm("سيتم حذف كل البيانات. متابعة؟")) return;
state = clone(DEFAULTS);
save();
renderAll();
toast("تم حذف كل البيانات");
});
/* ---------- init ---------- */
$("#r-date").value = todayISO();
$("#p-install").value = todayISO();
renderTypeChips();
syncOdoField();
syncWarrantyFields();
bindInvoice("r");
bindInvoice("p");
$("#notifBtn").addEventListener("click", function () {
if (!("Notification" in window)) return toast("متصفحك ما يدعم التنبيهات — استخدم زر التقويم");
if (state.settings.notifyOn && Notification.permission === "granted") {
state.settings.notifyOn = false;
save();
renderNotifBtn();
return toast("تم إيقاف التنبيهات");
}
try {
Notification.requestPermission().then(function (p) {
if (p !== "granted") return toast("التنبيهات مرفوضة — فعّلها من إعدادات المتصفح");
state.settings.notifyOn = true;
save();
renderNotifBtn();
toast("تم تفعيل التنبيهات ✓");
checkNotifs();
});
} catch (e) { toast("تعذّر تفعيل التنبيهات"); }
});
$("#calBtn").addEventListener("click", downloadCalendar);
$("#sh-save").addEventListener("click", saveSheet);
$("#sh-del").addEventListener("click", deleteSheet);
$("#sh-close").addEventListener("click", closeSheet);
$("#sheet").addEventListener("click", function (e) { if (e.target.id === "sheet") closeSheet(); });
$("#viewerClose").addEventListener("click", function () { $("#viewer").hidden = true; });
$("#viewer").addEventListener("click", function (e) { if (e.target.id === "viewer") $("#viewer").hidden = true; });
renderFilterChips();
renderAll();
if ("serviceWorker" in navigator) {
try { navigator.serviceWorker.register("sw.js").catch(function () {}); } catch (e) {}
}
setTimeout(checkNotifs, 1500);
var startPage = "home";
try { startPage = localStorage.getItem(PAGE_KEY) || "home"; } catch (e) {}
showPage(startPage);
