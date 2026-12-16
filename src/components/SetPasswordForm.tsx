"use client";
import { useActionState } from "react";
import { adminSetPasswordAction, type SetPasswordState } from "@/app/app/admin/password-reset-actions";

const initial: SetPasswordState = {};

/** زر واحد: بيولّد كلمة مرور جديدة ويعرضها مرة واحدة. مفيش تخزين للنص الصريح. */
export function SetPasswordForm({ requestId, userName }: { requestId: string; userName: string }) {
  const [state, action, pending] = useActionState(adminSetPasswordAction, initial);
  return (
    <div className="stack gap-8">
      <form action={action} className="row gap-8 wrap">
        <input type="hidden" name="requestId" value={requestId} />
        <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
          {pending ? "بيتعمل…" : "تعيين كلمة مرور جديدة"}
        </button>
        <span className="xs muted">الحساب: {userName}</span>
      </form>
      {state.error ? <div className="alert alert-danger small">{state.error}</div> : null}
      {state.password ? (
        <div className="soft-panel">
          <div className="xs muted">كلمة المرور الجديدة — تظهر مرة واحدة بس</div>
          <p className="mono" style={{ marginTop: 6, fontSize: "1.05rem", letterSpacing: 0 }}>{state.password}</p>
          <p className="xs muted" style={{ marginTop: 4 }}>
            انسخها وابعتلها لصاحب الحساب، وبلّغه يغيّرها بعد أول دخول. لو الصفحة اتحدثت، الرقم ده مش هيظهر تاني — تقدر تعمل واحدة جديدة.
          </p>
        </div>
      ) : null}
    </div>
  );
}
