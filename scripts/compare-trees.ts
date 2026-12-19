import { all } from "../src/lib/db";
import { compareWithLegacy } from "../src/lib/nodeView";

const courses = all<any>(`SELECT id, title FROM courses`);
let bad = 0;
for (const c of courses) {
  const r = compareWithLegacy(String(c.id));
  if (r.oldCounts.units === 0 && r.newCounts.units === 0) continue;
  console.log(`${r.ok ? "✓" : "✗"} ${c.title}: قديم ${JSON.stringify(r.oldCounts)} · جديد ${JSON.stringify(r.newCounts)}`);
  if (!r.ok) bad++;
}
console.log(bad ? `فيه ${bad} كورس مش مطابق` : "كل الكورسات مطابقة");
