import type { AppNotification } from "@/features/notifications/model/notification";
import type { Post } from "@/features/posts/model/post";
import type { UserProfile, UserSummary } from "@/features/users/model/user";

/**
 * Fixture data for the `/preview` route.
 *
 * Typed as the real domain models, which is the point: if a model changes, this file stops
 * compiling. A preview harness that drifts from the types it previews is worse than none.
 *
 * These are plain objects with no database behind them, so the preview route renders without
 * Postgres, Clerk or UploadThing.
 */

const minutesAgo = (minutes: number): Date => new Date(Date.now() - minutes * 60_000);
const daysAgo = (days: number): Date => new Date(Date.now() - days * 86_400_000);

const ada = { id: "cada000000000000000000000", username: "ada", name: "Ada Lovelace", image: null };
const grace = {
  id: "cgrace00000000000000000000",
  username: "grace",
  name: "Grace Hopper",
  image: null,
};
const alan = { id: "calan000000000000000000000", username: "alan", name: null, image: null };

export const VIEWER = {
  id: ada.id,
  username: ada.username,
  name: ada.name,
  image: ada.image,
};

export const POSTS: readonly Post[] = [
  {
    id: "cpost00000000000000000001",
    content:
      "Spent the morning reading the analytical engine notes again. Still think the interesting part isn't the arithmetic — it's that the machine can operate on symbols that aren't numbers at all.",
    imageUrl: null,
    createdAt: minutesAgo(8),
    author: grace,
    likeCount: 128,
    commentCount: 12,
    viewerHasLiked: true,
    // Not the viewer's post → no delete control, which is the case the old code got wrong.
    viewerIsAuthor: false,
  },
  {
    id: "cpost00000000000000000002",
    content: "Shipped the pagination rewrite.\n\nCursor-based now. Page 50 costs what page 1 does.",
    imageUrl: null,
    createdAt: minutesAgo(140),
    author: ada,
    likeCount: 41,
    commentCount: 3,
    viewerHasLiked: false,
    // The viewer's own post → delete control renders.
    viewerIsAuthor: true,
  },
  {
    id: "cpost00000000000000000003",
    // A post with no `name` on the author, exercising the username fallback.
    content: "Nobody ever got fired for adding an index. Ask me how I know.",
    imageUrl: null,
    createdAt: daysAgo(2),
    author: alan,
    likeCount: 9,
    commentCount: 0,
    viewerHasLiked: false,
    viewerIsAuthor: false,
  },
  {
    id: "cpost00000000000000000004",
    // Image-only post: `content` is null, which the composer permits and the card must handle.
    content: null,
    imageUrl: null,
    createdAt: daysAgo(31),
    author: grace,
    likeCount: 1,
    commentCount: 1,
    viewerHasLiked: false,
    viewerIsAuthor: false,
  },
];

export const SUGGESTIONS: readonly UserSummary[] = [
  {
    ...grace,
    bio: "Compilers, mostly. Occasionally a nanosecond.",
    followerCount: 24_800,
    viewerIsFollowing: false,
    isViewer: false,
  },
  {
    ...alan,
    bio: null,
    followerCount: 1_240,
    viewerIsFollowing: true,
    isViewer: false,
  },
  {
    id: "cedsger000000000000000000",
    username: "edsger",
    name: "Edsger Dijkstra",
    image: null,
    bio: "Simplicity is prerequisite for reliability.",
    followerCount: 812,
    viewerIsFollowing: false,
    isViewer: false,
  },
];

export const OWN_PROFILE: UserProfile = {
  ...ada,
  bio: "Writing notes on a machine that does not exist yet.",
  location: "London",
  website: "https://example.com/ada",
  joinedAt: daysAgo(430),
  followerCount: 9_842,
  followingCount: 112,
  postCount: 87,
  viewerIsFollowing: false,
  isViewer: true,
};

export const OTHER_PROFILE: UserProfile = {
  ...grace,
  bio: "Compilers, mostly. Occasionally a nanosecond.",
  location: "Arlington, VA",
  website: null,
  joinedAt: daysAgo(900),
  followerCount: 24_800,
  followingCount: 43,
  postCount: 312,
  viewerIsFollowing: false,
  isViewer: false,
};

export const NOTIFICATIONS: readonly AppNotification[] = [
  {
    id: "cnotif0000000000000000001",
    kind: "FOLLOW",
    actor: grace,
    read: false,
    createdAt: minutesAgo(4),
  },
  {
    id: "cnotif0000000000000000002",
    kind: "LIKE",
    actor: alan,
    read: false,
    createdAt: minutesAgo(52),
    post: {
      id: "cpost00000000000000000002",
      content: "Shipped the pagination rewrite.",
      imageUrl: null,
    },
  },
  {
    id: "cnotif0000000000000000003",
    kind: "COMMENT",
    actor: grace,
    read: true,
    createdAt: daysAgo(1),
    post: {
      id: "cpost00000000000000000002",
      content: "Shipped the pagination rewrite.",
      imageUrl: null,
    },
    comment: "Does the cursor survive a post being deleted mid-scroll?",
  },
];
