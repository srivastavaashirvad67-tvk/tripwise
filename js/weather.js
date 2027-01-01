// Feature 4: Weather Dashboard & Interactive Map Integration

import { appState } from './state.js';
import { fetchWeatherForecast } from './api.js';

let weatherAbortController = null;
let leafletMapInstance = null;

export async function loadWeatherForDestination(dest, onUpdate) {
  if (!dest) return;
  if (weatherAbortController) weatherAbortController.abort();
  weatherAbortController = new AbortController();

  appState.loadingStatus.weather = true;
  appState.errorStatus.weather = null;
  onUpdate();

  try {
    const data = await fetchWeatherForecast(dest.latitude, dest.longitude, weatherAbortController.signal);
    appState.weatherData = data;
    appState.loadingStatus.weather = false;
    appState.errorStatus.weather = null;
    onUpdate();
  } catch (err) {
    if (err.name === 'AbortError') return;
    appState.loadingStatus.weather = false;
    appState.errorStatus.weather = err.message || 'Weather information could not be loaded.';
    onUpdate();
  }
}

export function mountDestinationMap(containerId, dest) {
  const el = document.getElementById(containerId);
  if (!el || !dest || typeof window.L === 'undefined') return;

  if (leafletMapInstance) {
    try {
      leafletMapInstance.remove();
    } catch {
      // ignore cleanup errors
    }
    leafletMapInstance = null;
  }

  try {
    leafletMapInstance = window.L.map(el, {
      center: [dest.latitude, dest.longitude],
      zoom: 11,
      zoomControl: true,
      attributionControl: true,
    });

    // ArcGIS World Street Map (keyless, works cleanly across standard browsers & embedded previews)
    window.L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 18,
        attribution: 'Tiles &copy; Esri',
      }
    ).addTo(leafletMapInstance);

    // Inline SVG divIcon so marker never breaks on external PNG icon loads
    const pinIcon = window.L.divIcon({
      className: 'tripwise-map-pin',
      html: '<div style="width:18px;height:18px;border-radius:50%;background:#0f766e;border:3px solid #ffffff;box-shadow:0 2px 6px rgba(15,23,42,0.45);"></div>',
      iconSize: [18, 18],
      iconAnchor: [9, 9],
      popupAnchor: [0, -10],
    });

    window.L.marker([dest.latitude, dest.longitude], { icon: pinIcon })
      .addTo(leafletMapInstance)
      .bindPopup(`<strong>${dest.name}</strong><br>${dest.country}`)
      .openPopup();
  } catch {
    el.innerHTML = `<div class="empty-state" style="padding:20px;"><p class="state-desc" style="margin:0;">Map preview unavailable (${dest.latitude.toFixed(4)}, ${dest.longitude.toFixed(4)})</p></div>`;
  }
}
