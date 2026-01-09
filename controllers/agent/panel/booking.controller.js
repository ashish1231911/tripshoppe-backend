const City = require("../../../models/city");
const Airport = require("../../../models/airport")
const Country = require("../../../models/country");
const axios = require("axios");
const moment = require("moment");
const Joi = require("joi"); // Missing import - this was causing the error
const { Op } = require("sequelize"); // Missing import - this was causing the error
const { encryptString, decryptString } = require("../../../helpers/encoder.helper");
const Booking = require("../../../models/booking");
const PaymentService = require("../../../services/payments/payment.service");
const Vehicle = require("../../../models/vehicle");
const HotelBooking = require("../../../models/hotelBooking");
const EsimBooking = require("../../../models/EsimBooking")
const { HoursBeforeBooking, generateBookingId } = require("../../../helpers/booking.helper");
const { getCurrencySymbol } = require("../../../helpers/currency.helper");
const bookingAgentService = require("../../../services/booking/bookingAgent.service");
const Wallet = require("../../../models/wallet");
const User = require("../../../models/users");
const { generateSessionKey, saveBookingSession, getBookingSession, deleteBookingSession } = require("../../../helpers/redis.helper");
const commissionService = require("../../../services/agentCommission/commission.service");
const Group = require("../../../models/groups");


const fetchPopularAirports = async (req, res, next) => {
    try {
        const LEAMIGO_ENDPOINT = "https://api.leamigo.com/agent/panel/booking/fetch-popular-airports";
        // const LEAMIGO_ENDPOINT = "https://staging.leamigo.com/agent/panel/booking/fetch-popular-airports";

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

        const LEAMIGO_ENDPOINT = `https://api.leamigo.com/agent/panel/booking/fetch-booking-addons`;
        // const LEAMIGO_ENDPOINT = `https://staging.leamigo.com/agent/panel/booking/fetch-booking-addons`;
        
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
        const schema = Joi.object({
            guest_details: Joi.object().keys({
                first_name: Joi.string().required(),
                last_name: Joi.string().required(),
                email: Joi.string().required(),
                phone: Joi.string().required(),
            }),
            quotation_id: Joi.string().required(),
            quotation_child_id: Joi.string().required(),
            comments: Joi.string().optional().allow("", null),
            total_passenger: Joi.required(),
            flight_number: Joi.string().optional().allow("", null),
            partner_ref_id: Joi.string().allow("", null),
            luggage: Joi.number().required(),
            addons: Joi.array().items(Joi.number()).allow("", null),
            coupon: Joi.string().allow("", null),
        });

        const { error, value } = schema.validate(req.body, { abortEarly: false });
        if (error) {
            var errors = [];
            errors = error.details.map((el) => el.message);
            return res.status(422).json({
                status: false,
                message: "validation error",
                data: errors,
            });
        }

        const {
            quotation_id,
            quotation_child_id,
            coupon,
            total_passenger,
            guest_details,
            luggage,
            flight_number,
            partner_ref_id,
            comments,
            addons
        } = value;

        const config = {
            headers: {
                "x-api-key": process.env.LEAMIGO_API_KEY,
                "Content-Type": "application/json"
            }
        };

        const userId = req.user?.id;
        console.log("Booking session triggered by userId:", userId);

        // Fetch quote details
        const quote = await axios.get(
            `https://api.leamigo.com/agent/booking/get-quote/${quotation_id}/${quotation_child_id}`,
            config
        );

        // Fetch addons
        const LEAMIGO_ENDPOINT = `https://api.leamigo.com/agent/panel/booking/fetch-booking-addons`;
        const fetchAddon = await axios.post(
            LEAMIGO_ENDPOINT,
            { quotation_id },
            config
        );

        let fAddons = fetchAddon.data.data || [];
        let totalAddonAmount = 0;

        // Validate and calculate addon amounts with precision
        if (addons && addons.length > 0) {
            for (const addonId of addons) {
                const foundAddon = fAddons.find(addon => addon.id === addonId);
                if (!foundAddon) {
                    return res.status(400).json({
                        status: false,
                        message: `Invalid addon ID: ${addonId}. Addon not found.`
                    });
                }
                totalAddonAmount += parseFloat(foundAddon.amount);
            }
        }
        
        // Round total addon amount to 2 decimal places
        totalAddonAmount = parseFloat(totalAddonAmount.toFixed(2));

        const quoteData = quote.data.data;
        console.log("quoteData", quoteData.routeDetails);

        // Generate temporary booking ID for session
        const lastBooking = await Booking.findOne({
            attributes: ["bo_id"],
            order: [["bo_id", "DESC"]],
        });

        const nextBookingId = lastBooking ? lastBooking.bo_id + 1 : 1;
        const baseBookingId = `OPE-${userId}-${nextBookingId}`;

        const isReturnJourney = quoteData.routeDetails.return_date === "return";
        const isRental = quoteData.routeDetails.journey_type === "rental";

        let date = moment.utc(quoteData.routeDetails.pickup_date).format("YYYY-MM-DD");
        let time = moment.utc(quoteData.routeDetails.pickup_date).format("HH:mm:ss");

         let fare = quoteData.quote.fare;

        var agent_data = await User.findOne({
            where: {
                user_id: userId
            }
        });

        if (!agent_data) {
            return res.status(200).json({
                status: false,
                message: "Unable to fetch route",
            });
        }

        // Determine booking type for commission calculation
        const bookingType = isRental ? "rental" : "transfer";

        let response_data = await commissionService.calculateCommission(agent_data.user_id, bookingType, fare);

        // Ensure final fare has proper precision
         let finalFare  = response_data.finalAmount

        const policies = agent_data.user_policy || {};

        console.log("Booking Type:", bookingType);
        console.log("Available Policies:", Object.keys(policies));

        let shouldApplyPriceLimit = false;
        let priceLimit = null;

        // Check if the booking type exists in policies
        if (policies[bookingType]) {
            const { is_allowed, price_limit } = policies[bookingType];

            console.log(`Found matching policy for ${bookingType}:`, { is_allowed, price_limit });

            // Only apply restrictions if service is allowed and has a price limit
            if (is_allowed && price_limit) {
                shouldApplyPriceLimit = true;
                priceLimit = price_limit;

                console.log(`✅ Price limit of ${priceLimit} will be applied for ${bookingType} booking`);
            } else {
                console.log(`⚠️ No policy found for booking type "${bookingType}". Proceeding with normal booking without price limit.`);
            }
        }

        console.log("price-limit", priceLimit);

        if (!shouldApplyPriceLimit || finalFare <= priceLimit) {
            // ✅ Prepare booking data for Redis session
            const bookingSessionData = {
                bo_user_id: userId,
                bo_booking_id: baseBookingId,
                bo_quotation_id: quotation_id,
                bo_child_id: quotation_child_id,
                bo_vehicle_id: quoteData.quote.vehicle?.ve_id,
                bo_type: isRental ? "rental" : "transfer",
                bo_journey_type: isReturnJourney ? "return" : "oneway",
                bo_city: quoteData.routeDetails.city_id,
                bo_duration: quoteData.routeDetails.duration,
                bo_location_type: quoteData.routeDetails.location_type,
                cancellation_policy_id: quoteData.cancellation_policy_id ?? 0,
                bo_currency: quoteData.currency,
                bo_passenger_count: total_passenger,
                bo_booking_date: date,
                bo_booking_time: time,
                bo_from: quoteData.routeDetails.from,
                bo_destination: isRental ? quoteData.routeDetails.pickup : quoteData.routeDetails.to,
                bo_fare: finalFare,
                bo_coupon_code: coupon,
                bo_guest_name: guest_details.first_name + " " + guest_details.last_name,
                bo_guest_email: guest_details.email,
                bo_guest_phone: guest_details.phone,
                bo_luggage: luggage,
                bo_extra_info: {
                    flight_number: flight_number,
                    pickup_point: isRental ? quoteData.routeDetails.pickup : quoteData.routeDetails.to,
                    city: quoteData.routeDetails.from,
                    vehicle_name: quoteData.quote.vehicle?.ve_class,
                    max_passenger: quoteData.quote.vehicle?.ve_max_capacity,
                    max_luggage: quoteData.quote.vehicle?.ve_luggage_capacity,
                    addons: addons || [],
                    addon_total_amount: totalAddonAmount,
                    vehicleData: quoteData.quote.vehicle,
                    duration: quoteData.routeDetails.duration
                },
                bo_comment: comments,
                bo_partner_ref_id: partner_ref_id,
                session_created_at: new Date().toISOString()
            };

            // ✅ Generate session key
            const sessionKey = generateSessionKey(userId);

            // ✅ Store in Redis with 1 hour expiry
            await saveBookingSession(sessionKey, bookingSessionData, 3600);

            console.log(`✅ Booking session saved to Redis: ${sessionKey}`);

            // ✅ Encrypt session key for frontend
            const encodedURL = encryptString(sessionKey);

            return res.status(201).json({
                status: true,
                message: "Pre Booking created. Proceed to payment.",
                data: {
                    booking_id: baseBookingId,
                    encodedURL: encodedURL,
                    session_expires_in: 3600 // seconds
                }
            });
        }

        if (finalFare > priceLimit) {
            // Booking goes to pending status (bo_status == 10) and requires approval
            const pendingBookingData = {
                bo_user_id: userId,
                bo_booking_id: baseBookingId,
                bo_quotation_id: quotation_id,
                bo_child_id: quotation_child_id,
                bo_vehicle_id: quoteData.quote.vehicle?.ve_id,
                bo_type: isRental ? "rental" : "transfer",
                bo_journey_type: isReturnJourney ? "return" : "oneway",
                bo_city: quoteData.routeDetails.city_id,
                bo_duration: quoteData.routeDetails.duration,
                bo_location_type: quoteData.routeDetails.location_type,
                cancellation_policy_id: quoteData.cancellation_policy_id ?? 0,
                bo_currency: quoteData.currency,
                bo_passenger_count: total_passenger,
                bo_booking_date: date,
                bo_booking_time: time,
                bo_from: quoteData.routeDetails.from,
                bo_destination: isRental ? quoteData.routeDetails.pickup : quoteData.routeDetails.to,
                bo_fare: finalFare,
                bo_coupon_code: coupon || null,
                bo_guest_name: guest_details.first_name + " " + guest_details.last_name,
                bo_guest_email: guest_details.email,
                bo_guest_phone: guest_details.phone,
                bo_luggage: luggage,
                bo_status: 10, // Booking approval pending
                bo_payment_status: 0, // Payment pending
                bo_booked_by: 'agent',
                bo_extra_info: {
                    flight_number: flight_number,
                    pickup_point: isRental ? quoteData.routeDetails.pickup : quoteData.routeDetails.to,
                    city: quoteData.routeDetails.from,
                    vehicle_name: quoteData.quote.vehicle?.ve_class,
                    max_passenger: quoteData.quote.vehicle?.ve_max_capacity,
                    max_luggage: quoteData.quote.vehicle?.ve_luggage_capacity,
                    addons: addons || [],
                    addon_total_amount: totalAddonAmount,
                    vehicleData: quoteData.quote.vehicle,
                    duration: quoteData.routeDetails.duration,
                    price_limit_exceeded: true,
                    price_limit: priceLimit,
                    requested_fare: finalFare,
                    approval_required_reason: `Fare ${finalFare} ${quoteData.currency} exceeds price limit ${priceLimit} ${quoteData.currency}`
                },
                bo_comment: comments || null,
                bo_partner_ref_id: partner_ref_id || null
            };

            // Create pending booking record in database
            const pendingBooking = await Booking.create(pendingBookingData);

            console.log(`⚠️ Booking ${baseBookingId} created with pending approval status (fare: ${finalFare} exceeds limit: ${priceLimit})`);

            // Optional: Notify parent agent about pending approval
            // TODO: Add notification logic here to alert the parent agent
            // Example: await notifyParentAgent(agent_data.user_parent_agent_id, pendingBooking);

            return res.status(200).json({
                status: true,
                message: `Booking requires approval. The fare (${finalFare} ${quoteData.currency}) exceeds your price limit (${priceLimit} ${quoteData.currency}). Your booking has been submitted for approval.`,
                data: {
                    booking_id: baseBookingId,
                    bo_id: pendingBooking.bo_id,
                    bo_status: 10,
                    fare: finalFare,
                    price_limit: priceLimit,
                    currency: quoteData.currency,
                    awaiting_approval: true,
                    booking_date: date,
                    booking_time: time,
                    guest_name: guest_details.first_name + " " + guest_details.last_name
                }
            });
        }

    } catch (error) {
        console.error(
            "Error creating booking session:",
            error.response?.data || error.message
        );
        return res.status(500).json({
            status: false,
            message: "Failed to create booking session",
            error: error.response?.data || error.message,
        });
    }
};



const activeGateways = ["wallet", "razorpay"];

var allowedGateways = ["wallet"];

const PaymentCheckout = async (req, res, next) => {
    try {
        const schema = Joi.object({
            encodedURL: Joi.string().required(),
        });

        const { error, value } = schema.validate(req.body, {
            abortEarly: false,
        });

        if (error) {
            const errors = error.details.map((el) => el.message);
            return res.status(422).json({
                status: false,
                message: "validation error",
                data: errors,
            });
        }

        const { encodedURL } = value;

        // ✅ Decrypt session key
        const sessionKey = await decryptString(encodedURL);

        // ✅ Retrieve booking data from Redis
        const bookingData = await getBookingSession(sessionKey);
      
        
       




        if (!bookingData) {
            return res.status(400).json({
                status: false,
                message: "Session expired or invalid. Please create booking again.",
            });
        }

        // Verify user owns this session
        if (bookingData.bo_user_id !== req.user.id) {
            return res.status(403).json({
                status: false,
                message: "Unauthorized access to booking session",
            });
        }




        // Calculate pricing
        const originalFare = +bookingData.bo_fare;
        const addonAmount = bookingData.bo_extra_info?.addon_total_amount || 0;
        let priceSum = originalFare + addonAmount;
        let discountAmount = bookingData.bo_discount_amount || 0;
        let coupons = { couponApplied: false };

        // Apply coupon if exists
        if (bookingData.bo_coupon_code && discountAmount > 0) {
            coupons.couponApplied = true;
            coupons.code = bookingData.bo_coupon_code;
            coupons.discountAmount = discountAmount;
            priceSum -= discountAmount;
        }

        if (priceSum < 0) {
            priceSum = 0;
        }

        const bookingCurrency = bookingData.bo_currency;

        const ticket = {
            booking_id: bookingData.bo_booking_id,
            booking_type: bookingData.bo_type,
            journey_type: bookingData.bo_journey_type,
            from: bookingData.bo_from,
            to: bookingData.bo_destination,
            passengers: bookingData.bo_passenger_count,
            booking_date: bookingData.bo_booking_date,
            booking_time: bookingData.bo_booking_time,
            full_amount: originalFare,
            addon_amount: addonAmount,
            fare_with_addons: originalFare + addonAmount,
            discount_amount: discountAmount,
            total_amount: priceSum,
            currency: bookingCurrency,
        };

        // Wallet data
        var wallet_data = {
            amount: 0,
            currency: "USD",
            remaining_amount: 0,
        };

        if (activeGateways.includes("wallet")) {
            var wallet_details = await Wallet.findOne({
                where: {
                    wa_user_id: req.user.id
                }
            });

            if (wallet_details) {
                wallet_data.amount = wallet_details.wa_amount_balance;
                wallet_data.currency = req.user.currency;
                wallet_data.remaining_amount = wallet_details.wa_amount_balance - priceSum;
            }
        }

        let payment_details = {};

        if (activeGateways.includes("razorpay")) {
            try {
                const shortReceipt = `OPE_${bookingData.bo_booking_id}`.substring(0, 40);

                const paymentResult = await PaymentService.processPayment(
                    "razorpay",
                    shortReceipt,
                    priceSum,
                    bookingCurrency
                );

                console.log("Payment result", paymentResult);
                payment_details = {
                    razorpay: {
                        order_id: paymentResult.id,
                        amount: paymentResult.amount,
                        currency: paymentResult.currency || bookingCurrency,
                    },
                };

                allowedGateways.push("razorpay");
            } catch (paymentError) {
                console.error("Error creating Razorpay payment:", paymentError);
                return res.status(500).json({
                    status: false,
                    message: "Failed to create payment session",
                    error: paymentError.message,
                });
            }
        }

        const res_data = {
            encodedURL,
            active_payment_gateways: allowedGateways,
            fare: priceSum,
            currency: bookingCurrency,
            coupon: coupons,
            payment_details,
            type: "booking",
            booking: ticket,
            wallet_data
        };

        return res.status(200).json({
            status: true,
            message: "Payment session created!",
            data: res_data,
        });

    } catch (e) {
        next(e);
    }
};






const updateBookingPayment = async (req, res, next) => {
    try {
        const schema = Joi.object({
            encodedURL: Joi.string().required(),
            paymentMethod: Joi.string().required(),
            razorpay_order_id: Joi.string().when('paymentMethod', {
                is: 'razorpay',
                then: Joi.required(),
                otherwise: Joi.optional()
            }),
            razorpay_payment_id: Joi.string().when('paymentMethod', {
                is: 'razorpay',
                then: Joi.required(),
                otherwise: Joi.optional()
            }),
            razorpay_signature: Joi.string().when('paymentMethod', {
                is: 'razorpay',
                then: Joi.required(),
                otherwise: Joi.optional()
            })
        });

        const { error, value } = schema.validate(req.body, { abortEarly: false });
        if (error) {
            var errors = [];
            errors = error.details.map((el) => el.message);
            return res.status(422).json({
                status: false,
                message: "validation error",
                data: errors,
            });
        }

        const { encodedURL, paymentMethod, razorpay_order_id, razorpay_payment_id, razorpay_signature } = value;

        console.log("Payment update initiated by userId:", req.user.id);

        // ✅ Decrypt session key
        const sessionKey = await decryptString(encodedURL);

        // ✅ Retrieve booking data from Redis
        const bookingData = await getBookingSession(sessionKey);

        console.log("bookingData", bookingData);

        if (!bookingData) {
            return res.status(400).json({
                status: false,
                message: "Session expired. Please create booking again.",
            });
        }

        // Verify user
        if (bookingData.bo_user_id !== req.user.id) {
            return res.status(403).json({
                status: false,
                message: "Unauthorized access",
            });
        }

        // ✅ VERIFY PAYMENT via service (works with Redis session data now)
        console.log("Processing payment verification via service...");
        
        var paymentResponse = await bookingAgentService.updateBookingPayment(
            encodedURL,
            paymentMethod,
            req.user.id,
            req.user.currency,
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature
        );

        console.log("Payment verified successfully:", paymentResponse);

        if (!paymentResponse || !paymentResponse.status) {
            return res.status(400).json({
                status: false,
                message: paymentResponse?.message || "Payment verification failed",
            });
        }

        // ✅ NOW CREATE THE ACTUAL BOOKING IN DATABASE
        console.log("Creating booking in database after successful payment...");

        const addonAmount = bookingData.bo_extra_info?.addon_total_amount || 0;
        const discountAmount = bookingData.bo_discount_amount || 0;

        bookingData.bo_fare = Number(bookingData.bo_fare) + addonAmount - discountAmount;

        console.log("✔ FINAL FARE (after addons & discounts):", bookingData.bo_fare);


         const paymentDetails =
  paymentMethod === "wallet"
    ? {
        gateway: "wallet",
        wallet_transaction_id: paymentResponse.payment_id,
        amount_paid: bookingData.bo_fare,
        currency: req.user.currency,
        payment_date: new Date().toISOString()
      }
    : {
        gateway: "razorpay",
        order_id: razorpay_order_id,
        payment_id:  razorpay_payment_id,
         signature:   razorpay_signature,
        amount_paid: bookingData.bo_fare,
        currency:req.user.currency,
       payment_date: new Date().toISOString()
      };




        const booking = await Booking.create({
            ...bookingData,
            bo_payment_status: 1, // Mark as paid
            bo_payment_method: paymentMethod,
            bo_payment_type: paymentMethod === "wallet" ? "wallet" : "online",
            bo_payment_gateway: paymentMethod === "wallet" ? "wallet" : "razorpay",
            bo_payment_id: razorpay_payment_id || paymentResponse.payment_id || null,
            bo_razorpay_order_id: razorpay_order_id || null,
             bo_payment_details: paymentDetails 
        });

        await booking.save();

        if(bookingData.bo_type === "esim"){
           let esimBooking = await EsimBooking.create({
    bo_id: booking.bo_id,
    plan_id:booking.bo_extra_info?.plan_id,
    product_name:booking.bo_extra_info?.product_name,
    data_allowed:booking.bo_extra_info?.data_allowed,
    supported_sim_type:  "all",
    
   })

 await esimBooking.save();

        }
        console.log("✅ Booking created in database with ID:", booking.bo_id);

        // ✅ SEND CONFIRMATION EMAILS
        console.log("Sending confirmation emails...");
        try {
            const bookingArray = [booking];
            const transactionId = paymentMethod === "wallet" 
                ? paymentResponse.payment_id 
                : razorpay_payment_id;

            if (booking.bo_type === "transfer" || booking.bo_type === "rental") {
                console.log("Sending transfer booking confirmation email...");
                await bookingAgentService.sendBookingConfirmationEmail(
                    bookingArray,
                    bookingData.bo_fare,
                    transactionId,
                    paymentMethod
                );
                console.log("✅ Transfer booking confirmation email sent");
            } else if (booking.bo_type === "esim") {
                console.log("Sending eSIM confirmation email...");
                await bookingAgentService.sendEsimConfirmationEmail(
                    bookingArray,
                    bookingData.bo_fare,
                    transactionId,
                    paymentMethod
                );
                console.log("✅ eSIM confirmation email sent");
            }
        } catch (emailError) {
            console.error("Email sending failed:", emailError);
            // Don't fail the booking if email fails - just log it
        }

        // ✅ Delete session from Redis after successful booking creation
        await deleteBookingSession(sessionKey);
        console.log("✅ Redis session deleted:", sessionKey);

        // ✅ Now create booking in Leamigo
        const [firstName, ...lastNameParts] = bookingData.bo_guest_name.split(' ');
        const lastName = lastNameParts.join(' ') || '';

        const config = {
            headers: {
                "x-api-key": process.env.LEAMIGO_API_KEY,
                "Content-Type": "application/json"
            }
        };

        try {
            if (bookingData.bo_type === "transfer" || bookingData.bo_type === "rental") {
                console.log("Creating transfer/rental booking in Leamigo...");

                const bookingDataOfTCreateBooking = {
                    guest_details: {
                        first_name: firstName,
                        last_name: lastName,
                        email: bookingData.bo_guest_email,
                        phone: bookingData.bo_guest_phone
                    },
                    quotation_id: bookingData.bo_quotation_id,
                    quotation_child_id: bookingData.bo_child_id,
                    comments: bookingData.bo_comment || "",
                    total_passenger: bookingData.bo_passenger_count,
                    flight_number: bookingData.bo_extra_info?.flight_number || "",
                    partner_ref_id: bookingData.bo_partner_ref_id || "",
                    luggage: bookingData.bo_luggage,
                    addons: bookingData.bo_extra_info?.addons || [],
                    coupon: bookingData.bo_coupon_code || "",
                };

                console.log("Leamigo booking data:", bookingDataOfTCreateBooking);

                const LEAMIGO_ENDPOINT = `https://api.leamigo.com/agent/panel/booking/create-booking`;

                const response = await axios.post(
                    LEAMIGO_ENDPOINT,
                    bookingDataOfTCreateBooking,
                    config
                );

                console.log("Transfer booking created successfully in Leamigo");

                const currentExtraInfo = bookingData.bo_extra_info || {};
                const updatedExtraInfo = {
                    ...currentExtraInfo,
                    leamigo: {
                        leamigo_booking_id: response.data?.data?.booking_id,
                        leamigo_encoded_url: response.data?.data?.encodedURL,
                        leamigo_intent: response.data?.data?.intent,
                        leamigo_created_at: new Date().toISOString(),
                        booking_type: "transfer"
                    }
                };

                booking.bo_extra_info = updatedExtraInfo;
                booking.changed("bo_extra_info", true);
                await booking.save();

                console.log("AFTER UPDATE:", booking.bo_extra_info);
                console.log("Leamigo booking details saved to database");

                return res.status(200).json({
                    status: true,
                    message: "Payment confirmed and booking created successfully",
                    booking_type: bookingData.bo_type,
                    booking_id: booking.bo_id,
                    booking_reference: bookingData.bo_booking_id,
                    payment_data: paymentResponse,
                    leamigo_data: response.data
                });
            } else if (bookingData.bo_type === "esim") {
                console.log("Creating eSIM booking in Leamigo...");

                const bookingDataEsimCreate = {
                    guest_name: bookingData.bo_guest_name,
                    email: bookingData.bo_guest_email,
                    phone: bookingData.bo_guest_phone,
                    plan_id: bookingData.bo_extra_info?.plan_product_id,
                    agent_reference_id: bookingData.bo_partner_ref_id,
                    coupon: bookingData.bo_coupon_code
                };

                const LEAMIGO_ENDPOINT_ESIM = `https://api.leamigo.com/agent/panel/esim/create-booking`;

                const responseEsim = await axios.post(
                    LEAMIGO_ENDPOINT_ESIM,
                    bookingDataEsimCreate,
                    config
                );

                console.log("eSIM booking created successfully in Leamigo");

                const currentExtraInfo = bookingData.bo_extra_info || {};
                const updatedExtraInfo = {
                    ...currentExtraInfo,
                    leamigo: {
                        leamigo_booking_id: responseEsim.data?.data?.booking_id,
                        leamigo_encoded_url: responseEsim.data?.data?.encodedURL,
                        leamigo_intent: responseEsim.data?.data?.intent,
                        leamigo_created_at: new Date().toISOString(),
                        booking_type: "esim"
                    }
                };

                booking.bo_extra_info = updatedExtraInfo;
                booking.changed("bo_extra_info", true);
                await booking.save();

                console.log("Leamigo booking details saved to database");

                return res.status(200).json({
                    status: true,
                    message: "Payment confirmed and eSIM booking created successfully",
                    booking_type: "esim",
                    booking_id: booking.bo_id,
                    booking_reference: bookingData.bo_booking_id,
                    payment_data: paymentResponse,
                    leamigo_data: responseEsim.data
                });
            } else {
                console.warn("Unknown booking type:", bookingData.bo_type);
                return res.status(200).json({
                    status: true,
                    message: `Payment confirmed and booking created. Type: ${bookingData.bo_type}`,
                    booking_id: booking.bo_id,
                    booking_reference: bookingData.bo_booking_id,
                    payment_data: paymentResponse,
                    warning: "Manual Leamigo booking creation may be required"
                });
            }

        } catch (leamigoError) {
            console.error("Leamigo API error:", leamigoError);

            return res.status(200).json({
                status: true,
                message: "Payment confirmed and booking created, but Leamigo integration failed. Please contact support.",
                booking_id: booking.bo_id,
                booking_reference: bookingData.bo_booking_id,
                payment_data: paymentResponse,
                leamigo_error: leamigoError.response?.data || leamigoError.message,
                action_required: "Manual Leamigo booking creation needed"
            });
        }

    } catch (error) {
        console.error("Error in updateBookingPayment:", error);
        return res.status(500).json({
            status: false,
            message: error.message || "Something went wrong!",
        });
    }
};


const bookingDetails = async (req, res,next) => {
  try {
      const schema = Joi.object({
        booking_id: Joi.string().required(),
      });

    const { error, value } = schema.validate(req.body, { abortEarly: false });
    if (error) {
      var errors = [];
      errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "validation error",
        data: errors,
      });
    }

    var booking= await Booking.findOne({
       where: {
        bo_booking_id: value.booking_id,
        bo_user_id: req.user.user_id,
      }
    })

    if (!booking) {
      return res.status(200).json({
        status: false,
        message: "Booking Not Found!",
      });
    }

    var type = booking.bo_type;



     var linked_booking = null;
     if (booking.parent_booking_id) {
      linked_booking = await Booking.findOne({
        where: {
          bo_id: booking.parent_booking_id,
        },
      });
    }

    let booking_city = null;

      if(booking.bo_city){
      booking_city = await City.findOne({
        where : {
          ci_id : booking.bo_city
        }
      })
    }

      var resObj = {
      guest_name: booking.bo_guest_name,
      guest_phone: booking.bo_guest_phone,
      notes: booking.bo_comment,
      total: booking.bo_fare,
      currency: booking.bo_currency,
      payment_method: booking.bo_payment_type,
      payment_status: booking.bo_payment_status,
      booking_date: booking.bo_booking_date,
      booking_time: booking.bo_booking_time,
      currency_fare: booking.currencyFare,
      passengers: booking.bo_passenger_count,
      is_amend_allow: false,
      is_cancel_allow: false,
      type: booking.bo_type,
      from: booking.bo_from,
      to: booking.bo_destination,
      created_date: booking.createdAt,
      journey_type: booking.bo_journey_type,
      booking_id: booking.bo_booking_id,
      city: booking_city ? booking_city?.ci_pretty_name : null,
      linked_booking: linked_booking
        ? {
          booking_id: linked_booking.bo_booking_id,
          from: linked_booking.bo_from,
          type: linked_booking.bo_type,
          fare: linked_booking.currencyFare,
        }
        : null,
    };

    if (type == "transfer" || type == "rental") {

      var fare = booking.bo_fare;
      var full_amount = booking.bo_fare;
      var discount =0;

      if(booking.bo_coupon_code){
          discount = booking.bo_discount_amount;
      full_amount = booking.bo_full_amount;
      }

      resObj.fare = fare;
      resObj.discount = discount;
      resObj.full_amount = full_amount;

       if (type == "transfer") {
      resObj.flight_number = booking.bo_extra_info?.flight_number;
    } else if (type == "rental") {
      resObj.pickup_point = booking.bo_extra_info?.pickup_point;
    }

     //if payment not done then dont allow amend and cancel
    if (booking.bo_payment_status != 1) {
      resObj.is_amend_allow = false;
      resObj.is_cancel_allow = false;
    } else if (booking.bo_status == 3) {
      resObj.is_amend_allow = false;
      resObj.is_cancel_allow = false;
    } else {
      //
      var hoursLeft = HoursBeforeBooking(
        booking.bo_booking_date,
        booking.bo_booking_time,
      );
      console.log(hoursLeft);
      if (hoursLeft <= 0) {
        resObj.is_amend_allow = false;
        resObj.is_cancel_allow = false;
      } else {
        if (hoursLeft < 24) {
          resObj.is_amend_allow = false;
        } else {
          resObj.is_amend_allow = true;
        }
        resObj.is_cancel_allow = true;
      }
    }

    }

   return res.status(200).json({
    status:true,
    message:"Detail Found",
    data: resObj
   })


  } catch (error) {
    next(error)
  }
}


const applyCoupon = async(req, res, next) => {
  try {
    const schema = Joi.object({
        quote_id: Joi.string().required(),
      child_quote_id: Joi.string().required(),
      coupon: Joi.string().required(),
      addon: Joi.array().items(Joi.number()).allow("", null),
    })

      const { error, value } = schema.validate(req.body, {
      abortEarly: false,
    });
    if (error) {
      var errors = [];
      errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "validation error",
        data: errors,
      });
    }

      //  const LEAMIGO_ENDPOINT = `https://staging.leamigo.com/agent/panel/booking/applyCoupon`;
       const LEAMIGO_ENDPOINT = `https://api.leamigo.com/agent/panel/booking/applyCoupon`;
      
       const config = {
         headers: {
                "x-api-key": process.env.LEAMIGO_API_KEY,
                "Content-Type": "application/json"
            }
       }


       const response = await axios.post(
            LEAMIGO_ENDPOINT,
            {
        quote_id: value.quote_id,
        child_quote_id: value.child_quote_id,
        coupon: value.coupon,
        addon: value.addon,
      },
            config
        )


        

        return res.status(200).json({
          status:true,
          message:"Coupon Applied",
          data:{
            // currency: getCurrencySymbol(req.user.currency),
            discount: response.data.discountAmount,
            newFare:response.data.newFare
          }
        })




  } catch (error) {
    next(error)
  }
}


const bookingList = async (req, res, next) => {
  try {
    const schema = Joi.object({
      start_date: Joi.date(),
      end_date: Joi.date(),
      paid_booking: Joi.boolean(),
      booking_status: Joi.string().valid("all", "confirmed", "cancelled", "pending"),
      limit: Joi.number().required().min(1),
      page: Joi.number().required().min(1),
      query: Joi.string().allow("", null),
      ride: Joi.string().valid(
        "transfer",
        "rental",
        "experience",
        "esim",
        "ferry",
        "hotel",
        "all",
      ),
    });

     const { error, value } = schema.validate(req.body, { abortEarly: false });
    if (error) {
      var errors = [];
      errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "validation error",
        data: errors,
      });
    }

    var whereClause = {
      bo_user_id: req.user.user_id,

    };

     if (value.start_date && value.end_date) {
      whereClause = {
        ...whereClause,
        bo_booking_date: {
          [Op.between]: [value.start_date, value.end_date],
        },
      };
    }

    
    if (value.paid_booking) {
      whereClause = {
        ...whereClause,
        bo_payment_status: 1,
      };
    }

      if (value.booking_status) {
      let status = value.booking_status;
      if (status == "all") {

      } else if (status == "confirmed") {
        whereClause = {
          ...whereClause,
          bo_status: {
            [Op.in]: [1, 2, 4, 8]
          }
        };
      } else if (status == "cancelled") {
        whereClause = {
          ...whereClause,
          bo_status: {
            [Op.in]: [3, 6, 7]
          }
        };
      } else {
        whereClause = {
          ...whereClause,
          bo_status: {
            [Op.in]: [0]
          }
        };
      }

    }
     if (value.ride) {
      if (value.ride == "transfer") {
        whereClause = {
          ...whereClause,
          bo_type: "transfer",
        };
      } else if (value.ride == "rental") {
        whereClause = {
          ...whereClause,
          bo_type: "rental",
        };
      } else if (value.ride == "esim") {
        whereClause = {
          ...whereClause,
          bo_type: "esim",
        };
      } else if (value.ride == "experience") {
        whereClause = {
          ...whereClause,
          bo_type: "experience",
        };
      } else if (value.ride == "ferry") {
        whereClause = {
          ...whereClause,
          bo_type: "ferry",
        };
      } else if(value.ride == "hotel") {
        whereClause = {
          ...whereClause,
          bo_type: "hotel"
        }
      }
    }

    if (value.query){
      whereClause = {
        ...whereClause,
        bo_booking_id: {
          [Op.like]: `%${value.query}%`
        }
      }
    }


    var bookings = await Booking.findAll({
      where: whereClause,
      limit: value.limit,
      offset: value.page == 1 ? 0 : (value.page - 1) * value.limit,
      include: [
      
      {
        model: EsimBooking,
        as: "esimBooking",
        attributes: ["product_name", "data_allowed", "supported_sim_type", "iscc_code", "work_order_id", "expiry_date", "activated_date", "status"]
      },{
        model : HotelBooking,
        as : "hotelBooking"
      }],
        order: [["bo_booking_date", "DESC"]],
    });

    var totalBooking = await Booking.count({
      where: whereClause,
    });


     var resObj = [];
    if (bookings) {
      for (el of bookings) {
        // console.log("a", el.currencyFare);
        var obj = {
          id: el.bo_id,
          booking_date_time: el.bo_booking_date + "," + el.bo_booking_time,
          booking_date: el.bo_booking_date,
          booking_time: el.bo_booking_time,
          fare: el.bo_fare,
          guest_name: el.bo_guest_name,
          guest_email: el.bo_guest_email,
          guest_phone: el.bo_guest_phone,
          luggage: el.bo_luggage,
          passenger_count: el.bo_passenger_count,
          status: el.booking_status_text,
          vehicle: el.bo_extra_info?.vehicle_name ?? "None",
          from: el.bo_from,
          to: el.bo_destination,
          booking_id: el.bo_booking_id,
          booking_type: el.bo_type,
          journey_type: el.bo_journey_type,
          account: el.bo_payment_type,
          payment_status: el.bo_payment_status,
          currency: getCurrencySymbol(el.bo_currency),
          currencyFare: el.currencyFare,
          booked_on: el.createdAt,
          city: el.bo_extra_info?.city ?? "NA",
          esimBooking: el.esimBooking,
          hotelBooking : el.hotelBooking,
        
        };

          var timeLeft = await HoursBeforeBooking(
          el.bo_booking_date,
          el.bo_booking_time,
        );

         if (el.bo_payment_status == 0 && timeLeft > 24) {
          obj.payment_link = await encryptString(
            JSON.stringify([el.bo_id.toString()]),
          );
        }

        resObj.push(obj);
      }
    }


    return res.status(200).json({
      status: true,
      message: "booking list",
      data: {
        bookings: resObj,
        total_count: totalBooking,
      },
    });





  } catch (error) {
    next(error)
  }
}



const voucherDetails = async(req, res, next) => {
  try {

    const schema = Joi.object({
      booking_id:Joi.string().required(),
    });

     const { error, value } = schema.validate(req.body, { abortEarly: false });
    if (error) {
      var errors = [];
      errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "validation error",
        data: errors,
      });
    }

    var booking = await Booking.findOne({
      where:{
        bo_booking_id : value.booking_id
      }
    });

    const user = await User.findOne({
      where:{
        user_id:booking.bo_user_id
      }
    });


    if(!booking){
      return res.status(200).json({
        status: false,
        message: "Booking Not Found!",
      }); 
    }

    var obj = null;


    if(booking.bo_type == "transfer"){
      var obj = {
        heading:`Transfer - ${booking.bo_extra_info?.vehicle_name ?? "None"}`,
        from: booking.bo_from,
        to:booking.bo_destination,
        passengers:booking.bo_passenger_count,
        booking_id:booking.bo_booking_id,
        luggage:booking.bo_luggage,
                date_time: booking.bo_booking_date + " " + booking.bo_booking_time,
               guest_name: booking.bo_guest_name,
        guest_phone: booking.bo_guest_phone,
        vehicle:booking.bo_extra_info?.vehicleData,
        note:booking.bo_comment,
         journey_type: booking.bo_journey_type,
        return_date_time: booking.bo_return_date + " " + booking.bo_return_time,
        type: booking.bo_type,
        extra_info : booking.bo_extra_info,
        addition_transfer_info: null,

      }
    }else if(booking.bo_type == "rental"){
     var obj ={
       heading:`Rental - ${booking.bo_extra_info?.vehicle_name ?? "None"}`,
       from:booking.bo_from,
       to:booking.bo_destination,
       passengers:booking.bo_passenger_count,
    date_time: booking.bo_booking_date + " " + booking.bo_booking_time,
      guest_name: booking.bo_guest_name,
          guest_phone: booking.bo_guest_phone,
          booking_id: booking.bo_booking_id,
           note:booking.bo_comment,
         journey_type: booking.bo_journey_type,
         duration:booking.bo_extra_info?.duration ?? "Full Day",
         type: booking.bo_type
     }
    }else{
         var obj = {
    heading: `Booking - ${booking.bo_type ?? "Unknown"}`,
    from: booking.bo_from,
    to: booking.bo_destination,
    date_time: booking.bo_booking_date + " " + booking.bo_booking_time,
    guest_name: booking.bo_guest_name,
    guest_phone: booking.bo_guest_phone,
    booking_id: booking.bo_booking_id,
    note: booking.bo_comment,
    type: booking.bo_type,
    extra_info: booking.bo_extra_info
  }
    }

    obj = {
      ...obj,
      brand_name:user?.user_brand_name ??  null,
      comp_logo:user?.user_brand_logo ?? null,
      agent_email: user?.user_email ?? "",
      agent_phone:user?.user_phone_no ?? "",
      agent_city: user?.user_city_name ?? ""
    }


    return res.status(200).json({
       status: true,
      data: obj,
    })
    
  } catch (error) {
    next(error)
  }
}




// Single module.exports at the end
module.exports = {
    fetchPopularAirports,
    fetchPopularCities,
    fetchBookingAddons,
    createBooking,
    PaymentCheckout,
  
    bookingDetails,
    applyCoupon,
    bookingList,
    updateBookingPayment,
    voucherDetails
}