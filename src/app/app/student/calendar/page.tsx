import { PageHead } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { studentCalendar, studentReleases, cairoDayKey, startOfWeek, type CalEvent } from "@/lib/calendar";
import { countN, fmtTime } from "@/lib/format";
import { parseWhen } from "@/lib/when";
import CalendarGrid, { type DayCell, type DayEvent } from "./CalendarGrid";

const DAY_NAMES = [
  { full: "السبت", short: "السبت" },
  { full: "الأحد", short: "الأحد" },
  { full: "الاثنين", short: "الاتنين" },
  { full: "الثلاثاء", short: "التلات" },
  { full: "الأربعاء", short: "الأربع" },
  { full: "الخميس", short: "الخميس" },
  { full: "الجمعة", short: "الجمعة" },
];
const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

/** بنجمع كل بند في يومه: فتح واجب، آخر موعد، نزول محاضرة، مناسبة. */
function buildDays(events: CalEvent[], releases: any[]) {
  const map = new Map<string, DayEvent[]>();
  const add = (key: string, item: DayEvent) => {
    const list = map.get(key) ?? [];
    list.push(item);
    map.set(key, list);
  };
  for (const ev of events) {
    if (ev.opensAt) {
      add(cairoDayKey(new Date(ev.opensAt)), {
        id: ev.id, title: ev.title, kind: "task", label: "يفتح",
        time: parseWhen(ev.opensAt)?.dateOnly ? null : fmtTime(ev.opensAt),
        course: ev.courseTitle, href: `/app/student/assessments/${ev.id}`,
      });
    }
    if (ev.closesAt) {
      add(cairoDayKey(new Date(ev.closesAt)), {
        id: ev.id, title: ev.title, kind: "task", label: "آخر موعد",
        time: parseWhen(ev.closesAt)?.dateOnly ? null : fmtTime(ev.closesAt),
        course: ev.courseTitle, href: `/app/student/assessments/${ev.id}`,
      });
    }
  }
  for (const rel of releases) {
    const allDay = !!rel.allDay || (parseWhen(rel.at)?.dateOnly ?? true);
    add(cairoDayKey(new Date(rel.at)), {
      id: rel.id,
      title: rel.title,
      kind: rel.kind === "event" ? "event" : "lecture",
      label: rel.kind === "event" ? "مناسبة" : "محاضرة",
      time: allDay ? null : fmtTime(rel.at),
      course: rel.kind === "event" ? "" : rel.courseTitle,
      href: rel.href || "",
      note: rel.kind === "event" ? rel.courseTitle || undefined : undefined,
    });
  }
  return map;
}

export default async function StudentCalendar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const sp = await searchParams;
  const user = await requireRoles(["student"], "/app/student/calendar");
  const todayKey = cairoDayKey(new Date());
  const anchorKey = sp.m && /^\d{4}-\d{2}$/.test(sp.m) ? sp.m : todayKey.slice(0, 7);
  const [year, month] = anchorKey.split("-").map(Number);
  const first = new Date(Date.UTC(year, month - 1, 1));
  const gridStart = startOfWeek(first);

  const byDay = buildDays(studentCalendar(user.id), studentReleases(user.id));

  const cells: DayCell[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart);
    d.setUTCDate(gridStart.getUTCDate() + i);
    const key = cairoDayKey(d);
    cells.push({
      key,
      num: d.getUTCDate(),
      inMonth: d.getUTCMonth() === month - 1,
      isToday: key === todayKey,
      events: byDay.get(key) ?? [],
    });
  }

  const monthLabel = `${MONTHS[month - 1]} ${year}`;
  const shift = (n: number) => {
    const d = new Date(Date.UTC(year, month - 1 + n, 1));
    return `/app/student/calendar?m=${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  };
  const total = byDay.size;
  const upcoming = [...cells.filter((c) => c.key >= todayKey && c.events.length > 0)].length;

  return (
    <div className="page">
      <PageHead
        title="التقويم"
        sub="مواعيد المحاضرات والواجبات والمناسبات في مكان واحد. دوس على أي يوم تشوف اللي فيه."
      />
      <div className="card card-pad">
        <CalendarGrid
          cells={cells}
          monthLabel={monthLabel}
          weekNames={DAY_NAMES}
          prevHref={shift(-1)}
          nextHref={shift(1)}
          todayHref="/app/student/calendar"
          legend={[{ kind: "task", label: "واجب أو امتحان" }, { kind: "lecture", label: "محاضرة" }, { kind: "event", label: "مناسبة" }]}
        />
        {total === 0 ? (
          <p className="cal-foot xs muted">مفيش مواعيد متسجّلة لسه. أول ما مدرسك يحدد موعد محاضرة أو واجب هيظهر هنا.</p>
        ) : (
          <p className="cal-foot xs muted">{upcoming ? `${countN(upcoming, "day")} فيها مواعيد من النهارده لآخر الشهر المعروض.` : "الشهر المعروض فاضي من المواعيد."}</p>
        )}
      </div>
    </div>
  );
}
