export default function AppLoading() {
  return (
    <div className="skel-page" aria-busy="true" aria-live="polite">
      <span className="sr-only">بيتحمّل</span>
      <div className="skel-head">
        <div className="skel-line is-title" />
        <div className="skel-line is-sub" />
      </div>
      <div className="skel-tiles">
        <div className="skel-tile" />
        <div className="skel-tile" />
        <div className="skel-tile" />
        <div className="skel-tile" />
      </div>
      <div className="skel-cards">
        <div className="skel-card" />
        <div className="skel-card" />
      </div>
    </div>
  );
}
