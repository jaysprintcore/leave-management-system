export interface RegisterInputTypes {
  email: string;
  firstName: string;
  password: string;
}

export interface LoginInputTypes {
  email: string;
  password: string;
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
