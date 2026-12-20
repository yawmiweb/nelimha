import { PageHead } from "@/components/ui";
import { requireAdminArea } from "@/lib/access";
import { ICONS, ICON_SIZE, ICON_STROKE, type IconKey } from "@/lib/icons";

/** صفحة داخلية: طقم الأيقونات كله بمسمياته، عشان يتراجع مرة واحدة. */
export default async function IconsPage() {
  await requireAdminArea("/app/admin/icons", ["admin"]);
  const keys = Object.keys(ICONS) as IconKey[];
  const groups = [...new Set(keys.map((k) => ICONS[k].group))];
  return (
    <div className="page stack gap-16">
      <PageHead
        title="طقم الأيقونات"
        sub={`أيقونة واحدة لكل معنى، من مكتبة واحدة، مقاس ${ICON_SIZE} وسمك خط ${ICON_STROKE}. أي أيقونة جديدة تتحط هنا الأول.`}
      />
      {groups.map((g) => (
        <section key={g} className="card card-pad">
          <div className="row between wrap gap-8" style={{ marginBottom: 10 }}>
            <span className="strong">{g}</span>
            <span className="xs muted">{keys.filter((k) => ICONS[k].group === g).length} أيقونة</span>
          </div>
          <div className="icon-grid">
            {keys.filter((k) => ICONS[k].group === g).map((k) => {
              const Icon = ICONS[k].icon;
              return (
                <div key={k} className="icon-cell">
                  <span className="icon-cell-art"><Icon size={ICON_SIZE} strokeWidth={ICON_STROKE} aria-hidden /></span>
                  <span className="icon-cell-body">
                    <span className="icon-cell-label">{ICONS[k].label}</span>
                    <span className="icon-cell-key mono">{k}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
