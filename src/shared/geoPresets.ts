import type { GeoLocation } from './types';

export interface IndianCityPreset {
  id: string;
  city: string;
  state: string;
  district: string;
  lat: number;
  lng: number;
}

export const INDIAN_CITY_PRESETS: IndianCityPreset[] = [
  { id: 'indore', city: 'Indore', state: 'Madhya Pradesh', district: 'Indore Urban', lat: 22.7196, lng: 75.8577 },
  { id: 'mumbai', city: 'Mumbai', state: 'Maharashtra', district: 'Mumbai Suburban', lat: 19.076, lng: 72.8777 },
  { id: 'pune', city: 'Pune', state: 'Maharashtra', district: 'Pune City', lat: 18.5204, lng: 73.8567 },
  { id: 'delhi', city: 'New Delhi', state: 'Delhi NCR', district: 'Central Delhi', lat: 28.6139, lng: 77.209 },
  { id: 'bengaluru', city: 'Bengaluru', state: 'Karnataka', district: 'Bengaluru Urban', lat: 12.9716, lng: 77.5946 },
  { id: 'ahmedabad', city: 'Ahmedabad', state: 'Gujarat', district: 'Ahmedabad Metro', lat: 23.0225, lng: 72.5714 },
  { id: 'jaipur', city: 'Jaipur', state: 'Rajasthan', district: 'Jaipur North', lat: 26.9124, lng: 75.7873 },
  { id: 'hyderabad', city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad Central', lat: 17.385, lng: 78.4867 },
  { id: 'chennai', city: 'Chennai', state: 'Tamil Nadu', district: 'Chennai North', lat: 13.0827, lng: 80.2707 },
  { id: 'kolkata', city: 'Kolkata', state: 'West Bengal', district: 'Kolkata South', lat: 22.5726, lng: 88.3639 },
  { id: 'lucknow', city: 'Lucknow', state: 'Uttar Pradesh', district: 'Lucknow Central', lat: 26.8467, lng: 80.9462 },
  { id: 'kochi', city: 'Kochi', state: 'Kerala', district: 'Ernakulam', lat: 9.9312, lng: 76.2673 },
  { id: 'chandigarh', city: 'Chandigarh', state: 'Chandigarh', district: 'Sector 17', lat: 30.7333, lng: 76.7794 },
  { id: 'guwahati', city: 'Guwahati', state: 'Assam', district: 'Kamrup Metro', lat: 26.1445, lng: 91.7362 },
];

export function presetToGeoLocation(preset: IndianCityPreset): GeoLocation {
  return {
    city: preset.city,
    state: preset.state,
    district: preset.district,
    lat: preset.lat,
    lng: preset.lng,
    source: 'city_preset',
  };
}

export function findNearestIndianCity(lat: number, lng: number): IndianCityPreset {
  let best = INDIAN_CITY_PRESETS[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const preset of INDIAN_CITY_PRESETS) {
    const dLat = preset.lat - lat;
    const dLng = preset.lng - lng;
    const dist = dLat * dLat + dLng * dLng;
    if (dist < bestDist) {
      bestDist = dist;
      best = preset;
    }
  }
  return best;
}
