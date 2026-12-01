import { createContext, useContext, useEffect } from 'react';
import { useLocalStorage } from './useLocalStorage';

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useLocalStorage('fueltracker-theme', 'system');

  // Update theme-color meta tag for PWA and iOS status bar
  const updateThemeColorMeta = (isDark) => {
    let uiStyle = 'classic';
    try {
      uiStyle = JSON.parse(localStorage.getItem('fueltracker-ui-style-v1') || '"classic"');
    } catch {
      uiStyle = 'classic';
    }
    const bgColor =
      uiStyle === 'liquid'
        ? isDark
          ? '#05090f'
          : '#f4f7f9'
        : isDark
          ? '#000000'
          : '#f8fafc';
    const metaThemeColor = document.getElementById('theme-color-meta');
    if (metaThemeColor) {
      metaThemeColor.setAttribute('content', bgColor);
    }
    // iOS also samples the page background for the status bar strip
    document.documentElement.style.backgroundColor = bgColor;
  };

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');

    const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    root.classList.add(isDark ? 'dark' : 'light');
    root.dataset.theme = isDark ? 'dark' : 'light';
    
    // Update theme-color for iOS status bar and PWA
    updateThemeColorMeta(isDark);
  }, [theme]);

  useEffect(() => {
    if (theme !== 'system') return;
    
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e) => {
      const root = window.document.documentElement;
      root.classList.remove('light', 'dark');
      root.classList.add(e.matches ? 'dark' : 'light');
      root.dataset.theme = e.matches ? 'dark' : 'light';
      // Update theme-color when system theme changes
      updateThemeColorMeta(e.matches);
    };
    
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [theme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
  return useContext(ThemeContext);
}
