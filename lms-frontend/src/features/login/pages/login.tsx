import { type SubmitHandler, useForm } from 'react-hook-form';
import { Link, useLocation } from 'react-router-dom';
import { yupResolver } from '@hookform/resolvers/yup';

import AuthLayout from '../components/auth-layout';
import { useLoginMutation } from '../hooks/use-login-mutation';
import { type LoginCredentials } from '../types/auth';
import { loginSchema } from '../validation/login-schema';

export default function LoginPage() {
  const location = useLocation();
  const passwordResetSuccess = (
    location.state as {
      passwordResetSuccess?: boolean;
      passwordChangedSuccess?: boolean;
    } | null
  )?.passwordResetSuccess;
  const passwordChangedSuccess = (
    location.state as {
      passwordResetSuccess?: boolean;
      passwordChangedSuccess?: boolean;
    } | null
  )?.passwordChangedSuccess;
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
    <AuthLayout>
      <h2 className="auth-title">Login</h2>
      {(passwordResetSuccess || passwordChangedSuccess) && (
        <p
          className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          role="status"
        >
          Password updated. Please sign in.
        </p>
      )}

      <form
        className="mt-5 space-y-4"
        noValidate
        onSubmit={(event) => {
          void handleSubmit(onSubmit)(event);
        }}
      >
        <div>
          <label className="auth-label" htmlFor="email">
            Email address
          </label>
          <input
            autoComplete="email"
            className="auth-input"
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
          <label className="auth-label" htmlFor="password">
            Password
          </label>
          <input
            autoComplete="current-password"
            className="auth-input"
            id="password"
            placeholder="Enter your password"
            type="password"
            {...register('password')}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? 'password-error' : undefined}
          />
          {errors.password && (
            <p className="mt-1.5 text-sm text-red-600" id="password-error">
              {errors.password.message}
            </p>
          )}
          <div className="mt-4 text-right">
            <Link className="auth-link" to="/forgot-password">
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
          className="auth-submit"
          disabled={mutation.isPending}
          type="submit"
        >
          {mutation.isPending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <p className="mt-5 text-center text-sm text-slate-600">
        New to the system?{' '}
        <Link className="auth-link" to="/register">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}
