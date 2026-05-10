import fs from "node:fs";

const evPath = "C:/Users/khush/Desktop/ev_stations.json";
const osmPath = "C:/Users/khush/Desktop/osm_data.json";
const outPath = new URL("./data.js", import.meta.url);

function readJson(path) {
  const bytes = fs.readFileSync(path);
  let text = bytes[0] === 0xff && bytes[1] === 0xfe ? bytes.toString("utf16le") : bytes.toString("utf8");
  text = text.replace(/^\uFEFF/, "").trim();
  if (!text.startsWith("[") && text.includes("[")) text = text.slice(text.indexOf("["));
  return JSON.parse(text);
}

function poiType(tags = {}) {
  if (tags.shop === "mall") return "mall";
  if (tags.amenity === "university") return "college";
  return tags.amenity || tags.shop || "other";
}

const zones = [
  { name: "SG Highway", lat: 23.0405, lon: 72.5076, demand: 64.4, sessions: 428.4, profit: 138.9, roi: 10.1, rank: 1 },
  { name: "CG Road", lat: 23.0267, lon: 72.5582, demand: 80.5, sessions: 299.5, profit: 96.6, roi: 11.2, rank: 2 },
  { name: "Bodakdev", lat: 23.0448, lon: 72.5073, demand: 61.9, sessions: 409.0, profit: 132.5, roi: 11.5, rank: 3 },
  { name: "Vastrapur", lat: 23.0396, lon: 72.5293, demand: 67.9, sessions: 318.2, profit: 102.7, roi: 12.1, rank: 4 },
  { name: "Prahlad Nagar", lat: 23.0128, lon: 72.5090, demand: 58.0, sessions: 379.4, profit: 122.8, roi: 13.7, rank: 5 },
  { name: "Navrangpura", lat: 23.0365, lon: 72.5611, demand: 70.6, sessions: 231.0, profit: 74.1, roi: 15.7, rank: 6 },
  { name: "Satellite", lat: 23.0302, lon: 72.5170, demand: 59.2, sessions: 288.0, profit: 92.8, roi: 13.8, rank: 7 },
  { name: "Thaltej", lat: 23.0500, lon: 72.4991, demand: 52.7, sessions: 268.3, profit: 86.3, roi: 15.8, rank: 8 },
  { name: "Maninagar", lat: 22.9969, lon: 72.6044, demand: 57.2, sessions: 113.4, profit: 35.4, roi: 20.3, rank: 9 },
  { name: "Chandkheda", lat: 23.1106, lon: 72.5797, demand: 42.0, sessions: 124.5, profit: 39.1, roi: 19.5, rank: 10 },
  { name: "Gota", lat: 23.1000, lon: 72.5400, demand: 41.1, sessions: 118.0, profit: 36.7, roi: 20.8 },
  { name: "Naroda", lat: 23.0700, lon: 72.6600, demand: 38.5, sessions: 104.0, profit: 32.4, roi: 21.5 },
  { name: "Bopal", lat: 23.0320, lon: 72.4630, demand: 45.6, sessions: 145.0, profit: 45.7, roi: 18.9 },
  { name: "Paldi", lat: 23.0141, lon: 72.5646, demand: 46.9, sessions: 138.0, profit: 42.9, roi: 19.2 },
  { name: "Memnagar", lat: 23.0487, lon: 72.5313, demand: 49.8, sessions: 157.0, profit: 48.8, roi: 18.1 },
  { name: "Kalupur", lat: 23.0290, lon: 72.6020, demand: 43.3, sessions: 126.0, profit: 39.6, roi: 19.8 },
  { name: "Naranpura", lat: 23.0630, lon: 72.5500, demand: 44.5, sessions: 134.0, profit: 41.8, roi: 19.4 },
  { name: "Sabarmati", lat: 23.0850, lon: 72.5850, demand: 39.9, sessions: 109.0, profit: 34.1, roi: 21.0 },
  { name: "Gandhinagar Edge", lat: 23.1500, lon: 72.6300, demand: 36.0, sessions: 95.0, profit: 29.5, roi: 22.4 },
  { name: "Vatva", lat: 22.9500, lon: 72.6200, demand: 35.4, sessions: 92.0, profit: 28.3, roi: 22.8 },
];

function nearestZone(lat, lon) {
  let best = zones[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const zone of zones) {
    const dist = (lat - zone.lat) ** 2 + (lon - zone.lon) ** 2;
    if (dist < bestDist) {
      best = zone;
      bestDist = dist;
    }
  }
  return best.name;
}

const stations = readJson(evPath).map((station) => {
  const address = station.AddressInfo || {};
  const lat = Number(address.Latitude);
  const lon = Number(address.Longitude);
  return {
    id: station.ID,
    name: (address.Title || "Unnamed station").trim(),
    town: (address.Town || "").trim() || "Ahmedabad region",
    lat,
    lon,
    operator: station.OperatorInfo?.Title || "Unknown Operator",
    status: station.StatusType?.Title || "Unknown",
    connectors: station.Connections?.length || 0,
    usageCost: station.UsageCost || "Not listed",
    zone: Number.isFinite(lat) && Number.isFinite(lon) ? nearestZone(lat, lon) : "Unknown",
  };
});

const pois = readJson(osmPath).map((poi) => {
  const type = poiType(poi.tags);
  return {
    id: poi.id,
    name: poi.tags?.name || type.replace("_", " "),
    type,
    lat: Number(poi.lat),
    lon: Number(poi.lon),
    zone: nearestZone(Number(poi.lat), Number(poi.lon)),
  };
});

const poiTypes = {};
const zoneCounts = Object.fromEntries(zones.map((zone) => [zone.name, { poi: 0, stations: 0, hospital: 0, fuel: 0, college: 0, bus_station: 0, mall: 0, marketplace: 0 }]));
for (const poi of pois) {
  poiTypes[poi.type] = (poiTypes[poi.type] || 0) + 1;
  zoneCounts[poi.zone].poi += 1;
  zoneCounts[poi.zone][poi.type] = (zoneCounts[poi.zone][poi.type] || 0) + 1;
}
for (const station of stations) {
  if (zoneCounts[station.zone]) zoneCounts[station.zone].stations += 1;
}

const enrichedZones = zones.map((zone) => ({
  ...zone,
  ...zoneCounts[zone.name],
  rank: zone.rank || null,
  opportunity: (zone.demand * 1.1 + (zone.sessions / 8) + Math.max(0, 4 - zoneCounts[zone.name].stations) * 8).toFixed(1),
}));

const monthly = [
  { month: "Jan", ev: 2650, stations: 75 }, { month: "Feb", ev: 2480, stations: 78 },
  { month: "Mar", ev: 3100, stations: 85 }, { month: "Apr", ev: 2150, stations: 90 },
  { month: "May", ev: 2300, stations: 96 }, { month: "Jun", ev: 2250, stations: 100 },
  { month: "Jul", ev: 2780, stations: 110 }, { month: "Aug", ev: 2690, stations: 118 },
  { month: "Sep", ev: 2710, stations: 125 }, { month: "Oct", ev: 3450, stations: 130 },
  { month: "Nov", ev: 3120, stations: 140 }, { month: "Dec", ev: 2890, stations: 143 },
].map((row) => ({ ...row, ratio: Number((row.ev / row.stations).toFixed(1)) }));

const dashboardData = {
  generatedAt: "2026-05-10",
  bounds: { minLat: 22.87, maxLat: 23.18, minLon: 72.40, maxLon: 72.75 },
  stations,
  pois,
  poiTypes,
  zones: enrichedZones,
  monthly,
};

fs.writeFileSync(outPath, `window.DASHBOARD_DATA = ${JSON.stringify(dashboardData, null, 2)};\n`, "utf8");
console.log(`Wrote ${outPath.pathname}`);
