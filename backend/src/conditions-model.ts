export interface Weather {
  source: 'Open-Meteo';
  observedAt: string;
  temperatureC: number | null;
  humidityPercent: number | null;
  cloudCoverPercent: number | null;
  windSpeedKmh: number | null;
}
export type Conditions = { state: 'success' | 'stale'; data: Weather; fetchedAt: string; expiresAt: string }
  | { state: 'unknown' | 'unavailable'; data: null; fetchedAt: null; expiresAt: null };
export const WEATHER_TTL_MS = 15 * 60 * 1000;
export const emptyConditions = (state: 'unknown' | 'unavailable' = 'unknown'): Conditions => ({ state, data: null, fetchedAt: null, expiresAt: null });
export function validCoordinates(latitude: number, longitude: number) {
  return Number.isFinite(latitude) && Math.abs(latitude) <= 90 && Number.isFinite(longitude) && Math.abs(longitude) <= 180;
}
export function validWeather(value: unknown): value is Weather {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  const ranges = { temperatureC: [-100, 80], humidityPercent: [0, 100], cloudCoverPercent: [0, 100], windSpeedKmh: [0, 500] };
  return row.source === 'Open-Meteo' && typeof row.observedAt === 'string' && Number.isFinite(Date.parse(row.observedAt)) && new Date(row.observedAt).toISOString() === row.observedAt &&
    Object.entries(ranges).every(([key, [min, max]]) => row[key] === null || typeof row[key] === 'number' && Number.isFinite(row[key]) && row[key] >= min && row[key] <= max) &&
    Object.keys(ranges).some(key => row[key] !== null);
}

export function publicWeather(value: Weather): Weather {
  const { source, observedAt, temperatureC, humidityPercent, cloudCoverPercent, windSpeedKmh } = value;
  return { source, observedAt, temperatureC, humidityPercent, cloudCoverPercent, windSpeedKmh };
}
