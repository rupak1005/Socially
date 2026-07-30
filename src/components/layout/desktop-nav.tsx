"use client";

import { SignInButton, UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { ThemeToggle } from "@/components/layout/theme-toggle";
import { isNavItemActive, visibleNavItems } from "@/components/layout/navigation";
import { useViewer } from "@/components/providers/viewer-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Desktop navigation.
 *
 * The original ran a `useEffect` on mount that called `getUserByClerkId(user.id)` — an
 * unauthenticated server action returning the full user row including `email` — purely to
 * discover the signed-in user's own username so it could build a profile link. Until that
 * round trip resolved, the link pointed at `/profile`, a route that does not exist.
 *
 * The username now comes from `useViewer()`, resolved once on the server (see
 * `providers/viewer-provider`). The effect, the request, and the endpoint are all gone.
 *
 * Also added: an active-route indicator. The original gave no visual feedback about which
 * page you were on, which on a four-item nav is the single most useful thing it can do.
 */
export function DesktopNav() {
  const viewer = useViewer();
  const pathname = usePathname();
  const items = visibleNavItems(viewer !== null);

  return (
    <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
      {items.map((item) => {
        const href = item.href(viewer?.username ?? null);
        const isActive = isNavItemActive(pathname, href);

        return (
          <Button
            key={item.label}
            asChild
            variant="ghost"
            size="sm"
            className={cn(
              "gap-2 font-normal",
              isActive
                ? "bg-accent text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Link
              href={href}
              // `aria-current="page"` is what tells assistive tech which link is active;
              // the background colour only communicates it to sighted users.
              aria-current={isActive ? "page" : undefined}
            >
              <item.icon className="size-4" aria-hidden />
              <span className="hidden lg:inline">{item.label}</span>
              {/* Below `lg` the labels are hidden to save width, so the icon needs its own
                  accessible name or the link becomes anonymous. */}
              <span className="sr-only lg:hidden">{item.label}</span>
            </Link>
          </Button>
        );
      })}

      <div className="mx-1 h-5 w-px bg-border" aria-hidden />

      <ThemeToggle />

      {viewer ? (
        <UserButton appearance={{ elements: { avatarBox: "size-8" } }} userProfileMode="modal" />
      ) : (
        <SignInButton mode="modal">
          <Button size="sm">Sign in</Button>
        </SignInButton>
      )}
    </nav>
  );
}
