"use client";

import { SignInButton, SignOutButton } from "@clerk/nextjs";
import { LogOutIcon, MenuIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { isNavItemActive, visibleNavItems } from "@/components/layout/navigation";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UserAvatar } from "@/components/common/user-avatar";
import { useViewer } from "@/components/providers/viewer-provider";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { userDisplayName } from "@/features/users/model/user";
import { cn } from "@/lib/utils";

/**
 * Mobile navigation sheet.
 *
 * Fixes:
 *   - The sheet stayed open after navigating. Radix's `Sheet` does not close on route change
 *     by itself, so tapping a link left the overlay covering the page the user had just
 *     asked for. Closing on `pathname` change is the fix.
 *   - The theme toggle was a hand-duplicated copy of `ModeToggle`'s markup — same `theme` vs
 *     `resolvedTheme` bug, plus an `absolute` icon with no positioned ancestor. It now reuses
 *     the shared `ThemeToggle`.
 *   - The trigger button had no accessible name (icon only).
 *   - The nav items were a second hardcoded copy of the desktop list; both now derive from
 *     `navigation.ts`.
 */
export function MobileNav() {
  const viewer = useViewer();
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const items = visibleNavItems(viewer !== null);

  // Close on navigation. Keyed on `pathname` so it fires for link taps and for back/forward.
  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  return (
    <div className="flex items-center gap-1 md:hidden">
      <ThemeToggle />

      <Sheet open={isOpen} onOpenChange={setIsOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Open navigation menu" className="size-9">
            <MenuIcon className="size-5" aria-hidden />
          </Button>
        </SheetTrigger>

        <SheetContent side="right" className="w-72 gap-0">
          <SheetHeader className="border-b">
            <SheetTitle className="text-sm">Menu</SheetTitle>
          </SheetHeader>

          {viewer ? (
            <div className="flex items-center gap-3 border-b px-4 py-4">
              <UserAvatar
                username={viewer.username}
                name={viewer.name}
                image={viewer.image}
                size="md"
                href={false}
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{userDisplayName(viewer)}</p>
                <p className="truncate text-xs text-muted-foreground">@{viewer.username}</p>
              </div>
            </div>
          ) : null}

          <nav aria-label="Main" className="flex flex-col gap-1 p-2">
            {items.map((item) => {
              const href = item.href(viewer?.username ?? null);
              const isActive = isNavItemActive(pathname, href);

              return (
                <Button
                  key={item.label}
                  asChild
                  variant="ghost"
                  className={cn(
                    "justify-start gap-3 font-normal",
                    isActive
                      ? "bg-accent text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Link href={href} aria-current={isActive ? "page" : undefined}>
                    <item.icon className="size-4" aria-hidden />
                    {item.label}
                  </Link>
                </Button>
              );
            })}
          </nav>

          <div className="mt-auto border-t p-2">
            {viewer ? (
              <SignOutButton>
                <Button
                  variant="ghost"
                  className="w-full justify-start gap-3 font-normal text-muted-foreground hover:text-foreground"
                >
                  <LogOutIcon className="size-4" aria-hidden />
                  Sign out
                </Button>
              </SignOutButton>
            ) : (
              <SignInButton mode="modal">
                <Button className="w-full">Sign in</Button>
              </SignInButton>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
