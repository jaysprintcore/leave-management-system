export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterCredentials extends LoginCredentials {
  firstName: string;
  password2: string;
}

export interface ForgotPasswordInput {
  email: string;
}

export interface ResetPasswordInput {
  token: string;
  password: string;
}

export interface ResetPasswordFormInput {
  password: string;
  confirmPassword: string;
}

export interface ResetPasswordValidation {
  valid: boolean;
}

export interface AuthTokenResponse {
  token: string;
}

export type UserRole = 'USER' | 'ADMIN';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
}
