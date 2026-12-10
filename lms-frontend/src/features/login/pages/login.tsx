import { Input } from 'antd';
import { useFormik } from 'formik';
import { Link, useLocation, useNavigate } from 'react-router-dom';

import { withSuccessMessage } from '@/features/login/components/auth-success-notice';
import { useAntdMessage } from '@/hooks/use-antd-message';
import AuthLayout from '../components/auth-layout';
import { useLoginMutation } from '../hooks/use-login-mutation';
import { type LoginCredentials } from '../types/auth';
import { loginSchema } from '../validation/login-schema';

export default function LoginPage() {
  const location = useLocation();
  const navigate = useNavigate();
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
  const message = useAntdMessage();
  const mutation = useLoginMutation();
  const formik = useFormik<LoginCredentials>({
    initialValues: { email: '', password: '' },
    validationSchema: loginSchema,
    onSubmit: (credentials, { setSubmitting }) => {
      mutation.mutate(
        { ...credentials, email: credentials.email.trim().toLowerCase() },
        {
          onSuccess: () => {
          void navigate(location.pathname, {
            replace: true,
            state: withSuccessMessage(
              location.state,
              'Signed in successfully.'
            ),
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

      <form className="mt-5 space-y-4" noValidate onSubmit={formik.handleSubmit}>
        <div>
          <label className="auth-label" htmlFor="email">
            Email address
          </label>
          <input
            autoComplete="email"
            className="auth-input"
            id="email"
            name="email"
            onBlur={formik.handleBlur}
            onChange={formik.handleChange}
            placeholder="you@company.com"
            type="email"
            value={formik.values.email}
            aria-invalid={Boolean(formik.touched.email && formik.errors.email)}
            aria-describedby={
              formik.touched.email && formik.errors.email
                ? 'email-error'
                : undefined
            }
          />
          {formik.touched.email && formik.errors.email && (
            <p className="mt-1.5 text-sm text-red-600" id="email-error">
              {formik.errors.email}
            </p>
          )}
        </div>

        <div>
          <label className="auth-label" htmlFor="password">
            Password
          </label>
          <Input.Password
            autoComplete="current-password"
            className="auth-input auth-password"
            id="password"
            name="password"
            onBlur={formik.handleBlur}
            onChange={formik.handleChange}
            placeholder="Enter your password"
            status={
              formik.touched.password && formik.errors.password
                ? 'error'
                : undefined
            }
            value={formik.values.password}
            aria-invalid={Boolean(
              formik.touched.password && formik.errors.password
            )}
            aria-describedby={
              formik.touched.password && formik.errors.password
                ? 'password-error'
                : undefined
            }
          />
          {formik.touched.password && formik.errors.password && (
            <p className="mt-1.5 text-sm text-red-600" id="password-error">
              {formik.errors.password}
            </p>
          )}
          <div className="mt-4 text-right">
            <Link className="auth-link" to="/forgot-password">
              Forgot password?
            </Link>
          </div>
        </div>

        <button
          className="auth-submit"
          disabled={mutation.isPending || formik.isSubmitting}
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
