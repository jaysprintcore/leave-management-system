import { yupResolver } from '@hookform/resolvers/yup';
import { useEffect, useState } from 'react';
import { type SubmitHandler, useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';

import AuthLayout from '../components/auth-layout';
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
    <AuthLayout>
      <h1 className="auth-title">Forgot password</h1>
      <p className="mt-2 text-center text-sm leading-6 text-slate-600">
        Enter your email address and we’ll send a reset link if an account
        matches.
      </p>
      <div className="mt-3 text-center">
        <Link className="auth-link text-sm" to="/login">
          Back to login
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
          <label className="auth-label" htmlFor="forgot-email">
            Email address
          </label>
          <input
            autoComplete="email"
            className="auth-input"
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
          className="auth-submit"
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
    </AuthLayout>
  );
}
