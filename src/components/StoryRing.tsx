/** دايرة الستوري: صورة المدرس لو الستوري فيه صورة، وإلا أول حرف من اسمه. */
export function StoryRing({ name, assetId, seen }: { name: string; assetId?: string | null; seen?: boolean }) {
  const letter = (name ?? "?").trim().charAt(0) || "?";
  return (
    <span className={`story-ring${seen ? " is-seen" : ""}`}>
      {assetId
        ? <img src={`/api/files/${assetId}`} alt="" className="story-ring-img" />
        : <span className="story-ring-letter" aria-hidden>{letter}</span>}
    </span>
  );
}
