const ROLES = Object.freeze({
  CUSTOMER: 'CUSTOMER',
  RIDER: 'RIDER',
  MERCHANT: 'MERCHANT',
  ADMIN: 'ADMIN',
});

const ALL_ROLES = Object.values(ROLES);

module.exports = {
  ROLES,
  ALL_ROLES,
};
