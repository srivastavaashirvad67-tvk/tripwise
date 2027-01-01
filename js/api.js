// API Layer: Open-Meteo Geocoding, Open-Meteo Weather, Frankfurter Currency

const GEOCODING_BASE = 'https://geocoding-api.open-meteo.com/v1/search';
const WEATHER_BASE = 'https://api.open-meteo.com/v1/forecast';
const CURRENCY_BASE = 'https://api.frankfurter.app/latest';

export async function fetchGeocodingCities(query, signal) {
  const url = `${GEOCODING_BASE}?name=${encodeURIComponent(query)}&count=8&language=en&format=json`;
  const res = await fetch(url, { signal });
  if (!res.ok) {
    throw new Error(`Destination service returned status ${res.status}.`);
  }
  const data = await res.json();
  if (!data || !Array.isArray(data.results)) {
    return [];
  }
  return data.results.map((item) => ({
    id: String(item.id),
    name: item.name,
    country: item.country || 'Unknown',
    country_code: item.country_code || '',
    admin1: item.admin1 || '',
    latitude: Number(item.latitude),
    longitude: Number(item.longitude),
    timezone: item.timezone || 'UTC',
    population: item.population || null,
  }));
}

export async function fetchWeatherForecast(latitude, longitude, signal) {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: 'temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,precipitation_probability',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max',
    timezone: 'auto',
    forecast_days: '7',
  });
  const res = await fetch(`${WEATHER_BASE}?${params.toString()}`, { signal });
  if (!res.ok) {
    throw new Error(`Weather service returned status ${res.status}.`);
  }
  const data = await res.json();
  if (!data || !data.current || !data.daily) {
    throw new Error('Incomplete weather data received.');
  }
  return data;
}

export async function fetchCurrencyConversion(amount, from, to, signal) {
  if (from === to) {
    return {
      amount: Number(amount),
      base: from,
      date: new Date().toISOString().slice(0, 10),
      rates: { [to]: Number(amount) },
      unitRate: 1,
    };
  }
  const params = new URLSearchParams({
    amount: String(amount),
    from,
    to,
  });
  const res = await fetch(`${CURRENCY_BASE}?${params.toString()}`, { signal });
  if (!res.ok) {
    throw new Error(`Currency service returned status ${res.status}.`);
  }
  const data = await res.json();
  if (!data || !data.rates || data.rates[to] === undefined) {
    throw new Error(`Exchange rate unavailable for ${from} to ${to}.`);
  }
  const converted = Number(data.rates[to]);
  const unitRate = converted / Number(amount);
  return {
    amount: Number(amount),
    base: data.base,
    date: data.date,
    convertedAmount: converted,
    unitRate,
  };
}
