import { Input } from 'antd';
import { useFormik } from 'formik';
import { Link, useLocation, useNavigate } from 'react-router-dom';

import { withSuccessMessage } from '@/features/login/components/auth-success-notice';
import { useAntdMessage } from '@/hooks/use-antd-message';
import AuthLayout from '../components/auth-layout';
import { useRegisterMutation } from '../hooks/use-register-mutation';
import { type RegisterCredentials } from '../types/auth';
import { registerSchema } from '../validation/register-schema';

export default function RegisterPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const message = useAntdMessage();
  const mutation = useRegisterMutation();
  const formik = useFormik<RegisterCredentials>({
    initialValues: { firstName: '', email: '', password: '', password2: '' },
    validationSchema: registerSchema,
    onSubmit: (credentials, { setSubmitting }) => {
      mutation.mutate(
        {
          ...credentials,
          firstName: credentials.firstName.trim(),
          email: credentials.email.trim().toLowerCase(),
        },
        {
          onSuccess: () => {
            void navigate(location.pathname, {
              replace: true,
              state: withSuccessMessage(
                location.state,
                'Account created successfully.'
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
      <h1 className="auth-title">Create account</h1>
      <p className="mt-2 text-center text-sm leading-6 text-slate-600">
        Public registration creates a standard employee account.
      </p>
      <div className="mt-3 text-center">
        <Link className="auth-link text-sm" to="/login">
          Back to sign in
        </Link>
      </div>

      <form className="mt-5 space-y-4" noValidate onSubmit={formik.handleSubmit}>
        <div>
          <label className="auth-label" htmlFor="firstName">
            Full name
          </label>
          <input
            autoComplete="name"
            className="auth-input"
            id="firstName"
            name="firstName"
            onBlur={formik.handleBlur}
            onChange={formik.handleChange}
            value={formik.values.firstName}
            aria-invalid={Boolean(
              formik.touched.firstName && formik.errors.firstName
            )}
          />
          {formik.touched.firstName && formik.errors.firstName && (
            <p className="mt-1.5 text-sm text-red-600" role="alert">
              {formik.errors.firstName}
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
            name="email"
            onBlur={formik.handleBlur}
            onChange={formik.handleChange}
            value={formik.values.email}
            aria-invalid={Boolean(formik.touched.email && formik.errors.email)}
          />
          {formik.touched.email && formik.errors.email && (
            <p className="mt-1.5 text-sm text-red-600" role="alert">
              {formik.errors.email}
            </p>
          )}
        </div>

        <div>
          <label className="auth-label" htmlFor="password">
            Password
          </label>
          <Input.Password
            autoComplete="new-password"
            className="auth-input auth-password"
            id="password"
            name="password"
            onBlur={formik.handleBlur}
            onChange={formik.handleChange}
            status={
              formik.touched.password && formik.errors.password
                ? 'error'
                : undefined
            }
            value={formik.values.password}
            aria-invalid={Boolean(
              formik.touched.password && formik.errors.password
            )}
          />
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
          <label className="auth-label" htmlFor="password2">
            Confirm password
          </label>
          <Input.Password
            autoComplete="new-password"
            className="auth-input auth-password"
            id="password2"
            name="password2"
            onBlur={formik.handleBlur}
            onChange={formik.handleChange}
            status={
              formik.touched.password2 && formik.errors.password2
                ? 'error'
                : undefined
            }
            value={formik.values.password2}
            aria-invalid={Boolean(
              formik.touched.password2 && formik.errors.password2
            )}
          />
          {formik.touched.password2 && formik.errors.password2 && (
            <p className="mt-1.5 text-sm text-red-600" role="alert">
              {formik.errors.password2}
            </p>
          )}
        </div>

        <button
          className="auth-submit"
          disabled={mutation.isPending || formik.isSubmitting}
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
