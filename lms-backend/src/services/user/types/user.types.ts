export interface RegisterInputTypes {
  email: string;
  firstName: string;
  password: string;
}

export interface LoginInputTypes {
  email: string;
  password: string;
}

export interface RefreshTokenInputTypes {
  refreshToken: string;
}

export interface CreateEmployeeInputTypes {
  fullName: string;
  email: string;
  password: string;
}

export interface UpdateLeaveSettingsInputTypes {
  defaultAnnualQuota: number;
}

export interface UpdateEmployeeStatusInputTypes {
  isActive: boolean;
}

export type ExperienceCategoryTypes =
  'ZERO_TO_THREE' | 'THREE_TO_FIVE' | 'FIVE_TO_TEN' | 'TEN_PLUS';

export interface UpdateProfileInputTypes {
  fullName?: string;
  position?: string | null;
  experienceCategory?: ExperienceCategoryTypes | null;
}

export interface ChangePasswordInputTypes {
  currentPassword: string;
  newPassword: string;
}
