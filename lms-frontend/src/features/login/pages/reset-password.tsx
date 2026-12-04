import { yupResolver } from '@hookform/resolvers/yup';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { type SubmitHandler, useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';

import { useAuthStore } from '@/store/auth-store';

import {
  useResetPasswordMutation,
  useValidateResetPasswordQuery,
} from '../hooks/use-password-reset';
import { type ResetPasswordFormInput } from '../types/auth';
import { resetPasswordSchema } from '../validation/password-reset-schema';

function readResetToken(): string {
  return new URLSearchParams(window.location.search).get('token') ?? '';
}

export default function ResetPasswordPage() {
  const [token] = useState(readResetToken);
  const [showPasswords, setShowPasswords] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const validationQuery = useValidateResetPasswordQuery(token);
  const mutation = useResetPasswordMutation();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordFormInput>({
    resolver: yupResolver(resetPasswordSchema),
  });

  useEffect(() => {
    if (window.location.search) {
      window.history.replaceState(
        window.history.state,
        '',
        `${window.location.pathname}${window.location.hash}`
      );
    }
  }, []);

  const onSubmit: SubmitHandler<ResetPasswordFormInput> = (values) => {
    mutation.mutate(
      { token, password: values.password },
      {
        onSuccess: () => {
          useAuthStore.getState().clearSession();
          queryClient.clear();
          void navigate('/login', {
            replace: true,
            state: { passwordResetSuccess: true },
          });
        },
      }
    );
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-10">
      <section className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl shadow-black/20 sm:p-10">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-teal-700">
          Account recovery
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
          Set a new password
        </h1>

        {!token ? (
          <div className="mt-5 space-y-4">
            <p className="text-sm text-red-700" role="alert">
              This link is invalid or has expired.
            </p>
            <Link
              className="font-semibold text-teal-700 hover:text-teal-800"
              to="/forgot-password"
            >
              Request a new reset link
            </Link>
          </div>
        ) : validationQuery.isLoading ? (
          <p className="mt-5 text-sm text-slate-600" role="status">
            Checking reset link…
          </p>
        ) : validationQuery.isError || !validationQuery.data?.valid ? (
          <div className="mt-5 space-y-4">
            <p className="text-sm text-red-700" role="alert">
              This link is invalid or has expired.
            </p>
            <Link
              className="font-semibold text-teal-700 hover:text-teal-800"
              to="/forgot-password"
            >
              Request a new reset link
            </Link>
          </div>
        ) : (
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
                htmlFor="new-password"
              >
                New password
              </label>
              <div className="flex gap-2">
                <input
                  autoComplete="new-password"
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-600/10"
                  id="new-password"
                  type={showPasswords ? 'text' : 'password'}
                  {...register('password')}
                  aria-invalid={Boolean(errors.password)}
                />
                <button
                  className="shrink-0 rounded-lg border border-slate-300 px-3 text-sm text-slate-700"
                  onClick={() => setShowPasswords((value) => !value)}
                  type="button"
                >
                  {showPasswords ? 'Hide' : 'Show'}
                </button>
              </div>
              {errors.password && (
                <p className="mt-1.5 text-sm text-red-600" role="alert">
                  {errors.password.message}
                </p>
              )}
              <p className="mt-1.5 text-xs leading-5 text-slate-500">
                8–20 characters with uppercase, lowercase, a number, and one of
                !@#$%^&amp;*.
              </p>
            </div>

            <div>
              <label
                className="mb-2 block text-sm font-medium text-slate-700"
                htmlFor="confirm-password"
              >
                Confirm new password
              </label>
              <input
                autoComplete="new-password"
                className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-600/10"
                id="confirm-password"
                type={showPasswords ? 'text' : 'password'}
                {...register('confirmPassword')}
                aria-invalid={Boolean(errors.confirmPassword)}
              />
              {errors.confirmPassword && (
                <p className="mt-1.5 text-sm text-red-600" role="alert">
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>

            {mutation.isError && (
              <p className="text-sm text-red-700" role="alert">
                {mutation.error.message}
              </p>
            )}

            <button
              className="flex w-full items-center justify-center rounded-xl bg-teal-700 px-4 py-3 font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={mutation.isPending}
              type="submit"
            >
              {mutation.isPending ? 'Resetting…' : 'Reset password'}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
