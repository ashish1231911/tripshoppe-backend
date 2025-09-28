const City = require("../../../models/city");
const Airport = require("../../../models/airport")
const Country = require("../../../models/country");
const axios = require("axios");
const Joi = require("joi"); // Missing import - this was causing the error
const { Op } = require("sequelize"); // Missing import - this was causing the error
const { encryptString, decryptString } = require("../../../helpers/encoder.helper");
const Booking = require("../../../models/booking");
const PaymentService = require("../../../services/payments/payment.service");


const fetchPopularAirports = async (req, res, next) => {
    try {
        const LEAMIGO_ENDPOINT = "https://staging.leamigo.com/agent/panel/booking/fetch-popular-airports";

        const response = await axios.get(
            LEAMIGO_ENDPOINT,
            {
                headers: {
                    "x-api-key": process.env.LEAMIGO_API_KEY,  
                    "Content-Type": "application/json"
                },
            }
        )

        const airports = response.data.data;

        if(airports && airports.length > 0) {
            const airportData = airports.map(airport => ({
                code: airport.code,
                name: airport.name,
                city_id: airport.city_id,
                status: airport.status,
                lat: airport.lat,
                lng: airport.lng
            }))

            const saveAirports = await Airport.bulkCreate(airportData);
            console.log(`Successfully saved ${saveAirports.length} airports to database`);

            return res.status(200).json({
                status: true,
                message: "Popular airports fetched and saved successfully",
                count: saveAirports.length,
                data: airports
            })
        } else {
            return res.status(200).json({
                status: true,
                message: "No airports found to save",
                data: []
            });
        }
    } catch (error) {
        console.error("Error fetching/saving airports:", error);
        return res.status(500).json({
            status: false,
            message: "Failed to fetch and save airports",
            error: error.message
        });
    }
}

const fetchPopularCities = async (req, res, next) => {
    try {
        var cities = await City.findAll({
            attributes: [
                ["ci_id", "id"],
                ["ci_pretty_name", "name"],
                ["ci_pretty_name", "full_city_name"],
            ],
            where: {
                ci_status: true,
                ci_featured: true
            }
        });

        return res.status(200).json({
            status: true,
            data: cities
        })
    } catch (error) {
        next(error)
    }
}

const fetchBookingAddons = async(req, res, next) => {
    try {
        const { quotation_id } = req.body;  

        const LEAMIGO_ENDPOINT = `https://staging.leamigo.com/agent/panel/booking/fetch-booking-addons`;
        
        const config = {
            headers: {
                "x-api-key": process.env.LEAMIGO_API_KEY,
                "Content-Type": "application/json"
            }
        }

        const response = await axios.post(
            LEAMIGO_ENDPOINT,
            { quotation_id },
            config
        )

        return res.status(200).json({
            status: true,
            data: response.data.data
        })
    } catch (error) {
        next(error)
    }
}

const createBooking = async (req, res, next) => {
    try {
        const {
            guest_details, 
            quotation_id,
            quotation_child_id,
            comments,
            total_passenger,
            flight_number,
            partner_ref_id,
            luggage,
            addons,
            coupon
        } = req.body;

        const LEAMIGO_ENDPOINT = `https://staging.leamigo.com/agent/panel/booking/create-booking`;

        const config = {
            headers: {
                "x-api-key": process.env.LEAMIGO_API_KEY,
                "Content-Type": "application/json"
            }
        }

        const response = await axios.post(
            LEAMIGO_ENDPOINT,
            { 
                guest_details,
                quotation_id,
                quotation_child_id,
                comments,
                total_passenger,
                flight_number,
                partner_ref_id,
                luggage,
                addons,
                coupon
            },
            config
        )

        const userId = req.user?.id; // fallback check
        console.log("Booking triggered by userId:", userId);

        const quote = await axios.get(`https://staging.leamigo.com/agent/booking/get-quote/${quotation_id}/${quotation_child_id}`, config)

        const quoteData = quote.data.data

        console.log("quoteData", quoteData.routeDetails)

        const baseBookingId = `LMG-${userId}-${Date.now() % 1000}`

        const isReturnJourney = quoteData.routeDetails.return_date === "return"

        const isRental = quoteData.routeDetails.journey_type === "rental"

        let booking = await Booking.create({
            bo_user_id: req.user.id,
            bo_booking_id: baseBookingId,
            bo_quotation_id: quotation_id,
            bo_child_id: quotation_child_id,
            bo_vechicle_id: quoteData.quote.vehicle?.ve_id,
            bo_type: isRental ? "rental" : "transfer",
            bo_journey_type: isReturnJourney ? "return" : "oneway",
            bo_city: quoteData.routeDetails.city_id,
            bo_duration: quoteData.routeDetails.duration,
            bo_location_type: quoteData.routeDetails.location_type,
            cancellation_policy_id: quoteData.cancellation_policy_id ?? 0,
            bo_currency: quoteData.currency,
            bo_booking_date: new Date(),
            bo_booking_time: new Date(),
            bo_from: quoteData.routeDetails.from,
            bo_destination: isRental ? quoteData.routeDetails.pickup : quoteData.routeDetails.to,
            bo_fare: quoteData.quote.fare,
            bo_coupon_code: coupon,
        });

        await booking.save();

        const data = response.data.data

        console.log(data)
        
        
        return res.status(201).json({
            status: true,
            message: "Booking created ",
            data: {
                encodedURL: data.encodedURL,
                
            }
        })
    } catch (error) {
        console.error(
            "Error fetching quote from Leamigo:",
            error.response?.data || error.message
        );
        return res.status(500).json({
            status: false,
            message: "Failed to fetch quote from Leamigo",
            error: error.response?.data || error.message,
        });
    }
}

const PaymentCheckout = async (req, res, next) => {
    try {
        // validate data
        const { encodedURL } = req.body;  
        const LEAMIGO_ENDPOINT = `https://staging.leamigo.com/agent/panel/booking/payment-checkout`;
       
        const config = {
            headers: {
                "x-api-key": process.env.LEAMIGO_API_KEY,
                "Content-Type": "application/json"
            }
        }
        const response = await axios.post(
            LEAMIGO_ENDPOINT,
            { encodedURL },
            config
        )
        const data = response.data.data
         
        let booking = data.booking
        let apiCoupon = data.coupon || { couponApplied: false }
       
        // calculate total fare
        let priceSum = 0;
        let tickets = [];
       
        let discountAmount = 0;
        let coupons = { couponApplied: false };
     
        // Use the fare from the root level of the API response
        priceSum += +data.fare;
        var bookingCurrency = booking.currency
       
        tickets.push({
            booking_id: booking.booking_id,
            booking_type: booking.booking_type,
            journey_type: booking.journey_type,
            from: booking.from,
            to: booking.to,
            passengers: booking.passengers,
            booking_date: booking.booking_date,
            booking_time: booking.booking_time,
            full_amount: booking.full_amount,
            currency: bookingCurrency
        })
       
        // Check if coupon is applied from the API response
        if (apiCoupon.couponApplied) {
            // If there's discount amount in the coupon object or calculate it
            discountAmount = apiCoupon.discountAmount || 0;
            coupons = {
                couponApplied: true,
                code: apiCoupon.code || 'N/A',
                discountAmount,
            };
        }
       
        // Use the correct booking reference
        const booking_currency = booking.currency;
       
        let payment_details = {};
        const activeGateways = ["razorpay"]; // Fixed typo
   
       
        if(activeGateways.includes("razorpay")){  
            try {
                // Create a short receipt ID (max 40 characters)
                const shortReceipt = booking.booking_id 
                    ? `OPE_${booking.booking_id}`.substring(0, 40)
                    : `OPE_${Date.now()}`.substring(0, 40);
                
                const paymentResult = await PaymentService.processPayment(
                    "razorpay",
                    shortReceipt, // Use short receipt instead of encodedURL
                    priceSum,
                    booking_currency,
                );
                
                console.log("Payment result", paymentResult)
                payment_details = {
                    razorpay: {
                        order_id: paymentResult.id,
                        amount: paymentResult.amount, // Use amount from payment result
                        currency: paymentResult.currency || booking_currency,
                    },
                };
               
            } catch (paymentError) {
                console.error("Error creating Razorpay payment:", paymentError);
                return res.status(500).json({
                    status: false,
                    message: "Failed to create payment session",
                    error: paymentError.message,
                });
            }  
        }
       
        console.log("ticket", tickets)
        // prepare response
        const res_data = {
            booking: booking, // Add booking data back to response
            encodedURL: encodedURL,
            active_payment_gateways: activeGateways, // Fixed variable name
            fare: priceSum,
            currency: booking_currency,
            coupon: coupons,
            payment_details,
            type: "booking",
            tickets: tickets,
            // Add customer details for Razorpay prefill
            customer: {
                name: booking.passenger_name || "Guest",
                email: booking.passenger_email || "",
                phone: booking.passenger_phone || ""
            }
        };
       
        return res.status(200).json({
            status: true,
            message: "Booking Created!",
            data: res_data,
        });
    } catch (e) {
        next(e);
    }
};




const confirmPayment = async (req, res, next) => {
  try {
    // Validate request body
    const schema = Joi.object({
      encodedURL: Joi.string().required(),
      // Add Razorpay verification fields
      razorpay_order_id: Joi.string().required(),
      razorpay_payment_id: Joi.string().required(),
      razorpay_signature: Joi.string().required()
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      const errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: errors,
      });
    }

 

    // Fetch booking/payment session from Leamigo
   

    let paymentProcessed = false;
    let paymentVerified = false;


    

    
    try {
      const verificationData = {
        orderId: value.razorpay_order_id,
        paymentId: value.razorpay_payment_id,
        signature: value.razorpay_signature
      };

      paymentVerified = await PaymentService.verifyPayment(
        "razorpay",
        verificationData
      );

      if (!paymentVerified) {
        return res.status(400).json({
          status: false,
          message: "Payment signature verification failed",
        });
      }

      paymentProcessed = true;

    } catch (verificationError) {
      console.error("Razorpay payment verification error:", verificationError);
      return res.status(500).json({
        status: false,
        message: "Payment verification failed",
        error: verificationError.message
      });
    }

    if (!paymentProcessed) {
      return res.status(400).json({
        status: false,
        message: "Payment processing failed",
      });
    }

    if (paymentVerified === "PAYMENT_SUCCESS" || paymentVerified === true) {
      return res.status(200).json({
        status: true,
        message: "Payment confirmed successfully"
      });
    } else {
      return res.status(400).json({
        status: false,
        message: "Payment verification failed. Please try again!",
      });
    }

  } catch (err) {
    console.error("Error in confirmPayment:", err);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};





// Single module.exports at the end
module.exports = {
    fetchPopularAirports,
    fetchPopularCities,
    fetchBookingAddons,
    createBooking,
    PaymentCheckout,
    confirmPayment
}