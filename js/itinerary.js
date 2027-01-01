// Feature 6 & 7: Itinerary Builder, Overlapping Activity Detection & Drag-and-Drop

import { appState, syncWorkspaceToSavedTrip } from './state.js';
import { generateId, timeToMinutes } from './utils.js';

export function validateActivityForm(formValues) {
  const errors = {};
  const title = String(formValues.title || '').trim();
  const date = String(formValues.date || '').trim();
  const startTime = String(formValues.startTime || '').trim();
  const endTime = String(formValues.endTime || '').trim();
  const location = String(formValues.location || '').trim();
  const costVal = formValues.cost === '' || formValues.cost === undefined ? 0 : Number(formValues.cost);

  if (!title) errors.title = 'Activity title is required.';
  if (!date) errors.date = 'Date is required.';
  if (!startTime) errors.startTime = 'Start time is required.';
  if (!endTime) errors.endTime = 'End time is required.';
  if (startTime && endTime && timeToMinutes(endTime) <= timeToMinutes(startTime)) {
    errors.endTime = 'End time must be after start time.';
  }
  if (Number.isNaN(costVal) || costVal < 0) {
    errors.cost = 'Estimated cost cannot be negative.';
  }
  if (!location) {
    errors.location = 'Location cannot be empty.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function findOverlappingActivities(candidate, excludeId = null) {
  const cStart = timeToMinutes(candidate.startTime);
  const cEnd = timeToMinutes(candidate.endTime);

  return appState.workspaceTrip.activities.filter((act) => {
    if (excludeId && act.id === excludeId) return false;
    if (act.date !== candidate.date) return false;
    const aStart = timeToMinutes(act.startTime);
    const aEnd = timeToMinutes(act.endTime);
    // Overlap exists if start < otherEnd AND end > otherStart
    return cStart < aEnd && cEnd > aStart;
  });
}

export function getAllOverlappingIds() {
  const overlapIds = new Set();
  const acts = appState.workspaceTrip.activities;
  for (let i = 0; i < acts.length; i++) {
    for (let j = i + 1; j < acts.length; j++) {
      if (acts[i].date !== acts[j].date) continue;
      const s1 = timeToMinutes(acts[i].startTime);
      const e1 = timeToMinutes(acts[i].endTime);
      const s2 = timeToMinutes(acts[j].startTime);
      const e2 = timeToMinutes(acts[j].endTime);
      if (s1 < e2 && e1 > s2) {
        overlapIds.add(acts[i].id);
        overlapIds.add(acts[j].id);
      }
    }
  }
  return overlapIds;
}

export function saveActivityItem(activityData, editId, onUpdate, notify) {
  const clean = {
    id: editId || generateId('act'),
    title: activityData.title.trim(),
    date: activityData.date,
    startTime: activityData.startTime,
    endTime: activityData.endTime,
    location: activityData.location.trim(),
    category: activityData.category || 'Sightseeing',
    cost: Number(activityData.cost) || 0,
    notes: String(activityData.notes || '').trim(),
  };

  if (editId) {
    const idx = appState.workspaceTrip.activities.findIndex((a) => a.id === editId);
    if (idx !== -1) {
      appState.workspaceTrip.activities[idx] = clean;
    }
    if (notify) notify(`Updated "${clean.title}"`, 'success');
  } else {
    appState.workspaceTrip.activities.push(clean);
    if (notify) notify(`Added "${clean.title}" to itinerary`, 'success');
  }

  syncWorkspaceToSavedTrip();
  onUpdate();
}

export function deleteActivityItem(activityId, onUpdate, notify) {
  const target = appState.workspaceTrip.activities.find((a) => a.id === activityId);
  appState.workspaceTrip.activities = appState.workspaceTrip.activities.filter((a) => a.id !== activityId);
  syncWorkspaceToSavedTrip();
  onUpdate();
  if (notify && target) notify(`Deleted "${target.title}"`, 'info');
}

export function reorderActivityByDrop(draggedId, targetId, targetDate, onUpdate, notify) {
  if (!draggedId || draggedId === targetId) return;
  const list = appState.workspaceTrip.activities;
  const draggedIdx = list.findIndex((a) => a.id === draggedId);
  if (draggedIdx === -1) return;

  const [dragged] = list.splice(draggedIdx, 1);
  if (targetDate && dragged.date !== targetDate) {
    dragged.date = targetDate;
  }

  if (targetId) {
    const targetIdx = list.findIndex((a) => a.id === targetId);
    if (targetIdx !== -1) {
      list.splice(targetIdx, 0, dragged);
    } else {
      list.push(dragged);
    }
  } else {
    list.push(dragged);
  }

  syncWorkspaceToSavedTrip();
  onUpdate();
  if (notify) notify('Itinerary order updated', 'info');
}

export function getFilteredGroupedItinerary() {
  const { date, category } = appState.itineraryFilters;
  const filtered = appState.workspaceTrip.activities
    .filter((act) => (date === 'all' ? true : act.date === date))
    .filter((act) => (category === 'all' ? true : act.category === category));

  const grouped = {};
  filtered.forEach((act) => {
    if (!grouped[act.date]) grouped[act.date] = [];
    grouped[act.date].push(act);
  });

  const sortedDates = Object.keys(grouped).sort();
  return sortedDates.map((d) => {
    const items = grouped[d].sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
    const dayCost = items.reduce((sum, item) => sum + (Number(item.cost) || 0), 0);
    return { date: d, items, dayCost };
  });
}
