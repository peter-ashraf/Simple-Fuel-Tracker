import { IS_LOCAL_SANDBOX, SANDBOX_STORAGE_PREFIX, sandboxStorageKey } from "./sandboxConfig";

const PATCH_FLAG = "__SFT_SANDBOX_STORAGE_PATCHED__";
const SW_CLEANUP_FLAG = "__sft_sandbox_sw_cleanup__";

function seedSandboxDataIfEmpty() {
  try {
    if (!window.localStorage.getItem("fueltracker-sandbox-seed-v2")) {
      window.localStorage.setItem("fueltracker-sandbox-seed-v2", "1");
      window.localStorage.setItem("fueltracker-ui-style-v1", JSON.stringify("liquid"));
      window.localStorage.setItem("fueltracker-ui-v2-intro-seen-v1", JSON.stringify(true));
      window.localStorage.setItem("fueltracker-ui-v2-tried-v1", JSON.stringify(true));
    }

    if (window.localStorage.getItem("fueltracker-vehicles-v2")) return;

    const verId = "sandbox-verna-uuid";
    const civId = "sandbox-civic-uuid";
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const isoDaysAgo = (d) => new Date(now - d * dayMs).toISOString();

    const vehicles = [
      {
        id: verId,
        stableKey: verId,
        name: "Verna",
        type: "car",
        tankCapacity: 45,
        tyreSize: { width: 205, aspectRatio: 55, rimSize: 16 },
      },
      {
        id: civId,
        stableKey: civId,
        name: "Civic",
        type: "car",
        tankCapacity: 47,
        tyreSize: { width: 215, aspectRatio: 50, rimSize: 17 },
      },
    ];

    const fillUps = [
      { id: 1001, vehicleId: verId, odometer: 177120, liters: 37.8, fuelType: "92", pricePerLiter: 22.25, station: "Chillout Ring Rd", notes: "City commute", tankLevelAfter: 100, isPartialFill: false, date: isoDaysAgo(42).slice(0, 10), timestamp: isoDaysAgo(42) },
      { id: 1002, vehicleId: verId, odometer: 177565, liters: 38.2, fuelType: "92", pricePerLiter: 22.25, station: "Total Nasr City", notes: "Traffic + AC", tankLevelAfter: 100, isPartialFill: false, date: isoDaysAgo(35).slice(0, 10), timestamp: isoDaysAgo(35) },
      { id: 1003, vehicleId: verId, odometer: 178040, liters: 36.9, fuelType: "92", pricePerLiter: 22.25, station: "Mobil Alexandria", notes: "Highway trip", tankLevelAfter: 100, isPartialFill: false, date: isoDaysAgo(28).slice(0, 10), timestamp: isoDaysAgo(28) },
      { id: 1004, vehicleId: verId, odometer: 178495, liters: 37.4, fuelType: "92", pricePerLiter: 22.25, station: "Chillout Ring Rd", notes: "Highway + AC", tankLevelAfter: 100, isPartialFill: false, date: isoDaysAgo(21).slice(0, 10), timestamp: isoDaysAgo(21) },
      { id: 1005, vehicleId: verId, odometer: 178915, liters: 35.8, fuelType: "95", pricePerLiter: 25.00, station: "Mobil Alexandria", notes: "Weekend travel", tankLevelAfter: 100, isPartialFill: false, date: isoDaysAgo(14).slice(0, 10), timestamp: isoDaysAgo(14) },
      { id: 1006, vehicleId: verId, odometer: 179355, liters: 37.5, fuelType: "92", pricePerLiter: 22.25, station: "Total Nasr City", notes: "City traffic", tankLevelAfter: 100, isPartialFill: false, date: isoDaysAgo(7).slice(0, 10), timestamp: isoDaysAgo(7) },
      { id: 1007, vehicleId: verId, odometer: 179820, liters: 38.1, fuelType: "92", pricePerLiter: 22.25, station: "Chillout Ring Rd", notes: "Highway + AC", tankLevelAfter: 85, isPartialFill: true, date: isoDaysAgo(2).slice(0, 10), timestamp: isoDaysAgo(2) },
      { id: 2001, vehicleId: civId, odometer: 93680, liters: 39.0, fuelType: "95", pricePerLiter: 25.00, station: "Chillout New Cairo", notes: "Initial sandbox", tankLevelAfter: 100, isPartialFill: false, date: isoDaysAgo(12).slice(0, 10), timestamp: isoDaysAgo(12) },
      { id: 2002, vehicleId: civId, odometer: 94210, liters: 38.2, fuelType: "95", pricePerLiter: 25.00, station: "Total Rehab", notes: "Smooth cruise", tankLevelAfter: 100, isPartialFill: false, date: isoDaysAgo(3).slice(0, 10), timestamp: isoDaysAgo(3) },
    ];

    const maintenanceEntries = [
      { id: "maint-oil-1", type: "oil_change", vehicleId: verId, performedAtODO: 170000, odometer: 170000, intervalKm: 10000, distance: 10000, safetyMarginKm: 2000, safety: 2000, nextDueODO: 180000, cost: 1850, notes: "Synthetic 5W-30 + filter", date: isoDaysAgo(60).slice(0, 10), timestamp: isoDaysAgo(60) },
      { id: "maint-air-1", type: "air_filter", vehicleId: verId, performedAtODO: 165000, odometer: 165000, intervalKm: 15000, distance: 15000, safetyMarginKm: 2000, safety: 2000, nextDueODO: 180000, cost: 420, notes: "OEM filter replacement", date: isoDaysAgo(95).slice(0, 10), timestamp: isoDaysAgo(95) },
      { id: "maint-brake-1", type: "brake_pads", vehicleId: verId, performedAtODO: 175000, odometer: 175000, intervalKm: 25000, distance: 25000, safetyMarginKm: 3000, safety: 3000, nextDueODO: 200000, cost: 2600, notes: "Front ceramic pads", date: isoDaysAgo(38).slice(0, 10), timestamp: isoDaysAgo(38) },
    ];

    window.localStorage.setItem("fueltracker-ui-style-v1", JSON.stringify("liquid"));
    window.localStorage.setItem("fueltracker-ui-v2-intro-seen-v1", JSON.stringify(true));
    window.localStorage.setItem("fueltracker-ui-v2-tried-v1", JSON.stringify(true));
    window.localStorage.setItem("fueltracker-sandbox-seed-v2", "1");
    window.localStorage.setItem("fueltracker-ui-style-v1", JSON.stringify("liquid"));
    window.localStorage.setItem("fueltracker-ui-v2-intro-seen-v1", JSON.stringify(true));
    window.localStorage.setItem("fueltracker-ui-v2-tried-v1", JSON.stringify(true));
    window.localStorage.setItem("fueltracker-vehicles-v2", JSON.stringify(vehicles));
    window.localStorage.setItem("fueltracker-active-vehicle-v2", JSON.stringify(verId));
    window.localStorage.setItem("fueltracker-fillups-v2", JSON.stringify(fillUps));
    window.localStorage.setItem("fueltracker-maintenance-entries-v3", JSON.stringify(maintenanceEntries));
    window.localStorage.setItem("fueltracker-prices-v2", JSON.stringify({ 92: 22.25, 95: 25.00, diesel: 20.50 }));
    window.localStorage.setItem("fueltracker-user-stations", JSON.stringify([
      { name: "Chillout Ring Rd", lat: 30.0444, lng: 31.2357 },
      { name: "Total Nasr City", lat: 30.0626, lng: 31.3298 },
    ]));
  } catch (err) {
    console.warn("[Sandbox] Failed seeding demo data:", err);
  }
}

if (IS_LOCAL_SANDBOX && typeof window !== "undefined") {
  if (!window[PATCH_FLAG]) {
    window[PATCH_FLAG] = true;
    const proto = Storage.prototype;
    const origGet = proto.getItem;
    const origSet = proto.setItem;
    const origRemove = proto.removeItem;
    const origKey = proto.key;

    proto.getItem = function getItem(key) {
      return origGet.call(this, sandboxStorageKey(String(key)));
    };
    proto.setItem = function setItem(key, value) {
      return origSet.call(this, sandboxStorageKey(String(key)), value);
    };
    proto.removeItem = function removeItem(key) {
      return origRemove.call(this, sandboxStorageKey(String(key)));
    };
    proto.key = function key(index) {
      const visible = [];
      for (let i = 0; i < this.length; i += 1) {
        const raw = origKey.call(this, i);
        if (raw && raw.startsWith(`${SANDBOX_STORAGE_PREFIX}-`)) {
          visible.push(raw.replace(`${SANDBOX_STORAGE_PREFIX}-`, ""));
        }
      }
      return visible[index] || null;
    };
    proto.clear = function clear() {
      const toRemove = [];
      for (let i = 0; i < this.length; i += 1) {
        const raw = origKey.call(this, i);
        if (raw && raw.startsWith(`${SANDBOX_STORAGE_PREFIX}-`)) {
          toRemove.push(raw);
        }
      }
      toRemove.forEach((k) => origRemove.call(this, k));
    };
  }

  seedSandboxDataIfEmpty();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker
      .getRegistrations()
      .then(async (regs) => {
        if (!regs.length) return;
        await Promise.all(regs.map((r) => r.unregister()));
        if ("caches" in window) {
          const names = await window.caches.keys();
          await Promise.all(names.map((n) => window.caches.delete(n)));
        }
        if (navigator.serviceWorker.controller && !sessionStorage.getItem(SW_CLEANUP_FLAG)) {
          sessionStorage.setItem(SW_CLEANUP_FLAG, "1");
          window.location.reload();
        }
      })
      .catch(() => {});
  }
}
