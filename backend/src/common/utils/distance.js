const { BadRequestError } = require('../errors/AppError');
const { VEHICLE_TYPE } = require('../constants/statuses');

const EARTH_RADIUS_METERS = 6371000;

// Average transit speeds in km/h by vehicle type
const AVERAGE_SPEEDS_KMH = {
  [VEHICLE_TYPE.BICYCLE]: 15,
  [VEHICLE_TYPE.MOTORCYCLE]: 30,
  [VEHICLE_TYPE.SCOOTER]: 25,
  [VEHICLE_TYPE.CAR]: 25,
  [VEHICLE_TYPE.VAN]: 22,
  [VEHICLE_TYPE.TRUCK]: 20,
};

/**
 * Validates GeoJSON [longitude, latitude] coordinates
 */
const validateCoordinates = (coords) => {
  if (!Array.isArray(coords) || coords.length !== 2) {
    throw new BadRequestError('Coordinates must be an array of [longitude, latitude]');
  }
  const [lng, lat] = coords;
  if (typeof lng !== 'number' || isNaN(lng) || lng < -180 || lng > 180) {
    throw new BadRequestError(`Invalid longitude value: ${lng}. Must be between -180 and 180.`);
  }
  if (typeof lat !== 'number' || isNaN(lat) || lat < -90 || lat > 90) {
    throw new BadRequestError(`Invalid latitude value: ${lat}. Must be between -90 and 90.`);
  }
  return true;
};

const toRadians = (degrees) => (degrees * Math.PI) / 180;

/**
 * Calculates straight-line distance between two GeoJSON points using Haversine formula
 * @param {Array<number>} origin - [longitude, latitude]
 * @param {Array<number>} destination - [longitude, latitude]
 * @returns {{ meters: number, kilometers: number }}
 */
const calculateStraightLineDistance = (origin, destination) => {
  validateCoordinates(origin);
  validateCoordinates(destination);

  const [lon1, lat1] = origin;
  const [lon2, lat2] = destination;

  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const meters = Math.round(EARTH_RADIUS_METERS * c);
  const kilometers = Number((meters / 1000).toFixed(2));

  return { meters, kilometers };
};

/**
 * Estimates travel duration in seconds based on distance and vehicle type
 */
const estimateTravelDuration = (distanceMeters, vehicleType = VEHICLE_TYPE.MOTORCYCLE) => {
  const speedKmh = AVERAGE_SPEEDS_KMH[vehicleType] || 25;
  const speedMps = (speedKmh * 1000) / 3600;
  // Apply a 1.25 urban congestion multiplier for realistic straight-line-to-road factor
  const estimatedSeconds = Math.ceil((distanceMeters / speedMps) * 1.25);
  return Math.max(estimatedSeconds, 60); // Minimum 1 minute
};

/**
 * Estimates arrival time Date and duration
 */
const estimateArrivalTime = (
  distanceMeters,
  vehicleType = VEHICLE_TYPE.MOTORCYCLE,
  bufferMultiplier = 1.0
) => {
  const baseSeconds = estimateTravelDuration(distanceMeters, vehicleType);
  const totalSeconds = Math.ceil(baseSeconds * bufferMultiplier);
  const estimatedArrivalAt = new Date(Date.now() + totalSeconds * 1000);
  return {
    durationSeconds: totalSeconds,
    estimatedArrivalAt,
  };
};

module.exports = {
  validateCoordinates,
  calculateStraightLineDistance,
  estimateTravelDuration,
  estimateArrivalTime,
  AVERAGE_SPEEDS_KMH,
};
