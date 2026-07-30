import { toSafeExternalUrl } from "@/lib/url";

/**
 * Users domain model.
 *
 * The shape the UI consumes. Notably absent: `email` and `clerkId`. The previous code had
 * no domain layer, so a client component's props were whatever the Prisma `select`
 * happened to return — and one of those selects returned the entire `User` row, `email`
 * included, from an unauthenticated server action.
 *
 * Every "is this the viewer / does the viewer follow them" question is answered here as a
 * resolved boolean rather than by shipping ids down for the client to compare. The
 * original `getAllUsers` embedded a copy of `currentUserId` in *every row* of the
 * directory so each row component could do the comparison itself, which is both redundant
 * and the same mistake that made the profile page render delete buttons on other people's
 * posts.
 */

/** Directory rows and follow suggestions. */
export interface UserSummary {
  readonly id: string;
  readonly username: string;
  readonly name: string | null;
  readonly image: string | null;
  readonly bio: string | null;
  readonly followerCount: number;
  readonly viewerIsFollowing: boolean;
  readonly isViewer: boolean;
}

/** Full profile header. */
export interface UserProfile {
  readonly id: string;
  readonly username: string;
  readonly name: string | null;
  readonly image: string | null;
  readonly bio: string | null;
  readonly location: string | null;
  /** Already validated as http(s); `null` when the stored value is unsafe or absent. */
  readonly website: string | null;
  readonly joinedAt: Date;
  readonly followerCount: number;
  readonly followingCount: number;
  readonly postCount: number;
  readonly viewerIsFollowing: boolean;
  readonly isViewer: boolean;
}

/** Aggregate activity shown on the viewer's own dashboard. */
export interface UserActivity {
  readonly postCount: number;
  readonly followingCount: number;
  readonly followerCount: number;
  readonly likesReceived: number;
}

// ── Mappers ──────────────────────────────────────────────────────────────────

interface UserSummaryRow {
  readonly id: string;
  readonly username: string;
  readonly name: string | null;
  readonly image: string | null;
  readonly bio: string | null;
  readonly _count: { readonly followers: number };
  /** Present only on viewer-scoped queries; filtered to the viewer, max one row. */
  readonly followers?: readonly { readonly followerId: string }[];
}

export const toUserSummary = (row: UserSummaryRow, viewerId: string | null): UserSummary => ({
  id: row.id,
  username: row.username,
  name: row.name,
  image: row.image,
  bio: row.bio,
  followerCount: row._count.followers,
  viewerIsFollowing: (row.followers?.length ?? 0) > 0,
  isViewer: viewerId === row.id,
});

interface UserProfileRow {
  readonly id: string;
  readonly username: string;
  readonly name: string | null;
  readonly image: string | null;
  readonly bio: string | null;
  readonly location: string | null;
  readonly website: string | null;
  readonly createdAt: Date;
  readonly _count: {
    readonly followers: number;
    readonly following: number;
    readonly posts: number;
  };
}

export const toUserProfile = (
  row: UserProfileRow,
  viewerId: string | null,
  viewerIsFollowing: boolean,
): UserProfile => ({
  id: row.id,
  username: row.username,
  name: row.name,
  image: row.image,
  bio: row.bio,
  location: row.location,
  // Sanitised on the way out, so no component can render an unsafe `href` even if a row
  // predates the write-time validation.
  website: toSafeExternalUrl(row.website),
  joinedAt: row.createdAt,
  followerCount: row._count.followers,
  followingCount: row._count.following,
  postCount: row._count.posts,
  viewerIsFollowing,
  isViewer: viewerId === row.id,
});

/** Display name with a guaranteed non-empty value; `name` is nullable in the schema. */
export const userDisplayName = (user: {
  readonly name: string | null;
  readonly username: string;
}): string => user.name ?? user.username;
