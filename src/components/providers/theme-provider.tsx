"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ComponentProps } from "react";

/**
 * Theme provider.
 *
 * A thin pass-through, kept because `next-themes` must run on the client while the root layout
 * is a Server Component. Configuration lives here rather than at the call site so there is one
 * answer to "what is the default theme?" — the original spread its config across `layout.tsx`
 * and then had three components disagree about how to read the result.
 */
export function ThemeProvider({ children, ...props }: ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      // Suppresses the CSS transitions that would otherwise animate every colour token
      // simultaneously when the theme flips, which reads as a slow smear rather than a switch.
      disableTransitionOnChange
      {...props}
    >
      {children}
    </NextThemesProvider>
  );
}
