// OpenWeatherMap client-side API adapter (key stays strictly in browser localStorage)
window.WeatherAPI = (() => {
  const STORAGE_KEY = 'enso_owm_api_key';
  const BASE = 'https://api.openweathermap.org';

  function getApiKey() {
    try {
      return (localStorage.getItem(STORAGE_KEY) || '').trim();
    } catch {
      return '';
    }
  }

  function setApiKey(key) {
    try {
      const clean = (key || '').trim();
      if (clean) localStorage.setItem(STORAGE_KEY, clean);
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }

  function tileUrl(layer = 'temp_new', key = getApiKey()) {
    if (!key) return '';
    return `https://tile.openweathermap.org/map/${layer}/{z}/{x}/{y}.png?appid=${encodeURIComponent(key)}`;
  }

  async function fetchJson(url) {
    const res = await fetch(url);
    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try {
        const body = await res.json();
        if (body && body.message) msg = body.message;
      } catch {}
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    return res.json();
  }

  async function validateKey(key) {
    const clean = (key || '').trim();
    if (!clean) throw new Error('Enter an OpenWeatherMap API key.');
    // Validate against a lightweight single-point query (New Delhi)
    await fetchJson(`${BASE}/data/2.5/weather?lat=28.6139&lon=77.2090&units=metric&appid=${encodeURIComponent(clean)}`);
    return true;
  }

  function mapAqiScore(owmAqi, components = {}) {
    // OpenWeatherMap returns 1..5 index; translate to an intuitive 0..200+ readout alongside PM2.5
    if (components && typeof components.pm2_5 === 'number') {
      const pm = components.pm2_5;
      if (pm <= 12) return Math.round((pm / 12) * 50);
      if (pm <= 35.4) return Math.round(50 + ((pm - 12) / 23.4) * 50);
      if (pm <= 55.4) return Math.round(100 + ((pm - 35.4) / 20) * 50);
      if (pm <= 150.4) return Math.round(150 + ((pm - 55.4) / 95) * 50);
      return Math.min(300, Math.round(200 + (pm - 150.4) * 0.6));
    }
    return [24, 52, 92, 138, 186][Math.max(0, Math.min(4, (owmAqi || 2) - 1))];
  }

  function aqiLabel(score) {
    if (score <= 50) return 'GOOD';
    if (score <= 100) return 'FAIR';
    if (score <= 150) return 'MODERATE';
    return 'POOR';
  }

  function estimateUv(temp, clouds = 20, hour = 13) {
    const daylight = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI));
    const raw = daylight * (1 - (clouds / 100) * 0.55) * (6 + Math.max(0, temp - 15) * 0.25);
    return Math.max(1, Math.min(11, Math.round(raw || (temp > 30 ? 8 : 5))));
  }

  function formatTime(unixSec, tzOffsetSec = 19800) {
    if (!unixSec) return '06:00';
    const d = new Date((unixSec + tzOffsetSec) * 1000);
    const hh = String(d.getUTCHours()).padStart(2, '0');
    const mm = String(d.getUTCMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  function computeSunProgress(sunrise, sunset) {
    const now = Date.now() / 1000;
    if (!sunrise || !sunset || sunset <= sunrise) return 0.62;
    return Math.max(0.05, Math.min(0.95, (now - sunrise) / (sunset - sunrise)));
  }

  function buildSampleTelemetry(city) {
    const anomaly = +(city.sampleTemp - city.normalTemp).toFixed(1);
    const now = new Date();
    const hours = [];
    for (let i = 0; i < 6; i++) {
      const h = new Date(now.getTime() + i * 2 * 3600 * 1000);
      const label = i === 0 ? 'NOW' : h.toLocaleTimeString('en-IN', { hour: '2-digit', hour12: true }).toUpperCase();
      const wave = Math.sin(((h.getHours() - 6) / 24) * Math.PI * 2);
      hours.push({
        label,
        temp: Math.round(city.sampleTemp + wave * 3 - (i === 0 ? 0 : 0.8)),
        cond: city.sampleCond,
        pop: Math.min(95, Math.max(4, city.sampleRainProb + (i % 2 === 0 ? 4 : -6))),
      });
    }
    const dayNames = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    const days = [];
    for (let i = 0; i < 5; i++) {
      const d = new Date(now.getTime() + i * 86400 * 1000);
      const shift = Math.round(Math.sin(i * 1.1) * 2);
      days.push({
        label: i === 0 ? 'TODAY' : dayNames[d.getDay()],
        high: Math.round(city.sampleTemp + 3 + shift),
        low: Math.round(city.sampleTemp - 7 + shift),
        cond: i === 2 && city.sampleRainProb > 35 ? 'Rain' : city.sampleCond,
        pop: Math.min(95, Math.max(5, city.sampleRainProb + shift * 6)),
      });
    }
    const aqi = city.sampleAqi;
    return {
      isLive: false,
      name: city.name,
      state: city.state,
      region: city.region,
      lat: city.lat,
      lon: city.lon,
      temp: Math.round(city.sampleTemp),
      feelsLike: Math.round(city.sampleTemp + (city.sampleHumidity > 65 ? 2.5 : 0.8)),
      high: Math.round(city.sampleTemp + 3.4),
      low: Math.round(city.sampleTemp - 6.8),
      normalTemp: city.normalTemp,
      anomaly,
      condition: city.sampleCond,
      description: `${city.sampleCond.toLowerCase()} · baseline model`,
      humidity: city.sampleHumidity,
      dewPoint: Math.round(city.sampleTemp - ((100 - city.sampleHumidity) / 5)),
      windKmh: city.sampleWind,
      windDeg: city.sampleWindDeg,
      pressure: city.samplePressure,
      visibility: city.sampleVis,
      clouds: city.sampleRainProb,
      rainProb: city.sampleRainProb,
      uv: city.sampleUv,
      aqi,
      aqiLabel: aqiLabel(aqi),
      pm25: null,
      sunrise: '06:24',
      sunset: '18:08',
      sunProgress: 0.64,
      monsoonShare: city.monsoonShare || 'India Monsoon Zone',
      ensoSensitivity: city.ensoSensitivity || 0.65,
      alertText: anomaly >= 3.5
        ? `THERMAL ANOMALY +${anomaly}°C ABOVE SEASONAL NORM — ELEVATED EL NIÑO SIGNAL`
        : city.sampleRainProb >= 60
          ? `ACTIVE MOISTURE PLUME (${city.sampleRainProb}% RAIN PROB) ALONG ${city.state.toUpperCase()}`
          : `BASELINE TELEMETRY — ADD OPENWEATHERMAP API KEY FOR LIVE RADAR`,
      hourly: hours,
      daily: days,
      updatedAt: 'SAMPLE BASELINE',
    };
  }

  async function fetchLocationTelemetry(loc, key = getApiKey()) {
    const cityMeta = window.INDIA_CITIES.find(
      (c) => Math.abs(c.lat - loc.lat) < 0.3 && Math.abs(c.lon - loc.lon) < 0.3
    );
    const normalTemp = loc.normalTemp ?? cityMeta?.normalTemp ?? 26.8;

    if (!key) {
      return buildSampleTelemetry(cityMeta || {
        name: loc.name || 'Selected Point',
        state: loc.state || 'India',
        region: loc.region || 'India',
        lat: loc.lat,
        lon: loc.lon,
        normalTemp,
        sampleTemp: +(normalTemp + 2.6).toFixed(1),
        sampleHumidity: 54,
        sampleWind: 14,
        sampleWindDeg: 260,
        samplePressure: 1011,
        sampleVis: 7600,
        sampleAqi: 78,
        sampleRainProb: 26,
        sampleUv: 7,
        sampleCond: 'Clear',
      });
    }

    const q = `lat=${encodeURIComponent(loc.lat)}&lon=${encodeURIComponent(loc.lon)}&appid=${encodeURIComponent(key)}`;
    const [cur, forecast, air] = await Promise.all([
      fetchJson(`${BASE}/data/2.5/weather?${q}&units=metric`),
      fetchJson(`${BASE}/data/2.5/forecast?${q}&units=metric`).catch(() => null),
      fetchJson(`${BASE}/data/2.5/air_pollution?${q}`).catch(() => null),
    ]);

    const temp = cur.main?.temp ?? normalTemp;
    const anomaly = +(temp - normalTemp).toFixed(1);
    const humidity = cur.main?.humidity ?? 50;
    const clouds = cur.clouds?.all ?? 20;
    const mainCond = cur.weather?.[0]?.main || 'Clear';
    const desc = cur.weather?.[0]?.description || mainCond;
    const airItem = air?.list?.[0];
    const aqi = mapAqiScore(airItem?.main?.aqi ?? 2, airItem?.components);
    const pm25 = airItem?.components?.pm2_5 ?? null;
    const tz = cur.timezone ?? 19800;

    // 12-hour (6 slots x 3h) forecast
    let hourly = [];
    let rainProb = Math.min(95, Math.round(clouds * 0.7));
    if (forecast?.list?.length) {
      hourly = forecast.list.slice(0, 6).map((item, idx) => {
        const dt = new Date((item.dt + tz) * 1000);
        const h = dt.getUTCHours();
        const label = idx === 0 ? 'NOW' : `${String(h % 12 || 12).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
        return {
          label,
          temp: Math.round(item.main?.temp ?? temp),
          cond: item.weather?.[0]?.main || mainCond,
          pop: Math.round((item.pop ?? 0) * 100),
        };
      });
      rainProb = hourly[0]?.pop ?? rainProb;
    }

    // 5-day summary
    let daily = [];
    if (forecast?.list?.length) {
      const buckets = {};
      const dayNames = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
      forecast.list.forEach((item) => {
        const d = new Date((item.dt + tz) * 1000);
        const keyDay = `${d.getUTCFullYear()}-${d.getUTCMonth()}-${d.getUTCDate()}`;
        if (!buckets[keyDay]) {
          buckets[keyDay] = {
            dow: dayNames[d.getUTCDay()],
            high: -999,
            low: 999,
            cond: item.weather?.[0]?.main || mainCond,
            pop: 0,
          };
        }
        buckets[keyDay].high = Math.max(buckets[keyDay].high, item.main?.temp_max ?? item.main?.temp ?? temp);
        buckets[keyDay].low = Math.min(buckets[keyDay].low, item.main?.temp_min ?? item.main?.temp ?? temp);
        buckets[keyDay].pop = Math.max(buckets[keyDay].pop, Math.round((item.pop ?? 0) * 100));
      });
      daily = Object.values(buckets).slice(0, 5).map((b, i) => ({
        label: i === 0 ? 'TODAY' : b.dow,
        high: Math.round(b.high),
        low: Math.round(b.low),
        cond: b.cond,
        pop: b.pop,
      }));
    }

    const windKmh = Math.round((cur.wind?.speed ?? 3) * 3.6);
    const localHour = new Date((Math.floor(Date.now() / 1000) + tz) * 1000).getUTCHours();

    let alertText = `LIVE OPENWEATHERMAP TELEMETRY · ${desc.toUpperCase()}`;
    if (anomaly >= 3.5) {
      alertText = `HEAT ANOMALY: +${anomaly}°C ABOVE REFERENCE NORM (${normalTemp}°C)`;
    } else if (rainProb >= 65 || mainCond === 'Thunderstorm') {
      alertText = `ALERT: ${mainCond.toUpperCase()} / HIGH PRECIPITATION (${rainProb}%) EXPECTED`;
    } else if (aqi > 150) {
      alertText = `AIR QUALITY ALERT: AQI ${aqi} (${aqiLabel(aqi)})`;
    }

    return {
      isLive: true,
      name: loc.name || cur.name || 'India Station',
      state: loc.state || cityMeta?.state || 'India',
      region: loc.region || cityMeta?.region || 'India',
      lat: cur.coord?.lat ?? loc.lat,
      lon: cur.coord?.lon ?? loc.lon,
      temp: Math.round(temp),
      feelsLike: Math.round(cur.main?.feels_like ?? temp),
      high: Math.round(daily[0]?.high ?? cur.main?.temp_max ?? temp + 2),
      low: Math.round(daily[0]?.low ?? cur.main?.temp_min ?? temp - 3),
      normalTemp,
      anomaly,
      condition: mainCond,
      description: desc,
      humidity,
      dewPoint: Math.round(temp - ((100 - humidity) / 5)),
      windKmh,
      windDeg: cur.wind?.deg ?? 0,
      pressure: cur.main?.pressure ?? 1012,
      visibility: cur.visibility ?? 8000,
      clouds,
      rainProb,
      uv: estimateUv(temp, clouds, localHour),
      aqi,
      aqiLabel: aqiLabel(aqi),
      pm25: pm25 !== null ? +pm25.toFixed(1) : null,
      sunrise: formatTime(cur.sys?.sunrise, tz),
      sunset: formatTime(cur.sys?.sunset, tz),
      sunProgress: computeSunProgress(cur.sys?.sunrise, cur.sys?.sunset),
      monsoonShare: cityMeta?.monsoonShare || 'Live Station Feed',
      ensoSensitivity: cityMeta?.ensoSensitivity || 0.65,
      alertText,
      hourly,
      daily,
      updatedAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) + ' IST',
    };
  }

  // Fetch lightweight snapshot across Indian stations for the 3D thermal map
  async function fetchIndiaStations(cities, key = getApiKey()) {
    if (!key) return null;
    // Concurrency-friendly batches of 6 so we stay well within free-tier rate limits
    const results = {};
    for (let i = 0; i < cities.length; i += 6) {
      const batch = cities.slice(i, i + 6);
      const settled = await Promise.allSettled(
        batch.map((c) =>
          fetchJson(`${BASE}/data/2.5/weather?lat=${c.lat}&lon=${c.lon}&units=metric&appid=${encodeURIComponent(key)}`)
            .then((d) => ({ id: c.id, state: c.state, data: d }))
        )
      );
      settled.forEach((s) => {
        if (s.status === 'fulfilled') {
          const { id, state, data } = s.value;
          results[id] = {
            state,
            temp: data.main?.temp,
            humidity: data.main?.humidity,
            windKmh: Math.round((data.wind?.speed ?? 0) * 3.6),
            pressure: data.main?.pressure,
            clouds: data.clouds?.all ?? 0,
            cond: data.weather?.[0]?.main || 'Clear',
          };
        }
      });
    }
    return results;
  }

  async function searchLocations(query, key = getApiKey()) {
    const q = (query || '').trim().toLowerCase();
    const localMatches = (window.INDIA_CITIES || []).filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.state.toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q)
    );
    if (!key || q.length < 2) return localMatches.slice(0, 12);

    try {
      const remote = await fetchJson(
        `${BASE}/geo/1.0/direct?q=${encodeURIComponent(query)}&limit=6&appid=${encodeURIComponent(key)}`
      );
      const mapped = (remote || [])
        .filter((r) => r.country === 'IN' || (r.lat >= 6 && r.lat <= 38 && r.lon >= 66 && r.lon <= 98))
        .map((r) => ({
          id: `geo-${r.lat.toFixed(2)}-${r.lon.toFixed(2)}`,
          name: r.name,
          state: r.state || 'India',
          region: 'Live Search',
          lat: r.lat,
          lon: r.lon,
          normalTemp: 26.8,
          isRemote: true,
        }));
      // Deduplicate by name
      const seen = new Set();
      return [...mapped, ...localMatches].filter((item) => {
        const k = `${item.name.toLowerCase()}-${item.state.toLowerCase()}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      }).slice(0, 12);
    } catch {
      return localMatches.slice(0, 12);
    }
  }

  return {
    getApiKey,
    setApiKey,
    tileUrl,
    validateKey,
    fetchLocationTelemetry,
    fetchIndiaStations,
    searchLocations,
    aqiLabel,
  };
})();
