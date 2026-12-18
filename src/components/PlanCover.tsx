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

const ACCENT_BY_KEY: Record<string, string> = {
  layers: "#6d4bd8",   // برو: طبقات — بنفسجي أغمق
  columns: "#1f7a63",  // بريميوم: أعمدة — أخضر
  crown: "#b08422",    // تاج — ذهبي
  none: "#8b8a96",     // المجانية: محايد صريح
};

// تدرّج واحد مرتب من الأفتح للأغلى — نفس اللون لكل خطة في كل الصفحات.
const AUTO_COLORS = ["#8f7ce0", "#8673da", "#7d6ad4", "#7461ce", "#6b58c7", "#624fc0", "#5946b8", "#503db0", "#4734a7", "#3f2b9d"];

export function PlanCover({ coverKey, accent, height = 120, label, tone }: { coverKey?: string | null; accent?: string; height?: number; label?: string; tone?: number }) {
  const key = coverKey ?? "none";
  const autoColor = label ? AUTO_COLORS[Math.min(AUTO_COLORS.length - 1, Math.max(0, tone ?? 0))] : undefined;
  const color = accent ?? (key !== "none" ? ACCENT_BY_KEY[key] : autoColor) ?? "#8b8a96";
  const bg = `linear-gradient(112deg, ${color} 0%, ${color}d9 60%, ${color}b3 100%)`;
  return (
    <div className="plan-cover" style={{ background: bg, height }}>
      {label && key === "none" ? (
        <span style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "#fff", fontWeight: 800, fontSize: "1rem", letterSpacing: 0 }}>
          {label}
        </span>
      ) : null}
      {label && key === "none" ? null : <svg viewBox="0 0 320 120" preserveAspectRatio="xMidYMid slice" aria-hidden focusable="false">
        <defs>
          <radialGradient id="plan-glow" cx="0.22" cy="0.15" r="0.85">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="320" height="120" fill="url(#plan-glow)" />
        {key === "layers" ? (
          /* برو: تلات طبقات واضحة بوجه وسماكة */
          <g>
            <ellipse cx="160" cy="101" rx="78" ry="7" fill="#000" opacity=".22" />
            <path d="M96 84 L160 66 L224 84 L160 102 Z" fill="#fff" opacity=".55" />
            <path d="M96 84 L96 92 L160 110 L224 92 L224 84 L160 102 Z" fill="#000" opacity=".16" />
            <path d="M108 68 L160 54 L212 68 L160 82 Z" fill="#fff" opacity=".78" />
            <path d="M108 68 L108 74 L160 88 L212 74 L212 68 L160 82 Z" fill="#000" opacity=".12" />
            <path d="M120 52 L160 41 L200 52 L160 63 Z" fill="#fff" opacity="1" />
          </g>
        ) : null}
        {key === "columns" ? (
          /* بريميوم: أعمدة بأطوال مختلفة على قاعدة */
          <g>
            <ellipse cx="160" cy="102" rx="82" ry="7" fill="#000" opacity=".22" />
            <rect x="92" y="52" width="34" height="48" rx="6" fill="#fff" opacity=".62" />
            <rect x="143" y="30" width="34" height="70" rx="6" fill="#fff" opacity=".92" />
            <rect x="194" y="64" width="34" height="36" rx="6" fill="#fff" opacity=".78" />
            <rect x="84" y="100" width="152" height="6" rx="3" fill="#fff" opacity=".45" />
          </g>
        ) : null}
        {key === "crown" ? (
          /* تاج واضح بنقط و قاعدة */
          <g>
            <ellipse cx="160" cy="100" rx="72" ry="7" fill="#000" opacity=".22" />
            <path d="M108 88 L108 56 L132 72 L160 44 L188 72 L212 56 L212 88 Z" fill="#fff" opacity=".95" />
            <rect x="108" y="90" width="104" height="12" rx="5" fill="#fff" opacity=".7" />
            <circle cx="108" cy="52" r="6" fill="#fff" />
            <circle cx="160" cy="40" r="7" fill="#fff" />
            <circle cx="212" cy="52" r="6" fill="#fff" />
          </g>
        ) : null}
        {key === "none" ? (
          /* المجانية: سطح فاضي بخط أفقي واحد، مفيش بلوب */
          <g>
            <rect x="88" y="74" width="144" height="3" rx="1.5" fill="#fff" opacity=".45" />
            <rect x="112" y="86" width="96" height="3" rx="1.5" fill="#fff" opacity=".25" />
          </g>
        ) : null}
      </svg>}
    </div>
  );
}
