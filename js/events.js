// Event Handling & Event Delegation Layer (Zero Inline Handlers)

import { appState, persistCurrentState, DEFAULT_PARIS_DESTINATION } from './state.js';
import { clearPersistedData } from './storage.js';
import { renderApp, renderGlobalSearchDropdown, renderModal, showToast } from './render.js';
import {
  triggerDebouncedGlobalSearch,
  triggerDebouncedPageSearch,
  selectDestination,
  toggleFavouriteDestination,
} from './search.js';
import { loadWeatherForDestination } from './weather.js';
import {
  validateCurrencyForm,
  runCurrencyConversion,
  validateBudgetForm,
  updateTripBudget,
} from './currency.js';
import {
  validateActivityForm,
  findOverlappingActivities,
  saveActivityItem,
  deleteActivityItem,
  reorderActivityByDrop,
} from './itinerary.js';
import {
  validateTripForm,
  saveOrUpdateTrip,
  openSavedTrip,
  duplicateSavedTrip,
  deleteSavedTrip,
  exportTripJson,
  createSampleParisTrip,
} from './trips.js';
import {
  triggerCompareSearch,
  selectCompareDestination,
  loadCompareSlotWeather,
  refreshBothCompareDestinations,
} from './compare.js';

let draggedActivityId = null;

function openModal(type, payload = {}) {
  appState.modal = { open: true, type, payload };
  renderModal();
}

function closeModal() {
  appState.modal = { open: false, type: null, payload: null };
  renderModal();
}

function closeMobileSidebar() {
  const sidebar = document.getElementById('app-sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  const menuBtn = document.getElementById('mobile-menu-btn');
  if (sidebar) sidebar.classList.remove('open');
  if (backdrop) backdrop.classList.add('hidden');
  if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
}

function clearFormErrors(container) {
  container.querySelectorAll('.form-error').forEach((el) => { el.textContent = ''; });
  container.querySelectorAll('.invalid').forEach((el) => { el.classList.remove('invalid'); });
}

export function bindAppEvents() {
  const globalSearchInput = document.getElementById('global-search-input');
  const globalDropdown = document.getElementById('global-search-dropdown');

  // 1. Global debounced search input
  if (globalSearchInput) {
    globalSearchInput.addEventListener('input', (e) => {
      triggerDebouncedGlobalSearch(e.target.value, () => {
        renderGlobalSearchDropdown();
      });
    });

    globalSearchInput.addEventListener('focus', () => {
      if (appState.searchState.query) renderGlobalSearchDropdown();
    });
  }

  // Close search dropdown on outside click
  document.addEventListener('click', (e) => {
    if (globalDropdown && !e.target.closest('.header-search-wrap')) {
      globalDropdown.classList.add('hidden');
    }
  });

  // Mobile sidebar toggle
  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  const sidebarBackdrop = document.getElementById('sidebar-backdrop');
  if (mobileMenuBtn) {
    mobileMenuBtn.addEventListener('click', () => {
      const sidebar = document.getElementById('app-sidebar');
      const isOpen = sidebar.classList.toggle('open');
      sidebarBackdrop.classList.toggle('hidden', !isOpen);
      mobileMenuBtn.setAttribute('aria-expanded', String(isOpen));
    });
  }
  if (sidebarBackdrop) {
    sidebarBackdrop.addEventListener('click', closeMobileSidebar);
  }

  // Theme toggle
  const themeBtn = document.getElementById('theme-toggle-btn');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      appState.preferences.theme = appState.preferences.theme === 'dark' ? 'light' : 'dark';
      persistCurrentState();
      renderApp();
      showToast(`Switched to ${appState.preferences.theme} mode`, 'info');
    });
  }

  // Header refresh button
  const refreshBtn = document.getElementById('header-refresh-btn');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', async () => {
      if (!appState.selectedDestination) return;
      showToast('Refreshing live weather and exchange rates...', 'info');
      await Promise.allSettled([
        loadWeatherForDestination(appState.selectedDestination, renderApp),
        runCurrencyConversion(
          appState.currencyData.amount || 50000,
          appState.currencyData.from,
          appState.currencyData.to,
          renderApp
        ),
      ]);
      showToast('Remote data refreshed', 'success');
    });
  }

  // Sidebar Save Current Trip button
  const sidebarSaveBtn = document.getElementById('sidebar-save-trip-btn');
  if (sidebarSaveBtn) {
    sidebarSaveBtn.addEventListener('click', () => {
      closeMobileSidebar();
      openModal('trip', { trip: appState.workspaceTrip, editTripId: appState.activeTripId || '' });
    });
  }

  // Modal close button & backdrop click
  const modalCloseBtn = document.getElementById('modal-close-btn');
  const modalOverlay = document.getElementById('modal-overlay');
  if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeModal);
  if (modalOverlay) {
    modalOverlay.addEventListener('click', (e) => {
      if (e.target === modalOverlay) closeModal();
    });
  }

  // Keyboard events (Escape to close modal/dropdown)
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (appState.modal.open) closeModal();
      if (globalDropdown) globalDropdown.classList.add('hidden');
      closeMobileSidebar();
    }
  });

  // 2. Delegated Click Events across the entire application
  document.addEventListener('click', async (e) => {
    // Navigation buttons
    const navBtn = e.target.closest('[data-nav]');
    if (navBtn) {
      appState.currentView = navBtn.dataset.nav;
      closeMobileSidebar();
      renderApp();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.dataset.action;

    if (action === 'close-modal') {
      closeModal();
      return;
    }

    if (action === 'select-city') {
      try {
        const city = JSON.parse(actionEl.dataset.city);
        if (globalDropdown) globalDropdown.classList.add('hidden');
        if (globalSearchInput) globalSearchInput.value = '';
        await selectDestination(city, renderApp, showToast);
      } catch {
        showToast('Could not select destination', 'error');
      }
      return;
    }

    if (action === 'toggle-favourite') {
      toggleFavouriteDestination(appState.selectedDestination, renderApp, showToast);
      return;
    }

    if (action === 'toggle-city-fav') {
      try {
        const city = JSON.parse(actionEl.dataset.city);
        toggleFavouriteDestination(city, renderApp, showToast);
      } catch {
        // ignore
      }
      return;
    }

    if (action === 'add-to-compare') {
      if (!appState.selectedDestination) return;
      appState.currentView = 'compare';
      if (!appState.compareState.destA) {
        await selectCompareDestination('A', appState.selectedDestination, renderApp);
      } else {
        await selectCompareDestination('B', appState.selectedDestination, renderApp);
      }
      return;
    }

    if (action === 'retry-weather') {
      if (appState.selectedDestination) {
        await loadWeatherForDestination(appState.selectedDestination, renderApp);
      }
      return;
    }

    if (action === 'retry-currency') {
      await runCurrencyConversion(
        appState.currencyData.amount,
        appState.currencyData.from,
        appState.currencyData.to,
        renderApp
      );
      return;
    }

    if (action === 'swap-currencies') {
      const prevFrom = appState.currencyData.from;
      appState.currencyData.from = appState.currencyData.to;
      appState.currencyData.to = prevFrom;
      await runCurrencyConversion(
        appState.currencyData.amount,
        appState.currencyData.from,
        appState.currencyData.to,
        renderApp
      );
      return;
    }

    if (action === 'retry-search') {
      triggerDebouncedPageSearch(appState.searchState.query, renderApp);
      return;
    }

    if (action === 'open-add-activity') {
      openModal('activity', { activity: null });
      return;
    }

    if (action === 'view-activity') {
      const act = appState.workspaceTrip.activities.find((a) => a.id === actionEl.dataset.id);
      if (act) openModal('activityDetail', { activity: act });
      return;
    }

    if (action === 'edit-activity') {
      const act = appState.workspaceTrip.activities.find((a) => a.id === actionEl.dataset.id);
      if (act) openModal('activity', { activity: act });
      return;
    }

    if (action === 'delete-activity') {
      const actId = actionEl.dataset.id;
      const act = appState.workspaceTrip.activities.find((a) => a.id === actId);
      openModal('confirm', {
        title: 'Delete Activity',
        message: `Are you sure you want to delete "${act ? act.title : 'this activity'}"?`,
        confirmLabel: 'Delete',
        onConfirm: () => {
          deleteActivityItem(actId, renderApp, showToast);
          closeModal();
        },
      });
      return;
    }

    if (action === 'reset-itinerary-filters') {
      appState.itineraryFilters = { date: 'all', category: 'all' };
      renderApp();
      return;
    }

    if (action === 'print-itinerary') {
      window.print();
      return;
    }

    if (action === 'open-save-trip-modal') {
      openModal('trip', { trip: appState.workspaceTrip, editTripId: appState.activeTripId || '' });
      return;
    }

    if (action === 'open-trip') {
      await openSavedTrip(actionEl.dataset.id, renderApp, showToast);
      return;
    }

    if (action === 'edit-trip') {
      const trip = appState.savedTrips.find((t) => t.id === actionEl.dataset.id);
      if (trip) openModal('trip', { trip, editTripId: trip.id });
      return;
    }

    if (action === 'duplicate-trip') {
      duplicateSavedTrip(actionEl.dataset.id, renderApp, showToast);
      return;
    }

    if (action === 'delete-trip') {
      const tripId = actionEl.dataset.id;
      const trip = appState.savedTrips.find((t) => t.id === tripId);
      openModal('confirm', {
        title: 'Delete Saved Trip',
        message: `Delete "${trip ? trip.name : 'this trip'}" permanently from LocalStorage?`,
        confirmLabel: 'Delete Trip',
        onConfirm: () => {
          deleteSavedTrip(tripId, renderApp, showToast);
          closeModal();
        },
      });
      return;
    }

    if (action === 'export-trip') {
      exportTripJson(actionEl.dataset.id, showToast);
      return;
    }

    if (action === 'export-active-trip') {
      exportTripJson(null, showToast);
      return;
    }

    if (action === 'load-sample-trip') {
      await createSampleParisTrip(renderApp, showToast);
      return;
    }

    if (action === 'select-compare-city') {
      try {
        const city = JSON.parse(actionEl.dataset.city);
        await selectCompareDestination(actionEl.dataset.slot, city, renderApp);
      } catch {
        // ignore
      }
      return;
    }

    if (action === 'retry-compare') {
      await loadCompareSlotWeather(actionEl.dataset.slot, renderApp);
      return;
    }

    if (action === 'refresh-compare') {
      await refreshBothCompareDestinations(renderApp);
      showToast('Comparison refreshed', 'success');
      return;
    }

    if (action === 'compare-paris-london') {
      const london = {
        id: '2643743',
        name: 'London',
        country: 'United Kingdom',
        country_code: 'GB',
        admin1: 'England',
        latitude: 51.50853,
        longitude: -0.12574,
        timezone: 'Europe/London',
        population: 8961989,
      };
      appState.compareState.destA = { ...DEFAULT_PARIS_DESTINATION };
      appState.compareState.destB = london;
      renderApp();
      await refreshBothCompareDestinations(renderApp);
      return;
    }

    if (action === 'clear-all-storage') {
      openModal('confirm', {
        title: 'Clear All Stored Data',
        message: 'This will remove all saved trips, favourites, and preferences from LocalStorage.',
        confirmLabel: 'Clear Everything',
        onConfirm: () => {
          clearPersistedData();
          appState.savedTrips = [];
          appState.favourites = [];
          appState.activeTripId = null;
          appState.workspaceTrip.activities = [];
          persistCurrentState();
          closeModal();
          renderApp();
          showToast('LocalStorage cleared', 'info');
        },
      });
      return;
    }

    if (action === 'confirm-modal-ok') {
      if (appState.modal.payload && typeof appState.modal.payload.onConfirm === 'function') {
        appState.modal.payload.onConfirm();
      }
    }
  });

  // 3. Delegated Input Events (Search page & Compare inputs)
  document.addEventListener('input', (e) => {
    if (e.target.id === 'page-search-input') {
      triggerDebouncedPageSearch(e.target.value, renderApp);
      return;
    }
    if (e.target.dataset.compareSearch) {
      triggerCompareSearch(e.target.dataset.compareSearch, e.target.value, renderApp);
    }
  });

  // 4. Delegated Change Events (Filters & Settings)
  document.addEventListener('change', (e) => {
    if (e.target.id === 'itinerary-filter-date') {
      appState.itineraryFilters.date = e.target.value;
      renderApp();
      return;
    }
    if (e.target.id === 'itinerary-filter-category') {
      appState.itineraryFilters.category = e.target.value;
      renderApp();
      return;
    }
    if (e.target.id === 'setting-theme') {
      appState.preferences.theme = e.target.value === 'dark' ? 'dark' : 'light';
      persistCurrentState();
      renderApp();
      return;
    }
    if (e.target.id === 'setting-temp-unit') {
      appState.preferences.tempUnit = e.target.value === 'F' ? 'F' : 'C';
      persistCurrentState();
      renderApp();
      return;
    }
    if (e.target.id === 'setting-default-currency') {
      appState.preferences.defaultCurrency = e.target.value;
      persistCurrentState();
      renderApp();
      showToast(`Default currency set to ${e.target.value}`, 'success');
    }
  });

  // 5. Delegated Submit Events (All Forms with Validation)
  document.addEventListener('submit', async (e) => {
    const form = e.target;

    if (form.id === 'page-search-form') {
      e.preventDefault();
      const input = document.getElementById('page-search-input');
      triggerDebouncedPageSearch(input ? input.value : '', renderApp);
      return;
    }

    if (form.id === 'currency-converter-form') {
      e.preventDefault();
      clearFormErrors(form);
      const amount = document.getElementById('currency-amount-input')?.value;
      const from = document.getElementById('currency-from-select')?.value;
      const to = document.getElementById('currency-to-select')?.value;

      const check = validateCurrencyForm(amount, from, to);
      if (!check.valid) {
        Object.entries(check.errors).forEach(([field, msg]) => {
          const errEl = document.getElementById(`err-currency-${field}`);
          if (errEl) errEl.textContent = msg;
        });
        return;
      }

      await runCurrencyConversion(check.amount, from, to, renderApp);
      return;
    }

    if (form.id === 'budget-update-form') {
      e.preventDefault();
      clearFormErrors(form);
      const total = document.getElementById('budget-total-input')?.value;
      const currency = document.getElementById('budget-currency-select')?.value;
      const check = validateBudgetForm(total, currency);
      if (!check.valid) {
        const errEl = document.getElementById('err-budget-total');
        if (errEl) errEl.textContent = check.errors.total || check.errors.currency;
        return;
      }
      updateTripBudget(check.total, currency, renderApp, showToast);
      return;
    }

    if (form.id === 'activity-modal-form') {
      e.preventDefault();
      clearFormErrors(form);
      const fd = new FormData(form);
      const values = {
        title: fd.get('title'),
        date: fd.get('date'),
        startTime: fd.get('startTime'),
        endTime: fd.get('endTime'),
        location: fd.get('location'),
        category: fd.get('category'),
        cost: fd.get('cost'),
        notes: fd.get('notes'),
      };

      const check = validateActivityForm(values);
      if (!check.valid) {
        Object.entries(check.errors).forEach(([field, msg]) => {
          const errEl = document.getElementById(`err-act-${field}`);
          if (errEl) errEl.textContent = msg;
        });
        return;
      }

      const editId = form.dataset.editId || null;
      const overlaps = findOverlappingActivities(values, editId);
      const warningBox = document.getElementById('activity-overlap-warning');

      if (overlaps.length > 0 && form.dataset.overlapConfirmed !== 'true') {
        const names = overlaps.map((o) => `"${o.title}" (${o.startTime}–${o.endTime})`).join(', ');
        if (warningBox) {
          warningBox.classList.remove('hidden');
          warningBox.innerHTML = `<div><strong>Time Overlap Detected:</strong> This activity overlaps with ${names}. Adjust the time or click Submit again to save anyway.</div>`;
        }
        form.dataset.overlapConfirmed = 'true';
        return;
      }

      saveActivityItem(values, editId, renderApp, showToast);
      closeModal();
      return;
    }

    if (form.id === 'trip-modal-form') {
      e.preventDefault();
      clearFormErrors(form);
      const fd = new FormData(form);
      const values = {
        name: fd.get('name'),
        startDate: fd.get('startDate'),
        endDate: fd.get('endDate'),
        notes: fd.get('notes'),
      };
      const check = validateTripForm(values);
      if (!check.valid) {
        Object.entries(check.errors).forEach(([field, msg]) => {
          const errEl = document.getElementById(`err-trip-${field}`);
          if (errEl) errEl.textContent = msg;
        });
        return;
      }
      const editTripId = form.dataset.editTripId || null;
      saveOrUpdateTrip(values, editTripId, renderApp, showToast);
      closeModal();
    }
  });

  // 6. Drag-and-Drop Events for Itinerary Ordering
  document.addEventListener('dragstart', (e) => {
    const card = e.target.closest('.activity-card[draggable="true"]');
    if (!card) return;
    draggedActivityId = card.dataset.activityId;
    card.classList.add('dragging');
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', draggedActivityId);
    }
  });

  document.addEventListener('dragend', (e) => {
    const card = e.target.closest('.activity-card');
    if (card) card.classList.remove('dragging');
    draggedActivityId = null;
  });

  document.addEventListener('dragover', (e) => {
    const dropZone = e.target.closest('.day-activities-list, .activity-card[draggable="true"]');
    if (dropZone && draggedActivityId) {
      e.preventDefault();
    }
  });

  document.addEventListener('drop', (e) => {
    if (!draggedActivityId) return;
    const targetCard = e.target.closest('.activity-card[draggable="true"]');
    const targetList = e.target.closest('.day-activities-list');
    if (!targetCard && !targetList) return;
    e.preventDefault();
    const targetId = targetCard ? targetCard.dataset.activityId : null;
    const targetDate = targetCard ? targetCard.dataset.activityDate : targetList?.dataset.dropDate;
    reorderActivityByDrop(draggedActivityId, targetId, targetDate, renderApp, showToast);
    draggedActivityId = null;
  });
}
