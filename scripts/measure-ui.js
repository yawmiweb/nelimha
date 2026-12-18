/* سكربت قياس الواجهة — بيتحقن في الصفحة عبر cloud browser ويطلّع:
   (1) كل صف فيه أكتر من عنصر تحكم وارتفاعاتهم مختلفة بأكتر من 1px
   (2) كل شارة عدد مركز نصها بعيد عن مركز دايرتها بأكتر من 0.5px أو مش دايرة */
(() => {
  const rows = [];
  // شرائط البحث في الشريط العلوي مش صفوف نماذج — عناصرها جوه كبسولة واحدة.
  // الصف الحقيقي = العنصر الأب المباشر لعناصر التحكم (مش الفورم كله).
  const isCtrl = (el) => el.matches("button, a.btn, .btn, input.input, input.input-sm, select, .sel-btn, .datefield-btn");
  const parents = new Set();
  for (const el of document.querySelectorAll("button, a.btn, .btn, input, select, .sel-btn, .datefield-btn")) {
    if (el.matches("input[type=hidden]")) continue;
    if (/appbar/.test((el.closest(".appbar") ? "appbar" : ""))) continue;
    if (el.parentElement) parents.add(el.parentElement);
  }
  for (const r of parents) {
    const ctrls = [...r.children].filter(isCtrl).filter((el) => el.getBoundingClientRect().height > 4);
    if (ctrls.length < 2) continue;
    const hs = ctrls.map((el) => Math.round(el.getBoundingClientRect().height));
    const max = Math.max(...hs), min = Math.min(...hs);
    if (max - min > 1) rows.push({ where: (r.className || r.tagName).toString().slice(0, 40), heights: hs, text: (r.innerText || "").trim().slice(0, 40) });
  }
  const badges = [];
  for (const b of document.querySelectorAll(".count, .badge-count, .rail-item .count, .nav-item .count")) {
    const br = b.getBoundingClientRect();
    if (!br.width || !br.height) continue;
    const range = document.createRange(); range.selectNodeContents(b);
    const tr = range.getBoundingClientRect();
    const dx = +(tr.left + tr.width / 2 - (br.left + br.width / 2)).toFixed(2);
    const dy = +(tr.top + tr.height / 2 - (br.top + br.height / 2)).toFixed(2);
    const circle = Math.abs(br.width - br.height) <= 0.5;
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5 || !circle) {
      badges.push({ text: b.textContent.trim(), dx, dy, w: +br.width.toFixed(1), h: +br.height.toFixed(1), circle });
    }
  }
  // خلايا الجداول: أي خلية محتواها أوسع من خليتها = فشل (نص بيطلع برّه أو فوق نص تاني).
  const cells = [];
  for (const el of document.querySelectorAll(".teacher-row > span, .teacher-head > span, .soft-panel > span, td, th")) {
    const r = el.getBoundingClientRect();
    if (!r.width) continue;
    if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) {
      cells.push({ where: (el.className || el.tagName).toString().slice(0, 30), text: (el.textContent || "").trim().slice(0, 40), w: Math.round(r.width), sw: el.scrollWidth });
    }
  }
  return JSON.stringify({ path: location.pathname, badRows: rows.slice(0, 12), badBadges: badges.slice(0, 12), badCells: cells.slice(0, 12) });
})()
