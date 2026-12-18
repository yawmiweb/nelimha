import fs from "node:fs";
import { all } from "@/lib/db";

/** حروف الاختيار زي ما بتظهر للطالب */
export const LETTERS = ["أ", "ب", "ج", "د", "هـ"];
const KEY_INDEX: Record<string, number> = { A: 0, B: 1, C: 2, D: 3, E: 4 };

/** بنك أسئلة رياضيات للامتحان التجريبي — الإجابة الصح بتتحط في مكان المفتاح الصح */
const BANK: { stem: string; right: string; wrong: string[] }[] = [
  { stem: "حل المعادلة: 2س + 5 = 17", right: "س = 6", wrong: ["س = 4", "س = 7", "س = 11"] },
  { stem: "أوجد ميل المستقيم المار بالنقطتين (2، 3) و(6، 11)", right: "2", wrong: ["1/2", "3", "4"] },
  { stem: "إذا كانت د(س) = س² − 4س + 3، فما قيمة د(2)؟", right: "−1", wrong: ["3", "1", "7"] },
  { stem: "مجموع جذري المعادلة س² − 7س + 12 = 0 يساوي", right: "7", wrong: ["12", "−7", "5"] },
  { stem: "قيمة النهاية: نها س←3 (س² − 9)/(س − 3)", right: "6", wrong: ["0", "3", "غير موجودة"] },
  { stem: "حل المتباينة: 3س − 4 < 8", right: "س < 4", wrong: ["س > 4", "س < 12", "س > −4"] },
];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function wrap(text: string, max = 42): string[] {
  const words = String(text ?? "").trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (next.length > max && line) { lines.push(line); line = w; }
    else line = next;
  }
  if (line) lines.push(line);
  return lines.length ? lines : ["سؤال من الامتحان التجريبي"];
}

export type PlanItem = {
  assetId: string; position: number; assessment: string; pageNo: number;
  hasBytes: boolean; stem: string; choices: string[];
};

/** كل صفحة سؤال في المنصة، وحالتها: فيها بايتات ولا ضايعة */
export function plan(): PlanItem[] {
  const rows = all<any>(
    `SELECT qp.asset_id, q.position, q.page_no, q.stem_text, q.correct_key, a.title,
            ma.storage_path, ma.storage_key,
            (SELECT COUNT(*) FROM media_blobs b WHERE b.asset_id = qp.asset_id) AS has_blob
       FROM assessment_question_pages qp
       JOIN assessment_questions q ON q.id = qp.question_id
       JOIN assessment_versions v ON v.id = q.version_id
       JOIN assessments a ON a.id = v.assessment_id
       JOIN media_assets ma ON ma.id = qp.asset_id
      ORDER BY a.title, q.position`
  );
  const seen = new Set<string>();
  const out: PlanItem[] = [];
  for (const r of rows) {
    if (seen.has(r.asset_id)) continue;
    seen.add(r.asset_id);
    const onDisk = !!r.storage_path && fs.existsSync(String(r.storage_path));
    const hasBytes = onDisk || Number(r.has_blob ?? 0) > 0 || !!r.storage_key;
    const position = Math.round(Number(r.position ?? 0));
    const bank = BANK[(position - 1 + BANK.length) % BANK.length];
    const stem = String(r.stem_text ?? "").trim() || bank.stem;
    const rightAt = KEY_INDEX[String(r.correct_key ?? "").trim().toUpperCase()] ?? 0;
    const choices: string[] = [];
    let w = 0;
    for (let i = 0; i < 4; i++) choices.push(i === rightAt ? bank.right : bank.wrong[w++ % bank.wrong.length]);
    out.push({
      assetId: r.asset_id, position, assessment: String(r.title ?? ""), pageNo: Number(r.page_no ?? 1),
      hasBytes, stem, choices,
    });
  }
  return out;
}

/** صفحة سؤال بشكل ورقة امتحان — SVG عشان النص العربي يتشكّل صح في المتصفح من غير أي مكتبة */
export function buildSvg(it: PlanItem): Buffer {
  const W = 900;
  const stemLines = wrap(it.stem);
  const choiceH = 92;
  const top = 250 + stemLines.length * 54;
  const H = top + it.choices.length * choiceH + 110;

  const parts: string[] = [];
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" direction="rtl">`);
  parts.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="#ffffff"/>`);
  parts.push(`<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" fill="none" stroke="#e6e2da"/>`);
  // ترويسة الورقة
  parts.push(`<rect x="0" y="0" width="${W}" height="96" fill="#faf8f4"/>`);
  parts.push(`<text x="${W - 48}" y="58" text-anchor="end" font-family="system-ui, 'Segoe UI', Tahoma, sans-serif" font-size="24" font-weight="700" fill="#2b2b2b">${esc(it.assessment)}</text>`);
  parts.push(`<text x="48" y="58" text-anchor="start" font-family="system-ui, 'Segoe UI', Tahoma, sans-serif" font-size="20" fill="#8a8578">صفحة ${it.pageNo}</text>`);
  parts.push(`<line x1="0" y1="96" x2="${W}" y2="96" stroke="#e6e2da"/>`);
  // رقم السؤال
  parts.push(`<text x="${W - 48}" y="170" text-anchor="end" font-family="system-ui, 'Segoe UI', Tahoma, sans-serif" font-size="22" font-weight="700" fill="#7a5c1e">سؤال ${it.position}</text>`);
  // نص السؤال
  stemLines.forEach((ln, i) => {
    parts.push(`<text x="${W - 48}" y="${225 + i * 54}" text-anchor="end" font-family="system-ui, 'Segoe UI', Tahoma, sans-serif" font-size="30" fill="#1f1f1f">${esc(ln)}</text>`);
  });
  // الاختيارات
  it.choices.forEach((c, i) => {
    const y = top + i * choiceH;
    parts.push(`<rect x="48" y="${y}" width="${W - 96}" height="${choiceH - 16}" rx="14" fill="#f7f5f0" stroke="#eae5da"/>`);
    parts.push(`<circle cx="${W - 96}" cy="${y + (choiceH - 16) / 2}" r="24" fill="#ffffff" stroke="#d8d1c2"/>`);
    parts.push(`<text x="${W - 96}" y="${y + (choiceH - 16) / 2 + 9}" text-anchor="middle" font-family="system-ui, 'Segoe UI', Tahoma, sans-serif" font-size="22" font-weight="700" fill="#4a4a4a">${esc(LETTERS[i] ?? String(i + 1))}</text>`);
    parts.push(`<text x="${W - 140}" y="${y + (choiceH - 16) / 2 + 10}" text-anchor="end" font-family="system-ui, 'Segoe UI', Tahoma, sans-serif" font-size="26" fill="#2b2b2b">${esc(c)}</text>`);
  });
  parts.push(`<text x="${W - 48}" y="${H - 40}" text-anchor="end" font-family="system-ui, 'Segoe UI', Tahoma, sans-serif" font-size="18" fill="#a8a294">امتحان تجريبي — صفحة نموذجية</text>`);
  parts.push(`</svg>`);
  return Buffer.from(parts.join(""), "utf8");
}
