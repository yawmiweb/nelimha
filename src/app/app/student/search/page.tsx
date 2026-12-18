import Link from "next/link";
import { Search } from "lucide-react";
import { Empty, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/access";
import { all } from "@/lib/db";

/** تطبيع عربي للبحث: أ/إ/آ→ا، ى→ي، ة→ه، وتشكيل وتطويل بيتشالوا. */
function norm(s: string): string {
  return String(s ?? "")
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const KIND_LABEL: Record<string, string> = {
  folder: "مجلد", video: "فيديو", file: "ملف", text: "نص",
  assignment: "واجب", exam: "امتحان",
};

export default async function StudentSearch({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const sp = await searchParams;
  const user = await requireUser("/app/student/search");
  const q = String(sp.q ?? "").trim();
  const needle = norm(q);

  let hits: { id: string; title: string; kind: string; courseTitle: string; href: string; inCourse: boolean }[] = [];
  if (needle.length >= 2) {
    const rows = all<any>(
      `SELECT n.id, n.title, n.kind, n.course_id, n.assessment_id, n.content_item_id, c.title AS course_title
         FROM content_nodes n
         JOIN courses c ON c.id = n.course_id
         JOIN enrollments e ON e.course_id = c.id AND e.student_user_id = ? AND e.status = 'active'
        WHERE n.is_published = 1 AND (e.expires_at IS NULL OR e.expires_at > ?)
        ORDER BY c.title, n.position`, user.id, new Date().toISOString()
    );
    const seen = new Set<string>();
    for (const r of rows) {
      const hay = norm(r.title);
      if (!hay.includes(needle)) continue;
      const href = r.assessment_id
        ? `/app/student/assessments/${r.assessment_id}`
        : r.content_item_id
          ? `/app/student/items/${r.content_item_id}`
          : `/app/student/courses/${r.course_id}`;
      const key = `${r.title}|${href}`;
      if (seen.has(key)) continue;
      seen.add(key);
      hits.push({ id: r.id, title: r.title, kind: r.kind, courseTitle: r.course_title, href, inCourse: r.kind === "folder" });
    }
    // أسماء الامتحانات اللي مش مربوطة بعنصر شجرة
    const exams = all<any>(
      `SELECT a.id, a.title, a.kind, c.title AS course_title
         FROM assessments a JOIN courses c ON c.id = a.course_id
         JOIN enrollments e ON e.course_id = c.id AND e.student_user_id = ? AND e.status = 'active'
        WHERE a.status = 'published'`, user.id
    );
    for (const a of exams) {
      if (!norm(a.title).includes(needle)) continue;
      const key = `${a.title}|/app/student/assessments/${a.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      hits.push({ id: a.id, title: a.title, kind: a.kind === "exam" ? "exam" : a.kind === "homework" ? "assignment" : "text", courseTitle: a.course_title, href: `/app/student/assessments/${a.id}`, inCourse: false });
    }
    hits = hits.slice(0, 60);
  }

  return (
    <div className="page">
      <PageHead title="البحث في كورساتك" sub="ابحث في المحاضرات والأقسام والملفات والواجبات والامتحانات" />
      <form className="row gap-8" style={{ marginBottom: 16 }} action="/app/student/search">
        <input className="input" name="q" defaultValue={q} placeholder="اكتب كلمة… مثال: النهايات، واجب، امتحان" aria-label="بحث في محتوى الكورسات" style={{ flex: 1 }} />
        <button className="btn btn-primary" type="submit"><Search size={16} /> بحث</button>
      </form>

      {q.length === 0 ? (
        <p className="small muted">اكتب كلمتين على الأقل وهتلاقي كل حاجة مطابقة في كورساتك.</p>
      ) : needle.length < 2 ? (
        <p className="small muted">اكتب حرفين على الأقل.</p>
      ) : hits.length === 0 ? (
        <div className="card"><Empty title="مفيش نتايج" hint={`مفيش حاجة فيها «${q}» في كورساتك. جرّب كلمة أقصر.`} icon={<Search size={20} />} /></div>
      ) : (
        <div className="stack gap-8">
          <p className="xs muted">{hits.length} نتيجة</p>
          {hits.map((h) => (
            <Link key={`${h.id}-${h.href}`} href={h.href} className="soft-panel row between gap-8 hoverable">
              <span className="stack gap-4">
                <span className="small strong">{h.title}</span>
                <span className="xs muted">{h.courseTitle}</span>
              </span>
              <span className="badge">{KIND_LABEL[h.kind] ?? "عنصر"}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
