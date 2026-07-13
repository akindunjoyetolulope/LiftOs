import {
  createContext,
  useContext,
  useEffect,
  type ReactNode,
} from 'react';
import { useColorScheme } from 'react-native';
import { darkColors, lightColors, type ColorScheme } from '@/constants/colors';
import { useThemeStore } from '@/store/theme';

interface ThemeContextValue {
  colors: ColorScheme;
  isDark: boolean;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  colors: darkColors,
  isDark: true,
  toggleTheme: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const { preference, toggleTheme, _hydrated, _hydrate } = useThemeStore();

  useEffect(() => {
    _hydrate();
  }, []);

  const isDark =
    preference === 'system'
      ? systemScheme === 'dark'
      : preference === 'dark';

  const colors = isDark ? darkColors : lightColors;

  return (
    <ThemeContext.Provider
      value={{
        colors,
        isDark,
        toggleTheme: () => toggleTheme(isDark),
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
