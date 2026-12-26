import { create } from 'zustand';

export type ThemePreference = 'system' | 'dark' | 'light';
export type ResolvedTheme = Exclude<ThemePreference, 'system'>;

interface ThemeState {
  theme: ResolvedTheme;
  preference: ThemePreference;
  toggleTheme: () => void;
  setTheme: (preference: ThemePreference) => void;
}

const THEME_STORAGE_KEY = 'codepulse_theme';
const SYSTEM_THEME_QUERY = '(prefers-color-scheme: dark)';

function getSystemTheme(): ResolvedTheme {
  return typeof window !== 'undefined' && window.matchMedia(SYSTEM_THEME_QUERY).matches
    ? 'dark'
    : 'light';
}

function resolveTheme(preference: ThemePreference): ResolvedTheme {
  return preference === 'system' ? getSystemTheme() : preference;
}

function applyTheme(theme: ResolvedTheme): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', theme === 'dark');
}

function getInitialPreference(): ThemePreference {
  if (typeof window === 'undefined') return 'dark';
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
  return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'dark';
}

const initialPreference = getInitialPreference();
const initialTheme = resolveTheme(initialPreference);
applyTheme(initialTheme);

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: initialTheme,
  preference: initialPreference,
  toggleTheme: () => get().setTheme(get().theme === 'dark' ? 'light' : 'dark'),
  setTheme: (preference) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(THEME_STORAGE_KEY, preference);
    }
    const theme = resolveTheme(preference);
    applyTheme(theme);
    set({ preference, theme });
  },
}));

if (typeof window !== 'undefined') {
  window.matchMedia(SYSTEM_THEME_QUERY).addEventListener('change', (event) => {
    if (useThemeStore.getState().preference !== 'system') return;
    const theme: ResolvedTheme = event.matches ? 'dark' : 'light';
    applyTheme(theme);
    useThemeStore.setState({ theme });
  });
}
