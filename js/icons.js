// Bespoke Nothing OS dot-matrix icons & geometric telemetry instruments
// Pure monochrome + restrained signal red (#D71921)

window.NothingIcons = (() => {
  // Dot-matrix weather glyphs rendered on a crisp circular grid
  function dotMatrixWeather(condition = 'Clear', size = 128, isCompact = false) {
    const c = (condition || 'Clear').toLowerCase();
    const cx = 50;
    const cy = 50;
    const r = isCompact ? 3.1 : 3.2;

    if (c.includes('thunder') || c.includes('storm')) {
      const cloudDots = [
        [34, 44], [42, 44], [50, 44], [58, 44], [66, 44],
        [28, 36], [36, 36], [44, 36], [52, 36], [60, 36], [68, 36],
        [38, 28], [46, 28], [54, 28], [62, 28],
        [44, 20], [52, 20],
      ];
      const boltDots = [
        [52, 54], [48, 61], [54, 61], [49, 68], [45, 75], [41, 82],
      ];
      return `
        <svg viewBox="0 0 100 100" width="${size}" height="${size}" class="overflow-visible" aria-hidden="true">
          ${cloudDots.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#E6E6E6" />`).join('')}
          ${boltDots.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${r * 0.92}" fill="${i % 2 === 0 ? '#D71921' : '#FF3B43'}" class="dot-pulse" style="animation-delay:${i * 90}ms" />`).join('')}
        </svg>
      `;
    }

    if (c.includes('rain') || c.includes('drizzle') || c.includes('shower')) {
      const cloudDots = [
        [28, 42], [36, 42], [44, 42], [52, 42], [60, 42], [68, 42],
        [30, 34], [38, 34], [46, 34], [54, 34], [62, 34],
        [38, 26], [46, 26], [54, 26],
        [46, 18],
      ];
      const rainDrops = [
        [34, 54], [32, 66],
        [48, 56], [46, 68], [44, 80],
        [62, 54], [60, 66],
      ];
      return `
        <svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">
          ${cloudDots.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#EDEDED" />`).join('')}
          ${rainDrops.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${r * 0.78}" fill="${i === 3 ? '#D71921' : '#8E8E93'}" class="rain-dot" style="animation-delay:${i * 140}ms" />`).join('')}
        </svg>
      `;
    }

    if (c.includes('cloud') || c.includes('overcast')) {
      const cloudDots = [
        [24, 56], [32, 56], [40, 56], [48, 56], [56, 56], [64, 56], [72, 56],
        [26, 48], [34, 48], [42, 48], [50, 48], [58, 48], [66, 48], [74, 48],
        [34, 40], [42, 40], [50, 40], [58, 40], [66, 40],
        [40, 32], [48, 32], [56, 32],
      ];
      const sunPeek = [[28, 34], [22, 26], [36, 24], [20, 40]];
      return `
        <svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">
          ${!c.includes('overcast') ? sunPeek.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r * 0.85}" fill="#525256" />`).join('') : ''}
          ${cloudDots.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${i > 15 ? '#F2F2F2' : '#D9D9DC'}" />`).join('')}
        </svg>
      `;
    }

    if (c.includes('haze') || c.includes('mist') || c.includes('fog') || c.includes('smoke') || c.includes('dust')) {
      const rows = [32, 44, 56, 68];
      const dots = [];
      rows.forEach((y, ri) => {
        const start = ri % 2 === 0 ? 22 : 28;
        const count = ri % 2 === 0 ? 7 : 6;
        for (let i = 0; i < count; i++) {
          dots.push([start + i * 9, y, ri === 1 || ri === 2 ? '#E5E5E7' : '#555558']);
        }
      });
      return `
        <svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">
          ${dots.map(([x, y, fill]) => `<circle cx="${x}" cy="${y}" r="${r * 0.88}" fill="${fill}" />`).join('')}
        </svg>
      `;
    }

    // Default: Iconic Nothing OS dot-matrix SUN (exact nod to Screenshot 1!)
    const core = [];
    for (let gx = -2; gx <= 2; gx++) {
      for (let gy = -2; gy <= 2; gy++) {
        if (Math.abs(gx) + Math.abs(gy) <= 3.1 && !(Math.abs(gx) === 2 && Math.abs(gy) === 2)) {
          core.push([cx + gx * 8.2, cy + gy * 8.2]);
        }
      }
    }
    const rays = [];
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      rays.push([cx + Math.cos(a) * 35, cy + Math.sin(a) * 35]);
    }
    return `
      <svg viewBox="0 0 100 100" width="${size}" height="${size}" class="sun-matrix" aria-hidden="true">
        <g class="${isCompact ? '' : 'sun-rays-spin'}">
          ${rays.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r * 1.15).toFixed(1)}" fill="#4A4A4F" />`).join('')}
        </g>
        ${core.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r * 1.15).toFixed(1)}" fill="#F2F2F2" />`).join('')}
      </svg>
    `;
  }

  // Screenshot 2 & 3: UV Index concentric tilted elliptical rings
  function uvGauge(uv = 6) {
    const clamped = Math.max(0, Math.min(11, uv));
    const activeCount = Math.max(1, Math.round((clamped / 11) * 5));
    const rings = [0, 1, 2, 3, 4].map((i) => {
      const rx = 28;
      const ry = 24 - i * 2.5;
      const cy = 34 + i * 3.8;
      const isHighlight = i === activeCount - 1;
      const stroke = isHighlight ? (clamped >= 8 ? '#D71921' : '#F2F2F2') : '#323236';
      const sw = isHighlight ? 2 : 1;
      return `<ellipse cx="44" cy="${cy.toFixed(1)}" rx="${rx}" ry="${ry.toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="${sw}" />`;
    });
    return `
      <svg viewBox="0 0 88 68" class="w-full h-16" aria-hidden="true">
        ${rings.join('')}
      </svg>
    `;
  }

  // Screenshot 2: Air quality fading dot matrix
  function aqiMatrix(aqi = 80) {
    const norm = Math.max(0.15, Math.min(1, aqi / 200));
    const cols = 10;
    const rows = 5;
    const filledCols = Math.max(2, Math.round(norm * cols));
    const dots = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = 8 + c * 11;
        const y = 10 + r * 10;
        let fill = '#262629';
        if (c < filledCols) {
          fill = aqi > 150 && c >= filledCols - 2 ? '#D71921' : (c < filledCols * 0.55 ? '#F2F2F2' : '#7E7E84');
        }
        dots.push(`<circle cx="${x}" cy="${y}" r="2.1" fill="${fill}" />`);
      }
    }
    return `
      <svg viewBox="0 0 116 60" class="w-full h-14" aria-hidden="true">
        ${dots.join('')}
      </svg>
    `;
  }

  // Screenshot 2: Visibility perspective wedge/funnel with red indicator
  function visibilityWedge(visMeters = 6000) {
    const km = Math.max(0.5, Math.min(10, visMeters / 1000));
    const frac = km / 10;
    const steps = 6;
    const lines = [];
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = 14 + t * 88;
      const halfH = t * 23;
      const isCurrent = Math.abs(t - frac) <= 0.11;
      lines.push(`<line x1="${x.toFixed(1)}" y1="${(32 - halfH).toFixed(1)}" x2="${x.toFixed(1)}" y2="${(32 + halfH).toFixed(1)}" stroke="${isCurrent ? '#D71921' : '#505056'}" stroke-width="${isCurrent ? 1.8 : 1}" />`);
    }
    const markerX = 14 + frac * 88;
    const markerH = frac * 23;
    return `
      <svg viewBox="0 0 116 64" class="w-full h-14" aria-hidden="true">
        <polygon points="14,32 102,9 102,55" fill="none" stroke="#8E8E93" stroke-width="1.2" />
        ${lines.join('')}
        <line x1="${markerX.toFixed(1)}" y1="${(32 - markerH).toFixed(1)}" x2="${markerX.toFixed(1)}" y2="${(32 + markerH).toFixed(1)}" stroke="#D71921" stroke-width="2" />
      </svg>
    `;
  }

  // Screenshot 2 & 3: Wind speed compass dial with red needle
  function windDial(deg = 270) {
    const rad = ((deg - 90) * Math.PI) / 180;
    const nx = 44 + Math.cos(rad) * 23;
    const ny = 34 + Math.sin(rad) * 23;
    const tx = 44 - Math.cos(rad) * 6;
    const ty = 34 - Math.sin(rad) * 6;
    return `
      <svg viewBox="0 0 88 68" class="w-full h-16" aria-hidden="true">
        <circle cx="44" cy="34" r="24" fill="none" stroke="#7A7A80" stroke-width="1.3" />
        <circle cx="44" cy="34" r="20" fill="none" stroke="#28282C" stroke-width="1" stroke-dasharray="2 3" />
        <circle cx="44" cy="10" r="1.8" fill="#F2F2F2" />
        <line x1="${tx.toFixed(1)}" y1="${ty.toFixed(1)}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="#D71921" stroke-width="2" stroke-linecap="round" />
        <circle cx="44" cy="34" r="2.6" fill="#0E0E0E" stroke="#F2F2F2" stroke-width="1.2" />
      </svg>
    `;
  }

  // Screenshot 2: Humidity wireframe cylinder filled to %
  function humidityCylinder(humidity = 50) {
    const pct = Math.max(0, Math.min(100, humidity)) / 100;
    const topY = 14;
    const bottomY = 52;
    const waterY = bottomY - pct * (bottomY - topY);
    return `
      <svg viewBox="0 0 88 66" class="w-full h-16" aria-hidden="true">
        <path d="M26,${topY} L26,${bottomY} A18,6 0 0 0 62,${bottomY} L62,${topY}" fill="none" stroke="#5A5A60" stroke-width="1.2" />
        <ellipse cx="44" cy="${topY}" rx="18" ry="6" fill="none" stroke="#7A7A80" stroke-width="1.2" />
        <path d="M26,${waterY.toFixed(1)} L26,${bottomY} A18,6 0 0 0 62,${bottomY} L62,${waterY.toFixed(1)} Z" fill="#1F1F23" />
        <ellipse cx="44" cy="${waterY.toFixed(1)}" rx="18" ry="5.5" fill="none" stroke="#F2F2F2" stroke-width="1.5" />
      </svg>
    `;
  }

  // Screenshot 2: Pressure circular rotary dial
  function pressureDial(hpa = 1012) {
    const norm = Math.max(0, Math.min(1, (hpa - 980) / 55));
    const angle = (-215 + norm * 250) * (Math.PI / 180);
    const dx = 44 + Math.cos(angle) * 28;
    const dy = 38 + Math.sin(angle) * 28;
    return `
      <svg viewBox="0 0 88 74" class="w-full h-16" aria-hidden="true">
        <circle cx="44" cy="38" r="28" fill="none" stroke="#2D2D32" stroke-width="4" stroke-dasharray="140 50" transform="rotate(140 44 38)" />
        <circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="4.2" fill="#F2F2F2" />
        <text x="44" y="42" text-anchor="middle" fill="#F2F2F2" font-family="JetBrains Mono, monospace" font-size="13" font-weight="500">${Math.round(hpa)}</text>
        <text x="44" y="54" text-anchor="middle" fill="#707076" font-family="JetBrains Mono, monospace" font-size="7">HPA</text>
      </svg>
    `;
  }

  // Screenshot 2: Sunrise & Sunset sine arc with live red sun dot
  function sunArc(progress = 0.62) {
    const p = Math.max(0, Math.min(1, progress));
    const x = 10 + p * 96;
    const y = 34 - Math.sin(p * Math.PI) * 20;
    return `
      <svg viewBox="0 0 116 56" class="w-full h-14" aria-hidden="true">
        <line x1="6" y1="34" x2="110" y2="34" stroke="#2B2B30" stroke-width="1" stroke-dasharray="2 2" />
        <path d="M10,34 C30,34 38,14 58,14 C78,14 86,34 106,34" fill="none" stroke="#C7C7CC" stroke-width="1.4" />
        <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="#D71921" />
      </svg>
    `;
  }

  return {
    dotMatrixWeather,
    uvGauge,
    aqiMatrix,
    visibilityWedge,
    windDial,
    humidityCylinder,
    pressureDial,
    sunArc,
  };
})();
