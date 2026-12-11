import { useFormik } from 'formik';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { useAntdMessage } from '@/hooks/use-antd-message';
import AuthLayout from '../components/auth-layout';
import { useForgotPasswordMutation } from '../hooks/use-password-reset';
import { type ForgotPasswordInput } from '../types/auth';
import { forgotPasswordSchema } from '../validation/password-reset-schema';

export default function ForgotPasswordPage() {
  const mutation = useForgotPasswordMutation();
  const message = useAntdMessage();
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const formik = useFormik<ForgotPasswordInput>({
    initialValues: { email: '' },
    validationSchema: forgotPasswordSchema,
    onSubmit: (input, { setSubmitting }) => {
      mutation.mutate(
        { email: input.email.trim().toLowerCase() },
        {
          onSuccess: () => {
            setCooldownSeconds(30);
            void message.success(
              'If this email is registered, a password reset link has been sent.'
            );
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
    if (cooldownSeconds === 0) {
      return;
    }

    const timer = window.setTimeout(
      () => setCooldownSeconds((seconds) => seconds - 1),
      1000
    );
    return () => window.clearTimeout(timer);
  }, [cooldownSeconds]);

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

      <form className="mt-5 space-y-4" noValidate onSubmit={formik.handleSubmit}>
        <div>
          <label className="auth-label" htmlFor="forgot-email">
            Email address
          </label>
          <input
            autoComplete="email"
            className="auth-input"
            id="forgot-email"
            name="email"
            onBlur={formik.handleBlur}
            onChange={formik.handleChange}
            type="email"
            value={formik.values.email}
            aria-invalid={Boolean(formik.touched.email && formik.errors.email)}
          />
          {formik.touched.email && formik.errors.email && (
            <p className="mt-1.5 text-sm text-red-600" role="alert">
              {formik.errors.email}
            </p>
          )}
        </div>

        <button
          className="auth-submit"
          disabled={
            mutation.isPending || cooldownSeconds > 0 || formik.isSubmitting
          }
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
