export type ProfileRow = {
  account_type?: string | null;
  onboarding_completed?: boolean | null;
} | null;

// Production profiles.account_type is NOT NULL with default 'driver', so the
// account_type value alone can never mean onboarding is done. The role
// screen must show until the server-side flag onboarding_completed is true.
export function shouldShowRoleScreen(profileLoading: boolean, profile: ProfileRow): boolean {
  if (profileLoading) return false;
  if (!profile) return true;
  return profile.onboarding_completed !== true;
}

// Restored role only for a fully onboarded profile; otherwise the user is
// blocked from the main app until role selection completes.
export function resolveRole(profile: ProfileRow): string | null {
  if (!profile || profile.onboarding_completed !== true) return null;
  return profile.account_type ?? null;
}
