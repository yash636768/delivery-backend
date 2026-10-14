const crypto = require('crypto');

const MOCK_GATEWAY_SECRET = 'mock_secret_for_local_testing_only_do_not_use_in_prod';

class MockPaymentGateway {
  static createIntent({ amountMinorUnits, currency = 'INR', transactionReference }) {
    const gatewayReference = `mock_gw_${crypto.randomUUID()}`;
    const payload = `${transactionReference}|${amountMinorUnits}|${currency}`;
    const signature = crypto
      .createHmac('sha256', MOCK_GATEWAY_SECRET)
      .update(payload)
      .digest('hex');

    return {
      gatewayReference,
      expectedSignature: signature,
      currency,
      amountMinorUnits,
    };
  }

  static verifySignature({ transactionReference, amountMinorUnits, currency = 'INR', signature }) {
    if (!signature || typeof signature !== 'string') return false;

    const payload = `${transactionReference}|${amountMinorUnits}|${currency}`;
    const expected = crypto.createHmac('sha256', MOCK_GATEWAY_SECRET).update(payload).digest('hex');

    const expectedBuf = Buffer.from(expected);
    const signatureBuf = Buffer.from(signature);

    if (expectedBuf.length !== signatureBuf.length) {
      return false;
    }

    return crypto.timingSafeEqual(expectedBuf, signatureBuf);
  }
}

module.exports = MockPaymentGateway;
