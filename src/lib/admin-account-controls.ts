import { premiumGiftsEnabled } from "@/lib/premium-gifts-server";

export function adminAccountControlsEnabled() {
  return premiumGiftsEnabled() && process.env.ADMIN_ACCOUNT_CONTROLS_ENABLED === "true";
}

export function isAccountManagementAllowed(userId: string) {
  return adminAccountControlsEnabled() && (
    process.env.ADMIN_ACCOUNT_ALLOW_ALL_TEST_MODE === "true" ||
    (process.env.ADMIN_ACCOUNT_TEST_USER_IDS ?? "").split(",").map((id) => id.trim()).filter(Boolean).includes(userId)
  );
}
