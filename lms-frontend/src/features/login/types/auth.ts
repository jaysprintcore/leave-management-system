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
  refreshToken: string;
  refreshTokenExpiresAt: string;
}

export type UserRole = 'USER' | 'ADMIN';

export type ExperienceCategory =
  | 'ZERO_TO_THREE'
  | 'THREE_TO_FIVE'
  | 'FIVE_TO_TEN'
  | 'TEN_PLUS';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  position: string | null;
  experienceCategory: ExperienceCategory | null;
  profilePictureUrl: string | null;
  createdAt: string;
}
