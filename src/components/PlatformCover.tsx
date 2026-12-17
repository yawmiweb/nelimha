import Link from "next/link";

/**
 * غلاف المنصة: بانر مرسوم بالكود، عائلة واحدة وكل صفحة ليها رسمتها.
 * مش بيتستخدم لأغلفة الكورسات (دي بيعملها المدرس بنفسه).
 */
export type CoverVariant = "store" | "discover" | "home" | "wallet" | "support" | "teacher";

const ART: Record<CoverVariant, React.ReactNode> = {
  store: (
    <g>
      <rect x="14" y="46" width="46" height="70" rx="8" fill="#fff" opacity=".92" />
      <rect x="66" y="30" width="46" height="86" rx="8" fill="#F9E3D5" />
      <rect x="118" y="58" width="46" height="58" rx="8" fill="#fff" opacity=".72" />
      <rect x="24" y="58" width="26" height="4" rx="2" fill="#8859FF" opacity=".55" />
      <rect x="76" y="44" width="26" height="4" rx="2" fill="#8859FF" opacity=".45" />
      <rect x="128" y="70" width="26" height="4" rx="2" fill="#8859FF" opacity=".4" />
    </g>
  ),
  discover: (
    <g>
      <circle cx="96" cy="80" r="44" fill="#fff" opacity=".18" />
      <circle cx="86" cy="70" r="26" fill="none" stroke="#fff" strokeWidth="7" />
      <rect x="106" y="90" width="26" height="9" rx="4.5" transform="rotate(45 106 90)" fill="#F9E3D5" />
      <rect x="24" y="112" width="70" height="20" rx="10" fill="#fff" opacity=".85" />
      <rect x="104" y="112" width="46" height="20" rx="10" fill="#fff" opacity=".55" />
    </g>
  ),
  home: (
    <g>
      <rect x="88" y="18" width="26" height="26" rx="7" fill="#F9E3D5" />
      <path d="M101 44 V62 M101 62 H58 M101 62 H146" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".85" />
      <rect x="36" y="62" width="44" height="26" rx="7" fill="#fff" opacity=".9" />
      <rect x="124" y="62" width="44" height="26" rx="7" fill="#fff" opacity=".9" />
      <rect x="46" y="96" width="24" height="20" rx="6" fill="#fff" opacity=".6" />
      <rect x="134" y="96" width="24" height="20" rx="6" fill="#fff" opacity=".6" />
    </g>
  ),
  wallet: (
    <g>
      <rect x="26" y="44" width="128" height="76" rx="16" fill="#fff" opacity=".92" />
      <rect x="26" y="62" width="128" height="14" fill="#8859FF" opacity=".22" />
      <rect x="108" y="80" width="46" height="30" rx="10" fill="#F9E3D5" />
      <circle cx="131" cy="95" r="7" fill="#8859FF" opacity=".7" />
      <circle cx="72" cy="98" r="16" fill="#8859FF" opacity=".2" />
    </g>
  ),
  support: (
    <g>
      <rect x="20" y="40" width="98" height="60" rx="18" fill="#fff" opacity=".94" />
      <rect x="98" y="78" width="72" height="46" rx="16" fill="#F9E3D5" />
      <circle cx="44" cy="70" r="4" fill="#8859FF" opacity=".6" />
      <circle cx="60" cy="70" r="4" fill="#8859FF" opacity=".45" />
      <circle cx="76" cy="70" r="4" fill="#8859FF" opacity=".3" />
      <rect x="112" y="94" width="44" height="5" rx="2.5" fill="#8859FF" opacity=".35" />
      <rect x="112" y="106" width="28" height="5" rx="2.5" fill="#8859FF" opacity=".25" />
    </g>
  ),
  teacher: (
    <g>
      <rect x="22" y="30" width="112" height="76" rx="12" fill="#fff" opacity=".94" />
      <rect x="36" y="46" width="56" height="5" rx="2.5" fill="#8859FF" opacity=".45" />
      <rect x="36" y="60" width="74" height="5" rx="2.5" fill="#8859FF" opacity=".3" />
      <rect x="36" y="74" width="40" height="5" rx="2.5" fill="#8859FF" opacity=".2" />
      <circle cx="132" cy="96" r="18" fill="#F9E3D5" />
      <circle cx="158" cy="96" r="18" fill="#fff" opacity=".75" />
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
