// سكريبت منفصل بأمر المالك: بيقفل بوابة كل واجب/امتحان قديم (unlocks_next = 0).
// القاعدة الجديدة: القفل اختيار المدرس، مش افتراضي على كل تقييم.
//
// التشغيل (من جهاز فيه متغيرات Turso):
//   node scripts/reset-unlock-gates.mjs            # قراءة بس + نسخة احتياطية
//   node scripts/reset-unlock-gates.mjs --confirm  # ينفّذ التعديل بعد النسخة
//
// بيحفظ نسخة من القيم القديمة في data/backup-unlock-gates-<timestamp>.json قبل أي تعديل.
import fs from "node:fs";
import path from "node:path";

const url = (process.env.TURSO_DATABASE_URL ?? "").replace(/^libsql:\/\//, "https://");
const token = process.env.TURSO_AUTH_TOKEN ?? "";
if (!url || !token) {
  console.error("لازم TURSO_DATABASE_URL و TURSO_AUTH_TOKEN في البيئة.");
  process.exit(1);
}
const confirm = process.argv.includes("--confirm");

async function sql(query, args = []) {
  const body = JSON.stringify({
    requests: [
      { type: "execute", stmt: { sql: query, args: args.map((a) => ({ type: typeof a === "number" ? "integer" : "text", value: a })) } },
      { type: "close" },
    ],
  });
  const res = await fetch(`${url}/v2/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body,
  });
  if (!res.ok) throw new Error(`pipeline ${res.status}: ${await res.text()}`);
  const data = await res.json();
  const r = data.results?.[0]?.response?.result;
  const cols = (r?.cols ?? []).map((c) => c.name);
  const rows = (r?.rows ?? []).map((row) => Object.fromEntries(row.map((cell, i) => [cols[i], cell.value])));
  return rows;
}

const all = await sql(`SELECT COUNT(*) AS c FROM lecture_nodes`);
const gating = await sql(`SELECT id, lecture_id, title, type, unlocks_next FROM lecture_nodes WHERE unlocks_next = 1 ORDER BY lecture_id, position`);
const assessments = gating.filter((r) => r.type === "homework" || r.type === "exam");
const nonAssess = gating.length - assessments.length;

console.log(`إجمالي العُقد: ${all[0]?.c ?? 0}`);
console.log(`عُقد مفعّل عليها القفل دلوقتي (unlocks_next = 1): ${gating.length}`);
console.log(`  منها واجب/امتحان (اللي القاعدة بتخصها): ${assessments.length}`);
console.log(`  ومنها فيديو/ملف/قسم (مش المفروض تقفل): ${nonAssess}`);

if (gating.length === 0) {
  console.log("مفيش حاجة محتاجة تعديل.");
  process.exit(0);
}

if (!confirm) {
  console.log("\nقراءة بس. للتعديل شغّل نفس الأمر مع --confirm");
  process.exit(0);
}

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const dir = process.env.BACKUP_DIR ?? path.join(process.cwd(), "data");
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, `backup-unlock-gates-${stamp}.json`);
fs.writeFileSync(file, JSON.stringify({ taken_at: new Date().toISOString(), rows: gating }, null, 2), "utf8");
console.log(`\nنسخة احتياطية اتحفظت: ${file} (${gating.length} صف)`);

await sql(`UPDATE lecture_nodes SET unlocks_next = 0 WHERE unlocks_next = 1`);
const after = await sql(`SELECT COUNT(*) AS c FROM lecture_nodes WHERE unlocks_next = 1`);
console.log(`اتغيّر: ${gating.length} صف. فاضل مفعّل بعد التعديل: ${after[0]?.c ?? 0}`);
