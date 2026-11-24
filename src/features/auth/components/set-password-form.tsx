"use client";

import { useState, type CSSProperties, type FormEvent } from "react";
import { Notice, Spinner } from "@/components/feedback";
import { Field } from "@/components/ui/form/text-field";
import { PasswordInput } from "@/components/ui/form/password-input";
import { loginContent } from "../content/login";
import { authService } from "../services/auth-service";
import { newPasswordSchema } from "../validation";

const fieldScale = {
  "--field-h": "calc(var(--auth-fs) * 3.3)",
  "--field-radius": "calc(var(--auth-fs) * 0.97)",
  "--field-px": "calc(var(--auth-fs) * 1.43)",
  "--field-gap": "calc(var(--auth-fs) * 1.37)",
  "--field-icon": "calc(var(--auth-fs) * 1.37)",
  "--field-text": "var(--auth-fs)",
  "--field-label": "calc(var(--auth-fs) * 1.086)",
  "--field-label-gap": "calc(var(--s) * 0.42)",
  "--field-hint": "calc(var(--auth-fs) * 0.83)",
} as CSSProperties;

/** Definição de senha depois do convite ou da recuperação. Mesma linguagem visual do login. */
export function SetPasswordForm() {
  const content = loginContent.setPassword;
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found: typeof errors = {};
    const parsed = newPasswordSchema.safeParse(password);
    if (!parsed.success) found.password = parsed.error.issues[0]?.message;
    else if (confirm !== password) found.confirm = content.mismatch;
    setErrors(found);
    if (found.password || found.confirm) return;

    setPending(true);
    setNotice(null);
    const result = await authService.updatePassword(password);
    if (result.ok && result.redirectTo) window.location.assign(result.redirectTo);
    else setNotice(result.ok ? null : result.message);
    setPending(false);
  };

  return (
    <div style={fieldScale} className="w-full text-[length:var(--auth-fs)]">
      <p className="auth-in flex items-center gap-[1.73em] text-[0.857em] font-bold uppercase leading-[1.2] tracking-[0.25em] text-purple-ink [--d:300ms]">
        <span aria-hidden className="auth-line h-[max(1.5px,0.17em)] w-[3.33em] shrink-0 bg-orange [--d:450ms]" />
        {content.eyebrow}
      </p>
      <h1 className="auth-in mt-[calc(var(--s)*1.9)] text-balance font-serif text-[3.03em] font-semibold leading-[1.1] tracking-[-0.005em] text-ink-deep [--d:400ms]">
        {content.title}
      </h1>
      <p className="auth-in mt-[calc(var(--s)*1)] text-[0.971em] leading-[1.55] text-ink [--d:480ms]">{content.description}</p>

      <form noValidate onSubmit={onSubmit} className="mt-[calc(var(--s)*2.2)]">
        <Field label={content.password.label} htmlFor="nova-senha" error={errors.password} className="auth-in [--d:520ms]">
          <PasswordInput
            id="nova-senha"
            name="password"
            autoComplete="new-password"
            placeholder={content.password.placeholder}
            value={password}
            invalid={Boolean(errors.password)}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <Field
          label={content.confirm.label}
          htmlFor="repita-senha"
          error={errors.confirm}
          className="auth-in mt-[calc(var(--s)*1.6)] [--d:600ms]"
        >
          <PasswordInput
            id="repita-senha"
            name="confirm"
            autoComplete="new-password"
            placeholder={content.confirm.placeholder}
            value={confirm}
            invalid={Boolean(errors.confirm)}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </Field>

        <button
          type="submit"
          disabled={pending}
          className="auth-in mt-[calc(var(--s)*2.6)] flex h-[2.8em] w-full cursor-pointer items-center justify-center rounded-full bg-orange text-[1.143em] font-bold text-ink-deep shadow-[0_0.55em_1.4em_rgb(249_115_22/0.22)] transition-[background-color,translate] duration-300 [--d:700ms] hover:-translate-y-0.5 hover:bg-orange-hover focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-purple disabled:cursor-progress disabled:opacity-80 disabled:hover:translate-y-0"
        >
          {pending && <Spinner className="mr-[0.6em] size-[1em]" label={content.submitting} />}
          {pending ? content.submitting : content.submit}
        </button>
      </form>

      <div aria-live="polite">
        {notice && (
          <Notice scale="em" tone="error" title="Não foi possível salvar a senha" className="mt-[calc(var(--s)*1.4)]">
            {notice}
          </Notice>
        )}
      </div>
    </div>
  );
}
