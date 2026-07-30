import { BellIcon, HomeIcon, UserIcon, UsersIcon, type LucideIcon } from "lucide-react";

import { ROUTES } from "@/lib/routes";

/**
 * Navigation model.
 *
 * One declaration consumed by both the desktop bar and the mobile sheet. The original
 * duplicated all four entries across `DesktopNavbar` and `MobileNavbar`, and the copies had
 * already diverged — the mobile sheet omitted the theme toggle's label, used different icon
 * sizes, and the two disagreed on ordering.
 *
 * `requiresAuth` is data rather than a conditional in each renderer, so the signed-out
 * variant of the nav is derived by a filter instead of by two parallel JSX branches.
 */

export interface NavItem {
  readonly label: string;
  readonly icon: LucideIcon;
  readonly requiresAuth: boolean;
  /**
   * Profile is the one route whose href depends on the viewer, so it is a function of the
   * username rather than a constant. This is what removed the navbars' `useEffect` calls to
   * the unauthenticated `getUserByClerkId` endpoint: the username is already in context.
   */
  readonly href: (username: string | null) => string;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { label: "Home", icon: HomeIcon, requiresAuth: false, href: () => ROUTES.home },
  { label: "Explore", icon: UsersIcon, requiresAuth: false, href: () => ROUTES.explore },
  {
    label: "Notifications",
    icon: BellIcon,
    requiresAuth: true,
    href: () => ROUTES.notifications,
  },
  {
    label: "Profile",
    icon: UserIcon,
    requiresAuth: true,
    // Only rendered for signed-in viewers, so `username` is non-null in practice; the
    // fallback keeps the type honest without inventing a `/profile` route that
    // does not exist. The original linked to exactly that non-existent route whenever its
    // client-side username fetch had not resolved yet.
    href: (username) => (username ? ROUTES.profile(username) : ROUTES.home),
  },
];

export const visibleNavItems = (isAuthenticated: boolean): readonly NavItem[] =>
  NAV_ITEMS.filter((item) => !item.requiresAuth || isAuthenticated);

/**
 * Whether a nav item is the active route.
 *
 * Home matches exactly; every other route matches its subtree, so `/profile/ada` highlights
 * "Profile". Without the exact-match special case, `/` would prefix-match every path and
 * Home would always appear active.
 */
export const isNavItemActive = (pathname: string, href: string): boolean =>
  href === ROUTES.home ? pathname === href : pathname.startsWith(href);
