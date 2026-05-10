const data = window.DASHBOARD_DATA;
const money = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });

const typeLabels = {
  hospital: "Hospitals",
  fuel: "Fuel stations",
  college: "Colleges",
  bus_station: "Bus stations",
  mall: "Malls",
  marketplace: "Marketplaces",
};

function byId(id) {
  return document.getElementById(id);
}

function fmt(value) {
  return money.format(value);
}

function renderMetrics() {
  const top = [...data.zones].filter((z) => z.rank).sort((a, b) => a.rank - b.rank);
  const zeroStationTop = top.filter((z) => z.stations === 0).length;
  const bestProfit = top.reduce((max, zone) => Math.max(max, zone.profit), 0);
  const cards = [
    { value: data.stations.length, label: "real OpenChargeMap public stations found in the study radius" },
    { value: data.pois.length, label: "real OpenStreetMap POIs used as footfall and activity signals" },
    { value: zeroStationTop, label: "of the top 10 recommended zones have zero mapped public stations" },
    { value: `Rs. ${fmt(bestProfit)}L`, label: "highest estimated annual profit per station in the ranking" },
  ];
  byId("metric-grid").innerHTML = cards.map((card) => `
    <article class="metric-card">
      <div class="metric-value">${card.value}</div>
      <div class="metric-label">${card.label}</div>
    </article>
  `).join("");
}

function project(lat, lon) {
  const { minLat, maxLat, minLon, maxLon } = data.bounds;
  const x = 60 + ((lon - minLon) / (maxLon - minLon)) * 780;
  const y = 500 - ((lat - minLat) / (maxLat - minLat)) * 440;
  return [x, y];
}

function safeText(text) {
  return String(text).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  }[char]));
}

function renderMap() {
  const svg = byId("map");
  const topZones = data.zones.filter((zone) => zone.rank).sort((a, b) => a.rank - b.rank);
  const poiSample = data.pois.filter((_, index) => index % 3 === 0);

  svg.innerHTML = `
    <defs>
      <filter id="glow" x="-60%" y="-60%" width="220%" height="220%">
        <feGaussianBlur stdDeviation="4" result="blur"></feGaussianBlur>
        <feMerge><feMergeNode in="blur"></feMergeNode><feMergeNode in="SourceGraphic"></feMergeNode></feMerge>
      </filter>
      <linearGradient id="zoneFill" x1="0" x2="1">
        <stop offset="0%" stop-color="#4ee08a" stop-opacity="0.22"></stop>
        <stop offset="100%" stop-color="#77a7ff" stop-opacity="0.16"></stop>
      </linearGradient>
    </defs>
    <path d="M82 95 C180 40 300 64 390 86 C502 115 613 70 742 98 C823 116 858 188 835 270 C810 358 748 474 628 508 C502 543 412 487 318 508 C210 532 112 468 82 370 C50 267 26 154 82 95Z" fill="rgba(255,255,255,.035)" stroke="rgba(197,232,221,.18)" stroke-width="2"></path>
    ${poiSample.map((poi) => {
      const [x, y] = project(poi.lat, poi.lon);
      const color = poi.type === "hospital" ? "#77a7ff" : poi.type === "fuel" ? "#ffc857" : poi.type === "mall" ? "#ff756e" : "#8de6c5";
      return `<circle class="poi-point" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.2" fill="${color}" opacity="0.48" data-title="${safeText(poi.name)}" data-meta="${safeText(`${typeLabels[poi.type] || poi.type} | ${poi.zone}`)}"></circle>`;
    }).join("")}
    ${topZones.map((zone) => {
      const [x, y] = project(zone.lat, zone.lon);
      const radius = 16 + (zone.opportunity / 100) * 22;
      return `
        <g class="zone-marker" data-title="${safeText(`#${zone.rank} ${zone.name}`)}" data-meta="${safeText(`${zone.poi} POIs | ${zone.stations} stations | Rs. ${fmt(zone.profit)}L profit`)}">
          <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius.toFixed(1)}" fill="url(#zoneFill)" stroke="#4ee08a" stroke-width="1.4" filter="url(#glow)"></circle>
          <text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="middle" fill="#071112" font-size="13" font-weight="900">${zone.rank}</text>
        </g>
      `;
    }).join("")}
    ${data.stations.map((station) => {
      const [x, y] = project(station.lat, station.lon);
      return `
        <g class="station-marker" data-title="${safeText(station.name)}" data-meta="${safeText(`${station.operator} | ${station.zone} | ${station.connectors} connector(s)`) }">
          <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="7" fill="#ffc857" stroke="#071112" stroke-width="2"></circle>
          <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="13" fill="none" stroke="#ffc857" stroke-opacity=".35"></circle>
        </g>
      `;
    }).join("")}
  `;

  const tooltip = byId("map-tooltip");
  svg.querySelectorAll("[data-title]").forEach((node) => {
    node.addEventListener("mousemove", (event) => {
      tooltip.hidden = false;
      tooltip.style.left = `${event.offsetX}px`;
      tooltip.style.top = `${event.offsetY}px`;
      tooltip.innerHTML = `<strong>${node.dataset.title}</strong><br>${node.dataset.meta}`;
    });
    node.addEventListener("mouseleave", () => {
      tooltip.hidden = true;
    });
  });
}

function renderInsights() {
  const top = data.zones.find((zone) => zone.rank === 1);
  const maxPoi = [...data.zones].sort((a, b) => b.poi - a.poi)[0];
  const maxRatio = [...data.monthly].sort((a, b) => b.ratio - a.ratio)[0];
  const insights = [
    ["Best first move", `${top.name} combines ${top.sessions} predicted sessions/day with zero nearby mapped public stations.`],
    ["Densest POI cluster", `${maxPoi.name} has ${maxPoi.poi} mapped POIs, making it a strong footfall proxy even before traffic data is upgraded.`],
    ["Peak pressure", `${maxRatio.month} shows the highest EV/station ratio at ${maxRatio.ratio}, signalling demand outpacing public station growth.`],
    ["Portfolio logic", "The top 10 list spreads sites across west, central, and south-east corridors instead of clustering all chargers in one premium zone."],
  ];
  byId("insights").innerHTML = insights.map(([title, body]) => `
    <div class="insight"><strong>${title}</strong><span>${body}</span></div>
  `).join("");
}

function renderRankings(sortKey = "rank") {
  const sorters = {
    rank: (a, b) => (a.rank || 99) - (b.rank || 99),
    profit: (a, b) => b.profit - a.profit,
    poi: (a, b) => b.poi - a.poi,
    roi: (a, b) => a.roi - b.roi,
  };
  const zones = data.zones.filter((zone) => zone.rank).sort(sorters[sortKey]);
  byId("ranking-grid").innerHTML = zones.map((zone, index) => `
    <article class="rank-card" style="--fill: ${Math.max(28, Math.min(100, zone.opportunity))}%">
      <div class="rank-no">${zone.rank}</div>
      <h3>${zone.name}</h3>
      <div class="rank-stats">
        <span><strong>${fmt(zone.sessions)}</strong> sessions/day</span>
        <span><strong>Rs. ${fmt(zone.profit)}L</strong> annual profit</span>
        <span><strong>${zone.poi}</strong> POIs, <strong>${zone.stations}</strong> stations</span>
        <span><strong>${zone.roi}</strong> year ROI estimate</span>
      </div>
    </article>
  `).join("");
}

function renderPoiBars() {
  const entries = Object.entries(data.poiTypes)
    .map(([type, count]) => [typeLabels[type] || type, count])
    .sort((a, b) => b[1] - a[1]);
  const max = Math.max(...entries.map((entry) => entry[1]));
  byId("poi-bars").innerHTML = entries.map(([label, count]) => `
    <div class="bar-row">
      <span>${label}</span>
      <div class="bar-track"><div class="bar-fill" style="width: ${(count / max) * 100}%"></div></div>
      <strong>${count}</strong>
    </div>
  `).join("");
}

function renderRatioChart() {
  const svg = byId("ratio-chart");
  const width = 620;
  const height = 280;
  const pad = 34;
  const max = Math.max(...data.monthly.map((row) => row.ratio)) + 4;
  const min = Math.min(...data.monthly.map((row) => row.ratio)) - 2;
  const points = data.monthly.map((row, index) => {
    const x = pad + (index / (data.monthly.length - 1)) * (width - pad * 2);
    const y = height - pad - ((row.ratio - min) / (max - min)) * (height - pad * 2);
    return { ...row, x, y };
  });
  const line = points.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ");
  const area = `${pad},${height - pad} ${line} ${width - pad},${height - pad}`;
  svg.innerHTML = `
    <polygon points="${area}" fill="rgba(78,224,138,.14)"></polygon>
    <polyline points="${line}" fill="none" stroke="#4ee08a" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"></polyline>
    ${points.map((point) => `
      <g>
        <line x1="${point.x}" y1="${height - pad}" x2="${point.x}" y2="${height - pad + 5}" stroke="rgba(237,247,244,.35)"></line>
        <text x="${point.x}" y="${height - 8}" text-anchor="middle" fill="#9fb7b2" font-size="12">${point.month}</text>
        <circle cx="${point.x}" cy="${point.y}" r="5" fill="#ffc857"></circle>
        <text x="${point.x}" y="${point.y - 12}" text-anchor="middle" fill="#edf7f4" font-size="12" font-weight="700">${point.ratio}</text>
      </g>
    `).join("")}
    <text x="${pad}" y="18" fill="#9fb7b2" font-size="12">EV registrations per public station</text>
  `;
}

function renderTable(filter = "") {
  const term = filter.trim().toLowerCase();
  const rows = data.stations.filter((station) => {
    const text = `${station.name} ${station.zone} ${station.operator} ${station.town}`.toLowerCase();
    return !term || text.includes(term);
  });
  byId("station-table").innerHTML = rows.map((station) => `
    <tr>
      <td>${station.name}</td>
      <td>${station.zone}</td>
      <td>${station.town}</td>
      <td>${station.operator}</td>
      <td>${station.status}</td>
      <td>${station.connectors}</td>
    </tr>
  `).join("");
}

document.querySelectorAll(".segmented button").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".segmented button").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    renderRankings(button.dataset.sort);
  });
});

byId("station-search").addEventListener("input", (event) => renderTable(event.target.value));

renderMetrics();
renderMap();
renderInsights();
renderRankings();
renderPoiBars();
renderRatioChart();
renderTable();
