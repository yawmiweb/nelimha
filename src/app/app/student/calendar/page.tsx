import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Empty, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/access";
import { studentCalendar, studentReleases, cairoDayKey, startOfWeek, type CalEvent } from "@/lib/calendar";
import { ar, fmtTime } from "@/lib/format";

const DAY_NAMES = ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"];
const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

function eventsByDay(events: CalEvent[], releases: any[]) {
  const map = new Map<string, { ev: any; when: string; at: string }[]>();
  const push = (key: string, ev: CalEvent, when: string, at: string) => {
    const list = map.get(key) ?? [];
    list.push({ ev, when, at });
    map.set(key, list);
  };
  for (const ev of events) {
    if (ev.opensAt) push(cairoDayKey(new Date(ev.opensAt)), ev, "يفتح", ev.opensAt);
    if (ev.closesAt) push(cairoDayKey(new Date(ev.closesAt)), ev, "آخر موعد", ev.closesAt);
  }
  for (const rel of releases) {
    const list = map.get(cairoDayKey(new Date(rel.at))) ?? [];
    list.push({ ev: { id: rel.id, title: rel.title, courseTitle: rel.courseTitle, href: rel.href, kind: rel.kind }, when: rel.kind === "event" ? "مناسبة" : "نزول", at: rel.at });
    map.set(cairoDayKey(new Date(rel.at)), list);
  }
  for (const list of map.values()) list.sort((a, b) => a.at.localeCompare(b.at));
  return map;
}

export default async function StudentCalendar({ searchParams }: { searchParams: Promise<{ view?: string; d?: string }> }) {
  const sp = await searchParams;
  const user = await requireUser("/app/student/calendar");
  const view = sp.view === "day" || sp.view === "week" ? sp.view : "month";
  const anchor = sp.d && /^\d{4}-\d{2}-\d{2}$/.test(sp.d) ? new Date(`${sp.d}T00:00:00Z`) : new Date(cairoDayKey(new Date()) + "T00:00:00Z");
  const events = studentCalendar(user.id);
  const releases = studentReleases(user.id);
  const byDay = eventsByDay(events, releases);
  const todayKey = cairoDayKey(new Date());

  const shift = (n: number) => {
    const d = new Date(anchor);
    if (view === "day") d.setUTCDate(d.getUTCDate() + n);
    else if (view === "week") d.setUTCDate(d.getUTCDate() + n * 7);
    else d.setUTCMonth(d.getUTCMonth() + n);
    return `/app/student/calendar?view=${view}&d=${cairoDayKey(d)}`;
  };

  const weekStart = startOfWeek(anchor);
  const days: Date[] = [];
  if (view === "month") {
    const first = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), 1));
    const gridStart = startOfWeek(first);
    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart);
      d.setUTCDate(gridStart.getUTCDate() + i);
      days.push(d);
    }
  } else if (view === "week") {
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart);
      d.setUTCDate(weekStart.getUTCDate() + i);
      days.push(d);
    }
  } else {
    days.push(anchor);
  }

  const title =
    view === "day"
      ? `${DAY_NAMES[(anchor.getUTCDay() + 1) % 7]} ${ar(anchor.getUTCDate())} ${MONTHS[anchor.getUTCMonth()]}`
      : view === "week"
        ? `أسبوع ${ar(weekStart.getUTCDate())} ${MONTHS[weekStart.getUTCMonth()]}`
        : `${MONTHS[anchor.getUTCMonth()]} ${ar(anchor.getUTCFullYear())}`;

  return (
    <div className="page">
      <PageHead
        title="التقويم"
        sub="مواعيد فتح الواجبات والامتحانات وآخر موعد لكل واحد"
        actions={
          <div className="row gap-6 wrap">
            <Link href={`/app/student/calendar?view=day&d=${cairoDayKey(anchor)}`} className={`btn btn-sm ${view === "day" ? "btn-primary" : "btn-outline"}`}>يومي</Link>
            <Link href={`/app/student/calendar?view=week&d=${cairoDayKey(anchor)}`} className={`btn btn-sm ${view === "week" ? "btn-primary" : "btn-outline"}`}>أسبوعي</Link>
            <Link href={`/app/student/calendar?view=month&d=${cairoDayKey(anchor)}`} className={`btn btn-sm ${view === "month" ? "btn-primary" : "btn-outline"}`}>شهري</Link>
          </div>
        }
      />

      {events.length === 0 && releases.length === 0 ? (
        <div className="card"><Empty title="مفيش مواعيد متسجّلة" hint="أول ما مدرسك يحدد وقت فتح أو آخر موعد لواجب أو امتحان، هيظهر هنا." icon={<CalendarDays size={20} />} /></div>
      ) : (
        <>
          <div className="row between wrap gap-8" style={{ marginBottom: 12 }}>
            <Link href={shift(-1)} className="btn btn-ghost btn-sm" aria-label="السابق"><ChevronRight size={16} /> السابق</Link>
            <span className="strong">{title}</span>
            <Link href={shift(1)} className="btn btn-ghost btn-sm" aria-label="التالي">التالي <ChevronLeft size={16} /></Link>
          </div>

          {view === "day" ? (
            <div className="card card-pad">
              <div className="row between wrap gap-8" style={{ marginBottom: 10 }}>
                <span className="xs muted">{ar((byDay.get(cairoDayKey(anchor)) ?? []).length)} بند</span>
              </div>
              {(byDay.get(cairoDayKey(anchor)) ?? []).length === 0 ? (
                <Empty title="اليوم ده فاضي" hint="مفيش نزول محاضرة ولا واجب ولا مناسبة في اليوم ده." icon={<CalendarDays size={20} />} />
              ) : (
                <div className="stack gap-6">
                  {(byDay.get(cairoDayKey(anchor)) ?? []).map(({ ev, when, at }, i) => {
                    const href = (ev as any).href || (ev.kind === "event" ? "" : `/app/student/assessments/${ev.id}`);
                    const d = new Date(at);
                    const dateOnly = String(at).length === 10 || (d.getHours() === 0 && d.getMinutes() === 0 && d.getSeconds() === 0);
                    const inner = (
                      <>
                        <span className={when === "آخر موعد" ? "badge badge-warn" : "badge"} style={{ fontSize: ".62rem" }}>{when}</span>
                        <span className="strong">{ev.title}</span>
                        {ev.courseTitle ? <span className="xs muted">{ev.courseTitle}</span> : null}
                        {dateOnly ? null : <span className="xs muted">{fmtTime(at)}</span>}
                      </>
                    );
                    return href ? (
                      <Link key={`${ev.id}-${i}`} href={href} className="row between wrap gap-8 soft-panel" style={{ padding: "10px 12px" }}>{inner}<ChevronLeft size={15} /></Link>
                    ) : (
                      <div key={`${ev.id}-${i}`} className="row between wrap gap-8 soft-panel" style={{ padding: "10px 12px" }}>{inner}</div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
          <div className="cal-grid" style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0,1fr))", gap: 8 }}>
            {DAY_NAMES.map((d) => <div key={d} className="xs muted" style={{ textAlign: "center" }}>{d}</div>)}
            {days.map((d) => {
              const key = cairoDayKey(d);
              const list = byDay.get(key) ?? [];
              const outside = view === "month" && d.getUTCMonth() !== anchor.getUTCMonth();
              return (
                <div key={key} className="soft-panel" style={{ padding: 8, minHeight: 92, opacity: outside ? .45 : 1, border: key === todayKey ? "1px solid var(--primary)" : undefined }}>
                  <div className="xs muted row between">
                    <Link href={`/app/student/calendar?view=day&d=${key}`} aria-label={`يوم ${ar(d.getDate())}`} style={{ color: "inherit" }}>{ar(d.getUTCDate())}</Link>
                    {key === todayKey ? <span className="badge" style={{ fontSize: ".6rem" }}>النهارده</span> : null}
                  </div>
                  <div className="stack gap-4" style={{ marginTop: 4 }}>
                    {list.slice(0, 3).map(({ ev, when, at }, i) => (
                      <Link key={`${ev.id}-${i}`} href={(ev as any).href || (ev.kind === "event" ? `/app/student/calendar?view=day&d=${key}` : `/app/student/assessments/${ev.id}`)} className="xs" style={{ display: "block", lineHeight: 1.5 }}>
                        <span className={when === "آخر موعد" ? "badge badge-warn" : "badge"} style={{ fontSize: ".6rem" }}>{when}</span>{" "}
                        {ev.title}
                        {(() => {
                          const d = new Date(at);
                          // من غير ساعة محددة بنعرض اليوم بس — مفيش «12:00 ص» ولا تحويل توقيت.
                          const dateOnly = String(at).length === 10 || (d.getHours() === 0 && d.getMinutes() === 0 && d.getSeconds() === 0);
                          return dateOnly ? null : <span className="muted"> · {fmtTime(at)}</span>;
                        })()}
                      </Link>
                    ))}
                    {list.length > 3 ? <span className="xs muted">+{ar(list.length - 3)} كمان</span> : null}
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </>
      )}
    </div>
  );
}
