// Feature 9: Parallel Destination Comparison with Independent Loading & Error States

import { appState } from './state.js';
import { fetchGeocodingCities, fetchWeatherForecast, fetchCurrencyConversion } from './api.js';
import { getCurrencyForCountry } from './utils.js';

const compareTimers = { A: null, B: null };
const compareControllers = { A: null, B: null };

export function triggerCompareSearch(slot, rawQuery, onUpdate) {
  const key = slot === 'A' ? 'A' : 'B';
  clearTimeout(compareTimers[key]);
  const trimmed = String(rawQuery || '').trim();

  if (trimmed.length < 2) {
    appState.compareState[`searchResults${key}`] = [];
    appState.compareState[`searching${key}`] = false;
    onUpdate();
    return;
  }

  appState.compareState[`searching${key}`] = true;
  onUpdate();

  compareTimers[key] = setTimeout(async () => {
    if (compareControllers[key]) compareControllers[key].abort();
    compareControllers[key] = new AbortController();
    try {
      const results = await fetchGeocodingCities(trimmed, compareControllers[key].signal);
      appState.compareState[`searchResults${key}`] = results;
      appState.compareState[`searching${key}`] = false;
      onUpdate();
    } catch (err) {
      if (err.name === 'AbortError') return;
      appState.compareState[`searchResults${key}`] = [];
      appState.compareState[`searching${key}`] = false;
      onUpdate();
    }
  }, 320);
}

export async function loadCompareSlotWeather(slot, onUpdate) {
  const key = slot === 'A' ? 'A' : 'B';
  const dest = appState.compareState[`dest${key}`];
  if (!dest) return;

  appState.compareState[`loading${key}`] = true;
  appState.compareState[`error${key}`] = null;
  onUpdate();

  try {
    const weather = await fetchWeatherForecast(dest.latitude, dest.longitude);
    appState.compareState[`weather${key}`] = weather;
    appState.compareState[`loading${key}`] = false;
    appState.compareState[`error${key}`] = null;
    onUpdate();
  } catch (err) {
    appState.compareState[`loading${key}`] = false;
    appState.compareState[`error${key}`] = err.message || `Failed to load weather for ${dest.name}.`;
    onUpdate();
  }
}

export async function loadCompareCurrencyRate(onUpdate) {
  const { destA, destB } = appState.compareState;
  if (!destA || !destB) return;
  const curA = getCurrencyForCountry(destA.country_code);
  const curB = getCurrencyForCountry(destB.country_code);

  appState.compareState.rateLoading = true;
  appState.compareState.rateError = null;
  onUpdate();

  try {
    const res = await fetchCurrencyConversion(1, curA, curB);
    appState.compareState.rateAB = {
      from: curA,
      to: curB,
      rate: res.unitRate,
      date: res.date,
    };
    appState.compareState.rateLoading = false;
    onUpdate();
  } catch (err) {
    appState.compareState.rateLoading = false;
    appState.compareState.rateError = err.message || 'Exchange rate unavailable.';
    onUpdate();
  }
}

export async function selectCompareDestination(slot, dest, onUpdate) {
  const key = slot === 'A' ? 'A' : 'B';
  appState.compareState[`dest${key}`] = dest;
  appState.compareState[`searchResults${key}`] = [];
  onUpdate();

  const tasks = [loadCompareSlotWeather(key, onUpdate)];
  if (appState.compareState.destA && appState.compareState.destB) {
    tasks.push(loadCompareCurrencyRate(onUpdate));
  }
  await Promise.allSettled(tasks);
}

export async function refreshBothCompareDestinations(onUpdate) {
  const tasks = [];
  if (appState.compareState.destA) tasks.push(loadCompareSlotWeather('A', onUpdate));
  if (appState.compareState.destB) tasks.push(loadCompareSlotWeather('B', onUpdate));
  if (appState.compareState.destA && appState.compareState.destB) {
    tasks.push(loadCompareCurrencyRate(onUpdate));
  }
  await Promise.allSettled(tasks);
}
