// Feature 1, 2, 3: Debounced Destination Search, Request Cancellation, Selection & Favourites

import { appState, persistCurrentState, setSelectedDestinationState } from './state.js';
import { fetchGeocodingCities } from './api.js';
import { loadWeatherForDestination } from './weather.js';
import { runCurrencyConversion } from './currency.js';

let globalSearchTimer = null;
let globalSearchController = null;
let pageSearchTimer = null;
let pageSearchController = null;

export function validateSearchQuery(query) {
  const trimmed = String(query || '').trim();
  if (!trimmed) {
    return { valid: false, message: 'Search cannot be empty.' };
  }
  if (trimmed.length < 2) {
    return { valid: false, message: 'Please enter at least two characters to search.' };
  }
  return { valid: true, query: trimmed };
}

export function triggerDebouncedGlobalSearch(rawQuery, onUpdate) {
  clearTimeout(globalSearchTimer);
  const trimmed = String(rawQuery || '').trim();

  if (!trimmed) {
    if (globalSearchController) globalSearchController.abort();
    appState.searchState.query = '';
    appState.searchState.results = [];
    appState.searchState.loading = false;
    appState.searchState.error = null;
    appState.searchState.hasSearched = false;
    onUpdate();
    return;
  }

  if (trimmed.length < 2) {
    appState.searchState.query = trimmed;
    appState.searchState.results = [];
    appState.searchState.loading = false;
    appState.searchState.error = 'Enter at least 2 characters to search.';
    appState.searchState.hasSearched = false;
    onUpdate();
    return;
  }

  appState.searchState.query = trimmed;
  appState.searchState.loading = true;
  appState.searchState.error = null;
  onUpdate();

  globalSearchTimer = setTimeout(async () => {
    if (globalSearchController) globalSearchController.abort();
    globalSearchController = new AbortController();
    try {
      const cities = await fetchGeocodingCities(trimmed, globalSearchController.signal);
      appState.searchState.results = cities;
      appState.searchState.loading = false;
      appState.searchState.hasSearched = true;
      appState.searchState.error = null;
      onUpdate();
    } catch (err) {
      if (err.name === 'AbortError') return;
      appState.searchState.loading = false;
      appState.searchState.hasSearched = true;
      appState.searchState.error = err.message || 'No response received from the destination service.';
      onUpdate();
    }
  }, 350);
}

export function triggerDebouncedPageSearch(rawQuery, onUpdate) {
  clearTimeout(pageSearchTimer);
  const check = validateSearchQuery(rawQuery);
  appState.searchState.query = String(rawQuery || '').trim();

  if (!check.valid) {
    if (pageSearchController) pageSearchController.abort();
    appState.searchState.loading = false;
    appState.searchState.results = [];
    appState.searchState.hasSearched = false;
    appState.searchState.error = check.message;
    onUpdate();
    return;
  }

  appState.searchState.loading = true;
  appState.searchState.error = null;
  onUpdate();

  pageSearchTimer = setTimeout(async () => {
    if (pageSearchController) pageSearchController.abort();
    pageSearchController = new AbortController();
    try {
      const cities = await fetchGeocodingCities(check.query, pageSearchController.signal);
      appState.searchState.results = cities;
      appState.searchState.loading = false;
      appState.searchState.hasSearched = true;
      appState.searchState.error = null;
      onUpdate();
    } catch (err) {
      if (err.name === 'AbortError') return;
      appState.searchState.loading = false;
      appState.searchState.hasSearched = true;
      appState.searchState.error = err.message || 'No response received from the destination service.';
      onUpdate();
    }
  }, 350);
}

export async function selectDestination(dest, onUpdate, notify) {
  if (!dest) return;
  setSelectedDestinationState(dest);
  appState.currentView = 'dashboard';
  appState.loadingStatus.global = true;
  onUpdate();

  // Fetch weather and currency in parallel
  await Promise.allSettled([
    loadWeatherForDestination(dest, onUpdate),
    runCurrencyConversion(
      appState.currencyData.amount || 50000,
      appState.currencyData.from,
      appState.currencyData.to,
      onUpdate
    ),
  ]);

  appState.loadingStatus.global = false;
  onUpdate();
  if (notify) {
    notify(`Loaded ${dest.name}, ${dest.country}`, 'success');
  }
}

export function isDestinationFavourite(dest) {
  if (!dest) return false;
  return appState.favourites.some(
    (f) => f.name === dest.name && f.country === dest.country
  );
}

export function toggleFavouriteDestination(dest, onUpdate, notify) {
  if (!dest) return;
  const idx = appState.favourites.findIndex(
    (f) => f.name === dest.name && f.country === dest.country
  );
  if (idx !== -1) {
    appState.favourites.splice(idx, 1);
    if (notify) notify(`Removed ${dest.name} from favourites`, 'info');
  } else {
    appState.favourites.unshift({ ...dest });
    if (notify) notify(`Added ${dest.name} to favourites`, 'success');
  }
  persistCurrentState();
  onUpdate();
}
