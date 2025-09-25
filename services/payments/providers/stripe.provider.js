const stripe = require("stripe")(process.env.STRIPE_KEY);

class StripeProvider {
  static async createPayment(orderId, amount, currency,productInfo = {}) {
    const paymentIntent = await stripe.paymentIntents.create({
      amount: parseInt(amount * 100),
      currency,
      metadata: { orderId, ...productInfo },
      payment_method_types: ["card"],
    });
    return paymentIntent;
  }

  static async getPaymentSession(intent_id) {
    try {
      const paymentIntent = await stripe.paymentIntents.retrieve(intent_id);
      return {
        status: true,
        paymentIntent,
      };
    } catch (e) {
      return {
        status: false,
      };
    }
  }

  static async verifyPayment(paymentId) {
    const payment = await stripe.paymentIntents.retrieve(paymentId);
    console.log("payment", payment);
    return payment.status === "succeeded";
  }

  static async refundPayment(paymentId, amount) {
    const refund = await stripe.refunds.create({
      payment_intent: paymentId,
      amount,
    });
    return refund.status === "succeeded";
  }

  static async createCheckoutSession(product,amount, currency) {
    const session = await stripe.checkout.sessions.create({
      line_items: [{ price_data : {
        currency,
        product_data: {
          name: product.name,
        },
        unit_amount: parseInt(amount * 100),
       
      }, quantity: 1 }],
      mode: "payment",
      metadata: product,
      success_url: "https://agents.leamigo.com/esim-usage/success",
      cancel_url: "https://agents.leamigo.com/esim-usage/failure",
    });

    return session;
  }
}

module.exports = StripeProvider;
