// Dynamic DOM Rendering Layer for TripWise

import { appState } from './state.js';
import {
  ACTIVITY_CATEGORIES,
  BUDGET_CATEGORIES,
  SUPPORTED_CURRENCIES,
  decodeWeatherCode,
  formatTemp,
  formatLocalTime,
  formatIsoTime,
  formatTime12h,
  formatDayName,
  formatShortDate,
  formatFullDate,
  formatPopulation,
  formatMoney,
  getCurrencyForCountry,
  buildWeatherSuggestions,
  escapeHtml,
  todayIsoDate,
} from './utils.js';
import { isDestinationFavourite } from './search.js';
import { computeBudgetAnalytics } from './currency.js';
import { getFilteredGroupedItinerary, getAllOverlappingIds } from './itinerary.js';
import { mountDestinationMap } from './weather.js';

export function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.setAttribute('role', 'status');
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 3400);
}

export function applyThemeToDom() {
  const theme = appState.preferences.theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', theme);
  const sun = document.getElementById('theme-icon-sun');
  const moon = document.getElementById('theme-icon-moon');
  if (sun && moon) {
    sun.classList.toggle('hidden', theme !== 'dark');
    moon.classList.toggle('hidden', theme === 'dark');
  }
}

export function renderHeaderAndNav() {
  const dest = appState.selectedDestination;
  const destLabel = document.getElementById('selected-dest-label');
  if (destLabel) {
    destLabel.textContent = dest ? `${dest.name}, ${dest.country_code || dest.country}` : 'No destination';
  }

  const tripsCount = appState.savedTrips.length;
  const actsCount = appState.workspaceTrip.activities.length;
  const hBadge = document.getElementById('header-trips-badge');
  const sTripsBadge = document.getElementById('sidebar-trips-badge');
  const sActBadge = document.getElementById('sidebar-activities-badge');
  if (hBadge) hBadge.textContent = String(tripsCount);
  if (sTripsBadge) sTripsBadge.textContent = String(tripsCount);
  if (sActBadge) sActBadge.textContent = String(actsCount);

  const sidebarTripTitle = document.getElementById('sidebar-trip-title');
  if (sidebarTripTitle) {
    sidebarTripTitle.textContent = appState.workspaceTrip.name || 'Unsaved Trip';
  }

  const isBusy = appState.loadingStatus.global || appState.loadingStatus.weather || appState.loadingStatus.currency;
  const loadingPill = document.getElementById('header-loading-pill');
  if (loadingPill) {
    loadingPill.classList.toggle('hidden', !isBusy);
  }

  // Highlight active nav item in sidebar & mobile bottom nav
  document.querySelectorAll('[data-nav]').forEach((btn) => {
    if (btn.classList.contains('nav-item') || btn.classList.contains('bottom-nav-item')) {
      btn.classList.toggle('active', btn.dataset.nav === appState.currentView);
    }
  });
}

export function renderGlobalSearchDropdown() {
  const dropdown = document.getElementById('global-search-dropdown');
  const spinner = document.getElementById('header-search-spinner');
  if (!dropdown) return;

  const { query, results, loading, error, hasSearched } = appState.searchState;
  if (spinner) spinner.classList.toggle('hidden', !loading);

  const inputEl = document.getElementById('global-search-input');
  const isHeaderActive = inputEl && document.activeElement === inputEl;

  if (!query || (!isHeaderActive && !loading && results.length === 0)) {
    dropdown.classList.add('hidden');
    return;
  }

  dropdown.classList.remove('hidden');

  if (loading) {
    dropdown.innerHTML = `<div class="dropdown-item" style="cursor:default;"><span class="mini-spinner"></span><span class="dropdown-sub">Searching destinations...</span></div>`;
    return;
  }

  if (error) {
    dropdown.innerHTML = `<div style="padding:10px 12px;font-size:0.84rem;color:var(--danger);">${escapeHtml(error)}</div>`;
    return;
  }

  if (hasSearched && results.length === 0) {
    dropdown.innerHTML = `<div style="padding:10px 12px;font-size:0.84rem;color:var(--text-muted);">No destinations found for "${escapeHtml(query)}".</div>`;
    return;
  }

  dropdown.innerHTML = results
    .map(
      (city) => `
      <button type="button" class="dropdown-item" data-action="select-city" data-city='${escapeHtml(JSON.stringify(city))}'>
        <div>
          <div class="dropdown-city">${escapeHtml(city.name)}</div>
          <div class="dropdown-sub">${escapeHtml([city.admin1, city.country].filter(Boolean).join(', '))}</div>
        </div>
        <span class="chip">${escapeHtml(city.country_code || 'City')}</span>
      </button>
    `
    )
    .join('');
}

function renderCurrencyOptions(selectedCode) {
  return SUPPORTED_CURRENCIES.map(
    (c) => `<option value="${c.code}" ${c.code === selectedCode ? 'selected' : ''}>${c.code} — ${escapeHtml(c.name)}</option>`
  ).join('');
}

function renderWeatherCardHtml() {
  const dest = appState.selectedDestination;
  const unit = appState.preferences.tempUnit;

  if (appState.loadingStatus.weather) {
    return `
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Current Weather</h2>
          <span class="chip primary"><span class="mini-spinner"></span> Loading weather information...</span>
        </div>
        <div class="skeleton" style="height:64px;margin-bottom:14px;"></div>
        <div class="weather-stats-grid">
          <div class="skeleton" style="height:56px;"></div>
          <div class="skeleton" style="height:56px;"></div>
          <div class="skeleton" style="height:56px;"></div>
        </div>
      </div>
    `;
  }

  if (appState.errorStatus.weather) {
    return `
      <div class="card">
        <div class="error-state">
          <p class="state-title">Weather information could not be loaded.</p>
          <p class="state-desc">${escapeHtml(appState.errorStatus.weather)}</p>
          <button type="button" class="btn btn-primary btn-sm" data-action="retry-weather">Retry Weather</button>
        </div>
      </div>
    `;
  }

  const w = appState.weatherData;
  if (!w || !w.current) {
    return `
      <div class="card">
        <div class="empty-state">
          <p class="state-title">No weather loaded yet</p>
          <p class="state-desc">Select a destination to view current weather and forecast.</p>
        </div>
      </div>
    `;
  }

  const cur = w.current;
  const daily = w.daily || {};
  const info = decodeWeatherCode(cur.weather_code);
  const rainProb = cur.precipitation_probability ?? daily.precipitation_probability_max?.[0] ?? 0;
  const sunrise = formatIsoTime(daily.sunrise?.[0]);
  const sunset = formatIsoTime(daily.sunset?.[0]);

  return `
    <div class="card weather-main-card ${info.cls}">
      <div class="card-header">
        <div>
          <h2 class="card-title">Current Weather</h2>
          <p class="card-subtitle">${escapeHtml(dest ? dest.name : '')} live conditions</p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" data-action="retry-weather">Refresh</button>
      </div>
      <div class="weather-hero-row">
        <div>
          <div class="weather-temp-big tabular">${formatTemp(cur.temperature_2m, unit)}</div>
          <div class="weather-cond-label">${escapeHtml(info.label)}</div>
        </div>
        <div class="weather-emoji" aria-hidden="true">${info.icon}</div>
      </div>
      <div class="weather-stats-grid">
        <div class="stat-tile">
          <div class="stat-label">Wind Speed</div>
          <div class="stat-value tabular">${Math.round(cur.wind_speed_10m ?? 0)} km/h</div>
        </div>
        <div class="stat-tile">
          <div class="stat-label">Humidity</div>
          <div class="stat-value tabular">${Math.round(cur.relative_humidity_2m ?? 0)}%</div>
        </div>
        <div class="stat-tile">
          <div class="stat-label">Rain Prob.</div>
          <div class="stat-value tabular">${Math.round(rainProb)}%</div>
        </div>
        <div class="stat-tile">
          <div class="stat-label">Sunrise</div>
          <div class="stat-value tabular">${escapeHtml(sunrise)}</div>
        </div>
        <div class="stat-tile">
          <div class="stat-label">Sunset</div>
          <div class="stat-value tabular">${escapeHtml(sunset)}</div>
        </div>
        <div class="stat-tile">
          <div class="stat-label">Today High/Low</div>
          <div class="stat-value tabular">${formatTemp(daily.temperature_2m_max?.[0], unit)} / ${formatTemp(daily.temperature_2m_min?.[0], unit)}</div>
        </div>
      </div>
    </div>
  `;
}

function renderForecastSectionHtml() {
  const unit = appState.preferences.tempUnit;

  if (appState.loadingStatus.weather) {
    return `
      <div class="card">
        <div class="card-header"><h2 class="card-title">Seven-Day Forecast</h2></div>
        <div class="forecast-grid">
          ${Array.from({ length: 7 }).map(() => `<div class="skeleton" style="height:150px;"></div>`).join('')}
        </div>
      </div>
    `;
  }

  const daily = appState.weatherData?.daily;
  if (!daily || !Array.isArray(daily.time)) {
    return '';
  }

  const cards = daily.time.map((dateStr, idx) => {
    const info = decodeWeatherCode(daily.weather_code?.[idx]);
    const maxT = formatTemp(daily.temperature_2m_max?.[idx], unit);
    const minT = formatTemp(daily.temperature_2m_min?.[idx], unit);
    const rain = Math.round(daily.precipitation_probability_max?.[idx] ?? 0);
    return `
      <article class="forecast-card">
        <div class="forecast-day">${idx === 0 ? 'Today' : escapeHtml(formatDayName(dateStr).slice(0, 3))}</div>
        <div class="forecast-date">${escapeHtml(formatShortDate(dateStr))}</div>
        <div class="forecast-icon" aria-hidden="true">${info.icon}</div>
        <div class="forecast-temps tabular">${maxT}<span class="min">${minT}</span></div>
        <div class="forecast-cond">${escapeHtml(info.label)}</div>
        <div class="forecast-rain tabular">💧 ${rain}%</div>
      </article>
    `;
  }).join('');

  return `
    <section class="card" aria-label="Seven-day weather forecast">
      <div class="card-header">
        <div>
          <h2 class="card-title">Seven-Day Weather Forecast</h2>
          <p class="card-subtitle">Daily high/low temperatures, conditions, and rain probability</p>
        </div>
      </div>
      <div class="forecast-grid">${cards}</div>
    </section>
  `;
}

function renderBudgetAndCurrencyHtml() {
  const cur = appState.currencyData;
  const isLoading = appState.loadingStatus.currency;
  const curError = appState.errorStatus.currency;
  const analytics = computeBudgetAnalytics();
  const barClass = analytics.percentUsed > 100 ? 'over' : analytics.percentUsed >= 80 ? 'warn' : '';

  return `
    <div class="grid-2">
      <!-- Currency Converter -->
      <section class="card" aria-label="Currency Converter">
        <div class="card-header">
          <div>
            <h2 class="card-title">Currency Converter</h2>
            <p class="card-subtitle">Live exchange rates via Frankfurter API</p>
          </div>
        </div>
        <form id="currency-converter-form" novalidate>
          <div class="form-grid">
            <div class="form-group full">
              <label class="form-label" for="currency-amount-input">Amount</label>
              <input id="currency-amount-input" name="amount" type="number" step="any" min="0" class="form-control tabular" value="${escapeHtml(cur.amount)}" placeholder="Enter budget amount" />
              <span class="form-error" id="err-currency-amount"></span>
            </div>
            <div class="form-group">
              <label class="form-label" for="currency-from-select">Source Currency</label>
              <select id="currency-from-select" name="from" class="form-control">
                ${renderCurrencyOptions(cur.from)}
              </select>
              <span class="form-error" id="err-currency-from"></span>
            </div>
            <div class="form-group">
              <label class="form-label" for="currency-to-select">Destination Currency</label>
              <select id="currency-to-select" name="to" class="form-control">
                ${renderCurrencyOptions(cur.to)}
              </select>
              <span class="form-error" id="err-currency-to"></span>
            </div>
          </div>
          <div style="display:flex;gap:8px;margin-top:14px;">
            <button id="currency-convert-btn" type="submit" class="btn btn-primary" ${isLoading ? 'disabled' : ''}>
              ${isLoading ? '<span class="mini-spinner"></span> Calculating exchange rate...' : 'Convert Currency'}
            </button>
            <button type="button" class="btn btn-secondary" data-action="swap-currencies" title="Swap currencies">⇄ Swap</button>
          </div>
        </form>

        ${curError ? `
          <div class="error-state" style="margin-top:14px;padding:16px;">
            <p class="state-title" style="font-size:0.9rem;">Currency conversion failed.</p>
            <p class="state-desc" style="margin-bottom:10px;">${escapeHtml(curError)}</p>
            <button type="button" class="btn btn-primary btn-sm" data-action="retry-currency">Retry</button>
          </div>
        ` : cur.convertedAmount !== null ? `
          <div class="currency-result-box">
            <div class="currency-big tabular">${formatMoney(cur.amount, cur.from)} = ${formatMoney(cur.convertedAmount, cur.to)}</div>
            <div class="currency-meta tabular">
              Exchange rate: 1 ${escapeHtml(cur.from)} = ${Number(cur.rate).toFixed(4)} ${escapeHtml(cur.to)}
              ${cur.date ? ` &bull; Last updated: ${escapeHtml(cur.date)}` : ''}
            </div>
          </div>
        ` : `
          <div class="empty-state" style="margin-top:14px;padding:16px;">
            <p class="state-desc" style="margin:0;">Enter an amount and click Convert Currency to fetch live rates.</p>
          </div>
        `}
      </section>

      <!-- Budget Management -->
      <section class="card" aria-label="Budget Management">
        <div class="card-header">
          <div>
            <h2 class="card-title">Trip Budget Tracker</h2>
            <p class="card-subtitle">Auto-updates from itinerary activities</p>
          </div>
          <span class="chip ${analytics.remaining < 0 ? 'danger' : 'primary'} tabular">${analytics.percentUsed}% used</span>
        </div>

        <form id="budget-update-form" style="display:flex;gap:8px;align-items:flex-start;margin-bottom:14px;flex-wrap:wrap;" novalidate>
          <div style="flex:1;min-width:130px;">
            <input id="budget-total-input" type="number" step="any" min="1" class="form-control tabular" value="${escapeHtml(analytics.totalBudget)}" placeholder="Total trip budget" aria-label="Total trip budget" />
            <span class="form-error" id="err-budget-total"></span>
          </div>
          <div style="width:110px;">
            <select id="budget-currency-select" class="form-control" aria-label="Budget currency">
              ${SUPPORTED_CURRENCIES.map((c) => `<option value="${c.code}" ${c.code === analytics.currency ? 'selected' : ''}>${c.code}</option>`).join('')}
            </select>
          </div>
          <button type="submit" class="btn btn-secondary">Set Budget</button>
        </form>

        <div class="grid-3" style="gap:10px;">
          <div class="stat-tile">
            <div class="stat-label">Total Budget</div>
            <div class="stat-value tabular">${formatMoney(analytics.totalBudget, analytics.currency)}</div>
          </div>
          <div class="stat-tile">
            <div class="stat-label">Amount Spent</div>
            <div class="stat-value tabular">${formatMoney(analytics.amountSpent, analytics.currency)}</div>
          </div>
          <div class="stat-tile">
            <div class="stat-label">Remaining</div>
            <div class="stat-value tabular" style="color:${analytics.remaining < 0 ? 'var(--danger)' : 'var(--success)'};">${formatMoney(analytics.remaining, analytics.currency)}</div>
          </div>
        </div>

        <div class="progress-track" role="progressbar" aria-valuenow="${Math.min(analytics.percentUsed, 100)}" aria-valuemin="0" aria-valuemax="100">
          <div class="progress-fill ${barClass}" style="width:${Math.min(analytics.percentUsed, 100)}%;"></div>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:0.8rem;color:var(--text-muted);" class="tabular">
          <span>Daily average (${analytics.dayCount || 1} day${analytics.dayCount === 1 ? '' : 's'}): <strong>${formatMoney(analytics.dailyAverage, analytics.currency)}</strong></span>
          <span>${appState.workspaceTrip.activities.length} activities</span>
        </div>

        <div class="category-bars">
          ${BUDGET_CATEGORIES.map((cat) => {
            const spent = analytics.byCategory[cat] || 0;
            const pct = analytics.amountSpent > 0 ? Math.round((spent / analytics.amountSpent) * 100) : 0;
            return `
              <div class="cat-row">
                <span style="color:var(--text-secondary);font-weight:500;">${escapeHtml(cat)}</span>
                <div class="cat-bar-bg"><div class="cat-bar-fg" style="width:${pct}%;"></div></div>
                <span class="tabular" style="text-align:right;font-weight:600;">${formatMoney(spent, analytics.currency)}</span>
              </div>
            `;
          }).join('')}
        </div>
      </section>
    </div>
  `;
}

function renderDashboardView() {
  const dest = appState.selectedDestination;
  if (!dest) {
    return `
      <div class="card">
        <div class="empty-state">
          <p class="state-title">Welcome to TripWise</p>
          <p class="state-desc">Search for a city above to inspect live weather, convert currencies, and plan your day-wise itinerary.</p>
          <button type="button" class="btn btn-primary" data-nav="search">Search Destinations</button>
        </div>
      </div>
    `;
  }

  const isFav = isDestinationFavourite(dest);
  const localTime = formatLocalTime(dest.timezone);
  const suggestions = buildWeatherSuggestions(appState.weatherData);
  const groupedPreview = getFilteredGroupedItinerary().slice(0, 2);
  const currencyCode = appState.workspaceTrip.budget?.currency || 'INR';

  return `
    <div class="section-stack">
      <!-- Destination Hero -->
      <section class="card">
        <div class="dest-hero">
          <div>
            <h1 class="dest-title">${escapeHtml(dest.name)}, ${escapeHtml(dest.country)}</h1>
            <div class="dest-meta-row">
              ${dest.admin1 ? `<span class="chip">${escapeHtml(dest.admin1)}</span>` : ''}
              <span class="chip primary tabular" id="dashboard-local-time">🕒 ${escapeHtml(localTime)}</span>
              <span class="chip">${escapeHtml(dest.timezone)}</span>
            </div>
          </div>
          <div class="hero-actions no-print">
            <button type="button" class="btn ${isFav ? 'btn-primary' : 'btn-secondary'} btn-sm" data-action="toggle-favourite">
              ${isFav ? '★ Favourited' : '☆ Favourite'}
            </button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="add-to-compare">Compare</button>
            <button type="button" class="btn btn-primary btn-sm" data-action="open-save-trip-modal">Save Trip</button>
          </div>
        </div>
      </section>

      <!-- Weather + Destination Details & Map -->
      <div class="grid-2">
        ${renderWeatherCardHtml()}

        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Destination Overview</h2>
              <p class="card-subtitle">Coordinates, timezone, population &amp; map</p>
            </div>
            <span class="chip">Currency: ${escapeHtml(getCurrencyForCountry(dest.country_code))}</span>
          </div>
          <div class="grid-2" style="gap:10px;">
            <div class="stat-tile">
              <div class="stat-label">Coordinates</div>
              <div class="stat-value tabular">${dest.latitude.toFixed(4)}, ${dest.longitude.toFixed(4)}</div>
            </div>
            <div class="stat-tile">
              <div class="stat-label">Timezone</div>
              <div class="stat-value">${escapeHtml(dest.timezone)}</div>
            </div>
            <div class="stat-tile">
              <div class="stat-label">Country</div>
              <div class="stat-value">${escapeHtml(dest.country)}</div>
            </div>
            <div class="stat-tile">
              <div class="stat-label">Population</div>
              <div class="stat-value tabular">${escapeHtml(formatPopulation(dest.population))}</div>
            </div>
          </div>
          <div id="dashboard-dest-map" class="dest-map-container" aria-label="Destination map"></div>
        </section>
      </div>

      <!-- 7-Day Forecast -->
      ${renderForecastSectionHtml()}

      <!-- Weather-Based Suggestions -->
      ${suggestions.length ? `
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Weather-Based Travel Suggestions</h2>
              <p class="card-subtitle">Tailored tips for current conditions in ${escapeHtml(dest.name)}</p>
            </div>
          </div>
          <ul class="suggestions-list">
            ${suggestions.map((tip) => `<li><span>💡</span><span>${escapeHtml(tip)}</span></li>`).join('')}
          </ul>
        </section>
      ` : ''}

      <!-- Currency & Budget -->
      ${renderBudgetAndCurrencyHtml()}

      <!-- Upcoming Itinerary Preview -->
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Upcoming Itinerary (${escapeHtml(appState.workspaceTrip.name)})</h2>
            <p class="card-subtitle">${appState.workspaceTrip.activities.length} planned activities</p>
          </div>
          <div style="display:flex;gap:8px;">
            <button type="button" class="btn btn-primary btn-sm" data-action="open-add-activity">+ Add Activity</button>
            <button type="button" class="btn btn-secondary btn-sm" data-nav="itinerary">View Full Itinerary</button>
          </div>
        </div>
        ${groupedPreview.length === 0 ? `
          <div class="empty-state">
            <p class="state-title">No activities added yet</p>
            <p class="state-desc">Start building your day-wise schedule or load a sample Paris itinerary to explore.</p>
            <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
              <button type="button" class="btn btn-primary btn-sm" data-action="open-add-activity">Add First Activity</button>
              <button type="button" class="btn btn-secondary btn-sm" data-action="load-sample-trip">Load Sample Paris Trip</button>
            </div>
          </div>
        ` : `
          <div class="section-stack" style="gap:12px;">
            ${groupedPreview.map((group) => `
              <div class="day-group">
                <div class="day-group-header">
                  <span class="day-group-title">${escapeHtml(formatFullDate(group.date))}</span>
                  <span class="chip primary tabular">Day total: ${formatMoney(group.dayCost, currencyCode)}</span>
                </div>
                <div class="day-activities-list">
                  ${group.items.map((act) => `
                    <div class="activity-card" style="cursor:default;">
                      <div>
                        <div class="activity-time tabular">${escapeHtml(formatTime12h(act.startTime))} – ${escapeHtml(formatTime12h(act.endTime))}</div>
                        <div class="activity-title">${escapeHtml(act.title)}</div>
                        <div class="activity-meta">
                          <span>📍 ${escapeHtml(act.location)}</span>
                          <span class="chip">${escapeHtml(act.category)}</span>
                          <span class="tabular"><strong>${formatMoney(act.cost, currencyCode)}</strong></span>
                        </div>
                      </div>
                      <div class="activity-actions">
                        <button type="button" class="btn btn-ghost btn-sm" data-action="view-activity" data-id="${escapeHtml(act.id)}">Details</button>
                      </div>
                    </div>
                  `).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </section>
    </div>
  `;
}

function renderSearchView() {
  const { query, results, loading, error, hasSearched } = appState.searchState;
  const favs = appState.favourites;

  return `
    <div class="section-stack">
      <section class="card">
        <div class="card-header">
          <div>
            <h1 class="card-title" style="font-size:1.35rem;">Search Destinations</h1>
            <p class="card-subtitle">Powered by Open-Meteo Geocoding API with debounced search &amp; request cancellation</p>
          </div>
        </div>
        <form id="page-search-form" style="display:flex;gap:10px;flex-wrap:wrap;" novalidate>
          <input id="page-search-input" type="search" class="form-control" style="flex:1;min-width:220px;" value="${escapeHtml(query)}" placeholder="Type a city name (e.g., Paris, London, Tokyo, Varanasi)..." aria-label="City name" />
          <button type="submit" class="btn btn-primary">Search</button>
        </form>
        ${error ? `<p class="form-error" style="margin-top:8px;">${escapeHtml(error)}</p>` : ''}
      </section>

      <!-- Search Results -->
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">Matching Locations</h2>
          ${loading ? '<span class="chip primary"><span class="mini-spinner"></span> Searching destinations...</span>' : ''}
        </div>
        ${loading ? `
          <div class="grid-3">
            <div class="skeleton" style="height:124px;"></div>
            <div class="skeleton" style="height:124px;"></div>
            <div class="skeleton" style="height:124px;"></div>
          </div>
        ` : error && hasSearched ? `
          <div class="error-state">
            <p class="state-title">No response received from the destination service.</p>
            <p class="state-desc">${escapeHtml(error)}</p>
            <button type="button" class="btn btn-primary btn-sm" data-action="retry-search">Retry Search</button>
          </div>
        ` : hasSearched && results.length === 0 ? `
          <div class="empty-state">
            <p class="state-title">No destinations found.</p>
            <p class="state-desc">Try checking the spelling or searching for a nearby major city.</p>
          </div>
        ` : results.length > 0 ? `
          <div class="grid-3">
            ${results.map((city) => {
              const fav = isDestinationFavourite(city);
              return `
                <article class="card" style="padding:16px;" data-city-id="${escapeHtml(city.id)}" data-lat="${city.latitude}" data-lon="${city.longitude}">
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                    <div>
                      <h3 style="margin:0;font-size:1rem;font-weight:700;">${escapeHtml(city.name)}</h3>
                      <p style="margin:2px 0 8px;font-size:0.84rem;color:var(--text-secondary);">${escapeHtml([city.admin1, city.country].filter(Boolean).join(', '))}</p>
                    </div>
                    <span class="chip">${escapeHtml(city.country_code || '—')}</span>
                  </div>
                  <div style="font-size:0.78rem;color:var(--text-muted);margin-bottom:12px;" class="tabular">
                    Lat/Lon: ${city.latitude.toFixed(2)}, ${city.longitude.toFixed(2)}<br />
                    Pop: ${escapeHtml(formatPopulation(city.population))}
                  </div>
                  <div style="display:flex;gap:8px;">
                    <button type="button" class="btn btn-primary btn-sm" style="flex:1;" data-action="select-city" data-city='${escapeHtml(JSON.stringify(city))}'>Select</button>
                    <button type="button" class="btn btn-secondary btn-sm" data-action="toggle-city-fav" data-city='${escapeHtml(JSON.stringify(city))}' title="Toggle favourite">${fav ? '★' : '☆'}</button>
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        ` : `
          <div class="empty-state">
            <p class="state-title">Start typing to discover cities</p>
            <p class="state-desc">Enter at least two characters to search worldwide destinations.</p>
          </div>
        `}
      </section>

      <!-- Favourite Destinations -->
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Favourite Destinations</h2>
            <p class="card-subtitle">Saved in LocalStorage for quick access</p>
          </div>
          <span class="badge subtle">${favs.length}</span>
        </div>
        ${favs.length === 0 ? `
          <div class="empty-state" style="padding:24px;">
            <p class="state-desc" style="margin:0;">No favourite destinations saved yet. Star any city to pin it here.</p>
          </div>
        ` : `
          <div class="grid-3">
            ${favs.map((city) => `
              <article class="card" style="padding:14px;">
                <div style="font-weight:700;">${escapeHtml(city.name)}, ${escapeHtml(city.country)}</div>
                <div style="font-size:0.8rem;color:var(--text-muted);margin:4px 0 10px;">${escapeHtml(city.timezone)}</div>
                <div style="display:flex;gap:8px;">
                  <button type="button" class="btn btn-primary btn-sm" style="flex:1;" data-action="select-city" data-city='${escapeHtml(JSON.stringify(city))}'>Open</button>
                  <button type="button" class="btn btn-danger btn-sm" data-action="toggle-city-fav" data-city='${escapeHtml(JSON.stringify(city))}'>Remove</button>
                </div>
              </article>
            `).join('')}
          </div>
        `}
      </section>
    </div>
  `;
}

function renderItineraryView() {
  const allActs = appState.workspaceTrip.activities;
  const uniqueDates = [...new Set(allActs.map((a) => a.date))].sort();
  const grouped = getFilteredGroupedItinerary();
  const overlapIds = getAllOverlappingIds();
  const currencyCode = appState.workspaceTrip.budget?.currency || 'INR';
  const totalCost = allActs.reduce((s, a) => s + (Number(a.cost) || 0), 0);

  return `
    <div class="section-stack">
      <section class="card">
        <div class="card-header">
          <div>
            <h1 class="card-title" style="font-size:1.35rem;">Day-Wise Itinerary — ${escapeHtml(appState.workspaceTrip.name)}</h1>
            <p class="card-subtitle tabular">
              ${allActs.length} activities &bull; Total estimated cost: <strong>${formatMoney(totalCost, currencyCode)}</strong>
              &bull; Drag cards to reorder or move between days
            </p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;" class="no-print">
            <button type="button" class="btn btn-primary btn-sm" data-action="open-add-activity">+ Add Activity</button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="print-itinerary">🖨 Print Itinerary</button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="export-active-trip">Export JSON</button>
          </div>
        </div>

        ${overlapIds.size > 0 ? `
          <div class="alert-banner warning" style="margin-bottom:14px;">
            <div><strong>Schedule Conflict Detected:</strong> ${overlapIds.size} activities have overlapping time slots on the same date. Highlighted cards below need time adjustment.</div>
          </div>
        ` : ''}

        <!-- Filter Controls -->
        <div class="form-grid no-print" style="margin-bottom:4px;">
          <div class="form-group">
            <label class="form-label" for="itinerary-filter-date">Filter by Date</label>
            <select id="itinerary-filter-date" class="form-control">
              <option value="all" ${appState.itineraryFilters.date === 'all' ? 'selected' : ''}>All Dates (${uniqueDates.length})</option>
              ${uniqueDates.map((d) => `<option value="${d}" ${appState.itineraryFilters.date === d ? 'selected' : ''}>${escapeHtml(formatFullDate(d))}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="itinerary-filter-category">Filter by Category</label>
            <select id="itinerary-filter-category" class="form-control">
              <option value="all" ${appState.itineraryFilters.category === 'all' ? 'selected' : ''}>All Categories</option>
              ${ACTIVITY_CATEGORIES.map((cat) => `<option value="${cat}" ${appState.itineraryFilters.category === cat ? 'selected' : ''}>${escapeHtml(cat)}</option>`).join('')}
            </select>
          </div>
        </div>
      </section>

      ${grouped.length === 0 ? `
        <section class="card">
          <div class="empty-state">
            <p class="state-title">No activities have been added for this date.</p>
            <p class="state-desc">Add a new activity or adjust your date/category filters to see planned events.</p>
            <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
              <button type="button" class="btn btn-primary btn-sm" data-action="open-add-activity">+ Add Activity</button>
              ${(appState.itineraryFilters.date !== 'all' || appState.itineraryFilters.category !== 'all')
                ? '<button type="button" class="btn btn-secondary btn-sm" data-action="reset-itinerary-filters">Clear Filters</button>'
                : ''}
            </div>
          </div>
        </section>
      ` : grouped.map((group) => `
        <section class="day-group" data-drop-date="${escapeHtml(group.date)}">
          <div class="day-group-header">
            <div>
              <span class="day-group-title">${escapeHtml(formatFullDate(group.date))}</span>
              <span class="chip" style="margin-left:8px;">${group.items.length} item${group.items.length === 1 ? '' : 's'}</span>
            </div>
            <span class="chip primary tabular">Day Total: ${formatMoney(group.dayCost, currencyCode)}</span>
          </div>
          <div class="day-activities-list" data-drop-date="${escapeHtml(group.date)}">
            ${group.items.map((act) => {
              const isOverlap = overlapIds.has(act.id);
              return `
                <article class="activity-card ${isOverlap ? 'overlap' : ''}" draggable="true" data-activity-id="${escapeHtml(act.id)}" data-activity-date="${escapeHtml(act.date)}">
                  <div style="min-width:0;flex:1;">
                    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                      <span class="activity-time tabular">${escapeHtml(formatTime12h(act.startTime))} – ${escapeHtml(formatTime12h(act.endTime))}</span>
                      <span class="chip">${escapeHtml(act.category)}</span>
                      ${isOverlap ? '<span class="chip warning">⚠ Overlaps</span>' : ''}
                    </div>
                    <div class="activity-title">${escapeHtml(act.title)}</div>
                    <div class="activity-meta">
                      <span>📍 ${escapeHtml(act.location)}</span>
                      <span class="tabular">💰 <strong>${formatMoney(act.cost, currencyCode)}</strong></span>
                    </div>
                    ${act.notes ? `<p style="margin:6px 0 0;font-size:0.82rem;color:var(--text-muted);">${escapeHtml(act.notes)}</p>` : ''}
                  </div>
                  <div class="activity-actions no-print">
                    <button type="button" class="btn btn-ghost btn-sm" data-action="view-activity" data-id="${escapeHtml(act.id)}">View</button>
                    <button type="button" class="btn btn-secondary btn-sm" data-action="edit-activity" data-id="${escapeHtml(act.id)}">Edit</button>
                    <button type="button" class="btn btn-danger btn-sm" data-action="delete-activity" data-id="${escapeHtml(act.id)}">Delete</button>
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        </section>
      `).join('')}
    </div>
  `;
}

function renderTripsView() {
  const trips = appState.savedTrips;
  return `
    <div class="section-stack">
      <section class="card">
        <div class="card-header">
          <div>
            <h1 class="card-title" style="font-size:1.35rem;">Saved Trips</h1>
            <p class="card-subtitle">All saved trips persist automatically in LocalStorage</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary btn-sm" data-action="open-save-trip-modal">+ Save Current Trip</button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="load-sample-trip">Load Sample Paris Trip</button>
          </div>
        </div>
      </section>

      ${trips.length === 0 ? `
        <section class="card">
          <div class="empty-state">
            <p class="state-title">You have not created any trips yet.</p>
            <p class="state-desc">Save your current destination, budget, and itinerary as a trip so you can reopen and edit it anytime.</p>
            <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
              <button type="button" class="btn btn-primary btn-sm" data-action="open-save-trip-modal">Save Current Trip</button>
              <button type="button" class="btn btn-secondary btn-sm" data-action="load-sample-trip">Try Sample Paris Trip</button>
            </div>
          </div>
        </section>
      ` : `
        <div class="grid-2">
          ${trips.map((trip) => {
            const isActive = trip.id === appState.activeTripId;
            const spent = (trip.activities || []).reduce((s, a) => s + (Number(a.cost) || 0), 0);
            const destNames = (trip.destinations || []).map((d) => `${d.name}`).join(' → ') || 'No destination';
            const cur = trip.budget?.currency || 'INR';
            return `
              <article class="card" style="${isActive ? 'border-color:var(--primary);box-shadow:0 0 0 2px var(--primary-soft);' : ''}">
                <div class="card-header" style="margin-bottom:10px;">
                  <div>
                    <h2 class="card-title">${escapeHtml(trip.name)}</h2>
                    <p class="card-subtitle">${escapeHtml(destNames)}</p>
                  </div>
                  ${isActive ? '<span class="chip primary">Active</span>' : ''}
                </div>
                <div style="font-size:0.84rem;color:var(--text-secondary);margin-bottom:12px;" class="tabular">
                  <div>📅 ${escapeHtml(formatShortDate(trip.startDate))} – ${escapeHtml(formatShortDate(trip.endDate))}</div>
                  <div>💰 Budget: ${formatMoney(trip.budget?.total || 0, cur)} &bull; Spent: ${formatMoney(spent, cur)}</div>
                  <div>📌 ${(trip.activities || []).length} activities &bull; Created ${escapeHtml(formatShortDate((trip.createdAt || '').slice(0, 10)))}</div>
                </div>
                ${trip.notes ? `<p style="font-size:0.82rem;color:var(--text-muted);margin:0 0 12px;">${escapeHtml(trip.notes)}</p>` : ''}
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-primary btn-sm" data-action="open-trip" data-id="${escapeHtml(trip.id)}">Open</button>
                  <button type="button" class="btn btn-secondary btn-sm" data-action="edit-trip" data-id="${escapeHtml(trip.id)}">Rename / Dates</button>
                  <button type="button" class="btn btn-secondary btn-sm" data-action="duplicate-trip" data-id="${escapeHtml(trip.id)}">Duplicate</button>
                  <button type="button" class="btn btn-secondary btn-sm" data-action="export-trip" data-id="${escapeHtml(trip.id)}">Export</button>
                  <button type="button" class="btn btn-danger btn-sm" data-action="delete-trip" data-id="${escapeHtml(trip.id)}">Delete</button>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      `}
    </div>
  `;
}

function summarize7DayTemps(weather, unit) {
  const daily = weather?.daily;
  if (!daily || !daily.temperature_2m_max || !daily.temperature_2m_min) return '--';
  const maxVal = Math.max(...daily.temperature_2m_max);
  const minVal = Math.min(...daily.temperature_2m_min);
  const avgVal = daily.temperature_2m_max.reduce((s, v) => s + v, 0) / daily.temperature_2m_max.length;
  return `High ${formatTemp(maxVal, unit)} / Low ${formatTemp(minVal, unit)} (Avg high ${formatTemp(avgVal, unit)})`;
}

function renderCompareSlotCard(slot) {
  const c = appState.compareState;
  const dest = c[`dest${slot}`];
  const weather = c[`weather${slot}`];
  const loading = c[`loading${slot}`];
  const error = c[`error${slot}`];
  const results = c[`searchResults${slot}`];
  const searching = c[`searching${slot}`];
  const unit = appState.preferences.tempUnit;

  return `
    <div class="card">
      <div class="card-header">
        <h2 class="card-title">Destination ${slot}</h2>
        ${dest ? `<span class="chip primary">${escapeHtml(dest.name)}, ${escapeHtml(dest.country_code || dest.country)}</span>` : '<span class="chip">Not selected</span>'}
      </div>
      <div style="position:relative;margin-bottom:14px;">
        <input type="search" class="form-control" data-compare-search="${slot}" placeholder="Search city for Destination ${slot} (e.g. ${slot === 'A' ? 'Paris' : 'London'})..." />
        ${searching ? '<div style="font-size:0.78rem;color:var(--text-muted);margin-top:4px;">Searching destinations...</div>' : ''}
        ${results.length > 0 ? `
          <div class="search-dropdown" style="position:static;margin-top:6px;">
            ${results.map((city) => `
              <button type="button" class="dropdown-item" data-action="select-compare-city" data-slot="${slot}" data-city='${escapeHtml(JSON.stringify(city))}'>
                <div>
                  <div class="dropdown-city">${escapeHtml(city.name)}</div>
                  <div class="dropdown-sub">${escapeHtml([city.admin1, city.country].filter(Boolean).join(', '))}</div>
                </div>
                <span class="chip">${escapeHtml(city.country_code || '')}</span>
              </button>
            `).join('')}
          </div>
        ` : ''}
      </div>

      ${loading ? `
        <div class="skeleton" style="height:110px;"></div>
      ` : error ? `
        <div class="error-state" style="padding:16px;">
          <p class="state-title" style="font-size:0.9rem;">Could not load Destination ${slot}</p>
          <p class="state-desc">${escapeHtml(error)}</p>
          <button type="button" class="btn btn-primary btn-sm" data-action="retry-compare" data-slot="${slot}">Retry ${slot}</button>
        </div>
      ` : dest && weather ? `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
          <div>
            <div style="font-size:1.75rem;font-weight:800;" class="tabular">${formatTemp(weather.current.temperature_2m, unit)}</div>
            <div style="font-size:0.9rem;color:var(--text-secondary);">${escapeHtml(decodeWeatherCode(weather.current.weather_code).label)}</div>
            <div style="font-size:0.8rem;color:var(--text-muted);margin-top:4px;">🕒 ${escapeHtml(formatLocalTime(dest.timezone))}</div>
          </div>
          <div style="font-size:2.4rem;">${decodeWeatherCode(weather.current.weather_code).icon}</div>
        </div>
      ` : `
        <div class="empty-state" style="padding:20px;">
          <p class="state-desc" style="margin:0;">Search and pick a city for slot ${slot}.</p>
        </div>
      `}
    </div>
  `;
}

function renderCompareView() {
  const c = appState.compareState;
  const unit = appState.preferences.tempUnit;
  const { destA, destB, weatherA, weatherB, rateAB, rateLoading, rateError } = c;

  return `
    <div class="section-stack">
      <section class="card">
        <div class="card-header">
          <div>
            <h1 class="card-title" style="font-size:1.35rem;">Compare Two Destinations</h1>
            <p class="card-subtitle">Side-by-side live weather, timezone, coordinates, currency &amp; 7-day summary</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" data-action="compare-paris-london">Quick: Paris vs London</button>
            <button type="button" class="btn btn-primary btn-sm" data-action="refresh-compare">Refresh Both</button>
          </div>
        </div>
      </section>

      <div class="grid-2">
        ${renderCompareSlotCard('A')}
        ${renderCompareSlotCard('B')}
      </div>

      ${destA && destB ? `
        <section class="card">
          <div class="card-header">
            <h2 class="card-title">Side-by-Side Comparison</h2>
            ${rateLoading ? '<span class="chip primary"><span class="mini-spinner"></span> Fetching currency pair...</span>'
              : rateError ? `<span class="chip danger">${escapeHtml(rateError)}</span>`
              : rateAB ? `<span class="chip primary tabular">1 ${escapeHtml(rateAB.from)} = ${Number(rateAB.rate).toFixed(4)} ${escapeHtml(rateAB.to)}</span>` : ''}
          </div>
          <div class="compare-table-wrap">
            <table class="compare-table">
              <thead>
                <tr>
                  <th>Metric</th>
                  <th>${escapeHtml(destA.name)}, ${escapeHtml(destA.country)}</th>
                  <th>${escapeHtml(destB.name)}, ${escapeHtml(destB.country)}</th>
                </tr>
              </thead>
              <tbody class="tabular">
                <tr>
                  <td><strong>Current Temperature</strong></td>
                  <td>${weatherA ? formatTemp(weatherA.current.temperature_2m, unit) : '--'}</td>
                  <td>${weatherB ? formatTemp(weatherB.current.temperature_2m, unit) : '--'}</td>
                </tr>
                <tr>
                  <td><strong>Weather Condition</strong></td>
                  <td>${weatherA ? escapeHtml(decodeWeatherCode(weatherA.current.weather_code).label) : '--'}</td>
                  <td>${weatherB ? escapeHtml(decodeWeatherCode(weatherB.current.weather_code).label) : '--'}</td>
                </tr>
                <tr>
                  <td><strong>Rain Probability</strong></td>
                  <td>${weatherA ? `${Math.round(weatherA.current.precipitation_probability ?? weatherA.daily?.precipitation_probability_max?.[0] ?? 0)}%` : '--'}</td>
                  <td>${weatherB ? `${Math.round(weatherB.current.precipitation_probability ?? weatherB.daily?.precipitation_probability_max?.[0] ?? 0)}%` : '--'}</td>
                </tr>
                <tr>
                  <td><strong>Timezone</strong></td>
                  <td>${escapeHtml(destA.timezone)}</td>
                  <td>${escapeHtml(destB.timezone)}</td>
                </tr>
                <tr>
                  <td><strong>Local Time</strong></td>
                  <td>${escapeHtml(formatLocalTime(destA.timezone))}</td>
                  <td>${escapeHtml(formatLocalTime(destB.timezone))}</td>
                </tr>
                <tr>
                  <td><strong>Latitude / Longitude</strong></td>
                  <td>${destA.latitude.toFixed(4)}, ${destA.longitude.toFixed(4)}</td>
                  <td>${destB.latitude.toFixed(4)}, ${destB.longitude.toFixed(4)}</td>
                </tr>
                <tr>
                  <td><strong>Local Currency</strong></td>
                  <td>${escapeHtml(getCurrencyForCountry(destA.country_code))}</td>
                  <td>${escapeHtml(getCurrencyForCountry(destB.country_code))}</td>
                </tr>
                <tr>
                  <td><strong>Currency Conversion</strong></td>
                  <td colspan="2">${rateAB ? `1 ${escapeHtml(rateAB.from)} = ${Number(rateAB.rate).toFixed(4)} ${escapeHtml(rateAB.to)} (Updated ${escapeHtml(rateAB.date)})` : 'Loading or unavailable'}</td>
                </tr>
                <tr>
                  <td><strong>Seven-Day Temp Summary</strong></td>
                  <td>${escapeHtml(summarize7DayTemps(weatherA, unit))}</td>
                  <td>${escapeHtml(summarize7DayTemps(weatherB, unit))}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      ` : ''}
    </div>
  `;
}

function renderSettingsView() {
  const prefs = appState.preferences;
  return `
    <div class="section-stack">
      <section class="card">
        <div class="card-header">
          <div>
            <h1 class="card-title" style="font-size:1.35rem;">Settings &amp; Preferences</h1>
            <p class="card-subtitle">Saved automatically to LocalStorage</p>
          </div>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label" for="setting-theme">Appearance Theme</label>
            <select id="setting-theme" class="form-control">
              <option value="light" ${prefs.theme === 'light' ? 'selected' : ''}>Light Mode</option>
              <option value="dark" ${prefs.theme === 'dark' ? 'selected' : ''}>Dark Mode</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="setting-temp-unit">Temperature Unit</label>
            <select id="setting-temp-unit" class="form-control">
              <option value="C" ${prefs.tempUnit === 'C' ? 'selected' : ''}>Celsius (°C)</option>
              <option value="F" ${prefs.tempUnit === 'F' ? 'selected' : ''}>Fahrenheit (°F)</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="setting-default-currency">Default Home Currency</label>
            <select id="setting-default-currency" class="form-control">
              ${renderCurrencyOptions(prefs.defaultCurrency)}
            </select>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Data &amp; Storage Management</h2>
            <p class="card-subtitle">Export backup or reset local browser storage</p>
          </div>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary" data-action="export-active-trip">Export Active Trip JSON</button>
          <button type="button" class="btn btn-danger" data-action="clear-all-storage">Clear All LocalStorage Data</button>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <h2 class="card-title">APIs &amp; Attribution</h2>
        </div>
        <ul style="margin:0;padding-left:20px;font-size:0.88rem;color:var(--text-secondary);line-height:1.7;">
          <li><strong>Open-Meteo Geocoding API</strong> — Worldwide city search, coordinates, timezone, and population.</li>
          <li><strong>Open-Meteo Weather API</strong> — Live weather conditions and 7-day daily forecasts (no API key required).</li>
          <li><strong>Frankfurter Currency API</strong> — European Central Bank foreign exchange rates (no API key required).</li>
          <li><strong>Leaflet + Esri World Street Map</strong> — Interactive destination map preview.</li>
        </ul>
      </section>
    </div>
  `;
}

export function renderModal() {
  const overlay = document.getElementById('modal-overlay');
  const titleEl = document.getElementById('modal-title');
  const bodyEl = document.getElementById('modal-body');
  if (!overlay || !titleEl || !bodyEl) return;

  if (!appState.modal.open) {
    overlay.classList.add('hidden');
    return;
  }

  overlay.classList.remove('hidden');
  const { type, payload } = appState.modal;

  if (type === 'activity') {
    const act = payload?.activity || null;
    const isEdit = Boolean(act);
    titleEl.textContent = isEdit ? 'Edit Activity' : 'Add Itinerary Activity';
    const defaultDate = act?.date || appState.workspaceTrip.startDate || todayIsoDate();

    bodyEl.innerHTML = `
      <form id="activity-modal-form" data-edit-id="${isEdit ? escapeHtml(act.id) : ''}" novalidate>
        <div id="activity-overlap-warning" class="alert-banner warning hidden" style="margin-bottom:12px;"></div>
        <div class="form-grid">
          <div class="form-group full">
            <label class="form-label" for="act-title">Activity Title *</label>
            <input id="act-title" name="title" type="text" class="form-control" value="${escapeHtml(act?.title || '')}" placeholder="e.g., Eiffel Tower Visit" />
            <span class="form-error" id="err-act-title"></span>
          </div>
          <div class="form-group">
            <label class="form-label" for="act-date">Date *</label>
            <input id="act-date" name="date" type="date" class="form-control" value="${escapeHtml(defaultDate)}" />
            <span class="form-error" id="err-act-date"></span>
          </div>
          <div class="form-group">
            <label class="form-label" for="act-category">Category</label>
            <select id="act-category" name="category" class="form-control">
              ${ACTIVITY_CATEGORIES.map((c) => `<option value="${c}" ${(act?.category || 'Sightseeing') === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="act-start">Start Time *</label>
            <input id="act-start" name="startTime" type="time" class="form-control" value="${escapeHtml(act?.startTime || '10:00')}" />
            <span class="form-error" id="err-act-startTime"></span>
          </div>
          <div class="form-group">
            <label class="form-label" for="act-end">End Time *</label>
            <input id="act-end" name="endTime" type="time" class="form-control" value="${escapeHtml(act?.endTime || '12:00')}" />
            <span class="form-error" id="err-act-endTime"></span>
          </div>
          <div class="form-group">
            <label class="form-label" for="act-location">Location *</label>
            <input id="act-location" name="location" type="text" class="form-control" value="${escapeHtml(act?.location || appState.selectedDestination?.name || '')}" placeholder="e.g., Champ de Mars" />
            <span class="form-error" id="err-act-location"></span>
          </div>
          <div class="form-group">
            <label class="form-label" for="act-cost">Estimated Cost (${escapeHtml(appState.workspaceTrip.budget?.currency || 'INR')})</label>
            <input id="act-cost" name="cost" type="number" step="any" min="0" class="form-control tabular" value="${escapeHtml(act?.cost ?? 0)}" />
            <span class="form-error" id="err-act-cost"></span>
          </div>
          <div class="form-group full">
            <label class="form-label" for="act-notes">Notes</label>
            <textarea id="act-notes" name="notes" class="form-control" placeholder="Booking reference, tips, dress code...">${escapeHtml(act?.notes || '')}</textarea>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Add Activity'}</button>
        </div>
      </form>
    `;
    return;
  }

  if (type === 'activityDetail') {
    const act = payload?.activity;
    if (!act) return;
    const cur = appState.workspaceTrip.budget?.currency || 'INR';
    titleEl.textContent = act.title;
    bodyEl.innerHTML = `
      <div class="section-stack" style="gap:12px;">
        <div class="grid-2" style="gap:10px;">
          <div class="stat-tile"><div class="stat-label">Date</div><div class="stat-value">${escapeHtml(formatFullDate(act.date))}</div></div>
          <div class="stat-tile"><div class="stat-label">Time</div><div class="stat-value tabular">${escapeHtml(formatTime12h(act.startTime))} – ${escapeHtml(formatTime12h(act.endTime))}</div></div>
          <div class="stat-tile"><div class="stat-label">Category</div><div class="stat-value">${escapeHtml(act.category)}</div></div>
          <div class="stat-tile"><div class="stat-label">Estimated Cost</div><div class="stat-value tabular">${formatMoney(act.cost, cur)}</div></div>
        </div>
        <div class="stat-tile">
          <div class="stat-label">Location</div>
          <div class="stat-value">${escapeHtml(act.location)}</div>
        </div>
        <div class="stat-tile">
          <div class="stat-label">Notes</div>
          <div style="font-size:0.9rem;margin-top:4px;color:var(--text-secondary);">${escapeHtml(act.notes || 'No additional notes.')}</div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-action="edit-activity" data-id="${escapeHtml(act.id)}">Edit</button>
          <button type="button" class="btn btn-primary" data-action="close-modal">Close</button>
        </div>
      </div>
    `;
    return;
  }

  if (type === 'trip') {
    const trip = payload?.trip || appState.workspaceTrip;
    const editId = payload?.editTripId || '';
    titleEl.textContent = editId ? 'Edit Trip Details' : 'Save Current Trip';
    const destList = (trip.destinations || []).map((d) => `${d.name}, ${d.country_code || d.country}`);

    bodyEl.innerHTML = `
      <form id="trip-modal-form" data-edit-trip-id="${escapeHtml(editId)}" novalidate>
        <div class="form-grid">
          <div class="form-group full">
            <label class="form-label" for="trip-name">Trip Name *</label>
            <input id="trip-name" name="name" type="text" class="form-control" value="${escapeHtml(trip.name || '')}" placeholder="e.g., Europe Summer 2027" />
            <span class="form-error" id="err-trip-name"></span>
          </div>
          <div class="form-group">
            <label class="form-label" for="trip-start">Start Date *</label>
            <input id="trip-start" name="startDate" type="date" class="form-control" value="${escapeHtml(trip.startDate || todayIsoDate())}" />
            <span class="form-error" id="err-trip-startDate"></span>
          </div>
          <div class="form-group">
            <label class="form-label" for="trip-end">End Date *</label>
            <input id="trip-end" name="endDate" type="date" class="form-control" value="${escapeHtml(trip.endDate || todayIsoDate())}" />
            <span class="form-error" id="err-trip-endDate"></span>
          </div>
          <div class="form-group full">
            <label class="form-label">Included Destinations</label>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${destList.length ? destList.map((n) => `<span class="chip primary">${escapeHtml(n)}</span>`).join('') : '<span class="chip">None selected</span>'}
            </div>
          </div>
          <div class="form-group full">
            <label class="form-label" for="trip-notes">Trip Notes</label>
            <textarea id="trip-notes" name="notes" class="form-control" placeholder="General trip reminders, packing notes...">${escapeHtml(trip.notes || '')}</textarea>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">${editId ? 'Update Trip' : 'Save Trip'}</button>
        </div>
      </form>
    `;
    return;
  }

  if (type === 'confirm') {
    titleEl.textContent = payload?.title || 'Confirm Action';
    bodyEl.innerHTML = `
      <p style="margin:0 0 18px;color:var(--text-secondary);font-size:0.94rem;">${escapeHtml(payload?.message || 'Are you sure?')}</p>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button>
        <button type="button" class="btn btn-danger" data-action="confirm-modal-ok">${escapeHtml(payload?.confirmLabel || 'Confirm')}</button>
      </div>
    `;
  }
}

export function renderApp() {
  applyThemeToDom();
  renderHeaderAndNav();
  renderGlobalSearchDropdown();

  const main = document.getElementById('main-workspace');
  if (!main) return;

  switch (appState.currentView) {
    case 'search':
      main.innerHTML = renderSearchView();
      break;
    case 'itinerary':
      main.innerHTML = renderItineraryView();
      break;
    case 'trips':
      main.innerHTML = renderTripsView();
      break;
    case 'compare':
      main.innerHTML = renderCompareView();
      break;
    case 'settings':
      main.innerHTML = renderSettingsView();
      break;
    case 'dashboard':
    default:
      main.innerHTML = renderDashboardView();
      if (appState.selectedDestination) {
        mountDestinationMap('dashboard-dest-map', appState.selectedDestination);
      }
      break;
  }

  renderModal();
}
