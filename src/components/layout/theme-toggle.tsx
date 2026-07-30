"use client";

import { MoonIcon, SunIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";

/**
 * Light/dark toggle.
 *
 * Fixes a real bug. The original was:
 *
 *   onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
 *
 * `theme` is the *stored preference*, and the app's configured default is `"system"`. So for
 * every user who had never toggled, `theme === "system"`, the ternary fell to `"dark"`, and
 * a user already on a dark OS saw their first click do nothing at all. `resolvedTheme` is the
 * theme actually in effect, which is what a toggle has to invert.
 *
 * The mounted guard exists because `resolvedTheme` is `undefined` during SSR — the server
 * cannot know the OS preference. Rendering the icon before hydration would either mismatch
 * or flash the wrong glyph, so the button reserves its space and reveals its icon once the
 * resolved theme is known. It stays focusable throughout so keyboard order never shifts.
 */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const isDark = resolvedTheme === "dark";

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      // The label names the destination, not the current state: "Switch to light theme" is
      // actionable, "Toggle theme" is not.
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className="size-9 text-muted-foreground hover:text-foreground"
    >
      {isMounted ? (
        isDark ? (
          <SunIcon className="size-4" aria-hidden />
        ) : (
          <MoonIcon className="size-4" aria-hidden />
        )
      ) : (
        // Placeholder of identical size, so the bar does not reflow on hydration.
        <span className="size-4" aria-hidden />
      )}
    </Button>
  );
}
