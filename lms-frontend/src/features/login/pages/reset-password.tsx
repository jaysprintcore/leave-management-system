import { useQueryClient } from '@tanstack/react-query';
import { useFormik } from 'formik';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { useAntdMessage } from '@/hooks/use-antd-message';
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
  const message = useAntdMessage();
  const validationQuery = useValidateResetPasswordQuery(token);
  const mutation = useResetPasswordMutation();
  const formik = useFormik<ResetPasswordFormInput>({
    initialValues: { password: '', confirmPassword: '' },
    validationSchema: resetPasswordSchema,
    onSubmit: (values, { setSubmitting }) => {
      mutation.mutate(
        { token, password: values.password },
        {
          onSuccess: () => {
            void message.success('Password reset successfully. Please sign in.');
            useAuthStore.getState().clearSession();
            queryClient.clear();
            void navigate('/login', {
              replace: true,
              state: { passwordResetSuccess: true },
            });
          },
          onError: (error) => {
            void message.error(error.message);
          },
          onSettled: () => setSubmitting(false),
        }
      );
    },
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
        <form className="mt-5 space-y-4" noValidate onSubmit={formik.handleSubmit}>
          <div>
            <label className="auth-label" htmlFor="new-password">
              New password
            </label>
            <div className="flex gap-2">
              <input
                autoComplete="new-password"
                className="auth-input"
                id="new-password"
                name="password"
                onBlur={formik.handleBlur}
                onChange={formik.handleChange}
                type={showPasswords ? 'text' : 'password'}
                value={formik.values.password}
                aria-invalid={Boolean(
                  formik.touched.password && formik.errors.password
                )}
              />
              <button
                className="shrink-0 rounded-lg border border-slate-300 px-3 text-sm text-slate-700"
                onClick={() => setShowPasswords((value) => !value)}
                type="button"
              >
                {showPasswords ? 'Hide' : 'Show'}
              </button>
            </div>
            {formik.touched.password && formik.errors.password && (
              <p className="mt-1.5 text-sm text-red-600" role="alert">
                {formik.errors.password}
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
              name="confirmPassword"
              onBlur={formik.handleBlur}
              onChange={formik.handleChange}
              type={showPasswords ? 'text' : 'password'}
              value={formik.values.confirmPassword}
              aria-invalid={Boolean(
                formik.touched.confirmPassword && formik.errors.confirmPassword
              )}
            />
            {formik.touched.confirmPassword && formik.errors.confirmPassword && (
              <p className="mt-1.5 text-sm text-red-600" role="alert">
                {formik.errors.confirmPassword}
              </p>
            )}
          </div>

          <button
            className="auth-submit"
            disabled={mutation.isPending || formik.isSubmitting}
            type="submit"
          >
            {mutation.isPending ? 'Resetting…' : 'Reset password'}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
