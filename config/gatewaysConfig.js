// config/gatewaysConfig.js

module.exports = {
  // stripe: {
  //   enabled: true,
  //   apiKey: process.env.STRIPE_SECRET_KEY,
  //   fees: {
  //     'activity': { type: 'percentage', value: 2.5 },
  //     'hotel': { type: 'percentage', value: 3.0 },
  //     'transfer': { type: 'percentage', value: 2.0 },
  //     'default': { type: 'percentage', value: 2.9 }
  //   }
  // },
  // phonepe: {
  //   enabled: true,
  //   merchantId: process.env.PHONEPE_MERCHANT_ID,
  //   saltKey: process.env.PHONEPE_SALT_KEY,
  //   fees: {
  //     'activity': { type: 'percentage', value: 2.0 },
  //     'hotel': { type: 'percentage', value: 2.5 },
  //     'transfer': { type: 'percentage', value: 1.5 },
  //     'default': { type: 'percentage', value: 2.4 }
  //   }
  // },
  // payu: {
  //   enabled: true,
  //   merchantId: process.env.PAYU_MERCHANT_ID,
  //   secretKey: process.env.PAYU_SECRET_KEY,
  //   fees: {
  //     'activity': { type: 'percentage', value: 2.2 },
  //     'hotel': { type: 'percentage', value: 2.7 },
  //     'transfer': { type: 'percentage', value: 1.7 },
  //     'default': { type: 'percentage', value: 2.6 }
  //   }
  // },
  razorpay: {
    enabled: true,
    keyId: process.env.RAZORPAY_KEY_ID,         // ✅ Razorpay Key ID
    keySecret: process.env.RAZORPAY_KEY_SECRET, // ✅ Razorpay Secret Key
    fees: {
      'activity': { type: 'percentage', value: 2.3 },
      'hotel': { type: 'percentage', value: 2.8 },
      'transfer': { type: 'percentage', value: 1.8 },
      'default': { type: 'percentage', value: 2.5 }
    }
  },

};
