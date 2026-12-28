import Link from "next/link";
import { VerifiedName } from "./VerifiedName";
import { RatingChip } from "./RatingChip";
import { Money, Price, initialsOf } from "./ui";
import { ar, discountedPrice, money, gradeBadge, yearRange } from "@/lib/format";
import { Pct } from "@/components/ui";
import { Icon } from "@/lib/icons";
import { subjectIconKey } from "@/lib/subject-icon";
import { toneForSubject } from "@/lib/cover-tone";
import { planAllows } from "@/lib/plans";
import { ratingSummary } from "@/lib/profile-extras";
import { Star } from "@/components/icons";

export const PALETTES = [
  { c1: "#5b2ee0", c2: "#9b7bff" },
  { c1: "#2f6bd8", c2: "#7aa8ff" },
  { c1: "#1c6b50", c2: "#5fc39a" },
  { c1: "#b8488a", c2: "#f08cbb" },
  { c1: "#8a5a06", c2: "#f0b93c" },
  { c1: "#3a2a63", c2: "#7a5bd6" },
];

export function hash(str: string) {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) h = (h * 31 + str.charCodeAt(i)) % 100000;
  return h;
}

export function CourseArt({ seed, subject }: { seed: number; subject?: string | null; index?: number; glyph?: string }) {
  // اللون بييجي من المادة من دالة واحدة (cover-tone)، زي غلاف صفحة المدرس وزي قوالب الغلاف.
  const p = toneForSubject(subject);
  const g = `g${seed}`, r = `r${seed}`;
  return (
    <svg viewBox="0 0 320 150" preserveAspectRatio="xMidYMid slice" aria-hidden className="ccard-art-svg">
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={p.from} />
          <stop offset="1" stopColor={p.to} />
        </linearGradient>
        <radialGradient id={r} cx="82%" cy="2%" r="85%">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".38" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="320" height="150" fill={`url(#${g})`} />
      <rect width="320" height="150" fill={`url(#${r})`} />
      <circle cx="42" cy="126" r="58" fill="#ffffff" opacity=".08" />
      <circle cx="278" cy="24" r="42" fill="#ffffff" opacity=".1" />
      <path d="M0 132 Q 82 96 158 124 T 320 116 V150 H0 Z" fill="#ffffff" opacity=".1" />
      <path d="M18 44 q 28 -32 56 0 t 56 0 t 56 0" stroke="#ffffff" strokeOpacity=".26" strokeWidth="2" fill="none" />
      <circle cx="238" cy="46" r="4" fill="#ffffff" opacity=".5" />
      <circle cx="256" cy="62" r="2.5" fill="#ffffff" opacity=".38" />
    </svg>
  );
}

/** مصدر واحد لرسم الغلاف: نفس البذرة ونفس لوحة اللون ونفس الحرف في الكارت وصفحة الكورس. */
/** لون الغلاف من مفتاح حر (مادة أو تخصص): نفس اللوحة اللي أغلفة الكورسات بتستخدمها. */
export function paletteFor(key: string) {
  return PALETTES[hash(String(key ?? "x")) % PALETTES.length];
}

export function courseArt(course: any) {
  const seed = hash(String(course.id));
  const key = String(course.subject_id ?? course.subject_name ?? course.title ?? "x");
  const index = hash(key) % PALETTES.length;
  const glyph = String(course.subject_name ?? course.title ?? "ن").trim().charAt(0);
  return { seed, index, glyph };
}

/**
 * مصدر واحد لغلاف الكورس: الغلاف الحقيقي لو المدرس/الإدارة حطّوه،
 * والرسم المولّد احتياطي بس. كل الكروت بتستخدم ده عشان الطالب يشوف نفس الغلاف في كل مكان.
 */
export function CourseCoverBox({ course, className = "" }: { course: any; className?: string }) {
  if (course?.cover_svg) {
    return <div className={className} dangerouslySetInnerHTML={{ __html: course.cover_svg }} />;
  }
  // الغلاف المولّد بيعرّف المادة بأيقونتها، مش بحرف باهت: نفس أيقونة المادة اللي في الكارت والفلتر
  return (
    <div className={`${className} ccard-cover-gen`}>
      <CourseArt seed={courseArt(course).seed} subject={course?.subject_name ?? course?.title} />
      <span className="ccard-cover-icon" aria-hidden><Icon k={subjectIconKey(course?.subject_name)} size={40} /></span>
    </div>
  );
}

export function CourseCard({ course }: { course: any }) {
  const teacher = course.teacher_display ?? course.teacher_name ?? "";
  const verified = course.teacher_user_id ? planAllows(String(course.teacher_user_id), "verified_badge") : false;
  const initials = initialsOf(teacher);
  const free = course.pricing_type === "free" || Number(course.price_cents ?? 0) === 0;
  const price = discountedPrice(Number(course.price_cents ?? 0), course.discount_pct);
  const { seed, index, glyph } = courseArt(course);
  const rating = course.teacher_user_id ? ratingSummary(String(course.teacher_user_id), String(course.id)) : { avg: 0, count: 0 };
  const cohort = yearRange(course.year_label);

  return (
    <Link href={`/courses/${course.id}`} className="ccard">
      <div className="ccard-art">
        <CourseCoverBox course={course} className={course.cover_svg ? "ccard-art-svg" : ""} />
        {free ? <span className="ccard-badge">مجاني</span> : null}
        <RatingChip avg={rating.avg} count={rating.count} className="ccard-rating" />
      </div>
      <div className="ccard-body">
        <div className="ccard-top">
          {course.subject_name ? <span className="ccard-subject"><Icon k={subjectIconKey(course.subject_name)} size={14} />{course.subject_name}</span> : null}
          {course.grade_name ? <span className="ccard-grade">{gradeBadge(course.grade_name)}</span> : null}
        </div>
        <h3 className="ccard-title">
          {course.title}
          {cohort ? <span className="ccard-year">العام الدراسي {cohort}</span> : null}
        </h3>
        {course.description ? <p className="ccard-desc">{course.description}</p> : null}
        <div className="ccard-teacher">
          <span className="ccard-avatar">{initials || "ن"}</span>
          <VerifiedName name={teacher} verified={verified} size={14} textClass="ccard-teacher-name" />
        </div>
        <div className="ccard-foot">
          <span className="ccard-price">
            {free ? "مجاني" : price.hasDiscount ? (
              <span className="plan-price">
                {price.base > price.final ? <Price cents={price.base * 100} strike className="plan-price-old" /> : null}
                <Price cents={price.final * 100} className="plan-price-now" />
                <span className="plan-chip">خصم <Pct value={price.pct} /></span>
              </span>
            ) : <Money cents={course.price_cents} free={false} />}
          </span>
          <span className="ccard-cta">دخول الكورس</span>
        </div>
      </div>
    </Link>
  );
}
