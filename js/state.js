// Central Application State Management

import { todayIsoDate, addDaysIso, getCurrencyForCountry } from './utils.js';
import { savePersistedData } from './storage.js';

export const DEFAULT_PARIS_DESTINATION = {
  id: '2988507',
  name: 'Paris',
  country: 'France',
  country_code: 'FR',
  admin1: 'Île-de-France',
  latitude: 48.85341,
  longitude: 2.3488,
  timezone: 'Europe/Paris',
  population: 2138551,
};

export const appState = {
  currentView: 'dashboard', // dashboard | search | itinerary | trips | compare | settings
  selectedDestination: null,
  weatherData: null,
  currencyData: {
    amount: 50000,
    from: 'INR',
    to: 'EUR',
    convertedAmount: null,
    rate: null,
    date: null,
  },
  // Working trip workspace (synced with activeTrip if saved)
  workspaceTrip: {
    id: null,
    name: 'Paris Trip Draft',
    destinations: [],
    startDate: todayIsoDate(),
    endDate: addDaysIso(todayIsoDate(), 4),
    budget: { total: 50000, currency: 'INR' },
    activities: [],
    notes: '',
    createdAt: null,
  },
  savedTrips: [],
  activeTripId: null,
  favourites: [],
  searchState: {
    query: '',
    results: [],
    loading: false,
    error: null,
    hasSearched: false,
  },
  compareState: {
    destA: null,
    destB: null,
    weatherA: null,
    weatherB: null,
    loadingA: false,
    loadingB: false,
    errorA: null,
    errorB: null,
    rateAB: null,
    rateLoading: false,
    rateError: null,
    searchResultsA: [],
    searchResultsB: [],
    searchingA: false,
    searchingB: false,
  },
  itineraryFilters: {
    date: 'all',
    category: 'all',
  },
  modal: {
    open: false,
    type: null, // activity | activityDetail | trip | confirm
    payload: null,
  },
  loadingStatus: {
    weather: false,
    currency: false,
    global: false,
  },
  errorStatus: {
    weather: null,
    currency: null,
  },
  preferences: {
    theme: 'light',
    defaultCurrency: 'INR',
    tempUnit: 'C',
  },
};

export function persistCurrentState() {
  savePersistedData({
    savedTrips: appState.savedTrips,
    favourites: appState.favourites,
    lastSelectedTripId: appState.activeTripId,
    theme: appState.preferences.theme,
    defaultCurrency: appState.preferences.defaultCurrency,
    tempUnit: appState.preferences.tempUnit,
  });
}

export function syncWorkspaceToSavedTrip() {
  if (!appState.activeTripId) return;
  const idx = appState.savedTrips.findIndex((t) => t.id === appState.activeTripId);
  if (idx !== -1) {
    appState.savedTrips[idx] = {
      ...appState.savedTrips[idx],
      name: appState.workspaceTrip.name,
      destinations: [...appState.workspaceTrip.destinations],
      startDate: appState.workspaceTrip.startDate,
      endDate: appState.workspaceTrip.endDate,
      budget: { ...appState.workspaceTrip.budget },
      activities: [...appState.workspaceTrip.activities],
      notes: appState.workspaceTrip.notes,
    };
    persistCurrentState();
  }
}

export function setSelectedDestinationState(dest) {
  appState.selectedDestination = dest;
  const destCurrency = getCurrencyForCountry(dest.country_code);
  appState.currencyData.from = appState.preferences.defaultCurrency || 'INR';
  appState.currencyData.to = destCurrency === appState.currencyData.from
    ? (appState.currencyData.from === 'USD' ? 'EUR' : 'USD')
    : destCurrency;

  // Ensure destination is tracked in workspaceTrip destinations
  const exists = appState.workspaceTrip.destinations.some(
    (d) => d.name === dest.name && d.country === dest.country
  );
  if (!exists) {
    if (!appState.activeTripId && appState.workspaceTrip.activities.length === 0) {
      appState.workspaceTrip.destinations = [dest];
      appState.workspaceTrip.name = `${dest.name} Trip`;
    } else {
      appState.workspaceTrip.destinations.push(dest);
    }
  }
  syncWorkspaceToSavedTrip();
}
