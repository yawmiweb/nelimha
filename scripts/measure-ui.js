/* سكربت قياس الواجهة — بيتحقن في الصفحة عبر cloud browser ويطلّع:
   (1) كل صف فيه أكتر من عنصر تحكم وارتفاعاتهم مختلفة بأكتر من 1px
   (2) كل شارة عدد مركز نصها بعيد عن مركز دايرتها بأكتر من 0.5px أو مش دايرة */
(() => {
  const rows = [];
  // شرائط البحث في الشريط العلوي مش صفوف نماذج — عناصرها جوه كبسولة واحدة.
  const candidates = [...document.querySelectorAll("form, .row, .form-grid")]
    .filter((r) => !/appbar/.test(r.className || ""));
  const isCtrl = (el) => el.matches("button, a.btn, .btn, input, select, textarea");
  for (const r of candidates) {
    // عناصر التحكم الحقيقية بس — الأغلفة (.field) بتطول بسطر المساعدة وده مش عيب.
    const ctrls = [...r.querySelectorAll("button, a.btn, .btn, input, select, textarea")]
      .filter((el) => !el.matches("input[type=hidden]") && el.getBoundingClientRect().height > 4)
      .filter((el) => {
        const owner = el.closest("form, .row, .form-grid");
        return owner === r;
      });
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
  return JSON.stringify({ path: location.pathname, badRows: rows.slice(0, 12), badBadges: badges.slice(0, 12) });
})()
