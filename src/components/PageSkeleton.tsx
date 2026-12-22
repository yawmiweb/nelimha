/**
 * هيكل تحميل بشكل الصفحة نفسها. النوع بيتحدد من المسار:
 * داشبورد بكروت أرقام، كورسات بكروت غلاف، قوايم بصفوف، جداول بصفوف أعمدة.
 */
export type SkeletonKind = "tiles" | "cards" | "list" | "table";

export function skeletonKindFor(path: string): SkeletonKind {
  const p = path.replace(/\/$/, "");
  if (/\/app\/(student|teacher|admin|academy)$/.test(p)) return "tiles";
  if (/\/courses(\/|$)/.test(p)) return "cards";
  if (/\/(tasks|results|mistakes|notifications|wallet|payments|students|subscriptions|books|team|support|forum|settings|calendar|points|favorites|files|messages)/.test(p)) return "list";
  return "table";
}

function Head() {
  return (
    <div className="skel-head">
      <div className="skel-line is-title" />
      <div className="skel-line is-sub" />
    </div>
  );
}

export function PageSkeleton({ kind }: { kind: SkeletonKind }) {
  return (
    <div className="skel-page" aria-busy="true" aria-live="polite">
      <span className="sr-only">بيتحمّل</span>
      <Head />
      {kind === "tiles" ? (
        <>
          <div className="skel-tiles">
            {[0, 1, 2, 3].map((i) => <div key={i} className="skel-tile" />)}
          </div>
          <div className="skel-cards">
            {[0, 1].map((i) => <div key={i} className="skel-card" />)}
          </div>
        </>
      ) : null}
      {kind === "cards" ? (
        <div className="skel-cards">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="skel-course">
              <div className="skel-course-cover" />
              <div className="skel-course-body">
                <div className="skel-line is-title" />
                <div className="skel-line is-sub" />
                <div className="skel-course-foot" />
              </div>
            </div>
          ))}
        </div>
      ) : null}
      {kind === "list" ? (
        <div className="skel-list">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="skel-row" />)}
        </div>
      ) : null}
      {kind === "table" ? (
        <div className="skel-table">
          <div className="skel-row is-head" />
          {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="skel-row" />)}
        </div>
      ) : null}
    </div>
  );
}
