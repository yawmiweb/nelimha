import { footerParts, type SupportContact } from "@/lib/send-channel";

/**
 * سطر دعم المدرس، بيتعرض مرة واحدة تحت قايمة المستلمين.
 * الرقم والهاندل معزولين باتجاه LTR عشان مايقلبوش جوه نص عربي.
 */
export function SupportFooter({ contact, className = "" }: { contact: SupportContact; className?: string }) {
  const { wa, tg } = footerParts(contact);
  const cell = { dir: "ltr" as const, style: { unicodeBidi: "isolate" as const } };
  return (
    <p className={className || "xs muted"} style={{ margin: 0 }}>
      ده رقم المتابعة، وللاستفسار كلّم دعم المدرس
      {wa ? <> على واتساب <span {...cell}>{wa}</span></> : null}
      {wa && tg ? " أو تليجرام " : null}
      {tg ? <>على تليجرام <span {...cell}>{tg}</span></> : null}
      {!wa && !tg ? " أو كلّم دعم المنصة" : null}
    </p>
  );
}
