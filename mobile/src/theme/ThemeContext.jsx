import React, { createContext, useContext, useState } from 'react';
import { colors } from './tokens';

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [mode, setMode] = useState('light');
  const theme = colors[mode];
  const toggle = () => setMode(m => (m === 'light' ? 'dark' : 'light'));
  return (
    <ThemeContext.Provider value={{ mode, theme, toggle }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
