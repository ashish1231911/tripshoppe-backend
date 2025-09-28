// const StripeProvider = require("./providers/stripe.provider");
// const PhonePeProvider = require("./providers/phonepe.provider");
// const PayUProvider = require("./providers/payu.provider");
const RazorpayProvider = require("./providers/razorpay.provider")
const gatewaysConfig = require("../../config/gatewaysConfig");

class PaymentService {

  static getGatewayFee(serviceType, gatewayName) {
    const gatewayConfig = gatewaysConfig[gatewayName];

    // Check if fees are configured for this gateway
    if (gatewayConfig && gatewayConfig.fees) {
      // Try specific service type
      if (gatewayConfig.fees[serviceType]) {
        return gatewayConfig.fees[serviceType];
      }
      // Fallback to default fee for this gateway
      if (gatewayConfig.fees['default']) {
        console.warn(`Fee not found for service '${serviceType}' and gateway '${gatewayName}', using gateway's default fee.`);
        return gatewayConfig.fees['default'];
      }
    }

    // Ultimate fallback: No fee if not configured
    console.warn(`Fee configuration not found for service '${serviceType}' or gateway '${gatewayName}', applying no fee.`);
    return { type: 'fixed', value: 0 };
  }

  static calculateTotalWithFee(amount, serviceType, gatewayName) {
    amount = Number(amount);
    const feeConfig = PaymentService.getGatewayFee(serviceType, gatewayName);

    let feeAmount = 0;
    if (feeConfig.type === 'percentage') {
      feeAmount = (amount * feeConfig.value) / 100;
    } else if (feeConfig.type === 'fixed') {
      feeAmount = feeConfig.value;
    }

    // Round fee to 2 decimal places to avoid floating point issues
    feeAmount = Math.round(feeAmount * 100) / 100;

    const totalAmount = amount + feeAmount;

    return {
      originalAmount: amount,
      feeAmount: feeAmount,
      totalAmount: totalAmount,
      feeDescription: feeConfig.type === 'percentage' ?
        `${feeConfig.value.toFixed(2)}% ${gatewayName.charAt(0).toUpperCase() + gatewayName.slice(1)} fee` :
        (feeAmount > 0 ? `${gatewayName.charAt(0).toUpperCase() + gatewayName.slice(1)} fee: ${feeAmount.toFixed(2)}` : 'No fee')
    };
  }

  static async processPayment(
    gatewayName, // 1
    orderId,     // 2
    amount,      // 3 - Original Amount
    currency,    // 4
    productInfo = {},       // 5
    customerDetails = {},   // 6
    successUrl = null,      // 7
    failureUrl = null,      // 8
    serviceType = 'default' // 9 - New parameter for fee calculation
  ) {
    // --- 1. Validate Gateway ---
    if (!gatewaysConfig[gatewayName] || !gatewaysConfig[gatewayName].enabled) {
      throw new Error(`Payment gateway '${gatewayName}' is not enabled or not configured.`);
    }

    // --- 2. Calculate Total Amount with Fee ---
    const { totalAmount, feeAmount, feeDescription } = PaymentService.calculateTotalWithFee(amount, serviceType, gatewayName);
    console.log(`Processing payment for service '${serviceType}' via '${gatewayName}'. Original: ${amount}, Fee: ${feeAmount}, Total: ${totalAmount} (${feeDescription})`);

    // --- 3. Delegate to Specific Gateway Provider ---
    try {
      let paymentResult;

      switch (gatewayName) {
        // case "stripe":
        //   // Pass totalAmount and fee info to Stripe provider
        //   paymentResult = await StripeProvider.createPayment(orderId, totalAmount, currency, {
        //     ...productInfo, // Pass original productInfo
        //     // Include fee breakdown in metadata or as part of productInfo if needed by the provider
        //     fee_info: JSON.stringify({ // <--- STRINGIFY HERE
        //       original_amount: amount,
        //       fee_amount: feeAmount,
        //       total_amount_charged: totalAmount,
        //       fee_description: feeDescription,
        //       service_type: serviceType
        //     })
        //   }, serviceType); // Pass serviceType if needed by provider
        //   break;

        case "razorpay":

        const razorpayProductInfo = {
          ...productInfo,
          fee_info:{
            original_amount: amount,
            fee_amount:feeAmount,
            totat_amount_charged:totalAmount,
            fee_description:feeDescription,
            service_type:serviceType
          }
        }
             paymentResult = await RazorpayProvider.createPayment(
      orderId,
      totalAmount, // Include fee in final amount
      currency,
      razorpayProductInfo
    );
    break; 

        // case "phonepe":
        //   // Pass totalAmount to PhonePe provider
        //   paymentResult = await PhonePeProvider.createPayment(orderId, totalAmount);
        //   break;

        // case "payu":
        //   // Pass totalAmount to PayU provider
        //   paymentResult = await PayUProvider.createPayment(
        //     orderId,
        //     totalAmount, // Use totalAmount including fee
        //     productInfo,
        //     customerDetails,
        //     successUrl,
        //     failureUrl,
        //   );
        //   break;

        // case "wallet":
        //   // Handle wallet payment logic here if it's a provider
        //   // paymentResult = await WalletProvider.processPayment(...);
        //   break;

        default:
          throw new Error(`Unsupported payment gateway in switch: ${gatewayName}`);
      }

      // --- 4. Return Result with Fee Information ---
      return {
        ...paymentResult, // Contains gateway-specific data
        fee_info: {
          original_amount: amount,
          fee_amount: feeAmount,
          total_amount_charged: totalAmount,
          fee_description: feeDescription,
          service_type: serviceType,
          gateway_used: gatewayName
        }
      };

    } catch (error) {
      console.error(`Error processing payment via ${gatewayName} for service ${serviceType}:`, error);
      throw error; // Re-throw for controller to handle
    }
  }

  static async refetchPaymentSession(gatewayName, paymentId) {
    // Validate Gateway
    if (!gatewaysConfig[gatewayName] || !gatewaysConfig[gatewayName].enabled) {
      throw new Error(`Payment gateway '${gatewayName}' is not enabled or not configured for refetch.`);
    }

    try {
      switch (gatewayName) {
      // case "stripe":
      //   // Assuming StripeProvider has a method to get session details
      //   if (gatewaysConfig.stripe.enabled) {
      //     return await StripeProvider.getPaymentSession(intent_id);
      //   }
      //   break;
      // case "phonepe":
      //   // PhonePe might use a different method or require orderId
      //   // Check PhonePeProvider implementation
      //   console.warn("Refetch for PhonePe might need orderId, not just intent_id. Check implementation.");
      //   // return await PhonePeProvider.getStatusOrSession(orderId_or_transaction_id);
      //   // Placeholder - adjust based on PhonePeProvider
      //   throw new Error("Refetch for PhonePe needs implementation check.");
      // // break;
      // case "payu":
      //   // PayU might use a different method or require orderId
      //   // Check PayUProvider implementation
      //   console.warn("Refetch for PayU might need orderId, not just intent_id. Check implementation.");
      //   // return await PayUProvider.getStatusOrSession(orderId_or_transaction_id);
      //   // Placeholder - adjust based on PayUProvider
      //   throw new Error("Refetch for PayU needs implementation check.");
      // // break;
      case "razorpay":
        return await RazorpayProvider.getPaymentSession(paymentId);
      default:
        throw new Error(`Invalid or unsupported payment gateway for refetch: ${gatewayName}`);
    }
      
    } catch (error) {
       console.error(`Error refetching payment session for ${gatewayName}:`, error);
      throw error;
    }
    
  }

  static async verifyPayment(gateway, verificationData) {

    try {
       switch (gateway) {
    //   case "stripe":
    //     return StripeProvider.verifyPayment(orderId);
      case "razorpay":
        return RazorpayProvider.verifyPayment(verificationData)  
    //   case "phonepe":
    //     return PhonePeProvider.verifyPayment(orderId);
    //   case "payu":
    //     return PayUProvider.verifyPayment(orderId);
      default:
        throw new Error("Invalid payment gateway");
    }
    } catch (error) {
      console.error(`Error verifying payment for ${gateway}:`, error);
      throw error;
    }
   
  }

  static async refundPayment(gateway, paymentId, amount = null) {
    if (!gatewaysConfig[gateway] || !gatewaysConfig[gateway].enabled) {
      throw new Error(`Payment gateway '${gateway}' is not enabled or not configured for refunds.`);
    }

    try {
      switch (gateway) {
        case "razorpay":
          return await RazorpayProvider.refundPayment(paymentId, amount);
          
        default:
          throw new Error(`Refunds not supported for gateway: ${gateway}`);
      }
    } catch (error) {
      console.error(`Error processing refund for ${gateway}:`, error);
      throw error;
    }
  }

  static getAvailableGateways() {
    return Object.keys(gatewaysConfig).filter(gatewayName => gatewaysConfig[gatewayName].enabled);
  }

  static isGatewayAvailable(gatewayName) {
    return gatewaysConfig[gatewayName] && gatewaysConfig[gatewayName].enabled === true;
  }
}

module.exports = PaymentService;
