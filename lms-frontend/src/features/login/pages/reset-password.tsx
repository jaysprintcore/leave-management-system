import { yupResolver } from '@hookform/resolvers/yup';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { type SubmitHandler, useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';

import { useAuthStore } from '@/store/auth-store';

import AuthLayout from '../components/auth-layout';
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
    <AuthLayout>
      <h1 className="auth-title">Reset password</h1>
      <p className="mt-2 text-center text-sm leading-6 text-slate-600">
        Choose a new password for your account.
      </p>

      {!token ? (
        <div className="mt-5 space-y-4">
          <p className="text-sm text-red-700" role="alert">
            This link is invalid or has expired.
          </p>
          <Link className="auth-link" to="/forgot-password">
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
          <Link className="auth-link" to="/forgot-password">
            Request a new reset link
          </Link>
        </div>
      ) : (
        <form
          className="mt-5 space-y-4"
          noValidate
          onSubmit={(event) => {
            void handleSubmit(onSubmit)(event);
          }}
        >
          <div>
            <label className="auth-label" htmlFor="new-password">
              New password
            </label>
            <div className="flex gap-2">
              <input
                autoComplete="new-password"
                className="auth-input"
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
            <label className="auth-label" htmlFor="confirm-password">
              Confirm new password
            </label>
            <input
              autoComplete="new-password"
              className="auth-input"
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
            className="auth-submit"
            disabled={mutation.isPending}
            type="submit"
          >
            {mutation.isPending ? 'Resetting…' : 'Reset password'}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
