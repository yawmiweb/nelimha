/**
 * كوفر الخطة: رسم بالكود بنفس عائلة كوفرات الأقسام — مفيش حروف على الكوفر،
 * والشكل بيقول معنى الخطة (طبقات/أعمدة/تاج). أي مفتاح مش معروف بيرجع لشكل
 * محايد، مش إطار مكسور.
 */
export const PLAN_COVERS = [
  { key: "layers", label: "طبقات" },
  { key: "columns", label: "أعمدة" },
  { key: "crown", label: "تاج" },
  { key: "none", label: "بدون كوفر" },
] as const;

export function PlanCover({ coverKey, accent = "#8859ff", height = 120 }: { coverKey?: string | null; accent?: string; height?: number }) {
  const key = coverKey ?? "none";
  const bg = `linear-gradient(112deg, ${accent} 0%, ${accent}cc 55%, ${accent}99 100%)`;
  return (
    <div className="plan-cover" style={{ background: bg, height }}>
      <svg viewBox="0 0 320 120" preserveAspectRatio="xMidYMid slice" aria-hidden focusable="false">
        <defs>
          <radialGradient id="plan-glow" cx="0.25" cy="0.2" r="0.8">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="320" height="120" fill="url(#plan-glow)" />
        {key === "layers" ? (
          <g>
            <ellipse cx="160" cy="98" rx="74" ry="9" fill="#000" opacity=".18" />
            <rect x="96" y="72" width="128" height="16" rx="8" fill="#fff" opacity=".55" />
            <rect x="104" y="52" width="112" height="16" rx="8" fill="#fff" opacity=".72" />
            <rect x="112" y="32" width="96" height="16" rx="8" fill="#fff" opacity=".92" />
          </g>
        ) : null}
        {key === "columns" ? (
          <g>
            <ellipse cx="160" cy="100" rx="76" ry="8" fill="#000" opacity=".18" />
            <rect x="104" y="44" width="30" height="52" rx="8" fill="#fff" opacity=".9" />
            <rect x="145" y="30" width="30" height="66" rx="8" fill="#fff" opacity=".72" />
            <rect x="186" y="52" width="30" height="44" rx="8" fill="#fff" opacity=".55" />
          </g>
        ) : null}
        {key === "crown" ? (
          <g>
            <ellipse cx="160" cy="98" rx="70" ry="8" fill="#000" opacity=".18" />
            <path d="M120 82 L134 52 L152 70 L160 44 L168 70 L186 52 L200 82 Z" fill="#fff" opacity=".9" />
            <rect x="120" y="86" width="80" height="10" rx="5" fill="#fff" opacity=".6" />
          </g>
        ) : null}
        {key === "none" ? (
          <g>
            <ellipse cx="160" cy="98" rx="64" ry="8" fill="#000" opacity=".14" />
            <rect x="116" y="46" width="88" height="48" rx="12" fill="#fff" opacity=".28" />
          </g>
        ) : null}
      </svg>
    </div>
  );
}
