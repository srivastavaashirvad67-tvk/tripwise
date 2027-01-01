// Application Entry Point: Load persisted data, initialize UI, and bind events

import { appState, DEFAULT_PARIS_DESTINATION } from './state.js';
import { loadPersistedData } from './storage.js';
import { formatLocalTime } from './utils.js';
import { renderApp, showToast } from './render.js';
import { bindAppEvents } from './events.js';
import { selectDestination } from './search.js';

async function initTripWise() {
  const { data, corrupted } = loadPersistedData();

  appState.savedTrips = data.savedTrips;
  appState.favourites = data.favourites;
  appState.activeTripId = data.lastSelectedTripId;
  appState.preferences.theme = data.theme;
  appState.preferences.defaultCurrency = data.defaultCurrency;
  appState.preferences.tempUnit = data.tempUnit;

  bindAppEvents();

  if (corrupted) {
    showToast('Recovered from invalid LocalStorage data with fresh defaults.', 'warning');
  }

  // Restore last selected saved trip if available, otherwise load Paris default scenario
  const lastTrip = appState.savedTrips.find((t) => t.id === appState.activeTripId);
  if (lastTrip) {
    appState.workspaceTrip = {
      ...lastTrip,
      destinations: [...(lastTrip.destinations || [])],
      budget: { ...(lastTrip.budget || { total: 50000, currency: data.defaultCurrency }) },
      activities: [...(lastTrip.activities || [])],
    };
    const primaryDest = lastTrip.destinations[0] || DEFAULT_PARIS_DESTINATION;
    await selectDestination(primaryDest, renderApp, null);
  } else {
    appState.activeTripId = null;
    await selectDestination({ ...DEFAULT_PARIS_DESTINATION }, renderApp, null);
  }

  // Update live local clock every 30 seconds without re-rendering whole workspace
  setInterval(() => {
    const clockEl = document.getElementById('dashboard-local-time');
    if (clockEl && appState.selectedDestination) {
      clockEl.textContent = `🕒 ${formatLocalTime(appState.selectedDestination.timezone)}`;
    }
  }, 30000);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initTripWise);
} else {
  initTripWise();
}
