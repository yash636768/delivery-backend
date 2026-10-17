/**
 * ============================================================================
 * UNIVERSAL DELIVERY MANAGEMENT SYSTEM (UDMS) - RIDER SIMULATOR (DEV ONLY)
 * ============================================================================
 * This script simulates an active rider's GPS location movements, offer
 * acceptance, pickup, transit breadcrumbs, and delivery completion via OTP.
 */
const { connectDB, disconnectDB } = require('../src/config/database');
const Rider = require('../src/modules/riders/rider.model');
const User = require('../src/modules/users/user.model');
const dispatchService = require('../src/modules/dispatch/dispatch.service');
const deliveryService = require('../src/modules/deliveries/delivery.service');
const riderService = require('../src/modules/riders/rider.service');
const { RIDER_AVAILABILITY_STATUS, RIDER_VERIFICATION_STATUS } = require('../src/common/constants');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const runSimulator = async () => {
  try {
    console.log('------------------------------------------------------------');
    console.log('   UDMS RIDER SIMULATOR (DEVELOPMENT ONLY)                  ');
    console.log('------------------------------------------------------------');
    await connectDB();

    // 1. Locate approved demo rider
    const riderUser = await User.findOne({ email: 'rider.approved@udms.local' });
    if (!riderUser) {
      console.error('[Simulator] Demo rider not found. Please run `npm run seed` first.');
      process.exit(1);
    }

    const riderDoc = await Rider.findOne({ userId: riderUser._id });
    if (!riderDoc || riderDoc.verificationStatus !== RIDER_VERIFICATION_STATUS.APPROVED) {
      console.error('[Simulator] Rider must be approved before simulation.');
      process.exit(1);
    }

    console.log(`[Simulator] Activating Rider: ${riderUser.name} (${riderDoc.vehicleRegistration})`);

    // 2. Set Rider ONLINE
    await riderService.updateAvailability(riderUser._id, RIDER_AVAILABILITY_STATUS.ONLINE);
    console.log('[Simulator] Rider status updated to: ONLINE');

    // 3. Define GPS route from Connaught Place to India Gate
    const waypoints = [
      [77.2185, 28.6325], // Near CP Inner Circle
      [77.2205, 28.6280], // Radial Road / Janpath
      [77.2230, 28.6235], // Janpath / Windsor Place
      [77.2260, 28.6180], // Rajpath crossing
      [77.2295, 28.6129], // India Gate Dropoff
    ];

    console.log(`[Simulator] Simulating GPS breadcrumbs across ${waypoints.length} waypoints...`);
    for (let i = 0; i < waypoints.length; i++) {
      const coords = waypoints[i];
      await riderService.updateLocation(riderUser._id, {
        coordinates: coords,
        accuracyMeters: 4,
        speedKmh: 30,
        bearingDegrees: 155,
        timestamp: new Date(),
      });
      console.log(` -> Waypoint ${i + 1}/${waypoints.length}: [Lng: ${coords[0]}, Lat: ${coords[1]}] recorded`);
      await sleep(1000);
    }

    console.log('[Simulator] Simulated route completed successfully.');
    console.log('------------------------------------------------------------');
    console.log(' Rider is standing by ready for dispatch offers.');
    console.log('------------------------------------------------------------');

    await disconnectDB();
    process.exit(0);
  } catch (error) {
    console.error('[Simulator] Simulator encountered an error:', error);
    process.exit(1);
  }
};

if (require.main === module) {
  runSimulator();
}

module.exports = runSimulator;
