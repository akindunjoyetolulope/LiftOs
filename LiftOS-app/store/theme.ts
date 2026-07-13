import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

const THEME_KEY = '@liftos/theme';

type ThemePreference = 'dark' | 'light' | 'system';

interface ThemeState {
  preference: ThemePreference;
  setPreference: (pref: ThemePreference) => void;
  toggleTheme: (currentIsDark: boolean) => void;
  _hydrated: boolean;
  _hydrate: () => Promise<void>;
}

export const useThemeStore = create<ThemeState>((set) => ({
  preference: 'system',
  _hydrated: false,

  setPreference: async (pref) => {
    set({ preference: pref });
    await AsyncStorage.setItem(THEME_KEY, pref);
  },

  toggleTheme: async (currentIsDark) => {
    const next: ThemePreference = currentIsDark ? 'light' : 'dark';
    set({ preference: next });
    await AsyncStorage.setItem(THEME_KEY, next);
  },

  _hydrate: async () => {
    try {
      const stored = await AsyncStorage.getItem(THEME_KEY);
      if (stored === 'dark' || stored === 'light' || stored === 'system') {
        set({ preference: stored, _hydrated: true });
      } else {
        set({ _hydrated: true });
      }
    } catch {
      set({ _hydrated: true });
    }
  },
}));
