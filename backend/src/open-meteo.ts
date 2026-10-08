import { validWeather, validCoordinates, type Weather } from './conditions-model.ts';

export function normalizeOpenMeteo(value: unknown, now = Date.now()): Weather {
  if (!value || typeof value !== 'object') throw new Error('Invalid weather response');
  const response = value as Record<string, unknown>;
  const current = response.current as Record<string, unknown> | undefined;
  const units = response.current_units as Record<string, unknown> | undefined;
  if (!current || !units || response.utc_offset_seconds !== 0 || typeof current.time !== 'string' ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?$/.test(current.time)) throw new Error('Invalid weather time');
  const observedAt = current.time + 'Z';
  const timestamp = Date.parse(observedAt);
  if (!Number.isFinite(timestamp) || timestamp > now + 5 * 60_000 || timestamp < now - 60 * 60_000) throw new Error('Invalid current weather time');
  const fields = [ ['temperature_2m', 'temperatureC', '°C'], ['relative_humidity_2m', 'humidityPercent', '%'],
    ['cloud_cover', 'cloudCoverPercent', '%'], ['wind_speed_10m', 'windSpeedKmh', 'km/h'] ] as const;
  const data: Record<string, unknown> = { source: 'Open-Meteo', observedAt: new Date(timestamp).toISOString() };
  for (const [raw, normalized, unit] of fields) {
    if (units[raw] !== unit) throw new Error('Invalid weather units');
    data[normalized] = current[raw] == null ? null : current[raw];
  }
  if (!validWeather(data)) throw new Error('Invalid weather values');
  return data;
}

export async function fetchOpenMeteo(latitude: number, longitude: number): Promise<Weather> {
  if (!validCoordinates(latitude, longitude)) throw new Error('Invalid coordinates');
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.search = new URLSearchParams({ latitude: String(latitude), longitude: String(longitude),
    current: 'temperature_2m,relative_humidity_2m,cloud_cover,wind_speed_10m', timezone: 'GMT',
    temperature_unit: 'celsius', wind_speed_unit: 'kmh', forecast_days: '1' }).toString();
  const response = await fetch(url, { signal: AbortSignal.timeout(5000), redirect: 'error' });
  if (!response.ok) throw new Error('Weather provider unavailable');
  return normalizeOpenMeteo(await response.json());
}
