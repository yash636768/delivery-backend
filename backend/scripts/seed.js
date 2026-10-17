const bcrypt = require('bcryptjs');
const { connectDB, disconnectDB } = require('../src/config/database');
const User = require('../src/modules/users/user.model');
const Rider = require('../src/modules/riders/rider.model');
const Merchant = require('../src/modules/merchants/merchant.model');
const Product = require('../src/modules/catalog/product.model');
const Address = require('../src/modules/addresses/address.model');
const PricingConfiguration = require('../src/modules/pricing/pricingConfiguration.model');
const Order = require('../src/modules/orders/order.model');
const Delivery = require('../src/modules/deliveries/delivery.model');
const {
  ROLES,
  ACCOUNT_STATUS,
  RIDER_VERIFICATION_STATUS,
  RIDER_AVAILABILITY_STATUS,
  ORDER_STATUS,
  DELIVERY_STATUS,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
} = require('../src/common/constants');

const seed = async () => {
  try {
    console.log('[Seed] Connecting to MongoDB...');
    await connectDB();

    const devPassword = 'Password123!';
    const passwordHash = await bcrypt.hash(devPassword, 10);

    // 1. Seed Pricing Configuration
    let pricingConfig = await PricingConfiguration.findOne({ isActive: true });
    if (!pricingConfig) {
      pricingConfig = await PricingConfiguration.create({
        currency: 'INR',
        baseFareMinorUnits: 4000, // 40.00 INR
        perKmRateMinorUnits: 1200, // 12.00 INR/km
        perKgRateMinorUnits: 500, // 5.00 INR/kg
        minimumFeeMinorUnits: 5000,
        maximumFeeMinorUnits: 100000,
        handlingFeeMinorUnits: 1000,
        surgeMultiplier: 1.0,
        taxRatePercentage: 18,
        maxServiceDistanceKm: 50,
        isActive: true,
      });
      console.log('[Seed] Created default pricing configuration');
    }

    // 2. Seed Customer
    let customer = await User.findOne({ email: 'customer.demo@udms.local' });
    if (!customer) {
      customer = await User.create({
        name: 'Rahul Customer',
        email: 'customer.demo@udms.local',
        phone: '+919811000001',
        passwordHash,
        role: ROLES.CUSTOMER,
        accountStatus: ACCOUNT_STATUS.ACTIVE,
        emailVerified: true,
      });
      console.log('[Seed] Created sample customer: customer.demo@udms.local');
    }

    // 3. Seed Saved Addresses
    const cpCoords = [77.2167, 28.6328];
    const igCoords = [77.2295, 28.6129];

    let pickupAddress = await Address.findOne({ userId: customer._id, label: 'Connaught Place HQ' });
    if (!pickupAddress) {
      pickupAddress = await Address.create({
        userId: customer._id,
        label: 'Connaught Place HQ',
        recipientName: 'Rahul Sharma',
        recipientPhone: '+919811000001',
        addressLine1: 'Block C, Inner Circle, Connaught Place',
        locality: 'Connaught Place',
        city: 'New Delhi',
        state: 'Delhi',
        postalCode: '110001',
        location: { type: 'Point', coordinates: cpCoords },
        isDefault: true,
      });
      console.log('[Seed] Created sample pickup address');
    }

    let dropAddress = await Address.findOne({ userId: customer._id, label: 'India Gate Residence' });
    if (!dropAddress) {
      dropAddress = await Address.create({
        userId: customer._id,
        label: 'India Gate Residence',
        recipientName: 'Priya Sharma',
        recipientPhone: '+919811000002',
        addressLine1: '4 Rajpath Marg, Near India Gate',
        locality: 'Central Vista',
        city: 'New Delhi',
        state: 'Delhi',
        postalCode: '110001',
        location: { type: 'Point', coordinates: igCoords },
      });
      console.log('[Seed] Created sample drop address');
    }

    // 4. Seed Approved Online Rider
    let approvedRiderUser = await User.findOne({ email: 'rider.approved@udms.local' });
    if (!approvedRiderUser) {
      approvedRiderUser = await User.create({
        name: 'Amit Approved Rider',
        email: 'rider.approved@udms.local',
        phone: '+919822000001',
        passwordHash,
        role: ROLES.RIDER,
        accountStatus: ACCOUNT_STATUS.ACTIVE,
        emailVerified: true,
      });

      await Rider.create({
        userId: approvedRiderUser._id,
        vehicleType: 'MOTORCYCLE',
        vehicleRegistration: 'DL-01-EV-2024',
        licenseNumber: 'DL1420200012345',
        verificationStatus: RIDER_VERIFICATION_STATUS.APPROVED,
        availabilityStatus: RIDER_AVAILABILITY_STATUS.ONLINE,
        currentLocation: { type: 'Point', coordinates: [77.218, 28.634] },
        lastLocationAt: new Date(),
        rating: 4.95,
        totalRatingsCount: 42,
        totalCompletedDeliveries: 50,
      });
      console.log('[Seed] Created sample approved online rider: rider.approved@udms.local');
    }

    // 5. Seed Pending Rider
    let pendingRiderUser = await User.findOne({ email: 'rider.pending@udms.local' });
    if (!pendingRiderUser) {
      pendingRiderUser = await User.create({
        name: 'Vikram Pending Rider',
        email: 'rider.pending@udms.local',
        phone: '+919822000002',
        passwordHash,
        role: ROLES.RIDER,
        accountStatus: ACCOUNT_STATUS.PENDING,
      });

      await Rider.create({
        userId: pendingRiderUser._id,
        vehicleType: 'SCOOTER',
        vehicleRegistration: 'DL-02-AB-5555',
        licenseNumber: 'DL1420230099999',
        verificationStatus: RIDER_VERIFICATION_STATUS.PENDING,
        availabilityStatus: RIDER_AVAILABILITY_STATUS.OFFLINE,
      });
      console.log('[Seed] Created sample pending rider: rider.pending@udms.local');
    }

    // 6. Seed Sample Merchant & Catalog Products
    let merchantUser = await User.findOne({ email: 'merchant.demo@udms.local' });
    if (!merchantUser) {
      merchantUser = await User.create({
        name: 'Delhi Gourmet Stores',
        email: 'merchant.demo@udms.local',
        phone: '+919833000001',
        passwordHash,
        role: ROLES.MERCHANT,
        accountStatus: ACCOUNT_STATUS.ACTIVE,
      });

      const merchant = await Merchant.create({
        ownerId: merchantUser._id,
        businessName: 'Delhi Gourmet & Organics',
        description: 'Premium organic fruits, artisan breads and daily essentials',
        contactPhone: '+919833000001',
        pickupAddresses: [
          {
            recipientName: 'Gourmet Storefront',
            recipientPhone: '+919833000001',
            addressLine1: 'Shop 12, Khan Market',
            locality: 'Khan Market',
            city: 'New Delhi',
            state: 'Delhi',
            postalCode: '110003',
            location: { type: 'Point', coordinates: [77.2285, 28.5997] },
          },
        ],
        verificationStatus: 'APPROVED',
        operatingStatus: 'OPEN',
      });

      await Product.create({
        merchantId: merchant._id,
        name: 'Artisan Sourdough Loaf 400g',
        description: 'Naturally fermented whole-wheat sourdough bread',
        sku: 'BREAD-SOUR-400',
        category: 'BAKERY',
        priceMinorUnits: 25000, // 250.00 INR
        weightGrams: 400,
        availableQuantity: 30,
        active: true,
      });
      console.log('[Seed] Created sample merchant and product: merchant.demo@udms.local');
    }

    // 7. Seed Sample Historical Order and Completed Delivery
    let historicalOrder = await Order.findOne({ orderNumber: 'ORD-SEED-HIST-001' });
    if (!historicalOrder) {
      historicalOrder = await Order.create({
        orderNumber: 'ORD-SEED-HIST-001',
        customerId: customer._id,
        orderType: 'PARCEL',
        pickupAddressSnapshot: {
          recipientName: 'Rahul Sharma',
          recipientPhone: '+919811000001',
          addressLine1: 'Block C, Connaught Place',
          locality: 'CP',
          city: 'New Delhi',
          state: 'Delhi',
          postalCode: '110001',
          location: { type: 'Point', coordinates: cpCoords },
        },
        dropAddressSnapshot: {
          recipientName: 'Priya Sharma',
          recipientPhone: '+919811000002',
          addressLine1: '4 Rajpath Marg, India Gate',
          locality: 'Central Vista',
          city: 'New Delhi',
          state: 'Delhi',
          postalCode: '110001',
          location: { type: 'Point', coordinates: igCoords },
        },
        packageDetails: { weightGrams: 1200, packageType: 'BOX' },
        pricingBreakdown: {
          baseFareMinorUnits: 4000,
          distanceChargeMinorUnits: 3840,
          weightChargeMinorUnits: 500,
          handlingFeeMinorUnits: 1000,
          taxMinorUnits: 1681,
          totalMinorUnits: 11021,
        },
        currency: 'INR',
        subtotal: 9340,
        deliveryFee: 11021,
        totalAmount: 11021,
        paymentMethod: PAYMENT_METHOD.COD,
        paymentStatus: PAYMENT_STATUS.COMPLETED,
        orderStatus: ORDER_STATUS.DELIVERED,
        confirmedAt: new Date(Date.now() - 3600000),
      });

      const approvedRider = await Rider.findOne({ userId: approvedRiderUser._id });

      await Delivery.create({
        deliveryNumber: 'DEL-SEED-HIST-001',
        orderId: historicalOrder._id,
        riderId: approvedRider._id,
        pickupLocationSnapshot: historicalOrder.pickupAddressSnapshot,
        dropLocationSnapshot: historicalOrder.dropAddressSnapshot,
        deliveryStatus: DELIVERY_STATUS.DELIVERED,
        assignedAt: new Date(Date.now() - 3400000),
        acceptedAt: new Date(Date.now() - 3300000),
        pickedUpAt: new Date(Date.now() - 2500000),
        deliveredAt: new Date(Date.now() - 1000000),
        proofOfDelivery: {
          method: 'OTP',
          completedAt: new Date(Date.now() - 1000000),
          recipientNotes: 'Delivered securely to recipient at gate',
          verifiedByRiderId: approvedRider._id,
        },
      });
      console.log('[Seed] Created historical completed order and delivery record');
    }

    console.log('====================================================');
    console.log(' Seed Complete! Test Credentials:');
    console.log(' Password for all demo accounts: Password123!');
    console.log(' - Customer: customer.demo@udms.local');
    console.log(' - Approved Rider: rider.approved@udms.local');
    console.log(' - Pending Rider:  rider.pending@udms.local');
    console.log(' - Merchant:       merchant.demo@udms.local');
    console.log('====================================================');

    await disconnectDB();
    process.exit(0);
  } catch (error) {
    console.error('[Seed] Error running seed script:', error);
    process.exit(1);
  }
};

if (require.main === module) {
  seed();
}

module.exports = seed;
