"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { loginAction, type LoginState } from "@/server/auth-actions";

const inputClass =
  "border-input text-ink placeholder:text-subtle focus-visible:border-ring focus-visible:ring-ring/40 h-[44px] w-full rounded-lg border bg-white px-3 text-[14px] outline-none focus-visible:ring-[3px]";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, {
    error: null,
    email: "",
  });
  const [show, setShow] = useState(false);

  return (
    <form action={action} className="mt-6 space-y-4" noValidate>
      <input type="hidden" name="next" value={next} />

      {state.error && (
        <p role="alert" className="bg-risk-high-soft text-risk-high rounded-lg px-3 py-2.5 text-[13px] font-medium">
          {state.error}
        </p>
      )}

      <div className="space-y-1.5">
        <label htmlFor="email" className="text-ink-soft text-[12.5px] font-semibold">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          autoFocus
          defaultValue={state.email}
          className={inputClass}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="password" className="text-ink-soft text-[12.5px] font-semibold">
          Password
        </label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            required
            className={`${inputClass} pr-11`}
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? "Hide password" : "Show password"}
            className="text-subtle hover:text-ink absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-md"
          >
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </div>

      <Button
        type="submit"
        disabled={pending}
        className="bg-teal hover:bg-teal-hover h-11 w-full rounded-lg text-[14.5px] font-semibold"
      >
        {pending && <Loader2 className="animate-spin" />}
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
