/**
 * Public surface of the users feature.
 *
 * Note what is not here: nothing that resolves a user by `clerkId`, and nothing that returns
 * an email address. The viewer's own identity reaches the client through
 * `components/providers/viewer-provider`, which is why the unauthenticated
 * `getUserByClerkId` endpoint could be deleted rather than merely guarded.
 */

export { FollowButton } from "./components/follow-button";
export { ProfileHeader } from "./components/profile-header";
export { SuggestedUsers } from "./components/suggested-users";
export { UserDirectory } from "./components/user-directory";
export { UserRow } from "./components/user-row";
export { ViewerActivity } from "./components/viewer-activity";
export { ViewerCard } from "./components/viewer-card";

export type { UserActivity, UserProfile, UserSummary } from "./model/user";
export { userDisplayName } from "./model/user";

export { fetchDirectory, getDirectoryPage, getProfile, getSuggestions } from "./api/user.actions";
