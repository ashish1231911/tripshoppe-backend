const Razorpay = require("razorpay");

const razorpay = new Razorpay({
    key_id:process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
})


class RazorpayProvider {
    static async createPayment(orderId, amount, currency, productInfo={}){
        const options = {
            amount: parseInt(amount * 100),
            currency,
            receipt:orderId.toString(),
            notes:productInfo
        };

        const order = await razorpay.orders.create(options);
        return order;
    }

    static async getPaymentSession(paymentId){
        try {

            const payment = await razorpay.payments.fetch(paymentId);
            return {
                status:true,
                payment
            };
            
        } catch (error) {
            return {
                status:false
            }
        }
    }

    static async verifyPayment({orderId, paymentId, signature}){
        const crypto = require("crypto");
        const generatedSignature =crypto 
                .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
                .update(orderId + "|" + paymentId)
                .digest("hex");

         return generatedSignature === signature;       
    }

    static async refundPayment(paymentId, amount){
        const refund = await razorpay.payments.refund(paymentId,{
            amount: amount ? parseInt(amount * 100) : undefined,
        });

        return refund.status === "processed";

    }

    static async createCheckoutSession(product, amount, currency){
        const options = {
            amount : parseInt(amount *100),
            currency,
            receipt:`rcpt_${Date.now()}`,
            notes:{
                name:product.name,
                ...product
            }
        }

        const order = await razorpay.orders.create(options);

        return {
            id: order.id,
            currency:order.currency,
            amount:order.amount 
        }

    }
}


module.exports = RazorpayProvider