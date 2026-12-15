import Link from "next/link";
import { Users } from "lucide-react";
import { Money } from "./ui";

export function CourseCard({ course }: { course: any }) {
  const bg = course.theme_key === "fresh" ? { background: "linear-gradient(135deg,#4a2bb0,#8859ff)" }
    : course.theme_key === "dark" ? { background: "linear-gradient(135deg,#241a3f,#3a2a63)" } : undefined;
  return (
    <Link href={`/courses/${course.id}`} className="course-card hoverable">
      <div className="course-cover" style={bg}><span>{course.subject_name ?? "كورس"}</span></div>
      <div className="course-body">
        <div className="row gap-6 wrap">
          {course.grade_name ? <span className="badge">{course.grade_name}</span> : null}
          {course.system_name ? <span className="badge badge-brand">{course.system_name}</span> : null}
        </div>
        <h3 style={{ fontSize: "1rem", lineHeight: 1.5 }}>{course.title}</h3>
        <p className="small muted" style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{course.description}</p>
        <div className="row between" style={{ marginTop: "auto", paddingTop: 8 }}>
          <span className="small muted row gap-6"><Users size={14} /> {course.teacher_display ?? course.teacher_name}</span>
          <Money cents={course.price_cents} free={course.pricing_type === "free"} />
        </div>
      </div>
    </Link>
  );
}
