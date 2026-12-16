import Link from "next/link";
import { BookOpen, Users } from "lucide-react";
import { Money } from "./ui";

const THEMES: Record<string, string> = { clean: "cc-clean", fresh: "cc-fresh", dark: "cc-dark" };

export function CourseCard({ course }: { course: any }) {
  const initial = String(course.subject_name ?? course.title ?? "ن").trim().charAt(0);
  const teacher = course.teacher_display ?? course.teacher_name ?? "";
  const initials = String(teacher).split(" ").filter(Boolean).slice(0, 2).map((w: string) => w.charAt(0)).join("");
  const lectures = Number(course.lectures_count ?? 0);
  const students = Number(course.students_count ?? 0);
  const free = course.pricing_type === "free" || Number(course.price_cents ?? 0) === 0;

  return (
    <Link href={`/courses/${course.id}`} className="ccard">
      <div className={`ccard-cover ${THEMES[course.theme_key] ?? "cc-clean"}`}>
        <span className="ccard-glyph" aria-hidden>{initial}</span>
        <div className="ccard-cover-top">
          {course.subject_name ? <span className="ccard-chip">{course.subject_name}</span> : null}
          <span className="ccard-price">{free ? "مجاني" : <Money cents={course.price_cents} free={false} />}</span>
        </div>
        <div className="ccard-cover-bottom">
          {course.grade_name ? <span>{course.grade_name}</span> : null}
          {course.grade_name && course.system_name ? <span className="ccard-dot">•</span> : null}
          {course.system_name ? <span>{course.system_name}</span> : null}
        </div>
      </div>
      <div className="ccard-body">
        <h3 className="ccard-title">{course.title}</h3>
        {course.description ? <p className="ccard-desc">{course.description}</p> : null}
        <div className="ccard-facts">
          <span><BookOpen size={13} /> {lectures} محاضرة</span>
          <span><Users size={13} /> {students} طالب</span>
        </div>
        <div className="ccard-foot">
          <span className="ccard-teacher">
            <span className="ccard-avatar">{initials || "ن"}</span>
            <span className="ccard-teacher-name">{teacher}</span>
          </span>
        </div>
      </div>
    </Link>
  );
}
