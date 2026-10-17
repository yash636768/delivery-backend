// Realistic City Presets with Curated Route Coordinates
export const CITY_PRESETS = [
  {
    id: 'delhi',
    name: 'Delhi NCR',
    area: 'Connaught Place → DLF Phase 2',
    pickup: {
      name: 'The Artisan Bistro (Connaught Place)',
      lat: 28.6315,
      lng: 77.2167,
    },
    dropoff: {
      name: 'Skyline Residences (DLF Phase 2)',
      lat: 28.4986,
      lng: 77.0878,
    },
    baseKm: 18.2,
    baseFare: 65,
    waypoints: [
      { lat: 28.6315, lng: 77.2167 },
      { lat: 28.6190, lng: 77.2090 },
      { lat: 28.5910, lng: 77.1850 },
      { lat: 28.5680, lng: 77.1620 },
      { lat: 28.5350, lng: 77.1320 },
      { lat: 28.5120, lng: 77.1080 },
      { lat: 28.4986, lng: 77.0878 },
    ],
  },
  {
    id: 'bengaluru',
    name: 'Bengaluru Tech',
    area: 'Indiranagar → Koramangala 4th Block',
    pickup: {
      name: 'Blue Tokai Roastery (Indiranagar)',
      lat: 12.9784,
      lng: 77.6408,
    },
    dropoff: {
      name: 'Nexus Tech Park (Koramangala)',
      lat: 12.9352,
      lng: 77.6245,
    },
    baseKm: 5.8,
    baseFare: 40,
    waypoints: [
      { lat: 12.9784, lng: 77.6408 },
      { lat: 12.9692, lng: 77.6380 },
      { lat: 12.9601, lng: 77.6360 },
      { lat: 12.9515, lng: 77.6320 },
      { lat: 12.9420, lng: 77.6285 },
      { lat: 12.9352, lng: 77.6245 },
    ],
  },
  {
    id: 'mumbai',
    name: 'Mumbai Express',
    area: 'Bandra West → Bandra Kurla Complex (BKC)',
    pickup: {
      name: 'Subko Coffee Specialty (Bandra)',
      lat: 19.0596,
      lng: 72.8295,
    },
    dropoff: {
      name: 'One BKC Financial Tower',
      lat: 19.0664,
      lng: 72.8687,
    },
    baseKm: 4.6,
    baseFare: 35,
    waypoints: [
      { lat: 19.0596, lng: 72.8295 },
      { lat: 19.0560, lng: 72.8410 },
      { lat: 19.0585, lng: 72.8520 },
      { lat: 19.0620, lng: 72.8605 },
      { lat: 19.0664, lng: 72.8687 },
    ],
  },
];

// Calculate Haversine distance in KM
export function getDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return parseFloat((R * c).toFixed(2));
}

// Calculate bearing angle in degrees between two GPS points
export function calculateBearing(lat1, lng1, lat2, lng2) {
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const y = Math.sin(dLng) * Math.cos((lat2 * Math.PI) / 180);
  const x =
    Math.cos((lat1 * Math.PI) / 180) * Math.sin((lat2 * Math.PI) / 180) -
    Math.sin((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.cos(dLng);
  const brng = (Math.atan2(y, x) * 180) / Math.PI;
  return (brng + 360) % 360;
}

// Interpolate position along a list of waypoints based on progress [0.0 -> 1.0]
export function interpolateRoute(waypoints, progress) {
  if (!waypoints || waypoints.length === 0) return { lat: 0, lng: 0, bearing: 0 };
  if (waypoints.length === 1 || progress <= 0) {
    return { ...waypoints[0], bearing: 0 };
  }
  if (progress >= 1) {
    const last = waypoints[waypoints.length - 1];
    const prev = waypoints[waypoints.length - 2];
    return { ...last, bearing: calculateBearing(prev.lat, prev.lng, last.lat, last.lng) };
  }

  const totalSegments = waypoints.length - 1;
  const scaled = progress * totalSegments;
  const segIndex = Math.min(Math.floor(scaled), totalSegments - 1);
  const segFraction = scaled - segIndex;

  const p1 = waypoints[segIndex];
  const p2 = waypoints[segIndex + 1];

  const lat = p1.lat + (p2.lat - p1.lat) * segFraction;
  const lng = p1.lng + (p2.lng - p1.lng) * segFraction;
  const bearing = calculateBearing(p1.lat, p1.lng, p2.lat, p2.lng);

  return { lat, lng, bearing };
}
