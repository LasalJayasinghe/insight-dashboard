import apiClient from "./apiClient";
import { apiErrorMessage } from "@/lib/api-error";

export interface Profile {
  username?: string | null;
  email?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  bio?: string | null;
  telegramId?: string | null;
  /** The profile picture as a data URL, or null when the user has none. */
  avatarUrl?: string | null;
}

/** Shared cache key, so the top bar shows a new picture as soon as the Profile page saves it. */
export const PROFILE_QUERY_KEY = ["profile"] as const;

export async function getProfile(): Promise<Profile> {
  const res = await apiClient.get<Profile>("/profile");
  return res.data;
}

/** Uploads a profile picture (JPG, PNG or WebP, up to 2 MB) and returns the updated profile. */
export async function uploadAvatar(picture: Blob, fileName = "avatar"): Promise<Profile> {
  const form = new FormData();
  form.append("file", picture, fileName);
  const res = await apiClient.post<Profile>("/profile/avatar", form, {
    // Overrides the client's JSON default so axios sends the form as is, with its boundary.
    headers: { "Content-Type": "multipart/form-data" },
    timeout: 30000,
  });
  return res.data;
}

/** Removes the profile picture, so initials show again. */
export async function removeAvatar(): Promise<Profile> {
  const res = await apiClient.delete<Profile>("/profile/avatar");
  return res.data;
}

export interface ProfileUpdate {
  username: string;
  email: string;
  firstName: string;
  lastName: string;
}

export async function updateProfile(profileData: ProfileUpdate) {
  const res = await apiClient.put("/profile", profileData);
  return res.data;
}

export async function updateTelegramId(telegramId: string): Promise<unknown> {
  const res = await apiClient.put("/profile/telegram", { telegramId });
  return res.data;
}

export async function changePassword(pwd: {
  current: string;
  next: string;
}): Promise<{ success: boolean; message?: string }> {
  try {
    await apiClient.post("/auth/change-password", {
      CurrentPassword: pwd.current,
      NewPassword: pwd.next,
    });
    ["token", "firstName", "lastName", "refreshToken"].forEach((key) =>
      localStorage.removeItem(key),
    );
    return { success: true };
  } catch (error) {
    return { success: false, message: apiErrorMessage(error, "Failed to change password.") };
  }
}
