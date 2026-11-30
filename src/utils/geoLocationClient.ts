import { findNearestIndianCity } from '../shared/geoPresets';
import type { GeoLocation } from '../shared/types';
import { fetchApiJson } from './api';

export interface StandingLocationResult {
  ok: boolean;
  location?: GeoLocation;
  reason?: string;
}

export function detectStandingLocation(timeoutMs = 5500): Promise<StandingLocationResult> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.resolve({
      ok: false,
      reason: 'Browser geolocation is unavailable.',
    });
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const nearest = findNearestIndianCity(lat, lng);
        const fallbackLoc: GeoLocation = {
          city: nearest.city,
          state: nearest.state,
          district: nearest.district,
          lat,
          lng,
          source: 'gps',
        };

        try {
          const { res, data } = await fetchApiJson<{ location?: GeoLocation }>(
            `/api/geo/reverse?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`,
            undefined,
            { maxRetries: 1, baseDelayMs: 300 }
          );
          if (res.ok && data.location) {
            resolve({ ok: true, location: data.location });
            return;
          }
        } catch {
          // Use fallback coordinate nearest city
        }
        resolve({ ok: true, location: fallbackLoc });
      },
      (err) => {
        resolve({
          ok: false,
          reason:
            err.code === err.PERMISSION_DENIED
              ? 'GPS permission denied — using selected regional coordinates.'
              : 'Unable to acquire live GPS signal — using selected city coordinates.',
        });
      },
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60_000 }
    );
  });
}
