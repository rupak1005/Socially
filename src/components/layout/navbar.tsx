import Image from "next/image";
import Link from "next/link";

import { DesktopNav } from "@/components/layout/desktop-nav";
import { MobileNav } from "@/components/layout/mobile-nav";
import { ROUTES } from "@/lib/routes";

/**
 * Application header.
 *
 * A Server Component with two client islands. The original was an `async` Server Component
 * that awaited `currentUser()` and then `syncUser()` on *every* request to every route — a
 * Clerk API call plus a database read (and possibly a write) in the render path of the header,
 * blocking the first byte of the whole app. User provisioning now happens once, lazily, in
 * `getViewer()` (see `server/auth/viewer.ts`), so the header renders synchronously.
 *
 * `z-nav` from the z-index scale replaces the previous `z-50`, which was also applied to nine
 * unrelated cards — meaning the header and the content it was supposed to float above claimed
 * the same layer and the ordering was decided by document position.
 */
export function Navbar() {
  return (
    <header className="sticky top-0 z-nav border-b surface-panel">
      {/* `h-14` rather than `h-16`: a 56px header is the current convention (Linear, Vercel,
          GitHub) and returns 8px of vertical space to content on small screens. */}
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href={ROUTES.home}
          className="flex items-center gap-2 rounded-md text-sm font-semibold tracking-title"
        >
          <Image
            src="/icon.png"
            alt=""
            width={24}
            height={24}
            // The logo is above the fold on every route, so it is the one image worth
            // fetching eagerly.
            priority
            className="size-6 rounded"
          />
          Socially
        </Link>

        <DesktopNav />
        <MobileNav />
      </div>
    </header>
  );
}
