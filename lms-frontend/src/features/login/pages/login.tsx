import { type SubmitHandler, useForm } from 'react-hook-form';
import { Link, useLocation } from 'react-router-dom';
import { yupResolver } from '@hookform/resolvers/yup';

import { useLoginMutation } from '../hooks/use-login-mutation';
import { type LoginCredentials } from '../types/auth';
import { loginSchema } from '../validation/login-schema';

export default function LoginPage() {
  const location = useLocation();
  const passwordResetSuccess = (
    location.state as { passwordResetSuccess?: boolean } | null
  )?.passwordResetSuccess;
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginCredentials>({ resolver: yupResolver(loginSchema) });
  const mutation = useLoginMutation();

  const onSubmit: SubmitHandler<LoginCredentials> = (credentials) => {
    mutation.mutate(credentials);
  };

  return (
    <main className="grid min-h-screen bg-slate-950 text-slate-900 lg:grid-cols-[1fr_0.9fr]">
      <section className="hidden flex-col justify-between p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-xl bg-teal-400 text-lg font-bold text-slate-950">
            L
          </span>
          <span className="text-sm font-semibold tracking-[0.18em] text-slate-200">
            LEAVE MANAGEMENT
          </span>
        </div>
        <div className="max-w-xl pb-16">
          <p className="mb-5 text-sm font-semibold uppercase tracking-[0.2em] text-teal-300">
            Your time, organized
          </p>
          <h1 className="text-5xl font-semibold leading-tight">
            Leave management made clear and simple.
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-8 text-slate-300">
            Submit leave, check your balance, and follow request decisions from
            one place.
          </p>
        </div>
        <p className="text-sm text-slate-400">Leave Management System</p>
      </section>

      <section className="flex min-h-screen items-center justify-center bg-slate-50 px-5 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-9 lg:hidden">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-teal-500 font-bold text-white">
                L
              </span>
              <span className="font-semibold tracking-wide">
                LEAVE MANAGEMENT
              </span>
            </div>
          </div>

          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-teal-700">
            Welcome back
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
            Sign in to your account
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Use your work email and password to continue.
          </p>
          {passwordResetSuccess && (
            <p
              className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
              role="status"
            >
              Password changed. Please sign in.
            </p>
          )}

          <form
            className="mt-8 space-y-5"
            noValidate
            onSubmit={(event) => {
              void handleSubmit(onSubmit)(event);
            }}
          >
            <div>
              <label
                className="mb-2 block text-sm font-medium text-slate-700"
                htmlFor="email"
              >
                Email address
              </label>
              <input
                autoComplete="email"
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-4 focus:ring-teal-600/10"
                id="email"
                placeholder="you@company.com"
                type="email"
                {...register('email')}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'email-error' : undefined}
              />
              {errors.email && (
                <p className="mt-1.5 text-sm text-red-600" id="email-error">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label
                className="mb-2 block text-sm font-medium text-slate-700"
                htmlFor="password"
              >
                Password
              </label>
              <input
                autoComplete="current-password"
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-4 focus:ring-teal-600/10"
                id="password"
                placeholder="Enter your password"
                type="password"
                {...register('password')}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={
                  errors.password ? 'password-error' : undefined
                }
              />
              {errors.password && (
                <p className="mt-1.5 text-sm text-red-600" id="password-error">
                  {errors.password.message}
                </p>
              )}
              <div className="mt-2 text-right">
                <Link
                  className="text-sm font-semibold text-teal-700 hover:text-teal-800"
                  to="/forgot-password"
                >
                  Forgot password?
                </Link>
              </div>
            </div>

            {mutation.isError && (
              <p
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                role="alert"
              >
                {mutation.error.message}
              </p>
            )}

            <button
              className="flex w-full items-center justify-center rounded-xl bg-teal-700 px-4 py-3 font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={mutation.isPending}
              type="submit"
            >
              {mutation.isPending ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <p className="mt-7 text-center text-sm text-slate-600">
            New to the system?{' '}
            <Link
              className="font-semibold text-teal-700 hover:text-teal-800"
              to="/register"
            >
              Create an account
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
