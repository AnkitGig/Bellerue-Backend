// Redis is intentionally disabled for now.
// In-memory store is used for live driver GPS coordinates until Redis is enabled in production.

export interface LiveLocation {
  driverId: string;
  lat: number;
  lng: number;
  heading?: number;
  updatedAt: number;
}

const liveDriverLocations = new Map<string, LiveLocation>();

export const locationStore = {
  set: (loc: LiveLocation) => {
    liveDriverLocations.set(loc.driverId, loc);
  },
  get: (driverId: string) => liveDriverLocations.get(driverId) ?? null,
  getAll: () => Array.from(liveDriverLocations.values()),
  remove: (driverId: string) => {
    liveDriverLocations.delete(driverId);
  },
};
