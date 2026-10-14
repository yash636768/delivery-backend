const bcrypt = require('bcryptjs');
const { connectDB, disconnectDB } = require('../src/config/database');
const User = require('../src/modules/users/user.model');
const env = require('../src/config/env');
const { ROLES, ACCOUNT_STATUS } = require('../src/common/constants');

const createAdmin = async () => {
  try {
    console.log('[Script] Connecting to MongoDB...');
    await connectDB();

    const adminEmail = env.ADMIN_DEFAULT_EMAIL || 'admin@udms.local';
    const adminPassword = env.ADMIN_DEFAULT_PASSWORD || 'AdminSecurePass123!';

    const existingAdmin = await User.findOne({
      $or: [{ email: adminEmail }, { role: ROLES.ADMIN }],
    });

    if (existingAdmin) {
      console.log(`[Script] Administrator account already exists: ${existingAdmin.email} (Role: ${existingAdmin.role})`);
      await disconnectDB();
      process.exit(0);
    }

    const passwordHash = await bcrypt.hash(adminPassword, 10);

    const admin = await User.create({
      name: 'System Administrator',
      email: adminEmail,
      phone: '+919999900000',
      passwordHash,
      role: ROLES.ADMIN,
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true,
      phoneVerified: true,
    });

    console.log('====================================================');
    console.log(' Administrator Account Created Successfully:');
    console.log(` Email:    ${admin.email}`);
    console.log(` Password: ${adminPassword}`);
    console.log(` Role:     ${admin.role}`);
    console.log('====================================================');

    await disconnectDB();
    process.exit(0);
  } catch (error) {
    console.error('[Script] Error creating admin:', error);
    process.exit(1);
  }
};

if (require.main === module) {
  createAdmin();
}

module.exports = createAdmin;
