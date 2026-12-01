'use client';

import { ThemeProvider as NextThemesProvider, ThemeProviderProps } from 'next-themes';

import { ThemeModeShortcut } from './theme-mode-toggle';

export default function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  return (
    <NextThemesProvider {...props}>
      <ThemeModeShortcut />
      {children}
    </NextThemesProvider>
  );
}
