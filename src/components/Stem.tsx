"use client";
import { Fragment } from "react";
import { tidyAr } from "@/lib/format";

/** المعادلات والأرقام اللاتينية بتتعزل عن العربي عشان تاخد مكانها الطبيعي في السطر. */
const LTR_RUN = /([A-Za-z0-9\u00B2\u00B3\u00B9\u207B\u2212\u2192\u2190\u00D7\u00F7\u2264\u2265\u2260\u221A\u03C0\u221E+\-*/=<>^()[\]{},.%\s]+)/g;

/** نص السؤال: فاصلة عربية مظبوطة، ومسافات برّه عزل المعادلة. */
export function Stem({ text }: { text: string | null | undefined }) {
  const parts = tidyAr(text).split(LTR_RUN);
  return (
    <>
      {parts.map((part, i) => {
        if (!(/[A-Za-z0-9]/.test(part) && part.trim())) return <span key={i}>{part}</span>;
        const lead = part.match(/^\s*/)?.[0] ?? "";
        const trail = part.match(/\s*$/)?.[0] ?? "";
        return (
          <Fragment key={i}>
            {lead}
            <bdi dir="ltr">{part.trim()}</bdi>
            {trail}
          </Fragment>
        );
      })}
    </>
  );
}
