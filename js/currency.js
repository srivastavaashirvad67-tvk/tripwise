// Feature 5 & 8: Currency Converter & Budget Management Analytics

import { appState, syncWorkspaceToSavedTrip } from './state.js';
import { fetchCurrencyConversion } from './api.js';
import { BUDGET_CATEGORIES, mapActivityCategoryToBudget } from './utils.js';

let currencyAbortController = null;

export function validateCurrencyForm(amountStr, from, to) {
  const errors = {};
  const trimmed = String(amountStr ?? '').trim();

  if (!trimmed) {
    errors.amount = 'Amount cannot be empty.';
  } else if (Number.isNaN(Number(trimmed))) {
    errors.amount = 'Amount must be numeric.';
  } else if (Number(trimmed) <= 0) {
    errors.amount = 'Amount must be greater than zero.';
  }

  if (!from) {
    errors.from = 'Source currency must be selected.';
  }
  if (!to) {
    errors.to = 'Destination currency must be selected.';
  }
  if (from && to && from === to) {
    errors.to = 'Source and destination currencies should not be identical.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    amount: Number(trimmed),
  };
}

export async function runCurrencyConversion(amount, from, to, onUpdate) {
  if (currencyAbortController) currencyAbortController.abort();
  currencyAbortController = new AbortController();

  appState.loadingStatus.currency = true;
  appState.errorStatus.currency = null;
  appState.currencyData.amount = Number(amount);
  appState.currencyData.from = from;
  appState.currencyData.to = to;
  onUpdate();

  try {
    const res = await fetchCurrencyConversion(amount, from, to, currencyAbortController.signal);
    appState.currencyData.convertedAmount = res.convertedAmount;
    appState.currencyData.rate = res.unitRate;
    appState.currencyData.date = res.date;
    appState.loadingStatus.currency = false;
    appState.errorStatus.currency = null;
    onUpdate();
  } catch (err) {
    if (err.name === 'AbortError') return;
    appState.loadingStatus.currency = false;
    appState.errorStatus.currency = err.message || 'Currency conversion failed.';
    onUpdate();
  }
}

export function validateBudgetForm(totalStr, currency) {
  const errors = {};
  const trimmed = String(totalStr ?? '').trim();
  if (!trimmed) {
    errors.total = 'Amount is required.';
  } else if (Number.isNaN(Number(trimmed))) {
    errors.total = 'Amount must be numeric.';
  } else if (Number(trimmed) <= 0) {
    errors.total = 'Amount must be greater than zero.';
  }
  if (!currency) {
    errors.currency = 'Currency must be selected.';
  }
  return { valid: Object.keys(errors).length === 0, errors, total: Number(trimmed) };
}

export function updateTripBudget(total, currency, onUpdate, notify) {
  appState.workspaceTrip.budget = { total: Number(total), currency };
  syncWorkspaceToSavedTrip();
  onUpdate();
  if (notify) notify('Trip budget updated', 'success');
}

export function computeBudgetAnalytics() {
  const budget = appState.workspaceTrip.budget || { total: 0, currency: 'INR' };
  const activities = appState.workspaceTrip.activities || [];

  const totalBudget = Number(budget.total) || 0;
  const amountSpent = activities.reduce((sum, act) => sum + (Number(act.cost) || 0), 0);
  const remaining = totalBudget - amountSpent;

  const uniqueDates = new Set(activities.map((a) => a.date).filter(Boolean));
  const dayCount = Math.max(uniqueDates.size, 1);
  const dailyAverage = amountSpent / dayCount;
  const percentUsed = totalBudget > 0 ? Math.round((amountSpent / totalBudget) * 100) : 0;

  const byCategory = BUDGET_CATEGORIES.reduce((acc, cat) => {
    acc[cat] = 0;
    return acc;
  }, {});

  activities.forEach((act) => {
    const bCat = mapActivityCategoryToBudget(act.category);
    byCategory[bCat] = (byCategory[bCat] || 0) + (Number(act.cost) || 0);
  });

  return {
    currency: budget.currency || 'INR',
    totalBudget,
    amountSpent,
    remaining,
    dailyAverage,
    percentUsed,
    byCategory,
    dayCount: uniqueDates.size,
  };
}
