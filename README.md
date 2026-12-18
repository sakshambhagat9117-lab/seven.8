# seven.8

Interactive **El Niño & weather telemetry** web app for India, built with **Tailwind CSS**, **MapLibre GL JS (3D)**, **OpenWeatherMap API**, and a matte obsidian **Nothing OS**-inspired interface.

## Features

- **3D Interactive India Heatmap**: Extruded state polygons across all 36 Indian states and union territories with smooth zoom, pan, tilt, `3D`/`2D` toggle, auto-orbit, and reset camera.
- **5 Map Layers**: `TEMP`, `RAIN`, `WIND`, `PRESS`, and `CLOUD` with live OpenWeatherMap raster tile overlays when connected.
- **Location Selector**: Search across 24 Indian cities, filter by region, use live OpenWeatherMap geocoding search, or detect GPS coordinates (`/` or `Ctrl+K`).
- **Telemetry Bento Grid**: Animated dot-matrix weather icons, seasonal anomaly indicator, 8 geometric SVG instrument tiles (RealFeel, UV Index, Air Quality dot-matrix, Visibility wedge, Wind compass dial, Humidity cylinder, Pressure rotary dial, Sunrise & Sunset sine arc), plus 12-hour and 5-day forecasts.
- **Client-Side Privacy**: Your OpenWeatherMap API key stays strictly in browser `localStorage` and connects directly to `api.openweathermap.org`.

## Run Locally

No build step required:

```bash
python -m http.server 8080
```

Open `http://127.0.0.1:8080`, click **API KEY** in the top-right corner, and paste a key from [openweathermap.org/api](https://openweathermap.org/api) to enable live weather, forecast, AQI, and radar heatmap tiles.
