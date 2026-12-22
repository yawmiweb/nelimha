import Link from "next/link";
import { Search } from "@/components/icons";
import { Empty, PageHead } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { kindLabel } from "@/lib/kinds";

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

type Hit = { key: string; title: string; label: string; courseTitle: string; href: string };

export default async function StudentSearch({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const sp = await searchParams;
  const user = await requireRoles(["student"], "/app/student/search");
  const q = String(sp.q ?? "").trim();
  const needle = norm(q);

  let hits: Hit[] = [];
  if (needle.length >= 2) {
    const rows = all<any>(
      `SELECT 'lecture' AS type, l.id, l.title, c.title AS course_title, c.id AS course_id, NULL AS assessment_id, NULL AS assessment_kind
         FROM lectures l
         JOIN course_units u ON u.id = l.unit_id
         JOIN courses c ON c.id = u.course_id
         JOIN enrollments e ON e.course_id = c.id AND e.student_user_id = ? AND e.status = 'active'
        WHERE l.is_published = 1
       UNION ALL
       SELECT 'section', s.id, s.title, c.title, c.id, NULL, NULL
         FROM lecture_sections s
         JOIN lectures l ON l.id = s.lecture_id
         JOIN course_units u ON u.id = l.unit_id
         JOIN courses c ON c.id = u.course_id
         JOIN enrollments e ON e.course_id = c.id AND e.student_user_id = ? AND e.status = 'active'
        WHERE l.is_published = 1
       UNION ALL
       SELECT ci.type, ci.id, ci.title, c.title, c.id, ci.assessment_id, a.kind
         FROM content_items ci
         JOIN lecture_sections s ON s.id = ci.section_id
         JOIN lectures l ON l.id = s.lecture_id
         JOIN course_units u ON u.id = l.unit_id
         JOIN courses c ON c.id = u.course_id
         JOIN enrollments e ON e.course_id = c.id AND e.student_user_id = ? AND e.status = 'active'
         LEFT JOIN assessments a ON a.id = ci.assessment_id
        WHERE ci.is_visible = 1 AND l.is_published = 1`,
      user.id, user.id, user.id
    );
    const seen = new Set<string>();
    for (const r of rows) {
      if (!norm(r.title).includes(needle)) continue;
      let href: string;
      // المحاضرة والأقسام بتفتح من صفحة الكورس (مفيش صفحة محاضرة مستقلة للطالب).
      if (r.type === "lecture" || r.type === "section") href = `/app/student/courses/${r.course_id}`;
      else if (r.type === "assessment" && r.assessment_id) href = `/app/student/assessments/${r.assessment_id}`;
      else href = `/app/student/items/${r.id}`;
      const key = `${r.title}|${href}`;
      if (seen.has(key)) continue;
      seen.add(key);
      hits.push({ key, title: r.title, label: kindLabel(r.type, r.assessment_kind), courseTitle: r.course_title, href });
    }
    // شجرة المحتوى الجديدة: عناصرها بتفتح العنصر الحقيقي عن طريق legacy_id أو التقييم.
    const nodes = all<any>(
      `SELECT n.id, n.title, n.kind, n.legacy_type, n.legacy_id, n.assessment_id, n.course_id, c.title AS course_title
         FROM content_nodes n
         JOIN courses c ON c.id = n.course_id
         JOIN enrollments e ON e.course_id = c.id AND e.student_user_id = ? AND e.status = 'active'
        WHERE n.is_published = 1`, user.id
    );
    for (const n of nodes) {
      if (!norm(n.title).includes(needle)) continue;
      let href: string;
      if (n.assessment_id) href = `/app/student/assessments/${n.assessment_id}`;
      else if (n.legacy_id && n.legacy_type && n.legacy_type !== "lecture" && n.legacy_type !== "section" && n.legacy_type !== "unit") href = `/app/student/items/${n.legacy_id}`;
      else if (n.legacy_id && n.legacy_type === "lecture") href = `/app/student/courses/${n.course_id}`;
      else href = `/app/student/courses/${n.course_id}`;
      const key = `${n.title}|${href}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const type = n.legacy_type === "lecture" || n.legacy_type === "section" || n.legacy_type === "unit"
        ? n.legacy_type
        : n.kind;
      hits.push({ key, title: n.title, label: kindLabel(type, n.assessment_id ? (n.kind === "exam" ? "exam" : "homework") : null), courseTitle: n.course_title, href });
    }
    // التقييمات نفسها (واجبات وامتحانات) حتى لو مش مربوطة بعنصر في الشجرة.
    const exams = all<any>(
      `SELECT a.id, a.title, a.kind, c.title AS course_title
         FROM assessments a JOIN courses c ON c.id = a.course_id
         JOIN enrollments e ON e.course_id = c.id AND e.student_user_id = ? AND e.status = 'active'
        WHERE a.status = 'published'`, user.id
    );
    for (const a of exams) {
      if (!norm(a.title).includes(needle)) continue;
      const href = `/app/student/assessments/${a.id}`;
      const key = `${a.title}|${href}`;
      if (seen.has(key)) continue;
      seen.add(key);
      hits.push({ key, title: a.title, label: kindLabel("assessment", a.kind), courseTitle: a.course_title, href });
    }
    hits = hits.slice(0, 60);
  }

  return (
    <div className="page">
      <PageHead title="البحث في كورساتي" sub="ابحث في المحاضرات والأقسام والملفات والواجبات والامتحانات" />
      <form className="store-search" style={{ marginBottom: 16, maxWidth: 560 }} action="/app/student/search">
        <Search size={15} />
        <input className="input" name="q" defaultValue={q} placeholder="اكتب كلمة… مثال: النهايات، واجب، امتحان" aria-label="بحث في محتوى الكورسات" style={{ flex: 1 }} />
        <button className="btn btn-outline btn-sm" type="submit">بحث</button>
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
            <Link key={h.key} href={h.href} className="soft-panel row between gap-8 hoverable">
              <span className="stack gap-4">
                <span className="small strong">{h.title}</span>
                <span className="xs muted">{h.courseTitle}</span>
              </span>
              <span className="badge">{h.label}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
