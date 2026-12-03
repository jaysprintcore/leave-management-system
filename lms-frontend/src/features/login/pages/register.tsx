import { type SubmitHandler, useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { yupResolver } from '@hookform/resolvers/yup';

import { useRegisterMutation } from '../hooks/use-register-mutation';
import { type RegisterCredentials } from '../types/auth';
import { registerSchema } from '../validation/register-schema';

export default function RegisterPage() {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterCredentials>({ resolver: yupResolver(registerSchema) });
  const mutation = useRegisterMutation();

  const onSubmit: SubmitHandler<RegisterCredentials> = (credentials) => {
    mutation.mutate(credentials);
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-10">
      <section className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl shadow-black/20 sm:p-10">
        <Link
          className="text-sm font-semibold text-teal-700 hover:text-teal-800"
          to="/login"
        >
          ← Back to sign in
        </Link>
        <p className="mt-8 text-sm font-semibold uppercase tracking-[0.16em] text-teal-700">
          Get started
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
          Create your employee account
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Public registration creates a standard employee account.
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
              htmlFor="firstName"
            >
              Full name
            </label>
            <input
              autoComplete="name"
              className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-600/10"
              id="firstName"
              {...register('firstName')}
              aria-invalid={Boolean(errors.firstName)}
            />
            {errors.firstName && (
              <p className="mt-1.5 text-sm text-red-600" role="alert">
                {errors.firstName.message}
              </p>
            )}
          </div>

          <div>
            <label
              className="mb-2 block text-sm font-medium text-slate-700"
              htmlFor="email"
            >
              Work email
            </label>
            <input
              autoComplete="email"
              className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-600/10"
              id="email"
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

          <div>
            <label
              className="mb-2 block text-sm font-medium text-slate-700"
              htmlFor="password"
            >
              Password
            </label>
            <input
              autoComplete="new-password"
              className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-600/10"
              id="password"
              type="password"
              {...register('password')}
              aria-invalid={Boolean(errors.password)}
            />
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
              htmlFor="password2"
            >
              Confirm password
            </label>
            <input
              autoComplete="new-password"
              className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-600/10"
              id="password2"
              type="password"
              {...register('password2')}
              aria-invalid={Boolean(errors.password2)}
            />
            {errors.password2 && (
              <p className="mt-1.5 text-sm text-red-600" role="alert">
                {errors.password2.message}
              </p>
            )}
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
            {mutation.isPending ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Already have an account?{' '}
          <Link className="font-semibold text-teal-700" to="/login">
            Sign in
          </Link>
        </p>
      </section>
    </main>
  );
}
