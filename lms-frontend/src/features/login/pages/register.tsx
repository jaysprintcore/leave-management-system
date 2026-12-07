import { type SubmitHandler, useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { yupResolver } from '@hookform/resolvers/yup';

import AuthLayout from '../components/auth-layout';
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
    <AuthLayout>
      <h1 className="auth-title">Create account</h1>
      <p className="mt-2 text-center text-sm leading-6 text-slate-600">
        Public registration creates a standard employee account.
      </p>
      <div className="mt-3 text-center">
        <Link className="auth-link text-sm" to="/login">
          Back to sign in
        </Link>
      </div>

      <form
        className="mt-5 space-y-4"
        noValidate
        onSubmit={(event) => {
          void handleSubmit(onSubmit)(event);
        }}
      >
        <div>
          <label className="auth-label" htmlFor="firstName">
            Full name
          </label>
          <input
            autoComplete="name"
            className="auth-input"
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
          <label className="auth-label" htmlFor="email">
            Work email
          </label>
          <input
            autoComplete="email"
            className="auth-input"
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
          <label className="auth-label" htmlFor="password">
            Password
          </label>
          <input
            autoComplete="new-password"
            className="auth-input"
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
          <label className="auth-label" htmlFor="password2">
            Confirm password
          </label>
          <input
            autoComplete="new-password"
            className="auth-input"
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
          className="auth-submit"
          disabled={mutation.isPending}
          type="submit"
        >
          {mutation.isPending ? 'Creating account…' : 'Create account'}
        </button>
      </form>

      <p className="mt-5 text-center text-sm text-slate-600">
        Already have an account?{' '}
        <Link className="auth-link" to="/login">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
