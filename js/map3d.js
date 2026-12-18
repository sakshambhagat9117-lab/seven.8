// 3D Interactive India Thermal & Monsoon Map (MapLibre GL JS + OpenWeatherMap tiles)
window.IndiaMap3D = (() => {
  let map = null;
  let currentLayer = 'temp_new';
  let is3D = true;
  let isOrbiting = false;
  let orbitRaf = null;
  let stationLiveMap = {};
  let activeCityId = 'delhi';
  let onSelectLocation = null;
  let markers = [];
  let tooltipEl = null;

  const LAYER_META = {
    temp_new: {
      label: 'TEMP',
      unit: '°C',
      title: 'Thermal Anomaly',
      stops: ['#1a232e', '#3c4d59', '#9c6e46', '#d9532f', '#d71921'],
      legendLabels: ['12°', '22°', '28°', '32°', '36°+'],
    },
    precipitation_new: {
      label: 'RAIN',
      unit: '%',
      title: 'Precipitation',
      stops: ['#141416', '#2a333d', '#546b7d', '#9ec2d9', '#f2f2f2'],
      legendLabels: ['0%', '20%', '40%', '65%', '85%+'],
    },
    wind_new: {
      label: 'WIND',
      unit: 'km/h',
      title: 'Wind Speed',
      stops: ['#141416', '#2b2b30', '#5a5a63', '#b8b8c2', '#d71921'],
      legendLabels: ['6', '12', '18', '24', '30+'],
    },
    pressure_new: {
      label: 'PRESS',
      unit: 'hPa',
      title: 'Surface Pressure',
      stops: ['#d71921', '#8a352c', '#3c3c42', '#7a7a82', '#f2f2f2'],
      legendLabels: ['1004', '1008', '1012', '1016', '1020+'],
    },
    clouds_new: {
      label: 'CLOUD',
      unit: '%',
      title: 'Cloud Cover',
      stops: ['#111113', '#27272b', '#4d4d54', '#9a9aa3', '#efefef'],
      legendLabels: ['0%', '25%', '50%', '75%', '100%'],
    },
  };

  function getLayerMeta(layerKey = currentLayer) {
    return LAYER_META[layerKey] || LAYER_META.temp_new;
  }

  function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const n = parseInt(clean, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function lerpColor(stops, t) {
    const x = Math.max(0, Math.min(1, t)) * (stops.length - 1);
    const i = Math.floor(x);
    const f = x - i;
    const c1 = hexToRgb(stops[i]);
    const c2 = hexToRgb(stops[Math.min(stops.length - 1, i + 1)]);
    const r = Math.round(c1[0] + (c2[0] - c1[0]) * f);
    const g = Math.round(c1[1] + (c2[1] - c1[1]) * f);
    const b = Math.round(c1[2] + (c2[2] - c1[2]) * f);
    return `rgb(${r},${g},${b})`;
  }

  function getStateMetrics(stateName) {
    const base = window.INDIA_STATE_BASELINES?.[stateName] || {
      temp: 29.0,
      normal: 26.2,
      rain: 28,
      wind: 14,
      pressure: 1011,
      clouds: 32,
    };

    // Merge live OpenWeatherMap station readings matching this state if available
    const matchingLive = Object.values(stationLiveMap).filter((s) => {
      if (!s.state || !stateName) return false;
      const a = s.state.toLowerCase();
      const b = stateName.toLowerCase();
      return a === b || a.includes(b) || b.includes(a);
    });

    if (matchingLive.length > 0) {
      const avg = (fn) => matchingLive.reduce((sum, x) => sum + (fn(x) ?? 0), 0) / matchingLive.length;
      const temp = avg((x) => x.temp);
      return {
        temp: +temp.toFixed(1),
        normal: base.normal,
        anomaly: +(temp - base.normal).toFixed(1),
        rain: Math.round(avg((x) => x.clouds)),
        wind: Math.round(avg((x) => x.windKmh)),
        pressure: Math.round(avg((x) => x.pressure)),
        clouds: Math.round(avg((x) => x.clouds)),
        isLive: true,
      };
    }

    return {
      temp: base.temp,
      normal: base.normal,
      anomaly: +(base.temp - base.normal).toFixed(1),
      rain: base.rain,
      wind: base.wind,
      pressure: base.pressure,
      clouds: base.clouds,
      isLive: false,
    };
  }

  function normalizeMetric(metrics, layerKey) {
    switch (layerKey) {
      case 'precipitation_new':
        return Math.max(0, Math.min(1, metrics.rain / 90));
      case 'wind_new':
        return Math.max(0, Math.min(1, (metrics.wind - 5) / 25));
      case 'pressure_new':
        return Math.max(0, Math.min(1, (metrics.pressure - 1004) / 18));
      case 'clouds_new':
        return Math.max(0, Math.min(1, metrics.clouds / 100));
      case 'temp_new':
      default:
        return Math.max(0, Math.min(1, (metrics.temp - 10) / 26));
    }
  }

  function enrichGeoJson() {
    const raw = window.INDIA_STATES_GEOJSON;
    if (!raw) return null;
    const meta = getLayerMeta(currentLayer);

    return {
      type: 'FeatureCollection',
      features: raw.features.map((f) => {
        const name = f.properties.name;
        const m = getStateMetrics(name);
        const norm = normalizeMetric(m, currentLayer);
        const height = is3D ? Math.round(18000 + norm * 240000) : 0;
        const color = lerpColor(meta.stops, norm);

        return {
          type: 'Feature',
          properties: {
            name,
            temp: m.temp,
            normal: m.normal,
            anomaly: m.anomaly,
            rain: m.rain,
            wind: m.wind,
            pressure: m.pressure,
            clouds: m.clouds,
            isLive: m.isLive,
            norm,
            height,
            color,
          },
          geometry: f.geometry,
        };
      }),
    };
  }

  function updateOwmRasterLayer() {
    if (!map || !map.isStyleLoaded()) return;
    const key = window.WeatherAPI.getApiKey();
    const srcId = 'owm-tiles';
    const layerId = 'owm-tiles-layer';

    if (map.getLayer(layerId)) map.removeLayer(layerId);
    if (map.getSource(srcId)) map.removeSource(srcId);

    if (!key) return;

    map.addSource(srcId, {
      type: 'raster',
      tiles: [window.WeatherAPI.tileUrl(currentLayer, key)],
      tileSize: 256,
      attribution: '© OpenWeatherMap',
    });

    // Place live OpenWeatherMap heatmap neatly above state fills and beneath markers/labels
    map.addLayer(
      {
        id: layerId,
        type: 'raster',
        source: srcId,
        paint: {
          'raster-opacity': currentLayer === 'temp_new' ? 0.62 : 0.72,
          'raster-contrast': 0.22,
          'raster-saturation': currentLayer === 'temp_new' ? 0.15 : 0.0,
          'raster-fade-duration': 250,
        },
      },
      'india-state-outline'
    );
  }

  function refreshGeoData() {
    if (!map) return;
    const src = map.getSource('india-states');
    if (src) {
      const enriched = enrichGeoJson();
      if (enriched) src.setData(enriched);
    }
    if (map.getLayer('india-states-3d')) {
      map.setPaintProperty('india-states-3d', 'fill-extrusion-opacity', is3D ? (window.WeatherAPI.getApiKey() ? 0.54 : 0.86) : 0);
    }
    if (map.getLayer('india-states-flat')) {
      map.setPaintProperty('india-states-flat', 'fill-opacity', is3D ? 0.12 : (window.WeatherAPI.getApiKey() ? 0.36 : 0.82));
    }
  }

  function buildGraticuleGeoJson() {
    const features = [];
    for (let lat = 0; lat <= 45; lat += 5) {
      features.push({
        type: 'Feature',
        properties: {},
        geometry: { type: 'LineString', coordinates: [[55, lat], [110, lat]] },
      });
    }
    for (let lon = 55; lon <= 110; lon += 5) {
      features.push({
        type: 'Feature',
        properties: {},
        geometry: { type: 'LineString', coordinates: [[lon, 0], [lon, 45]] },
      });
    }
    return { type: 'FeatureCollection', features };
  }

  function buildMarkers() {
    markers.forEach((m) => m.remove());
    markers = [];
    if (!map) return;

    // Carefully spaced anchor layout so labels never collide at overview zoom
    const pinConfig = [
      { id: 'srinagar', anchor: 'left' },
      { id: 'delhi', anchor: 'left' },
      { id: 'jaipur', anchor: 'right' },
      { id: 'ahmedabad', anchor: 'right' },
      { id: 'mumbai', anchor: 'right' },
      { id: 'nagpur', anchor: 'left' },
      { id: 'patna', anchor: 'left' },
      { id: 'guwahati', anchor: 'left' },
      { id: 'kolkata', anchor: 'left' },
      { id: 'hyderabad', anchor: 'left' },
      { id: 'bengaluru', anchor: 'right' },
      { id: 'chennai', anchor: 'left' },
      { id: 'kochi', anchor: 'left' },
    ];

    const cityById = {};
    window.INDIA_CITIES.forEach((c) => { cityById[c.id] = c; });

    // If the currently selected city isn't in the default overview list, include it
    const activeInList = pinConfig.some((p) => p.id === activeCityId);
    const list = activeInList
      ? pinConfig
      : [...pinConfig, { id: activeCityId, anchor: 'left' }];

    list.forEach(({ id, anchor }) => {
      const city = cityById[id];
      if (!city) return;
      const live = stationLiveMap[city.id];
      const tempVal = Math.round(live?.temp ?? city.sampleTemp);
      const isSelected = city.id === activeCityId;
      const isWarm = tempVal >= 32;

      const el = document.createElement('button');
      el.type = 'button';
      el.className = `map-city-pin ${isSelected ? 'is-active' : ''} ${isWarm ? 'is-warm' : ''} ${anchor === 'right' ? 'is-label-left' : ''}`;
      el.setAttribute('aria-label', `${city.name}, ${tempVal} degrees`);
      el.innerHTML = anchor === 'right'
        ? `<span class="pin-tag">${city.name.toUpperCase()} <strong>${tempVal}°</strong></span><span class="pin-dot"></span>`
        : `<span class="pin-dot"></span><span class="pin-tag">${city.name.toUpperCase()} <strong>${tempVal}°</strong></span>`;
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        if (onSelectLocation) onSelectLocation(city);
      });

      const marker = new maplibregl.Marker({
        element: el,
        anchor: anchor === 'right' ? 'right' : 'left',
        offset: anchor === 'right' ? [3, 0] : [-3, 0],
      })
        .setLngLat([city.lon, city.lat])
        .addTo(map);
      markers.push(marker);
    });
  }

  function showTooltip(e, props) {
    if (!tooltipEl) return;
    const sign = props.anomaly >= 0 ? '+' : '';
    const metricRow =
      currentLayer === 'precipitation_new'
        ? `${props.rain}% rain · ${props.clouds}% cloud`
        : currentLayer === 'wind_new'
          ? `${props.wind} km/h · ${props.pressure} hPa`
          : currentLayer === 'pressure_new'
            ? `${props.pressure} hPa · ${props.temp}°C`
            : `${props.temp}°C (${sign}${props.anomaly}° norm)`;

    tooltipEl.innerHTML = `
      <div class="text-[11px] font-mono tracking-wider text-neutral-400 uppercase">${props.isLive ? 'LIVE · ' : ''}${props.name}</div>
      <div class="text-sm font-mono font-medium text-white mt-0.5 tabular-nums">${metricRow}</div>
      <div class="text-[10px] font-mono text-neutral-500 mt-1">Click to inspect telemetry</div>
    `;
    tooltipEl.style.opacity = '1';
    tooltipEl.style.transform = `translate(${e.point.x + 14}px, ${e.point.y - 18}px)`;
  }

  function hideTooltip() {
    if (!tooltipEl) return;
    tooltipEl.style.opacity = '0';
  }

  function init(containerId, options = {}) {
    onSelectLocation = options.onSelectLocation;
    tooltipEl = document.getElementById('map-tooltip');

    const baseStyle = {
      version: 8,
      sources: {
        esriDark: {
          type: 'raster',
          tiles: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
          ],
          tileSize: 256,
          attribution: '© Esri · OpenWeatherMap',
        },
      },
      layers: [
        {
          id: 'bg',
          type: 'background',
          paint: { 'background-color': '#050506' },
        },
        {
          id: 'esri-dark',
          type: 'raster',
          source: 'esriDark',
          paint: {
            'raster-opacity': 0.52,
            'raster-brightness-max': 0.36,
            'raster-contrast': 0.28,
            'raster-saturation': -1,
          },
        },
      ],
    };

    map = new maplibregl.Map({
      container: containerId,
      style: baseStyle,
      center: [79.8, 20.6],
      zoom: 3.72,
      minZoom: 3.0,
      maxZoom: 11.5,
      pitch: 44,
      bearing: -8,
      antialias: true,
      maxPitch: 70,
      attributionControl: false,
    });

    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');

    // Allow smooth wheel zoom & touch pinch zoom immediately
    map.scrollZoom.enable();

    map.on('load', () => {
      // Subtle instrument coordinate graticule across Indian Ocean & South Asia
      map.addSource('graticule', {
        type: 'geojson',
        data: buildGraticuleGeoJson(),
      });
      map.addLayer({
        id: 'graticule-lines',
        type: 'line',
        source: 'graticule',
        paint: {
          'line-color': 'rgba(255, 255, 255, 0.055)',
          'line-width': 0.8,
          'line-dasharray': [2, 3],
        },
      });

      const enriched = enrichGeoJson() || { type: 'FeatureCollection', features: [] };

      map.addSource('india-states', {
        type: 'geojson',
        data: enriched,
      });

      // Flat fallback / base fill for 2D mode & subtle underside glow
      map.addLayer({
        id: 'india-states-flat',
        type: 'fill',
        source: 'india-states',
        paint: {
          'fill-color': ['get', 'color'],
          'fill-opacity': 0.14,
        },
      });

      // 3D Extruded State Thermal Surface
      map.addLayer({
        id: 'india-states-3d',
        type: 'fill-extrusion',
        source: 'india-states',
        paint: {
          'fill-extrusion-color': ['get', 'color'],
          'fill-extrusion-height': ['get', 'height'],
          'fill-extrusion-base': 0,
          'fill-extrusion-opacity': window.WeatherAPI.getApiKey() ? 0.54 : 0.86,
          'fill-extrusion-vertical-gradient': true,
        },
      });

      // Crisp state borders (elevated look)
      map.addLayer({
        id: 'india-state-outline',
        type: 'line',
        source: 'india-states',
        paint: {
          'line-color': 'rgba(242, 242, 242, 0.24)',
          'line-width': 0.9,
        },
      });

      updateOwmRasterLayer();
      buildMarkers();

      // Subtle atmospheric lighting for real 3D shading on extruded polygons
      if (typeof map.setLight === 'function') {
        map.setLight({
          anchor: 'viewport',
          color: '#ffffff',
          intensity: 0.42,
          position: [1.3, 190, 42],
        });
      }

      // Hover interaction on 3D states
      const interactiveLayers = ['india-states-3d', 'india-states-flat'];
      interactiveLayers.forEach((lid) => {
        map.on('mousemove', lid, (e) => {
          map.getCanvas().style.cursor = 'pointer';
          const feat = e.features?.[0];
          if (feat) showTooltip(e, feat.properties);
        });
        map.on('mouseleave', lid, () => {
          map.getCanvas().style.cursor = '';
          hideTooltip();
        });
        map.on('click', lid, (e) => {
          const feat = e.features?.[0];
          if (!feat || !onSelectLocation) return;
          const stateName = feat.properties.name;
          const cityMatch = window.INDIA_CITIES.find(
            (c) => c.state.toLowerCase() === stateName.toLowerCase()
          );
          if (cityMatch) {
            onSelectLocation(cityMatch);
          } else {
            onSelectLocation({
              id: `pt-${e.lngLat.lat.toFixed(2)}-${e.lngLat.lng.toFixed(2)}`,
              name: stateName,
              state: stateName,
              region: 'India',
              lat: e.lngLat.lat,
              lon: e.lngLat.lng,
              normalTemp: Number(feat.properties.normal) || 26.8,
            });
          }
        });
      });

      // Stop gentle auto-orbit if user interacts directly
      ['dragstart', 'zoomstart', 'pitchstart'].forEach((evt) => {
        map.on(evt, () => {
          if (isOrbiting) setOrbit(false);
        });
      });
    });

    return map;
  }

  function setLayer(layerKey) {
    currentLayer = layerKey;
    refreshGeoData();
    updateOwmRasterLayer();
    return getLayerMeta(layerKey);
  }

  function set3D(enabled) {
    is3D = enabled;
    if (!map) return;
    refreshGeoData();
    map.easeTo({
      pitch: is3D ? 48 : 0,
      bearing: is3D ? -10 : 0,
      duration: 680,
      easing: (t) => 1 - Math.pow(1 - t, 3),
    });
  }

  function setOrbit(enabled) {
    isOrbiting = enabled;
    const btn = document.getElementById('btn-map-orbit');
    if (btn) btn.classList.toggle('is-active', isOrbiting);

    if (orbitRaf) {
      cancelAnimationFrame(orbitRaf);
      orbitRaf = null;
    }

    if (!isOrbiting || !map) return;

    function tick() {
      if (!isOrbiting || !map) return;
      map.setBearing((map.getBearing() + 0.12) % 360);
      orbitRaf = requestAnimationFrame(tick);
    }
    orbitRaf = requestAnimationFrame(tick);
  }

  function toggleOrbit() {
    setOrbit(!isOrbiting);
    return isOrbiting;
  }

  function zoomIn() {
    if (map) map.zoomTo(Math.min(11.5, map.getZoom() + 0.9), { duration: 350 });
  }

  function zoomOut() {
    if (map) map.zoomTo(Math.max(3.1, map.getZoom() - 0.9), { duration: 350 });
  }

  function resetView() {
    setOrbit(false);
    if (!map) return;
    map.flyTo({
      center: [79.8, 20.6],
      zoom: 3.72,
      pitch: is3D ? 44 : 0,
      bearing: is3D ? -8 : 0,
      duration: 900,
    });
  }

  function flyToCity(city) {
    activeCityId = city.id;
    buildMarkers();
    if (!map) return;
    map.flyTo({
      center: [city.lon, city.lat],
      zoom: Math.max(map.getZoom(), 5.3),
      pitch: is3D ? 52 : 0,
      bearing: is3D ? -14 : 0,
      duration: 950,
    });
  }

  function applyLiveStations(stationMap) {
    stationLiveMap = stationMap || {};
    refreshGeoData();
    updateOwmRasterLayer();
    buildMarkers();
  }

  function setActiveCityId(id) {
    activeCityId = id;
    buildMarkers();
  }

  return {
    init,
    setLayer,
    set3D,
    toggleOrbit,
    zoomIn,
    zoomOut,
    resetView,
    flyToCity,
    applyLiveStations,
    setActiveCityId,
    getLayerMeta,
    LAYER_META,
  };
})();
