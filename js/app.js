// Main application controller for seven.8
(() => {
  const state = {
    activeCity: window.INDIA_CITIES[0], // New Delhi default
    telemetry: null,
    activeRegion: 'ALL',
    is3D: true,
    isLoadingTelemetry: false,
    searchTimer: null,
  };

  // Subtle spring animation helper (works with or without Motion CDN)
  function springAnimate(el, keyframes, opts = {}) {
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    try {
      el.animate(keyframes, {
        duration: opts.duration ?? 420,
        delay: opts.delay ?? 0,
        easing: opts.easing ?? 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'both',
      });
    } catch {}
  }

  function updateApiStatusUI() {
    const key = window.WeatherAPI.getApiKey();
    const badgeDot = document.getElementById('api-status-dot');
    const badgeLabel = document.getElementById('api-status-label');
    const mapBadge = document.getElementById('map-mode-badge');
    const keyInput = document.getElementById('owm-api-input');
    const clearBtn = document.getElementById('btn-clear-key');

    if (key) {
      if (badgeDot) badgeDot.className = 'w-1.5 h-1.5 rounded-full bg-emerald-400';
      if (badgeLabel) badgeLabel.textContent = 'LIVE API';
      if (mapBadge) {
        mapBadge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span><span>LIVE OPENWEATHERMAP</span>`;
      }
      if (keyInput && !keyInput.value) keyInput.value = key;
      if (clearBtn) clearBtn.classList.remove('hidden');
    } else {
      if (badgeDot) badgeDot.className = 'w-1.5 h-1.5 rounded-full bg-[#d71921]';
      if (badgeLabel) badgeLabel.textContent = 'API KEY';
      if (mapBadge) {
        mapBadge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-[#d71921]"></span><span>SAMPLE BASELINE</span>`;
      }
      if (clearBtn) clearBtn.classList.add('hidden');
    }
  }

  function updateLegend(layerKey) {
    const meta = window.IndiaMap3D.getLayerMeta(layerKey);
    const bar = document.getElementById('legend-gradient');
    const labels = document.getElementById('legend-labels');
    const title = document.getElementById('legend-title');
    if (title) title.textContent = `${meta.title.toUpperCase()} (${meta.unit})`;
    if (bar) {
      bar.style.background = `linear-gradient(90deg, ${meta.stops.join(', ')})`;
    }
    if (labels) {
      labels.innerHTML = meta.legendLabels.map((l) => `<span>${l}</span>`).join('');
    }
  }

  function renderTelemetry(t) {
    if (!t) return;
    const I = window.NothingIcons;

    // Header pill update
    const navLoc = document.getElementById('nav-location-name');
    const navTemp = document.getElementById('nav-location-temp');
    if (navLoc) navLoc.textContent = t.name.toUpperCase();
    if (navTemp) navTemp.textContent = `${t.temp}°`;

    // Hero weather card (Screenshot 1 inspired)
    const heroEl = document.getElementById('telemetry-hero');
    const anomalySign = t.anomaly >= 0 ? '+' : '';
    const isHighAnomaly = t.anomaly >= 3.2;
    const isPoorAqi = t.aqi > 100;

    if (heroEl) {
      heroEl.innerHTML = `
        <div class="flex flex-col justify-between h-full">
          <div class="flex items-start justify-between gap-4">
            <div>
              <div class="flex items-center gap-2 text-[11px] font-mono-tech text-neutral-400 tracking-wider uppercase">
                <span class="w-1.5 h-1.5 rounded-full ${t.isLive ? 'bg-emerald-400' : 'bg-[#d71921]'}"></span>
                <span>${t.name} · ${t.state}</span>
              </div>
              <div class="text-[10px] font-mono-tech text-neutral-500 mt-1">
                ${t.lat.toFixed(2)}°N, ${t.lon.toFixed(2)}°E · ${t.updatedAt}
              </div>
            </div>
            <button id="btn-hero-switch-loc" type="button"
              class="text-[11px] font-mono-tech text-neutral-300 hover:text-white border border-[#2a2a30] hover:border-[#4a4a52] rounded-full px-3 py-1 transition-colors">
              CHANGE
            </button>
          </div>

          <div class="my-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div class="flex flex-col items-center sm:items-start">
              <div class="w-32 h-32 flex items-center justify-center">
                ${I.dotMatrixWeather(t.condition, 124)}
              </div>
              <div class="font-dot text-lg tracking-widest text-neutral-200 uppercase mt-2">
                ${t.condition}
              </div>
              <div class="text-xs font-mono-tech text-neutral-500 mt-0.5 capitalize">${t.description}</div>
            </div>

            <div class="text-center sm:text-right">
              <div class="font-mono-tech text-7xl sm:text-8xl font-normal leading-none tracking-tight text-[#f2f2f2] tabular-nums">
                ${t.temp}°
              </div>
              <div class="font-dot text-xs tracking-wider text-neutral-400 uppercase mt-3">
                FEELS LIKE ${t.feelsLike}°C
              </div>
              <div class="inline-flex items-center gap-1.5 mt-3 px-2.5 py-1 rounded-full text-[11px] font-mono-tech ${
                isHighAnomaly ? 'bg-[#d71921]/20 text-[#ff6b72] border border-[#d71921]/45' : 'bg-[#1a1a1d] text-neutral-300 border border-[#2b2b30]'
              }">
                <span>${anomalySign}${t.anomaly}°C</span>
                <span class="text-neutral-400">VS NORM ${t.normalTemp}°</span>
              </div>
            </div>
          </div>

          <!-- Single-line alert banner (Screenshot 1) -->
          <div class="flex items-center gap-2.5 py-2.5 px-3.5 rounded-xl bg-[#131315] border border-[#242429] mb-5">
            <span class="text-[#d71921] text-xs leading-none">▲</span>
            <p class="text-[11px] font-dot tracking-wider text-neutral-300 truncate">${t.alertText}</p>
          </div>

          <!-- Circular badge row (Screenshot 1 bottom row) -->
          <div class="flex flex-wrap items-center justify-between sm:justify-start gap-3 sm:gap-4">
            <div class="nt-circle nt-circle-white">
              <span class="text-[11px] font-mono-tech font-semibold leading-tight">↑ ${t.high}°</span>
              <span class="w-9 border-t border-dashed border-neutral-500 my-1"></span>
              <span class="text-[11px] font-mono-tech font-semibold leading-tight">↓ ${t.low}°</span>
            </div>

            <div class="nt-circle nt-circle-dark">
              <span class="text-[9px] font-mono-tech text-neutral-400 tracking-wider">RAIN</span>
              <span class="text-xl font-mono-tech font-medium leading-none mt-1 tabular-nums">${t.rainProb}</span>
              <span class="text-[9px] font-mono-tech text-neutral-500 mt-0.5">%</span>
            </div>

            <div class="nt-circle nt-circle-dark">
              <span class="text-[9px] font-mono-tech text-neutral-400 tracking-wider">WIND</span>
              <span class="text-xl font-mono-tech font-medium leading-none mt-1 tabular-nums">${t.windKmh}</span>
              <span class="text-[9px] font-mono-tech text-neutral-500 mt-0.5">KM/H</span>
            </div>

            <div class="nt-circle ${isPoorAqi ? 'nt-circle-red' : 'nt-circle-dark'}">
              <span class="text-[9px] font-mono-tech ${isPoorAqi ? 'text-white/80' : 'text-neutral-400'} tracking-wider">AQI</span>
              <span class="text-xl font-mono-tech font-medium leading-none mt-1 tabular-nums">${t.aqi}</span>
              <span class="text-[8.5px] font-mono-tech ${isPoorAqi ? 'text-white/90' : 'text-neutral-500'} mt-0.5">${t.aqiLabel}</span>
            </div>
          </div>
        </div>
      `;

      const changeBtn = document.getElementById('btn-hero-switch-loc');
      if (changeBtn) changeBtn.addEventListener('click', openLocationModal);
      springAnimate(heroEl, [{ opacity: 0.35, transform: 'translateY(8px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 360 });
    }

    // Instrument tiles grid (Screenshots 2 & 3 faithful SVG telemetry tiles)
    const gridEl = document.getElementById('telemetry-instruments');
    const visKm = (t.visibility / 1000).toFixed(1);
    const uvLevel = t.uv >= 8 ? 'Very High' : t.uv >= 6 ? 'High' : t.uv >= 3 ? 'Moderate' : 'Low';
    const windCard = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(((t.windDeg % 360) / 45)) % 8];

    if (gridEl) {
      gridEl.innerHTML = `
        <!-- RealFeel Crisp White Circle Card -->
        <div class="nt-card rounded-[22px] p-4 flex flex-col items-center justify-center min-h-[158px]">
          <div class="w-28 h-28 rounded-full bg-[#ededed] text-[#0a0a0b] flex flex-col items-center justify-center">
            <span class="text-[9px] font-mono-tech tracking-widest text-neutral-600 uppercase">RealFeel</span>
            <span class="text-4xl font-mono-tech font-normal tracking-tight tabular-nums mt-0.5">${t.feelsLike}°</span>
            <span class="text-[9px] font-mono-tech text-neutral-500 mt-0.5">DEW ${t.dewPoint}°</span>
          </div>
        </div>

        <!-- UV Index Concentric Ellipses -->
        <div class="nt-card rounded-[22px] p-4 flex flex-col justify-between min-h-[158px]">
          <div>
            <div class="text-xs font-medium text-neutral-200">UV Index</div>
            <div class="text-[11px] font-mono-tech text-neutral-500 mt-0.5">${String(t.uv).padStart(2, '0')} · ${uvLevel}</div>
          </div>
          <div class="flex items-end justify-center pt-1">
            ${I.uvGauge(t.uv)}
          </div>
        </div>

        <!-- Air Quality Fading Dot Matrix -->
        <div class="nt-card rounded-[22px] p-4 flex flex-col justify-between min-h-[158px]">
          <div>
            <div class="text-xs font-medium text-neutral-200">Air Quality</div>
            <div class="text-[11px] font-mono-tech text-neutral-500 mt-0.5">${t.aqi} · ${t.aqiLabel}${t.pm25 !== null ? ` · PM2.5 ${t.pm25}` : ''}</div>
          </div>
          <div class="pt-1">${I.aqiMatrix(t.aqi)}</div>
        </div>

        <!-- Visibility Perspective Wedge -->
        <div class="nt-card rounded-[22px] p-4 flex flex-col justify-between min-h-[158px]">
          <div>
            <div class="text-xs font-medium text-neutral-200">Visibility</div>
            <div class="text-[11px] font-mono-tech text-neutral-500 mt-0.5">${visKm} km · ${Number(visKm) >= 8 ? 'Clear' : Number(visKm) >= 5 ? 'Moderate' : 'Poor'}</div>
          </div>
          <div class="pt-1">${I.visibilityWedge(t.visibility)}</div>
        </div>

        <!-- Wind Speed Compass Dial -->
        <div class="nt-card rounded-[22px] p-4 flex flex-col justify-between min-h-[158px]">
          <div>
            <div class="text-xs font-medium text-neutral-200">Wind Speed</div>
            <div class="text-[11px] font-mono-tech text-neutral-500 mt-0.5">${t.windKmh} km/h · ${windCard}</div>
          </div>
          <div class="pt-1">${I.windDial(t.windDeg)}</div>
        </div>

        <!-- Humidity Wireframe Cylinder -->
        <div class="nt-card rounded-[22px] p-4 flex flex-col justify-between min-h-[158px]">
          <div>
            <div class="text-xs font-medium text-neutral-200">Humidity</div>
            <div class="text-[11px] font-mono-tech text-neutral-500 mt-0.5">${t.humidity}% · ${t.humidity > 70 ? 'Humid' : t.humidity < 35 ? 'Dry' : 'Balanced'}</div>
          </div>
          <div class="pt-1">${I.humidityCylinder(t.humidity)}</div>
        </div>

        <!-- Pressure Rotary Dial -->
        <div class="nt-card rounded-[22px] p-4 flex flex-col justify-between min-h-[158px]">
          <div>
            <div class="text-xs font-medium text-neutral-200">Pressure</div>
            <div class="text-[11px] font-mono-tech text-neutral-500 mt-0.5">${t.pressure < 1010 ? 'Low trough' : t.pressure > 1015 ? 'High ridge' : 'Normal'}</div>
          </div>
          <div class="pt-1">${I.pressureDial(t.pressure)}</div>
        </div>

        <!-- Sunrise & Sunset Sine Arc -->
        <div class="nt-card rounded-[22px] p-4 flex flex-col justify-between min-h-[158px]">
          <div>
            <div class="text-xs font-medium text-neutral-200">Sunrise &amp; Sunset</div>
            <div class="text-[11px] font-mono-tech text-neutral-500 mt-0.5">${t.monsoonShare}</div>
          </div>
          <div>
            ${I.sunArc(t.sunProgress)}
            <div class="flex items-center justify-between text-[10px] font-mono-tech text-neutral-400 px-1">
              <span>${t.sunrise}</span>
              <span>${t.sunset}</span>
            </div>
          </div>
        </div>
      `;

      Array.from(gridEl.children).forEach((card, i) => {
        springAnimate(card, [{ opacity: 0.25, transform: 'translateY(10px)' }, { opacity: 1, transform: 'translateY(0)' }], {
          duration: 380,
          delay: i * 32,
        });
      });
    }

    // Forecast Strips (Screenshot 1 bottom cards)
    const hourlyEl = document.getElementById('forecast-hourly');
    if (hourlyEl && t.hourly?.length) {
      hourlyEl.innerHTML = t.hourly.map((h, i) => `
        <div class="flex flex-col items-center gap-2.5 min-w-[60px] py-2 px-1">
          <span class="text-[10px] font-mono-tech tracking-wider ${i === 0 ? 'text-[#d71921]' : 'text-neutral-500'}">${h.label}</span>
          <div class="w-9 h-9 flex items-center justify-center">
            ${I.dotMatrixWeather(h.cond, 34, true)}
          </div>
          <span class="text-xs font-mono-tech font-medium text-neutral-200 tabular-nums">${h.temp}°</span>
          <span class="text-[9.5px] font-mono-tech text-neutral-600 tabular-nums">${h.pop}%</span>
        </div>
      `).join('');
    }

    const dailyEl = document.getElementById('forecast-daily');
    if (dailyEl && t.daily?.length) {
      dailyEl.innerHTML = t.daily.map((d, i) => `
        <div class="flex flex-col items-center gap-2.5 min-w-[68px] py-2 px-1">
          <span class="text-[10px] font-mono-tech tracking-wider ${i === 0 ? 'text-[#d71921]' : 'text-neutral-500'}">${d.label}</span>
          <div class="w-9 h-9 flex items-center justify-center">
            ${I.dotMatrixWeather(d.cond, 34, true)}
          </div>
          <div class="text-xs font-mono-tech font-medium text-neutral-200 tabular-nums">${d.high}°</div>
          <div class="text-[10px] font-mono-tech text-neutral-500 tabular-nums">${d.low}°</div>
        </div>
      `).join('');
    }
  }

  async function selectLocation(city, options = { flyMap: true }) {
    state.activeCity = city;
    state.isLoadingTelemetry = true;

    if (options.flyMap) {
      window.IndiaMap3D.flyToCity(city);
    } else {
      window.IndiaMap3D.setActiveCityId(city.id);
    }

    // Immediate optimistic preview if baseline exists
    const navLoc = document.getElementById('nav-location-name');
    if (navLoc) navLoc.textContent = city.name.toUpperCase();

    try {
      const data = await window.WeatherAPI.fetchLocationTelemetry(city);
      state.telemetry = data;
      renderTelemetry(data);
    } catch (err) {
      showToast(`Weather fetch failed: ${err.message}`, true);
      const fallback = await window.WeatherAPI.fetchLocationTelemetry(city, '');
      state.telemetry = fallback;
      renderTelemetry(fallback);
    } finally {
      state.isLoadingTelemetry = false;
    }
  }

  async function syncAllStations() {
    const key = window.WeatherAPI.getApiKey();
    if (!key) {
      window.IndiaMap3D.applyLiveStations({});
      return;
    }
    try {
      const mapData = await window.WeatherAPI.fetchIndiaStations(window.INDIA_CITIES, key);
      if (mapData) {
        window.IndiaMap3D.applyLiveStations(mapData);
        showToast(`Synced ${Object.keys(mapData).length} live Indian stations`);
      }
    } catch (err) {
      showToast(`Station sync paused: ${err.message}`, true);
    }
  }

  // Toast feedback
  let toastTimer = null;
  function showToast(msg, isError = false) {
    const el = document.getElementById('toast-bar');
    if (!el) return;
    el.innerHTML = `<span class="w-1.5 h-1.5 rounded-full ${isError ? 'bg-[#d71921]' : 'bg-emerald-400'}"></span><span>${msg}</span>`;
    el.classList.remove('opacity-0', 'translate-y-2', 'pointer-events-none');
    el.classList.add('opacity-100', 'translate-y-0');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.add('opacity-0', 'translate-y-2', 'pointer-events-none');
      el.classList.remove('opacity-100', 'translate-y-0');
    }, 3200);
  }

  // Location Selector Modal
  function openLocationModal() {
    const modal = document.getElementById('location-modal');
    const input = document.getElementById('loc-search-input');
    if (!modal) return;
    modal.classList.add('is-open');
    renderLocationResults(window.INDIA_CITIES);
    setTimeout(() => input?.focus(), 60);
  }

  function closeLocationModal() {
    document.getElementById('location-modal')?.classList.remove('is-open');
  }

  function renderLocationResults(list) {
    const container = document.getElementById('loc-results-list');
    if (!container) return;

    const filtered = state.activeRegion === 'ALL'
      ? list
      : list.filter((c) => (c.region || '').toLowerCase() === state.activeRegion.toLowerCase() || c.isRemote);

    if (!filtered.length) {
      container.innerHTML = `<div class="py-8 text-center text-xs font-mono-tech text-neutral-500">No matching locations in India.</div>`;
      return;
    }

    container.innerHTML = filtered.map((city) => {
      const isCurrent = city.id === state.activeCity?.id;
      const tempVal = city.sampleTemp ? `${Math.round(city.sampleTemp)}°` : 'LIVE';
      return `
        <button type="button" data-city-idx="${city.id}"
          class="loc-item w-full flex items-center justify-between px-4 py-3 rounded-xl text-left border transition-all ${
            isCurrent
              ? 'bg-[#1a1a1d] border-[#3a3a42]'
              : 'bg-transparent border-transparent hover:bg-[#141417] hover:border-[#242429]'
          }">
          <div>
            <div class="flex items-center gap-2">
              <span class="w-1.5 h-1.5 rounded-full ${isCurrent ? 'bg-[#d71921]' : 'bg-neutral-600'}"></span>
              <span class="text-sm font-medium text-neutral-100">${city.name}</span>
              ${city.isRemote ? `<span class="text-[9px] font-mono-tech px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400">GEO</span>` : ''}
            </div>
            <div class="text-[11px] font-mono-tech text-neutral-500 ml-3.5 mt-0.5">${city.state} · ${city.region}</div>
          </div>
          <div class="text-right shrink-0 whitespace-nowrap ml-3">
            <div class="text-sm font-mono-tech text-neutral-200 tabular-nums">${tempVal}</div>
            ${city.ensoSensitivity ? `<div class="text-[9.5px] font-mono-tech text-neutral-500">ENSO ${Math.round(city.ensoSensitivity * 100)}%</div>` : ''}
          </div>
        </button>
      `;
    }).join('');

    container.querySelectorAll('.loc-item').forEach((btn) => {
      const id = btn.getAttribute('data-city-idx');
      const city = filtered.find((c) => c.id === id);
      btn.addEventListener('click', () => {
        if (city) {
          closeLocationModal();
          selectLocation(city);
          document.getElementById('telemetry-section')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      });
    });
  }

  // API Key Modal
  function openApiModal() {
    const modal = document.getElementById('api-modal');
    const msg = document.getElementById('api-feedback');
    if (msg) msg.textContent = '';
    modal?.classList.add('is-open');
    setTimeout(() => document.getElementById('owm-api-input')?.focus(), 60);
  }

  function closeApiModal() {
    document.getElementById('api-modal')?.classList.remove('is-open');
  }

  function bindEvents() {
    // Nav & modal triggers
    document.getElementById('btn-open-location')?.addEventListener('click', openLocationModal);
    document.getElementById('btn-close-location')?.addEventListener('click', closeLocationModal);
    document.getElementById('btn-open-api')?.addEventListener('click', openApiModal);
    document.getElementById('btn-close-api')?.addEventListener('click', closeApiModal);
    document.getElementById('map-mode-badge')?.addEventListener('click', openApiModal);

    // Click backdrop to close modals
    document.getElementById('location-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'location-modal') closeLocationModal();
    });
    document.getElementById('api-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'api-modal') closeApiModal();
    });

    // Keyboard shortcuts: '/' or Ctrl/Cmd+K opens Location Selector, Esc closes modals
    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openLocationModal();
      } else if (e.key === '/' && document.activeElement.tagName !== 'INPUT') {
        e.preventDefault();
        openLocationModal();
      } else if (e.key === 'Escape') {
        closeLocationModal();
        closeApiModal();
      }
    });

    // Location search input
    const searchInput = document.getElementById('loc-search-input');
    searchInput?.addEventListener('input', () => {
      clearTimeout(state.searchTimer);
      const q = searchInput.value;
      state.searchTimer = setTimeout(async () => {
        const list = await window.WeatherAPI.searchLocations(q);
        renderLocationResults(list);
      }, 220);
    });

    // Region filter pills
    document.querySelectorAll('.region-filter-pill').forEach((pill) => {
      pill.addEventListener('click', async () => {
        state.activeRegion = pill.dataset.region;
        document.querySelectorAll('.region-filter-pill').forEach((p) => p.classList.toggle('is-active', p === pill));
        const list = await window.WeatherAPI.searchLocations(searchInput?.value || '');
        renderLocationResults(list);
      });
    });

    // Geolocation GPS button
    document.getElementById('btn-use-gps')?.addEventListener('click', () => {
      if (!navigator.geolocation) {
        showToast('Geolocation not supported in this browser.', true);
        return;
      }
      showToast('Locating coordinates...');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          closeLocationModal();
          selectLocation({
            id: 'gps-loc',
            name: 'My Location',
            state: 'GPS Coordinates',
            region: 'Live GPS',
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            normalTemp: 26.8,
          });
        },
        () => showToast('Location permission denied.', true),
        { timeout: 8000 }
      );
    });

    // API key form submit
    document.getElementById('api-key-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = document.getElementById('owm-api-input');
      const feedback = document.getElementById('api-feedback');
      const saveBtn = document.getElementById('btn-save-key');
      const key = (input?.value || '').trim();

      if (!key) {
        if (feedback) {
          feedback.className = 'text-xs font-mono-tech text-[#ff6b72]';
          feedback.textContent = 'Please paste a valid OpenWeatherMap API key.';
        }
        return;
      }

      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = 'VERIFYING...';
      }
      if (feedback) {
        feedback.className = 'text-xs font-mono-tech text-neutral-400';
        feedback.textContent = 'Testing key against api.openweathermap.org...';
      }

      try {
        await window.WeatherAPI.validateKey(key);
        window.WeatherAPI.setApiKey(key);
        updateApiStatusUI();
        closeApiModal();
        showToast('OpenWeatherMap connected — loading live heatmap');
        await Promise.all([selectLocation(state.activeCity, { flyMap: false }), syncAllStations()]);
      } catch (err) {
        if (feedback) {
          feedback.className = 'text-xs font-mono-tech text-[#ff6b72]';
          feedback.textContent = `Verification failed: ${err.message}. (New keys take ~5–15 min to activate.)`;
        }
      } finally {
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.textContent = 'CONNECT LIVE DATA';
        }
      }
    });

    // Show/hide key toggle
    document.getElementById('btn-toggle-key-vis')?.addEventListener('click', (e) => {
      const input = document.getElementById('owm-api-input');
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      e.currentTarget.textContent = show ? 'HIDE' : 'SHOW';
    });

    // Clear key
    document.getElementById('btn-clear-key')?.addEventListener('click', async () => {
      window.WeatherAPI.setApiKey('');
      const input = document.getElementById('owm-api-input');
      if (input) input.value = '';
      updateApiStatusUI();
      window.IndiaMap3D.applyLiveStations({});
      await selectLocation(state.activeCity, { flyMap: false });
      closeApiModal();
      showToast('Reverted to sample baseline');
    });

    // Map layer switcher pills
    document.querySelectorAll('.layer-switch-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        const layer = btn.dataset.layer;
        document.querySelectorAll('.layer-switch-pill').forEach((b) => b.classList.toggle('is-active', b === btn));
        window.IndiaMap3D.setLayer(layer);
        updateLegend(layer);
      });
    });

    // Map 3D controls
    document.getElementById('btn-map-zoom-in')?.addEventListener('click', () => window.IndiaMap3D.zoomIn());
    document.getElementById('btn-map-zoom-out')?.addEventListener('click', () => window.IndiaMap3D.zoomOut());
    document.getElementById('btn-map-reset')?.addEventListener('click', () => window.IndiaMap3D.resetView());
    document.getElementById('btn-map-orbit')?.addEventListener('click', () => window.IndiaMap3D.toggleOrbit());
    document.getElementById('btn-map-3d')?.addEventListener('click', (e) => {
      state.is3D = !state.is3D;
      e.currentTarget.textContent = state.is3D ? '3D' : '2D';
      e.currentTarget.classList.toggle('is-active', state.is3D);
      window.IndiaMap3D.set3D(state.is3D);
    });
  }

  function runEntranceMotion() {
    document.querySelectorAll('[data-motion-enter]').forEach((el, idx) => {
      springAnimate(
        el,
        [
          { opacity: 0, transform: 'translateY(14px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ],
        { duration: 540, delay: idx * 75 }
      );
    });
  }

  function init() {
    updateApiStatusUI();
    updateLegend('temp_new');
    bindEvents();

    window.IndiaMap3D.init('india-map', {
      onSelectLocation: (loc) => selectLocation(loc),
    });

    selectLocation(state.activeCity, { flyMap: false });

    if (window.WeatherAPI.getApiKey()) {
      syncAllStations();
    }

    runEntranceMotion();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
