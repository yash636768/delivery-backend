const Rider = require('./rider.model');
const RiderLocationHistory = require('./riderLocationHistory.model');
const User = require('../users/user.model');
const {
  ConflictError,
  NotFoundError,
  ForbiddenError,
  BadRequestError,
} = require('../../common/errors/AppError');
const {
  RIDER_VERIFICATION_STATUS,
  RIDER_AVAILABILITY_STATUS,
  ROLES,
} = require('../../common/constants');
const env = require('../../config/env');

class RiderService {
  async registerRider(user, data) {
    const existing = await Rider.findOne({ userId: user._id });
    if (existing) {
      throw new ConflictError('Rider profile already exists for this account');
    }

    const rider = await Rider.create({
      userId: user._id,
      vehicleType: data.vehicleType,
      vehicleRegistration: data.vehicleRegistration,
      licenseNumber: data.licenseNumber,
      verificationStatus: RIDER_VERIFICATION_STATUS.PENDING,
      availabilityStatus: RIDER_AVAILABILITY_STATUS.OFFLINE,
    });

    if (user.role !== ROLES.RIDER && user.role !== ROLES.ADMIN) {
      await User.findByIdAndUpdate(user._id, { role: ROLES.RIDER });
    }

    return rider;
  }

  async getMyProfile(userId) {
    const rider = await Rider.findOne({ userId }).populate(
      'userId',
      'name email phone accountStatus'
    );
    if (!rider) {
      throw new NotFoundError('Rider profile not found for this user');
    }
    return rider;
  }

  async updateMyProfile(userId, updates) {
    const rider = await this.getMyProfile(userId);
    if (updates.vehicleType) rider.vehicleType = updates.vehicleType;
    if (updates.vehicleRegistration) rider.vehicleRegistration = updates.vehicleRegistration;
    if (updates.licenseNumber) rider.licenseNumber = updates.licenseNumber;
    await rider.save();
    return rider;
  }

  async updateAvailability(userId, availabilityStatus) {
    const rider = await this.getMyProfile(userId);

    if (availabilityStatus === RIDER_AVAILABILITY_STATUS.ONLINE) {
      if (rider.verificationStatus !== RIDER_VERIFICATION_STATUS.APPROVED) {
        throw new ForbiddenError(
          `Cannot go ONLINE: Rider verification status is currently '${rider.verificationStatus}'. An administrator must approve your account first.`
        );
      }
    }

    rider.availabilityStatus = availabilityStatus;
    await rider.save();
    return rider;
  }

  async updateLocation(
    userId,
    { coordinates, accuracyMeters, speedKmh, bearingDegrees, timestamp }
  ) {
    const rider = await this.getMyProfile(userId);

    // Validate timestamp freshness if provided
    if (timestamp) {
      const recordTime = typeof timestamp === 'number' ? timestamp : new Date(timestamp).getTime();
      const ageSeconds = Math.floor((Date.now() - recordTime) / 1000);
      if (ageSeconds > env.RIDER_LOCATION_MAX_AGE_SECONDS) {
        throw new BadRequestError(
          `Location timestamp is too stale (${ageSeconds}s old). Maximum permitted age is ${env.RIDER_LOCATION_MAX_AGE_SECONDS}s.`
        );
      }
    }

    rider.currentLocation = {
      type: 'Point',
      coordinates,
    };
    rider.lastLocationAt = new Date();
    await rider.save();

    // Persist to location history (async fire-and-forget or awaited)
    await RiderLocationHistory.create({
      riderId: rider._id,
      location: rider.currentLocation,
      accuracyMeters,
      speedKmh,
      bearingDegrees,
      recordedAt: rider.lastLocationAt,
    });

    return {
      currentLocation: rider.currentLocation,
      lastLocationAt: rider.lastLocationAt,
      availabilityStatus: rider.availabilityStatus,
    };
  }

  async adminListRiders(query) {
    const filter = {};
    if (query.verificationStatus) filter.verificationStatus = query.verificationStatus;
    if (query.availabilityStatus) filter.availabilityStatus = query.availabilityStatus;
    if (query.vehicleType) filter.vehicleType = query.vehicleType;

    const page = Math.max(1, parseInt(query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit) || 20));
    const skip = (page - 1) * limit;

    const [riders, total] = await Promise.all([
      Rider.find(filter)
        .populate('userId', 'name email phone accountStatus')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Rider.countDocuments(filter),
    ]);

    return {
      riders,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async adminGetRider(riderId) {
    const rider = await Rider.findById(riderId).populate(
      'userId',
      'name email phone accountStatus'
    );
    if (!rider) {
      throw new NotFoundError('Rider not found');
    }
    return rider;
  }

  async adminUpdateVerification(riderId, { verificationStatus }) {
    const rider = await Rider.findById(riderId);
    if (!rider) {
      throw new NotFoundError('Rider not found');
    }

    rider.verificationStatus = verificationStatus;
    if (
      verificationStatus === RIDER_VERIFICATION_STATUS.SUSPENDED ||
      verificationStatus === RIDER_VERIFICATION_STATUS.REJECTED
    ) {
      rider.availabilityStatus = RIDER_AVAILABILITY_STATUS.OFFLINE;
    }

    await rider.save();
    return rider;
  }

  async adminUpdateRiderStatus(riderId, updates) {
    const rider = await Rider.findById(riderId);
    if (!rider) {
      throw new NotFoundError('Rider not found');
    }

    if (updates.maximumConcurrentDeliveries !== undefined) {
      rider.maximumConcurrentDeliveries = updates.maximumConcurrentDeliveries;
    }
    if (updates.availabilityStatus !== undefined) {
      rider.availabilityStatus = updates.availabilityStatus;
    }

    await rider.save();
    return rider;
  }
}

module.exports = new RiderService();
