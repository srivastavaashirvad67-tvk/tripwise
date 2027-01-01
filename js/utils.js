// Utilities: Dates, times, formatting, WMO weather codes, currency mapping, helpers

export const ACTIVITY_CATEGORIES = [
  'Sightseeing',
  'Food',
  'Shopping',
  'Adventure',
  'Transport',
  'Hotel',
  'Other',
];

export const BUDGET_CATEGORIES = [
  'Transportation',
  'Accommodation',
  'Food',
  'Activities',
  'Shopping',
  'Other',
];

export const SUPPORTED_CURRENCIES = [
  { code: 'INR', name: 'Indian Rupee', symbol: '₹' },
  { code: 'EUR', name: 'Euro', symbol: '€' },
  { code: 'USD', name: 'US Dollar', symbol: '$' },
  { code: 'GBP', name: 'British Pound', symbol: '£' },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥' },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$' },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$' },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF ' },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$' },
  { code: 'CNY', name: 'Chinese Yuan', symbol: '¥' },
  { code: 'THB', name: 'Thai Baht', symbol: '฿' },
  { code: 'KRW', name: 'South Korean Won', symbol: '₩' },
  { code: 'NZD', name: 'New Zealand Dollar', symbol: 'NZ$' },
  { code: 'MXN', name: 'Mexican Peso', symbol: 'MX$' },
  { code: 'BRL', name: 'Brazilian Real', symbol: 'R$' },
  { code: 'ZAR', name: 'South African Rand', symbol: 'R' },
  { code: 'TRY', name: 'Turkish Lira', symbol: '₺' },
  { code: 'SEK', name: 'Swedish Krona', symbol: 'kr' },
  { code: 'NOK', name: 'Norwegian Krone', symbol: 'kr' },
  { code: 'DKK', name: 'Danish Krone', symbol: 'kr' },
  { code: 'PLN', name: 'Polish Zloty', symbol: 'zł' },
  { code: 'HKD', name: 'Hong Kong Dollar', symbol: 'HK$' },
  { code: 'IDR', name: 'Indonesian Rupiah', symbol: 'Rp' },
  { code: 'MYR', name: 'Malaysian Ringgit', symbol: 'RM' },
  { code: 'PHP', name: 'Philippine Peso', symbol: '₱' },
];

const COUNTRY_CURRENCY_MAP = {
  IN: 'INR', US: 'USD', GB: 'GBP', JP: 'JPY', AU: 'AUD', CA: 'CAD', CH: 'CHF',
  SG: 'SGD', CN: 'CNY', TH: 'THB', KR: 'KRW', NZ: 'NZD', MX: 'MXN', BR: 'BRL',
  ZA: 'ZAR', TR: 'TRY', SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', HK: 'HKD',
  ID: 'IDR', MY: 'MYR', PH: 'PHP',
  FR: 'EUR', DE: 'EUR', IT: 'EUR', ES: 'EUR', NL: 'EUR', BE: 'EUR', AT: 'EUR',
  PT: 'EUR', IE: 'EUR', FI: 'EUR', GR: 'EUR', SK: 'EUR', SI: 'EUR', EE: 'EUR',
  LV: 'EUR', LT: 'EUR', LU: 'EUR', MT: 'EUR', CY: 'EUR', HR: 'EUR',
};

export function getCurrencyForCountry(countryCode) {
  if (!countryCode) return 'EUR';
  return COUNTRY_CURRENCY_MAP[String(countryCode).toUpperCase()] || 'EUR';
}

export function getCurrencySymbol(code) {
  const found = SUPPORTED_CURRENCIES.find((c) => c.code === code);
  return found ? found.symbol : `${code} `;
}

export function formatMoney(amount, currencyCode = 'INR') {
  const num = Number(amount);
  if (!Number.isFinite(num)) return `${getCurrencySymbol(currencyCode)}0`;
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currencyCode,
      maximumFractionDigits: currencyCode === 'JPY' || currencyCode === 'KRW' ? 0 : 2,
    }).format(num);
  } catch {
    return `${getCurrencySymbol(currencyCode)}${num.toFixed(2)}`;
  }
}

export function mapActivityCategoryToBudget(cat) {
  switch (cat) {
    case 'Transport': return 'Transportation';
    case 'Hotel': return 'Accommodation';
    case 'Food': return 'Food';
    case 'Shopping': return 'Shopping';
    case 'Sightseeing':
    case 'Adventure':
      return 'Activities';
    default: return 'Other';
  }
}

export function decodeWeatherCode(code) {
  const c = Number(code);
  if (c === 0) return { label: 'Clear sky', icon: '☀️', cls: 'weather-clear' };
  if (c === 1) return { label: 'Mainly clear', icon: '🌤️', cls: 'weather-clear' };
  if (c === 2) return { label: 'Partly cloudy', icon: '⛅', cls: 'weather-cloudy' };
  if (c === 3) return { label: 'Overcast', icon: '☁️', cls: 'weather-cloudy' };
  if (c === 45 || c === 48) return { label: 'Foggy', icon: '🌫️', cls: 'weather-fog' };
  if (c >= 51 && c <= 57) return { label: 'Drizzle', icon: '🌦️', cls: 'weather-rain' };
  if (c >= 61 && c <= 67) return { label: 'Rain', icon: '🌧️', cls: 'weather-rain' };
  if (c >= 71 && c <= 77) return { label: 'Snowfall', icon: '❄️', cls: 'weather-snow' };
  if (c >= 80 && c <= 82) return { label: 'Rain showers', icon: '🌧️', cls: 'weather-rain' };
  if (c === 85 || c === 86) return { label: 'Snow showers', icon: '🌨️', cls: 'weather-snow' };
  if (c >= 95 && c <= 99) return { label: 'Thunderstorm', icon: '⛈️', cls: 'weather-storm' };
  return { label: 'Variable weather', icon: '🌡️', cls: 'weather-cloudy' };
}

export function formatTemp(tempC, unit = 'C') {
  if (tempC === null || tempC === undefined || Number.isNaN(Number(tempC))) return '--';
  const val = Number(tempC);
  if (unit === 'F') {
    return `${Math.round((val * 9) / 5 + 32)}°F`;
  }
  return `${Math.round(val)}°C`;
}

export function formatLocalTime(timezone) {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone || 'UTC',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date());
  } catch {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
}

export function formatIsoTime(isoStr) {
  if (!isoStr || !isoStr.includes('T')) return '--';
  const timePart = isoStr.split('T')[1].slice(0, 5);
  return formatTime12h(timePart);
}

export function formatTime12h(hhmm) {
  if (!hhmm || !hhmm.includes(':')) return hhmm || '--';
  const [hStr, mStr] = hhmm.split(':');
  let h = Number(hStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${mStr} ${suffix}`;
}

export function formatDayName(dateStr) {
  if (!dateStr) return '';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', { weekday: 'long' });
}

export function formatShortDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatFullDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatPopulation(pop) {
  const n = Number(pop);
  if (!Number.isFinite(n) || n <= 0) return 'Not available';
  return new Intl.NumberFormat('en-US').format(n);
}

export function todayIsoDate() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysIso(isoDate, days) {
  const d = new Date(`${isoDate}T00:00:00`);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function timeToMinutes(hhmm) {
  if (!hhmm || !hhmm.includes(':')) return 0;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function generateId(prefix = 'id') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildWeatherSuggestions(weather) {
  if (!weather || !weather.current) return [];
  const tips = [];
  const temp = Number(weather.current.temperature_2m);
  const rainProb = Number(weather.current.precipitation_probability ?? weather.daily?.precipitation_probability_max?.[0] ?? 0);
  const wind = Number(weather.current.wind_speed_10m ?? 0);
  const code = Number(weather.current.weather_code ?? 0);

  if (rainProb >= 40 || (code >= 51 && code <= 82) || code >= 95) {
    tips.push('Pack a compact umbrella or waterproof jacket—rain is likely.');
    tips.push('Prioritize indoor museums, cafes, or galleries during peak rain hours.');
  } else {
    tips.push('Low chance of rain—great conditions for outdoor walking tours and landmarks.');
  }

  if (temp >= 28) {
    tips.push('Warm weather ahead: bring breathable clothing, sunscreen, and stay hydrated.');
  } else if (temp <= 10) {
    tips.push('Chilly temperatures: pack layered thermal wear, a warm coat, and gloves.');
  } else {
    tips.push('Mild temperatures: comfortable layers work well for day-to-evening exploring.');
  }

  if (wind >= 25) {
    tips.push('Breezy conditions expected—consider a windbreaker for open waterfronts or viewpoints.');
  }

  return tips;
}
