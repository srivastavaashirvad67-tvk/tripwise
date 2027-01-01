# TripWise — Smart Travel Planner

## Project Description
**TripWise** is a data-driven single-page travel planning application built with semantic HTML, modern CSS, and modular vanilla JavaScript. It combines real-time external travel APIs (geocoding, live weather, 7-day forecasts, and live currency conversion) with persistent local user-created data (day-wise itineraries, budget tracking, favourite destinations, and saved multi-destination trips).

## Problem Statement
Planning a trip typically requires juggling separate apps for weather forecasts, timezone checks, currency exchange calculators, and itinerary spreadsheets. TripWise consolidates destination research, live weather and currency insights, destination comparison, budget tracking, and day-wise itinerary management into a single responsive web application with zero page reloads.

## Completed Features

### Mandatory Features
- **Destination Search**: Worldwide city lookup via Open-Meteo Geocoding API with dynamic result cards and `data-*` attributes.
- **Weather Dashboard & 7-Day Forecast**: Current temperature, WMO condition labels with themed visual classes, wind speed, humidity, rain probability, sunrise/sunset, and a 7-day forecast grid.
- **Local Timezone & Live Clock**: Automatic local time display using the destination's IANA timezone.
- **Currency Converter**: Live budget conversion using the Frankfurter Currency API with full input validation, loading state, disabled submit button during fetch, exchange rate readout, and last-updated timestamp.
- **Day-Wise Itinerary Builder**: Full CRUD (Add, Edit, Delete, View Details) with date grouping, time sorting, date and category filtering, and per-day cost calculation.
- **Budget Management**: Real-time calculation of Total Budget, Amount Spent, Remaining Balance, Daily Average, Percentage Used progress bar, and category-wise breakdown that auto-updates on every itinerary change.
- **Saved Trips & LocalStorage Persistence**: Save, reopen, rename/edit dates, duplicate, delete, and persist trips, favourites, last selected trip, and theme preference across browser refreshes with graceful corruption recovery.
- **Loading, Error & Empty States**: Every dynamic section shows skeleton/loading indicators, clear empty states, and actionable error states with Retry buttons.
- **Responsive Desktop & Mobile Layout**: Sticky header, desktop sidebar, mobile bottom navigation bar + slide-over drawer, horizontally scrollable mobile forecast cards, and viewport-fit modals.

### Advanced Features Implemented
1. **Debounced Search & Request Cancellation** (`setTimeout` + `AbortController` to prevent stale responses overwriting newer searches).
2. **Destination Comparison** (Parallel `Promise.allSettled` weather & currency fetching for two cities with independent loading and error states).
3. **Overlapping Activity Detection** (Compares start/end minutes on the same date, warns in the modal, and highlights conflicting activity cards).
4. **Multiple Destinations in One Trip**.
5. **Drag-and-Drop Itinerary Ordering** (HTML5 drag events to reorder or move activities across dates).
6. **Interactive Map Integration** (Leaflet + Esri World Street Map tiles).
7. **Weather-Based Travel Suggestions** (Dynamic packing and activity tips derived from live temperature, rain probability, and wind speed).
8. **Dark Mode** (Persisted in `localStorage`).
9. **Favourite Destinations** (Persisted in `localStorage`).
10. **Duplicate Trip Functionality**.
11. **Export Trip Data** (Download trip as JSON).
12. **Print Itinerary** (`window.print()` with dedicated `@media print` styles).

## APIs Used
1. **Open-Meteo Geocoding API**: `https://geocoding-api.open-meteo.com/v1/search` (no API key required)
2. **Open-Meteo Weather API**: `https://api.open-meteo.com/v1/forecast` (no API key required)
3. **Frankfurter Currency API**: `https://api.frankfurter.app/latest` (no API key required)
4. **Esri World Street Map Tiles (via Leaflet)**: Keyless map tile rendering for destination coordinates.

## Project Structure
```text
tripwise/
├── index.html          # SPA shell, sticky header, sidebar, mobile nav, modal & toast containers
├── css/
│   └── styles.css      # Responsive light/dark CSS variables, weather themes, print styles
├── js/
│   ├── main.js         # Entry point, LocalStorage restoration, live clock interval
│   ├── state.js        # Central application state & persistence sync
│   ├── storage.js      # LocalStorage read/write + JSON corruption sanitization
│   ├── api.js          # Async/await fetch wrappers for Open-Meteo & Frankfurter APIs
│   ├── utils.js        # Date/time formatting, WMO weather code decoder, currency helpers
│   ├── search.js       # Debounced search, AbortController cancellation, favourites
│   ├── weather.js      # Weather fetching & Leaflet map mounting
│   ├── currency.js     # Currency validation, conversion & budget analytics
│   ├── itinerary.js    # Activity CRUD, overlap detection, filtering, sorting, drag-and-drop
│   ├── trips.js        # Saved trips CRUD, duplicate, JSON export & sample trip loader
│   ├── compare.js      # Parallel two-destination comparison with independent states
│   ├── render.js       # Dynamic DOM rendering for all 6 views, cards, modals & toasts
│   └── events.js       # Centralized addEventListener & event delegation (no inline handlers)
└── README.md
```

## Technical Explanations (Student Deliverables)

### DOM Manipulation Used
All dynamic UI regions—search result cards, destination overview, weather card, 7-day forecast cards, currency readouts, saved trip cards, itinerary day groups and activity cards, budget analytics bars, comparison tables, skeletons, error/empty states, modals, and toasts—are rendered dynamically from `appState` via `js/render.js`. `data-*` attributes (`data-nav`, `data-action`, `data-id`, `data-city`, `data-slot`, `data-activity-id`) connect DOM elements cleanly to application logic.

### Asynchronous JavaScript Used
All remote API requests in `js/api.js` use `async/await` with `fetch()`. Destination selection and destination comparison coordinate parallel requests using `Promise.allSettled()`, ensuring one failing API does not block the rest of the dashboard. Search inputs use debouncing (`350ms`) combined with `AbortController` to cancel superseded in-flight requests.

### LocalStorage Usage
Remote API data (city info, weather, exchange rates) lives strictly in runtime memory (`appState`), while user-created data (saved trips, itinerary activities, budget settings, favourite destinations, active trip ID, theme, and unit preferences) is persisted under `tripwise_app_data_v1` in `js/storage.js`. Every read/write is wrapped in `try/catch` with schema sanitization so invalid or corrupted storage entries automatically recover to clean defaults.

### Validation & Error Handling
- **Destination Search**: Rejects empty queries and queries under 2 characters.
- **Currency & Budget Forms**: Validates non-empty numeric values greater than zero and prevents identical source/destination currency pairs.
- **Activity Form**: Requires title, date, start time, end time, and location; enforces `endTime > startTime`, non-negative cost, and detects same-date time overlaps.
- **Trip Form**: Requires trip name, start date, and end date; enforces `endDate >= startDate`.
- **Network Errors**: Every `fetch()` checks `res.ok`, handles `AbortError` silently, and renders an in-section error state with a Retry button.

## How to Run the Project
Because the project uses native ES Modules (`<script type="module">`), serve the folder over a local HTTP server:

```bash
# Option 1: Using VS Code Live Server extension
# Right-click index.html -> "Open with Live Server"

# Option 2: Using Python
python3 -m http.server 5500

# Option 3: Using Node.js
npx serve .
```
Then open `http://localhost:5500` in your browser.

## Responsive Behaviour
- **Desktop (`> 1024px`)**: Sticky top header, persistent left sidebar, 2-column dashboard grids, and full 7-column forecast row.
- **Tablet & Mobile (`<= 768px`)**: Sidebar collapses into a slide-over drawer plus a fixed 5-tab bottom navigation bar; weather and budget cards stack vertically; 7-day forecast cards scroll horizontally with snap points; modals fit comfortably within the mobile viewport.

## Screenshots
<img src="Screenshot%20(375).png" alt="TripWise Screenshot 1" width="100%" />
<img src="Screenshot%20(376).png" alt="TripWise Screenshot 2" width="100%" />
<img src="Screenshot%20(377).png" alt="TripWise Screenshot 3" width="100%" />
<img src="Screenshot%20(378).png" alt="TripWise Screenshot 4" width="100%" />
<img src="Screenshot%20(379).png" alt="TripWise Screenshot 5" width="100%" />
<img src="Screenshot%20(380).png" alt="TripWise Screenshot 6" width="100%" />
<img src="Screenshot%20(381).png" alt="TripWise Screenshot 7" width="100%" />
## Known Limitations
- Exchange rates from the Frankfurter API cover European Central Bank currencies (some minor regional currencies default to `EUR` for conversion).
- All user data is stored locally in the browser's `localStorage` without a cloud backend or cross-device sync (by design per project scope).
- Live weather, geocoding, and currency conversion require an active internet connection.

## Future Improvements
- Multi-currency expense conversion directly inside individual itinerary activities.
- Import JSON trip backup from Settings.
- Route polylines between multiple destinations on the interactive map.
