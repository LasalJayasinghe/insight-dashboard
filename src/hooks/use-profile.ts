import { useQuery } from "@tanstack/react-query";
import { getProfile, PROFILE_QUERY_KEY } from "@/services/profileService";
import { isAuthenticated } from "@/lib/auth";

/** The signed-in user's profile, shared by the top bar and the Profile page. */
export function useProfile() {
  return useQuery({
    queryKey: PROFILE_QUERY_KEY,
    queryFn: getProfile,
    // The profile only changes when the user edits it here, and those edits update this cache.
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    enabled: isAuthenticated(),
  });
}
