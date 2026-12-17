import Link from "next/link";

/**
 * غلاف المنصة: بانر مرسوم بالكود، عائلة واحدة وكل صفحة ليها رسمتها.
 * مش بيتستخدم لأغلفة الكورسات (دي بيعملها المدرس بنفسه).
 */
export type CoverVariant = "store" | "discover" | "home" | "wallet" | "support" | "teacher";

const ART: Record<CoverVariant, React.ReactNode> = {
  store: (
    <g>
      <ellipse cx="100" cy="127" rx="66" ry="9" fill="#241640" opacity=".22" />
      <rect x="30" y="34" width="64" height="88" rx="10" fill="#fff" opacity=".16" transform="rotate(-9 62 78)" />
      <rect x="112" y="30" width="60" height="92" rx="10" fill="#fff" opacity=".12" transform="rotate(8 142 76)" />
      <rect x="46" y="26" width="70" height="96" rx="12" fill="#fff" opacity=".95" />
      <rect x="58" y="40" width="46" height="6" rx="3" fill="#8859FF" opacity=".5" />
      <rect x="58" y="54" width="34" height="6" rx="3" fill="#8859FF" opacity=".3" />
      <rect x="58" y="76" width="46" height="30" rx="8" fill="#F9E3D5" />
      <rect x="106" y="60" width="52" height="62" rx="11" fill="#fff" opacity=".9" />
      <rect x="116" y="72" width="32" height="6" rx="3" fill="#8859FF" opacity=".45" />
      <rect x="116" y="86" width="22" height="6" rx="3" fill="#8859FF" opacity=".28" />
      <circle cx="132" cy="106" r="8" fill="#8859FF" opacity=".55" />
    </g>
  ),
  discover: (
    <g>
      <ellipse cx="100" cy="127" rx="62" ry="9" fill="#241640" opacity=".22" />
      <circle cx="104" cy="66" r="52" fill="#fff" opacity=".12" />
      <circle cx="86" cy="58" r="34" fill="none" stroke="#fff" strokeWidth="10" opacity=".95" />
      <rect x="110" y="82" width="34" height="11" rx="5.5" transform="rotate(42 110 82)" fill="#F9E3D5" />
      <rect x="30" y="96" width="74" height="24" rx="12" fill="#fff" opacity=".85" />
      <rect x="112" y="96" width="50" height="24" rx="12" fill="#fff" opacity=".5" />
      <circle cx="146" cy="38" r="12" fill="#F9E3D5" opacity=".7" />
    </g>
  ),
  home: (
    <g>
      {/* ظل واحد، اتجاه إضاءة واحد من فوق يمين */}
      <ellipse cx="94" cy="120" rx="62" ry="8" fill="#241640" opacity=".22" />
      {/* الكتاب السفلي */}
      <path d="M44 88 L100 71 L156 88 L100 105 Z" fill="#fff" opacity=".95" />
      <path d="M44 88 L100 105 L100 117 L44 100 Z" fill="#fff" opacity=".55" />
      <path d="M100 105 L156 88 L156 100 L100 117 Z" fill="#F9E3D5" />
      <path d="M100 108 L156 91 M100 111 L156 94 M100 114 L156 97" stroke="#E8C9B4" strokeWidth="1" opacity=".8" />
      <path d="M52 92 L96 104 M52 96 L96 108" stroke="#fff" strokeWidth="1.5" opacity=".35" />
      {/* الكتاب الأوسط */}
      <path d="M54 72 L100 58 L146 72 L100 86 Z" fill="#fff" opacity=".95" />
      <path d="M54 72 L100 86 L100 96 L54 82 Z" fill="#fff" opacity=".5" />
      <path d="M100 86 L146 72 L146 82 L100 96 Z" fill="#F9E3D5" />
      <path d="M100 89 L146 75 M100 92 L146 78" stroke="#E8C9B4" strokeWidth="1" opacity=".8" />
      {/* الكتاب العلوي */}
      <path d="M62 56 L102 43 L142 56 L102 69 Z" fill="#fff" />
      <path d="M62 56 L102 69 L102 78 L62 65 Z" fill="#fff" opacity=".6" />
      <path d="M102 69 L142 56 L142 65 L102 78 Z" fill="#F9E3D5" />
      <path d="M102 72 L142 59 M102 75 L142 62" stroke="#E8C9B4" strokeWidth="1" opacity=".8" />
      {/* علامة واحدة، من الكتاب العلوي */}
      <path d="M124 46 L132 43 L132 62 L128 57 L124 63 Z" fill="#8859FF" opacity=".9" />
    </g>
  ),
  wallet: (
    <g>
      <ellipse cx="100" cy="127" rx="64" ry="9" fill="#241640" opacity=".22" />
      <rect x="34" y="30" width="132" height="82" rx="16" fill="#fff" opacity=".14" transform="rotate(-5 100 71)" />
      <rect x="26" y="40" width="140" height="80" rx="17" fill="#fff" opacity=".95" />
      <rect x="26" y="58" width="140" height="15" fill="#8859FF" opacity=".22" />
      <rect x="112" y="78" width="52" height="32" rx="11" fill="#F9E3D5" />
      <circle cx="138" cy="94" r="8" fill="#8859FF" opacity=".7" />
      <rect x="42" y="82" width="34" height="6" rx="3" fill="#8859FF" opacity=".3" />
      <rect x="42" y="96" width="24" height="6" rx="3" fill="#8859FF" opacity=".2" />
      <circle cx="70" cy="102" r="16" fill="#8859FF" opacity=".16" />
    </g>
  ),
  support: (
    <g>
      <ellipse cx="100" cy="127" rx="62" ry="9" fill="#241640" opacity=".22" />
      <rect x="34" y="20" width="86" height="56" rx="16" fill="#fff" opacity=".14" />
      <rect x="24" y="34" width="104" height="62" rx="18" fill="#fff" opacity=".95" />
      <rect x="88" y="82" width="76" height="46" rx="16" fill="#F9E3D5" />
      <circle cx="50" cy="62" r="5" fill="#8859FF" opacity=".6" />
      <circle cx="68" cy="62" r="5" fill="#8859FF" opacity=".45" />
      <circle cx="86" cy="62" r="5" fill="#8859FF" opacity=".3" />
      <rect x="102" y="98" width="46" height="6" rx="3" fill="#8859FF" opacity=".4" />
      <rect x="102" y="110" width="30" height="6" rx="3" fill="#8859FF" opacity=".28" />
    </g>
  ),
  teacher: (
    <g>
      <ellipse cx="100" cy="127" rx="64" ry="9" fill="#241640" opacity=".22" />
      <rect x="24" y="22" width="122" height="84" rx="13" fill="#fff" opacity=".14" transform="rotate(-4 85 64)" />
      <rect x="18" y="26" width="124" height="84" rx="13" fill="#fff" opacity=".95" />
      <rect x="34" y="44" width="60" height="6" rx="3" fill="#8859FF" opacity=".5" />
      <rect x="34" y="60" width="80" height="6" rx="3" fill="#8859FF" opacity=".32" />
      <rect x="34" y="76" width="44" height="6" rx="3" fill="#8859FF" opacity=".2" />
      <circle cx="132" cy="94" r="22" fill="#F9E3D5" />
      <circle cx="162" cy="94" r="22" fill="#fff" opacity=".8" />
      <circle cx="132" cy="88" r="7" fill="#8859FF" opacity=".55" />
    </g>
  ),
};

const COPY: Record<CoverVariant, { title: string; line: string; cta: string; href: string }> = {
  store: { title: "مكتبة الكتب", line: "كتب وملخصات توصلك لباب البيت", cta: "اتفرج على الكتب", href: "/store" },
  discover: { title: "اكتشف كورسات", line: "اختار كورسك وابدأ من أول درس", cta: "شوف الكورسات", href: "/courses" },
  home: { title: "كل محتواك في شجرة واحدة", line: "مجلدات وعناصر جوه بعضها، بترتيبك", cta: "افتح كورساتي", href: "/app/student/courses" },
  wallet: { title: "محفظتك", line: "اشحن، اشترك، وتابع كل جنيه", cta: "اشحن المحفظة", href: "/app/student/wallet" },
  support: { title: "الدعم معاك", line: "ابعت تذكرتك ورد عليك في نفس المكان", cta: "افتح تذكرة", href: "/app/support" },
  teacher: { title: "صفحتك كمدرس", line: "كورساتك، طلابك، وسمعتك", cta: "شوف صفحتك", href: "/app/teacher" },
};

export function PlatformCover({ variant, compact = false }: { variant: CoverVariant; compact?: boolean }) {
  const c = COPY[variant];
  return (
    <section className={`pcover${compact ? " is-compact" : ""}`} aria-label={c.title}>
      <div className="pcover-text">
        <h2 className="pcover-title">{c.title}</h2>
        <p className="pcover-line">{c.line}</p>
        <Link href={c.href} className="pcover-cta">{c.cta}</Link>
      </div>
      <svg className="pcover-art" viewBox="0 0 200 140" role="img" aria-hidden="true" focusable="false">
        {ART[variant]}
      </svg>
    </section>
  );
}
