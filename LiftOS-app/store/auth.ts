import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { apiRequest, configureApiAuthBridge } from '@/lib/api';
import { configureRevenueCat, logoutRevenueCat } from '@/lib/revenuecat';
export interface User {
  id: string;
  name: string;
  email: string;
  hasCompletedOnboarding: boolean;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: string;
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  hasHydrated: boolean;
  setSession: (payload: AuthResponse) => void;
  setTokens: (payload: { accessToken: string; refreshToken: string }) => void;
  signOut: () => Promise<void>;
  clearSession: () => void;
  completeOnboarding: () => void;
  setHasHydrated: (value: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      hasHydrated: false,

      setSession: (payload) => {
        set({
          user: payload.user,
          accessToken: payload.accessToken,
          refreshToken: payload.refreshToken,
          isAuthenticated: true,
        });
        void configureRevenueCat(payload.user.id);
      },

      setTokens: ({ accessToken, refreshToken }) =>
        set((state) => ({
          ...state,
          accessToken,
          refreshToken,
          isAuthenticated: !!state.user,
        })),

      clearSession: () => {
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          isAuthenticated: false,
        });
        void logoutRevenueCat();
      },

      signOut: async () => {
        const { refreshToken, clearSession } = get();
        try {
          if (refreshToken) {
            await apiRequest(
              '/auth/logout',
              {
                method: 'POST',
                body: JSON.stringify({ refreshToken }),
              },
              { retryOnUnauthorized: false }
            );
          }
        } catch {
          // Logout should still clear local session if server call fails.
        } finally {
          clearSession();
        }
      },

      completeOnboarding: () =>
        set((state) =>
          state.user
            ? { user: { ...state.user, hasCompletedOnboarding: true } }
            : {}
        ),

      setHasHydrated: (value) => set({ hasHydrated: value }),
    }),
    {
      name: '@liftos/auth',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        isAuthenticated: state.isAuthenticated,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);

configureApiAuthBridge({
  getAccessToken: () => useAuthStore.getState().accessToken,
  getRefreshToken: () => useAuthStore.getState().refreshToken,
  onTokensRefreshed: ({ accessToken, refreshToken }) =>
    useAuthStore.getState().setTokens({ accessToken, refreshToken }),
  onAuthInvalid: () => {
    useAuthStore.getState().clearSession();
    void logoutRevenueCat();
  },
});
