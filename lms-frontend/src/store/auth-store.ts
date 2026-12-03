import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { type AuthUser } from '@/features/login/types/auth';

interface AuthState {
  accessToken: string | null;
  user: AuthUser | null;
  setAccessToken: (accessToken: string) => void;
  setUser: (user: AuthUser | null) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      user: null,
      setAccessToken: (accessToken) => set({ accessToken, user: null }),
      setUser: (user) => set({ user }),
      clearSession: () => set({ accessToken: null, user: null }),
    }),
    {
      name: 'lms-auth-session',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({ accessToken: state.accessToken }),
    }
  )
);

export default useAuthStore;
