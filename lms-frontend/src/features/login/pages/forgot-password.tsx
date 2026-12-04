import { yupResolver } from '@hookform/resolvers/yup';
import { useEffect, useState } from 'react';
import { type SubmitHandler, useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';

import { useForgotPasswordMutation } from '../hooks/use-password-reset';
import { type ForgotPasswordInput } from '../types/auth';
import { forgotPasswordSchema } from '../validation/password-reset-schema';

export default function ForgotPasswordPage() {
  const mutation = useForgotPasswordMutation();
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordInput>({
    resolver: yupResolver(forgotPasswordSchema),
  });

  useEffect(() => {
    if (cooldownSeconds === 0) {
      return;
    }

    const timer = window.setTimeout(
      () => setCooldownSeconds((seconds) => seconds - 1),
      1000
    );
    return () => window.clearTimeout(timer);
  }, [cooldownSeconds]);

  const onSubmit: SubmitHandler<ForgotPasswordInput> = (input) => {
    mutation.mutate(input, {
      onSuccess: () => setCooldownSeconds(30),
    });
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-10">
      <section className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl shadow-black/20 sm:p-10">
        <Link
          className="text-sm font-semibold text-teal-700 hover:text-teal-800"
          to="/login"
        >
          ← Back to login
        </Link>
        <p className="mt-8 text-sm font-semibold uppercase tracking-[0.16em] text-teal-700">
          Account recovery
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
          Forgot your password?
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Enter your email address and we’ll send a reset link if an account
          matches.
        </p>

        <form
          className="mt-7 space-y-5"
          noValidate
          onSubmit={(event) => {
            void handleSubmit(onSubmit)(event);
          }}
        >
          <div>
            <label
              className="mb-2 block text-sm font-medium text-slate-700"
              htmlFor="forgot-email"
            >
              Email address
            </label>
            <input
              autoComplete="email"
              className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-600/10"
              id="forgot-email"
              type="email"
              {...register('email')}
              aria-invalid={Boolean(errors.email)}
            />
            {errors.email && (
              <p className="mt-1.5 text-sm text-red-600" role="alert">
                {errors.email.message}
              </p>
            )}
          </div>

          {mutation.isError && (
            <p className="text-sm text-red-700" role="alert">
              {mutation.error.message}
            </p>
          )}
          {mutation.isSuccess && (
            <p className="text-sm text-emerald-700" role="status">
              If this email is registered, a password reset link has been sent.
            </p>
          )}

          <button
            className="flex w-full items-center justify-center rounded-xl bg-teal-700 px-4 py-3 font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={mutation.isPending || cooldownSeconds > 0}
            type="submit"
          >
            {mutation.isPending
              ? 'Sending…'
              : cooldownSeconds > 0
                ? `Try again in ${cooldownSeconds}s`
                : 'Send email'}
          </button>
        </form>
      </section>
    </main>
  );
}
