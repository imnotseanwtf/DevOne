'use client';

import { ThemeProvider as NextThemesProvider, ThemeProviderProps } from 'next-themes';

import { ThemeModeShortcut } from './theme-mode-toggle';

export default function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  return (
    <NextThemesProvider
      {...props}
      // React warns about <script> rendered on the client; the server copy already ran.
      scriptProps={typeof window === 'undefined' ? undefined : { type: 'application/json' }}
    >
      <ThemeModeShortcut />
      {children}
    </NextThemesProvider>
  );
}
