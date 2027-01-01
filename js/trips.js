// Feature 10: Saved Trips Management (Save, Open, Rename, Edit, Duplicate, Delete, Export)

import { appState, persistCurrentState, DEFAULT_PARIS_DESTINATION } from './state.js';
import { generateId, todayIsoDate, addDaysIso } from './utils.js';
import { selectDestination } from './search.js';

export function validateTripForm(values) {
  const errors = {};
  const name = String(values.name || '').trim();
  const startDate = String(values.startDate || '').trim();
  const endDate = String(values.endDate || '').trim();

  if (!name) errors.name = 'Trip name is required.';
  if (!startDate) errors.startDate = 'Start date is required.';
  if (!endDate) errors.endDate = 'End date is required.';
  if (startDate && endDate && endDate < startDate) {
    errors.endDate = 'End date cannot be before the start date.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function saveOrUpdateTrip(formData, editTripId, onUpdate, notify) {
  const now = new Date().toISOString();
  const destinations = appState.workspaceTrip.destinations.length > 0
    ? [...appState.workspaceTrip.destinations]
    : (appState.selectedDestination ? [{ ...appState.selectedDestination }] : []);

  if (editTripId) {
    const idx = appState.savedTrips.findIndex((t) => t.id === editTripId);
    if (idx !== -1) {
      appState.savedTrips[idx] = {
        ...appState.savedTrips[idx],
        name: formData.name.trim(),
        startDate: formData.startDate,
        endDate: formData.endDate,
        notes: String(formData.notes || '').trim(),
      };
      if (appState.activeTripId === editTripId) {
        appState.workspaceTrip.name = formData.name.trim();
        appState.workspaceTrip.startDate = formData.startDate;
        appState.workspaceTrip.endDate = formData.endDate;
        appState.workspaceTrip.notes = String(formData.notes || '').trim();
      }
      persistCurrentState();
      onUpdate();
      if (notify) notify(`Updated trip "${formData.name.trim()}"`, 'success');
      return;
    }
  }

  const newTrip = {
    id: generateId('trip'),
    name: formData.name.trim(),
    destinations,
    startDate: formData.startDate,
    endDate: formData.endDate,
    budget: { ...appState.workspaceTrip.budget },
    activities: [...appState.workspaceTrip.activities],
    notes: String(formData.notes || '').trim(),
    createdAt: now,
  };

  appState.savedTrips.unshift(newTrip);
  appState.activeTripId = newTrip.id;
  appState.workspaceTrip = {
    ...newTrip,
    destinations: [...newTrip.destinations],
    budget: { ...newTrip.budget },
    activities: [...newTrip.activities],
  };

  persistCurrentState();
  onUpdate();
  if (notify) notify(`Saved trip "${newTrip.name}"`, 'success');
}

export async function openSavedTrip(tripId, onUpdate, notify) {
  const trip = appState.savedTrips.find((t) => t.id === tripId);
  if (!trip) return;

  appState.activeTripId = trip.id;
  appState.workspaceTrip = {
    ...trip,
    destinations: [...(trip.destinations || [])],
    budget: { ...(trip.budget || { total: 50000, currency: 'INR' }) },
    activities: [...(trip.activities || [])],
  };
  appState.itineraryFilters = { date: 'all', category: 'all' };
  persistCurrentState();

  const primaryDest = trip.destinations && trip.destinations[0];
  if (primaryDest) {
    await selectDestination(primaryDest, onUpdate, null);
  } else {
    appState.currentView = 'dashboard';
    onUpdate();
  }
  if (notify) notify(`Opened "${trip.name}"`, 'success');
}

export function duplicateSavedTrip(tripId, onUpdate, notify) {
  const orig = appState.savedTrips.find((t) => t.id === tripId);
  if (!orig) return;
  const copy = {
    ...orig,
    id: generateId('trip'),
    name: `${orig.name} (Copy)`,
    destinations: [...(orig.destinations || [])],
    budget: { ...(orig.budget || { total: 0, currency: 'INR' }) },
    activities: (orig.activities || []).map((a) => ({ ...a, id: generateId('act') })),
    createdAt: new Date().toISOString(),
  };
  appState.savedTrips.unshift(copy);
  persistCurrentState();
  onUpdate();
  if (notify) notify(`Duplicated as "${copy.name}"`, 'success');
}

export function deleteSavedTrip(tripId, onUpdate, notify) {
  const target = appState.savedTrips.find((t) => t.id === tripId);
  appState.savedTrips = appState.savedTrips.filter((t) => t.id !== tripId);
  if (appState.activeTripId === tripId) {
    appState.activeTripId = null;
  }
  persistCurrentState();
  onUpdate();
  if (notify && target) notify(`Deleted trip "${target.name}"`, 'info');
}

export function exportTripJson(tripId, notify) {
  const trip = tripId
    ? appState.savedTrips.find((t) => t.id === tripId)
    : appState.workspaceTrip;
  if (!trip) return;
  const blob = new Blob([JSON.stringify(trip, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${trip.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'tripwise-trip'}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  if (notify) notify(`Exported "${trip.name}" as JSON`, 'success');
}

export async function createSampleParisTrip(onUpdate, notify) {
  const d1 = todayIsoDate();
  const d2 = addDaysIso(d1, 1);
  const d3 = addDaysIso(d1, 2);

  const sampleTrip = {
    id: generateId('trip'),
    name: 'Paris 5-Day Getaway',
    destinations: [{ ...DEFAULT_PARIS_DESTINATION }],
    startDate: d1,
    endDate: addDaysIso(d1, 4),
    budget: { total: 120000, currency: 'INR' },
    notes: 'Spring itinerary covering iconic landmarks, local bistros, and Seine river cruise.',
    createdAt: new Date().toISOString(),
    activities: [
      {
        id: generateId('act'),
        title: 'Eiffel Tower Summit Visit',
        date: d1,
        startTime: '09:30',
        endTime: '11:30',
        location: 'Champ de Mars, Paris',
        category: 'Sightseeing',
        cost: 3200,
        notes: 'Book timed-entry tickets online ahead of time.',
      },
      {
        id: generateId('act'),
        title: 'Lunch at Café de Flore',
        date: d1,
        startTime: '12:30',
        endTime: '14:00',
        location: 'Saint-Germain-des-Prés',
        category: 'Food',
        cost: 4500,
        notes: 'Classic French bistro lunch.',
      },
      {
        id: generateId('act'),
        title: 'Navigo Metro Pass & Airport RER',
        date: d1,
        startTime: '08:00',
        endTime: '09:00',
        location: 'CDG to Central Paris',
        category: 'Transport',
        cost: 2800,
        notes: 'Includes metro pass for inner zones.',
      },
      {
        id: generateId('act'),
        title: 'Louvre Museum Guided Tour',
        date: d2,
        startTime: '10:00',
        endTime: '13:00',
        location: 'Rue de Rivoli, Paris',
        category: 'Sightseeing',
        cost: 2600,
        notes: 'Enter via Carrousel du Louvre to skip main pyramid queue.',
      },
      {
        id: generateId('act'),
        title: 'Le Marais Boutique Walk',
        date: d3,
        startTime: '15:00',
        endTime: '17:30',
        location: 'Le Marais District',
        category: 'Shopping',
        cost: 8500,
        notes: 'Explore vintage shops and local bakeries.',
      },
    ],
  };

  appState.savedTrips.unshift(sampleTrip);
  await openSavedTrip(sampleTrip.id, onUpdate, notify);
}
