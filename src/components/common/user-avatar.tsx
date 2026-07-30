import Image from "next/image";
import Link from "next/link";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

/**
 * User avatar.
 *
 * Replaces eight near-identical copies of
 * `<Avatar><AvatarImage src={x ?? "/avatar.png"} /></Avatar>`, each of which had the same
 * three defects:
 *
 *   1. No `alt`. `AvatarImage` renders a bare `<img>`, so a screen reader announced eight
 *      unlabelled images per feed page.
 *   2. Raw `<img>`. No format negotiation, no responsive `srcset`, no `width`/`height`, so
 *      every avatar caused layout shift as it loaded. Avatars are the most-repeated image
 *      in the app, which makes this the highest-leverage place to use `next/image`.
 *   3. No fallback for a missing image beyond a static asset — a broken remote URL left an
 *      empty box rather than something identifiable.
 *
 * Sizes are a closed set matching the `imageSizes` allowlist in `next.config.ts`. An
 * arbitrary `size` prop would generate cache entries for widths the design never uses.
 */

const SIZES = {
  sm: { px: 32, className: "size-8" },
  md: { px: 40, className: "size-10" },
  lg: { px: 64, className: "size-16" },
  xl: { px: 96, className: "size-24" },
} as const;

export type AvatarSize = keyof typeof SIZES;

interface UserAvatarProps {
  readonly username: string;
  readonly name?: string | null;
  readonly image?: string | null;
  readonly size?: AvatarSize;
  /** Wraps the avatar in a link to the profile. Off for composers, where it is the viewer. */
  readonly href?: string | false;
  readonly className?: string;
}

export function UserAvatar({
  username,
  name,
  image,
  size = "md",
  href = `/profile/${username}`,
  className,
}: UserAvatarProps) {
  const { px, className: sizeClass } = SIZES[size];
  const displayName = name ?? username;

  const avatar = (
    <Avatar className={cn(sizeClass, "ring-1 ring-border/60", className)}>
      {image ? (
        <Image
          src={image}
          alt=""
          width={px}
          height={px}
          // Avatars are decorative next to an adjacent name link, so `alt=""` is correct:
          // announcing "Ada Lovelace, link" twice is worse than not announcing the image.
          className="aspect-square size-full object-cover"
          // Feed avatars are below the fold often enough that eager loading wastes
          // bandwidth, but the sidebar's own avatar is above it. Default to lazy.
          loading="lazy"
        />
      ) : (
        <AvatarFallback className="text-xs font-medium text-muted-foreground">
          {initialsOf(displayName)}
        </AvatarFallback>
      )}
    </Avatar>
  );

  if (href === false) return avatar;

  return (
    <Link
      href={href}
      // The accessible name lives on the link, not the image, so focus order reads sensibly.
      aria-label={`${displayName}'s profile`}
      className="rounded-full transition-opacity hover:opacity-85 focus-visible:ring-ring"
    >
      {avatar}
    </Link>
  );
}

/** At most two initials — three or more stops being readable at 32px. */
const initialsOf = (value: string): string =>
  value
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("") || "?";
