import Link from "next/link";
import { PageHead, StatusBadge, Empty } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { parseSettings } from "@/lib/assessment";
import { agree, ar, countPhrase, fmtDateTime, label, stripKindPrefix } from "@/lib/format";
import { AlertTriangle, CheckCircle2, ClipboardList, Clock, PlayCircle } from "@/components/icons";

const FILTERS = [
  { key: "todo", label: "مطلوب منك" },
  { key: "done", label: "تم تسليمه" },
  { key: "all", label: "الكل" },
];

export default async function StudentTasks({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const sp = await searchParams;
  const filter = sp.filter ?? "todo";
  const user = await requireRoles(["student"], "/app/student/tasks");

  const rows = all<any>(
    `SELECT a.id, a.title, a.kind, a.created_at, c.id AS course_id, c.title AS course_title,
            v.settings_json,
            (SELECT COUNT(*) FROM assessment_attempts at WHERE at.assessment_id = a.id AND at.student_user_id = ?) AS tries,
            (SELECT at.id FROM assessment_attempts at WHERE at.assessment_id = a.id AND at.student_user_id = ?
              ORDER BY at.started_at DESC LIMIT 1) AS attempt_id,
            (SELECT at.status FROM assessment_attempts at WHERE at.assessment_id = a.id AND at.student_user_id = ?
              ORDER BY at.started_at DESC LIMIT 1) AS attempt_status,
            (SELECT at.score FROM assessment_attempts at WHERE at.assessment_id = a.id AND at.student_user_id = ?
              ORDER BY at.started_at DESC LIMIT 1) AS score,
            (SELECT at.max_score FROM assessment_attempts at WHERE at.assessment_id = a.id AND at.student_user_id = ?
              ORDER BY at.started_at DESC LIMIT 1) AS max_score
     FROM assessments a
     JOIN courses c ON c.id = a.course_id
     JOIN enrollments e ON e.course_id = a.course_id AND e.student_user_id = ? AND e.status = 'active'
     JOIN assessment_versions v ON v.id = a.current_version_id
     WHERE a.status = 'published'
     ORDER BY a.created_at DESC`,
    user.id, user.id, user.id, user.id, user.id, user.id
  );

  const now = Date.now();
  const items = rows.map((r) => {
    const settings = parseSettings(r.settings_json);
    const closes = settings.closes_at ? new Date(settings.closes_at).getTime() : null;
    const open = !settings.opens_at || new Date(settings.opens_at).getTime() <= now;
    const closed = !!closes && closes < now;
    const done = r.attempt_status === "submitted" || r.attempt_status === "graded";
    const remaining = r.tries === 0 || r.tries < settings.attempts_allowed;
    return { ...r, settings, closes, open, closed, done, remaining, late: closed && !done };
  });

  const todo = items.filter((i) => !i.done && i.remaining);
  const done = items.filter((i) => i.done);
  const shown = filter === "done" ? done : filter === "all" ? items : todo;

  return (
    <div className="page">
      <PageHead
        title="مركز المهام"
        sub={`${countPhrase(todo.length, "task")} ${agree(todo.length, { one: "مطلوبة", two: "مطلوبتان", few: "مطلوبة", many: "مطلوبة" })} منك · ${ar(done.length)} تم تسليمها`}
        actions={
          <div className="row gap-6 wrap">
            {FILTERS.map((f) => (
              <Link key={f.key} href={`/app/student/tasks?filter=${f.key}`}
                className={`btn btn-sm ${filter === f.key ? "btn-primary" : "btn-outline"}`}>{f.label}</Link>
            ))}
          </div>
        }
      />

      {shown.length === 0 ? (
        <div className="card">
          <Empty
            title={filter === "done" ? "مفيش حاجة مسلّمة لسه" : "مفيش مهام مطلوبة دلوقتي"}
            hint={filter === "done" ? "أول ما تسلّم واجب هيظهر هنا بنتيجته." : "كل الواجبات والامتحانات المفتوحة خلصتها. تصفح كورساتك لو فيه جديد."}
            icon={<CheckCircle2 size={20} />}
            action={<Link href="/app/student/courses" className="btn btn-primary btn-sm">كورساتي</Link>}
          />
        </div>
      ) : (
        <div className="stack gap-10 tasks-list">
          {shown.map((t) => (
            <section key={t.id} className="card card-pad">
              <div className="stack gap-10">
                <div style={{ minWidth: 220 }}>
                  <div className="row gap-8 wrap" style={{ alignItems: "center" }}>
                    <span className="badge">{label(t.kind)}</span>
                    {t.attempt_status ? <StatusBadge value={t.attempt_status} /> : null}
                    {t.late ? <span className="badge badge-danger"><AlertTriangle size={12} /> انتهى وقت التسليم</span> : null}
                  </div>
                  <div className="strong" style={{ marginTop: 6 }}>{stripKindPrefix(t.title, label(t.kind))}</div>
                  <div className="xs muted" style={{ marginTop: 2 }}>
                    {t.course_title}
                    {t.closes ? <> · آخر موعد {fmtDateTime(new Date(t.closes).toISOString())}</> : null}
                    {!t.open ? <> · يفتح لاحقًا</> : null}
                    {t.settings?.attempts_allowed > 1 ? <> · المحاولة {ar(Math.min((t.tries ?? 0) + (t.done ? 0 : 1), t.settings.attempts_allowed))} من {ar(t.settings.attempts_allowed)}</> : null}
                    {t.settings?.time_limit_min ? <> · المدة {ar(t.settings.time_limit_min)} دقيقة</> : null}
                  </div>
                </div>
                <div className="row gap-10 wrap" style={{ alignItems: "center", justifyContent: "center" }}>
                  {t.attempt_status === "graded" ? (
                    <span className="strong" style={{ fontSize: "1.1rem", fontVariantNumeric: "tabular-nums" }}>
                      {ar(Math.round(t.score ?? 0))} من {ar(Math.round(t.max_score ?? 0))}
                    </span>
                  ) : null}
                  {t.attempt_status === "in_progress" ? (
                    <Link href={`/app/student/attempts/${t.attempt_id}`} className="btn btn-primary btn-sm"><PlayCircle size={15} /> كمّل الحل</Link>
                  ) : t.done ? (
                    <Link href={`/app/student/results/${t.attempt_id}`} className="btn btn-outline btn-sm">شوف النتيجة</Link>
                  ) : t.closed || !t.open ? (
                    <span className="xs muted"><Clock size={13} /> مش متاح دلوقتي</span>
                  ) : (
                    <Link href={`/app/student/assessments/${t.id}`} className="btn btn-primary btn-sm"><PlayCircle size={15} /> {t.tries ? "حاول تاني" : "ابدأ الحل"}</Link>
                  )}
                </div>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
