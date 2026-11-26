export const IS_LOCAL_SANDBOX = import.meta.env.VITE_LOCAL_SANDBOX === "true";
export const SANDBOX_STORAGE_PREFIX =
  import.meta.env.VITE_STORAGE_PREFIX || "sft-sandbox";
export const SANDBOX_USER_ID = "00000000-0000-4000-8000-000000000001";
export const SANDBOX_USER_EMAIL = "sandbox@simple-fuel-tracker.local";

export const sandboxStorageKey = (key) => {
  if (!key || typeof key !== "string") return key;
  if (key.startsWith(`${SANDBOX_STORAGE_PREFIX}-`)) return key;
  if (
    key.startsWith("fueltracker-") ||
    key.startsWith("i18next") ||
    key === "vehicles" ||
    key === "selectedVehicleId"
  ) {
    return `${SANDBOX_STORAGE_PREFIX}-${key}`;
  }
  return key;
};

export const sandboxCloudDisabledResult = (action = "sync") => ({
  success: false,
  skipped: true,
  action,
  message:
    "Cloud sync is disabled in Local Sandbox preview mode. Production data is completely isolated.",
  details: ["No Supabase request was sent."],
  counts: {
    vehicles: 0,
    fillups: 0,
    maintenance: 0,
    tripEstimates: 0,
    maintenanceTaxonomy: 0,
  },
  totalUploaded: 0,
});
