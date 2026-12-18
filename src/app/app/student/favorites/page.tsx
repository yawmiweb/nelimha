import Link from "next/link";
import { Heart } from "lucide-react";
import { Empty, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/access";
import { all } from "@/lib/db";
import { CourseCoverBox } from "@/components/CourseCard";
import { gradeBadge } from "@/lib/format";

export default async function FavoritesPage() {
  const user = await requireUser("/app/student/favorites");
  let rows: any[] = [];
  try {
    rows = all<any>(
      `SELECT c.*, f.created_at AS saved_at, sub.name_ar AS subject_name, g.name_ar AS grade_name
         FROM student_favorites f
         JOIN courses c ON c.id = f.course_id
         LEFT JOIN subjects sub ON sub.id = c.subject_id
         LEFT JOIN grade_levels g ON g.id = c.grade_level_id
        WHERE f.user_id = ? AND c.status = 'published'
        ORDER BY f.created_at DESC`, user.id
    );
  } catch { rows = []; }
  return (
    <div className="page">
      <PageHead title="المفضلة" sub="الكورسات اللي حفظتها للرجوع ليها" />
      {rows.length === 0 ? (
        <div className="card"><Empty title="مفيش كورسات في المفضلة" hint="افتح أي كورس واضغط «أضف للمفضلة» وهتلاقيه هنا." icon={<Heart size={20} />} action={<Link href="/courses" className="btn btn-primary btn-sm">تصفح الكورسات</Link>} /></div>
      ) : (
        <div className="grid-cards">
          {rows.map((c) => (
            <Link key={c.id} href={`/courses/${c.id}`} className="crs-card">
              <CourseCoverBox course={c} className="crs-card-cover" />
              <div className="crs-card-body">
                <span className="xs muted">{c.subject_name}</span>
                <h3 style={{ fontSize: "1rem" }}>{c.title}</h3>
                <p className="xs muted">{gradeBadge(c.grade_name)}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
