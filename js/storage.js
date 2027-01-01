// LocalStorage persistence layer with corruption recovery

const STORAGE_KEY = 'tripwise_app_data_v1';

export function getDefaultPersistedData() {
  return {
    savedTrips: [],
    favourites: [],
    lastSelectedTripId: null,
    theme: 'light',
    defaultCurrency: 'INR',
    tempUnit: 'C',
  };
}

function sanitizePersistedData(raw) {
  const defaults = getDefaultPersistedData();
  if (!raw || typeof raw !== 'object') return defaults;

  const savedTrips = Array.isArray(raw.savedTrips)
    ? raw.savedTrips.filter((t) => t && typeof t === 'object' && typeof t.id === 'string' && typeof t.name === 'string')
        .map((t) => ({
          ...t,
          destinations: Array.isArray(t.destinations) ? t.destinations : [],
          activities: Array.isArray(t.activities) ? t.activities : [],
          budget: t.budget && typeof t.budget === 'object'
            ? { total: Number(t.budget.total) || 0, currency: t.budget.currency || 'INR' }
            : { total: 0, currency: 'INR' },
          notes: typeof t.notes === 'string' ? t.notes : '',
        }))
    : [];

  const favourites = Array.isArray(raw.favourites)
    ? raw.favourites.filter((f) => f && typeof f === 'object' && typeof f.name === 'string' && Number.isFinite(Number(f.latitude)))
    : [];

  return {
    savedTrips,
    favourites,
    lastSelectedTripId: typeof raw.lastSelectedTripId === 'string' ? raw.lastSelectedTripId : null,
    theme: raw.theme === 'dark' ? 'dark' : 'light',
    defaultCurrency: typeof raw.defaultCurrency === 'string' ? raw.defaultCurrency : 'INR',
    tempUnit: raw.tempUnit === 'F' ? 'F' : 'C',
  };
}

export function loadPersistedData() {
  try {
    const rawStr = window.localStorage.getItem(STORAGE_KEY);
    if (!rawStr) {
      return { data: getDefaultPersistedData(), corrupted: false };
    }
    const parsed = JSON.parse(rawStr);
    return { data: sanitizePersistedData(parsed), corrupted: false };
  } catch {
    // Gracefully recover from invalid/corrupted LocalStorage JSON
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    return { data: getDefaultPersistedData(), corrupted: true };
  }
}

export function savePersistedData(payload) {
  try {
    const clean = sanitizePersistedData(payload);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    return true;
  } catch {
    return false;
  }
}

export function clearPersistedData() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
