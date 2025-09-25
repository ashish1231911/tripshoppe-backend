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

        const quote = await axios.get(`https://staging.leamigo.com/agent//booking/get-quote/${quotation_id}/${quotation_child_id}`, config)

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
                bookingId: booking.bo_booking_id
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

        // decode url
        let booking_ids = await decryptString(value.encodedURL);
        try {
            booking_ids = JSON.parse(booking_ids);
        } catch {
            booking_ids = [booking_ids];
        }

        const Bookings = await Booking.findAll({
            where: {
                bo_id: { [Op.in]: booking_ids },
                bo_payment_status: 0,
                bo_user_id: req.user.id,
            },
        });

        if (!Bookings || Bookings.length === 0) {
            return res.status(200).json({
                status: false,
                message: "No Booking Found!",
            });
        }

        // calculate total fare
        let priceSum = 0;
        let tickets = [];


        
        let discountAmount = 0;
        let coupons = { couponApplied: false };

        for (const booking of Bookings) {
            
          priceSum += +booking.bo_fare;
          var bookingCurrency = booking.bo_currency

          tickets.push({
            booking_id:booking.bo_booking_id,
            booking_type:booking.bo_type,
            journey_type:booking.bo_journey_type,
            from:booking.bo_from,
            to:booking.bo_destination,
            passengers:booking.bo_passenger_count,
            booking_date: booking.bo_booking_date,
        booking_time: booking.bo_booking_time,
        full_amount: booking.bo_full_amount,
        currency: bookingCurrency
          })

            if (booking.bo_coupon_code) {
                discountAmount += booking.bo_discount_amount;
            }
        }

        if (discountAmount > 0) {
            coupons = {
                couponApplied: true,
                code: Bookings[0].bo_coupon_code,
                discountAmount,
            };
        }

        const booking_currency = Bookings[0].bo_currency;
        let payment_details = {};
        let allowedGateways = [];

        // --- Razorpay only ---
        const existing_details = Bookings[0].bo_payment_details;
        let intent_id = existing_details?.razorpay?.paymentIntent;
        let clientSecret = null;

        if (!intent_id) {
            const paymentIntent = await PaymentService.processPayment(
                "razorpay",
                value.encodedURL,
                priceSum,
                booking_currency
            );

            payment_details = {
                razorpay: {
                    paymentIntent: paymentIntent.id,
                    amount: priceSum,
                    currency: booking_currency,
                },
            };
        } else {
            // refetch if needed
            const paymentIntentResponse = await PaymentService.refetchPaymentSession(
                "razorpay",
                intent_id
            );
            if (paymentIntentResponse.status) {
                clientSecret = paymentIntentResponse.payment.client_secret || null;
            } else {
                const paymentIntent = await PaymentService.processPayment(
                    "razorpay",
                    value.encodedURL,
                    priceSum,
                    booking_currency,
                    { booking_ids, agent_id: req.user.id }
                );
                intent_id = paymentIntent.id;
            }
            payment_details = {
                razorpay: {
                    paymentIntent: intent_id,
                    amount: priceSum,
                    currency: booking_currency,
                    client_secret: clientSecret,
                },
            };
        }

        allowedGateways.push("razorpay");


        console.log("ticket", tickets)


        // prepare response
        const res_data = {
            encodedURL: value.encodedURL,
            active_payment_gateways: allowedGateways,
            fare: priceSum,
            currency: booking_currency,
            coupon: coupons,
            payment_details,
            type: "booking",
        };

        // save payment details in DB
        await Booking.update(
            { bo_payment_details: payment_details },
            {
                where: {
                    bo_id: { [Op.in]: booking_ids },
                    bo_payment_status: 0,
                    bo_user_id: req.user.id,
                },
            }
        );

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

    console.log("Encoded URL:", value.encodedURL);

    // Decrypt encoded URL to get booking ID(s)
    let bookingId = await decryptString(value.encodedURL);

    try {
      bookingId = JSON.parse(bookingId);
    } catch (err) {
      bookingId = [bookingId]; // wrap in array if not JSON
    }

    console.log("Booking IDs:", bookingId);

    // Fetch booking data
    const BookingData = await Booking.findAll({
      where: {
        bo_id: {
          [Op.in]: bookingId,
        },
      },
    });

    if (!BookingData || BookingData.length === 0) {
      return res.status(404).json({
        status: false,
        message: "Booking not found",
      });
    }

    const booking = BookingData[0];

    console.log("Booking Gateway:", booking.bo_payment_gateway);

    // Only Razorpay
    if (booking.bo_payment_gateway !== "razorpay") {
      return res.status(400).json({
        status: false,
        message: "Unsupported payment gateway",
      });
    }

    const paymentId = booking.bo_payment_details?.razorpay?.paymentId ?? null;

    if (!paymentId) {
      return res.status(400).json({
        status: false,
        message: "Payment details not found. Please try again!",
      });
    }

    // Verify Razorpay payment
    const status = await PaymentService.verifyPayment("razorpay", paymentId);

    if (status === "PAYMENT_SUCCESS") {
      return res.status(200).json({ status: true });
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