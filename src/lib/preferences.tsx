import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { useColorScheme } from 'react-native';

export type ThemeMode = 'system' | 'light' | 'dark';

const THEME_KEY = 'toolbox_theme_mode';
const HIDE_BALANCES_KEY = 'toolbox_hide_balances';

type PreferencesContextValue = {
  themeMode: ThemeMode;
  resolvedScheme: 'light' | 'dark';
  setThemeMode: (mode: ThemeMode) => void;
  hideBalances: boolean;
  setHideBalances: (hidden: boolean) => void;
  toggleHideBalances: () => void;
};

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [themeMode, setThemeModeState] = useState<ThemeMode>('system');
  const [hideBalances, setHideBalancesState] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      AsyncStorage.getItem(THEME_KEY),
      AsyncStorage.getItem(HIDE_BALANCES_KEY),
    ])
      .then(([savedTheme, savedHide]) => {
        if (!active) return;
        if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system') {
          setThemeModeState(savedTheme);
        }
        if (savedHide === 'true') {
          setHideBalancesState(true);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    AsyncStorage.setItem(THEME_KEY, mode).catch(() => {});
  }, []);

  const setHideBalances = useCallback((hidden: boolean) => {
    setHideBalancesState(hidden);
    AsyncStorage.setItem(HIDE_BALANCES_KEY, hidden ? 'true' : 'false').catch(() => {});
  }, []);

  const toggleHideBalances = useCallback(() => {
    setHideBalancesState((prev) => {
      const next = !prev;
      AsyncStorage.setItem(HIDE_BALANCES_KEY, next ? 'true' : 'false').catch(() => {});
      return next;
    });
  }, []);

  const resolvedScheme: 'light' | 'dark' =
    themeMode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : themeMode;

  return (
    <PreferencesContext.Provider
      value={{
        themeMode,
        resolvedScheme,
        setThemeMode,
        hideBalances,
        setHideBalances,
        toggleHideBalances,
      }}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('usePreferences must be used inside PreferencesProvider');
  }
  return ctx;
}
