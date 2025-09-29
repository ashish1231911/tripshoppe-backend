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
         const schema = Joi.object({
      guest_details: Joi.object().keys({
        first_name: Joi.string().required(),
        last_name: Joi.string().required(),
        email: Joi.string().required(),
        phone: Joi.string().required(),
      }),
      quotation_id: Joi.string().required(),
      quotation_child_id: Joi.string().required(),
      comments: Joi.string().optional().allow("",null),
      total_passenger: Joi.required(),
      flight_number: Joi.string().optional().allow("",null),
      partner_ref_id: Joi.string().allow("",null),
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
      comments
    } = value;
     

        const config = {
            headers: {
                "x-api-key": process.env.LEAMIGO_API_KEY,
                "Content-Type": "application/json"
            }
        }


        const userId = req.user?.id; // fallback check
        console.log("Booking triggered by userId:", userId);

        const quote = await axios.get(`https://staging.leamigo.com/agent/booking/get-quote/${quotation_id}/${quotation_child_id}`, config)

        const quoteData = quote.data.data

        console.log("quoteData", quoteData.routeDetails)

        const baseBookingId = `OPE-${userId}-${Date.now() % 1000}`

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
            bo_passenger_count:total_passenger,
            bo_booking_date: new Date(),
            bo_booking_time: new Date(),
            bo_from: quoteData.routeDetails.from,
            bo_destination: isRental ? quoteData.routeDetails.pickup : quoteData.routeDetails.to,
            bo_fare: quoteData.quote.fare,
            bo_coupon_code: coupon,
            bo_guest_name:guest_details.first_name + " " + guest_details.last_name,
            bo_guest_email:guest_details.email,
            bo_guest_phone:guest_details.phone,
            bo_luggage:luggage,
            bo_extra_info:{
                flight_number:flight_number,
                pickup_point: isRental ? quoteData.routeDetails.pickup : quoteData.routeDetails.to,
            },
            bo_comment:comments,
            bo_partner_ref_id:partner_ref_id

        });

        await booking.save();

         const bookingIds = [booking.bo_id]
         const url = encryptString(JSON.stringify(bookingIds));

   
        
        
        return res.status(201).json({
            status: true,
            message: "Booking created ",
            data: {
                encodedURL: url,
                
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

    const { encodedURL } = value;

    let booking_ids = await decryptString(encodedURL);

    try {
      booking_ids = JSON.parse(booking_ids);
    } catch (err) {
      booking_ids = [booking_ids];
    }

    const Bookings = await Booking.findAll({
      where: {
        bo_id: {
          [Op.in]: booking_ids,
        },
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
    let discountAmount = 0;
    let coupons = { couponApplied: false };

    // pick first booking (assuming 1 booking ticket)
    const booking = Bookings[0];
    priceSum = +booking.bo_fare;
    const bookingCurrency = booking.bo_currency;

    const ticket = {
      booking_id: booking.bo_booking_id,
      booking_type: booking.bo_type,
      journey_type: booking.bo_journey_type,
      from: booking.bo_from,
      to: booking.bo_destination,
      passengers: booking.bo_passenger_count,
      booking_date: booking.bo_booking_date,
      booking_time: booking.bo_booking_time,
      full_amount: booking.bo_fare,
      currency: bookingCurrency,
    };

    if (booking.bo_coupon_code) {
      discountAmount += booking.bo_discount_amount;
    }

    if (discountAmount > 0) {
      coupons.couponApplied = true;
      coupons.code = booking.bo_coupon_code;
      coupons.discountAmount = discountAmount;
    }

    const booking_currency = booking.bo_currency;

    let payment_details = {};
    const activeGateways = ["razorpay"];

    if (activeGateways.includes("razorpay")) {
      try {
        // Create a short receipt ID (max 40 characters)
        const shortReceipt = booking.bo_booking_id
          ? `OPE_${booking.bo_booking_id}`.substring(0, 40)
          : `OPE_${Date.now()}`.substring(0, 40);

        const paymentResult = await PaymentService.processPayment(
          "razorpay",
          shortReceipt,
          priceSum,
          booking_currency
        );

        console.log("Payment result", paymentResult);
        payment_details = {
          razorpay: {
            order_id: paymentResult.id,
            amount: paymentResult.amount,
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

    // prepare response
    const res_data = {
      encodedURL,
      active_payment_gateways: activeGateways,
      fare: priceSum,
      currency: booking_currency,
      coupon: coupons,
      payment_details,
      type: "booking",
      booking: ticket, // ✅ single booking object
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

    const { encodedURL } = value;

    let booking_ids = await decryptString(encodedURL);

    try {
      booking_ids = JSON.parse(booking_ids);
    } catch (err) {
      booking_ids = [booking_ids];
    }

    const booking = await Booking.findOne({
      where: {
        bo_user_id: req.user.id,
        bo_id: booking_ids
      }
    });

    if (!booking) {
      return res.status(404).json({
        status: false,
        message: "Booking not found!",
      });
    }

    const bookingData = booking.dataValues;

    const [firstName, ...lastNameParts] = bookingData.bo_guest_name.split(' ');
    const lastName = lastNameParts.join(' ') || '';


const bookingIdParts = bookingData.bo_booking_id.split('-');



const bookingDataEsimCreate = {
    guest_name : bookingData.bo_guest_name,
    email:bookingData.bo_guest_email,
    phone:bookingData.bo_guest_phone,
    plan_id:bookingIdParts.slice(2).join('-'),
    agent_reference_id:bookingData.bo_partner_ref_id,
     coupon:bookingData.bo_coupon_code

}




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
      addons: null,
      coupon: bookingData.bo_coupon_code || "",
    };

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

    // Check if payment is verified
   if (paymentVerified === "PAYMENT_SUCCESS" || paymentVerified === true) {
      
      // Update booking payment status
      booking.bo_payment_status = 1;
      await booking.save();

      const config = {
        headers: {
          "x-api-key": process.env.LEAMIGO_API_KEY,
          "Content-Type": "application/json"
        }
      };

      // Now call Leamigo API to create booking
      try {

        // Check booking type and call appropriate endpoint
        if (bookingData.bo_type === "esim") {
          const LEAMIGO_ENDPOINT_ESIM = `https://staging.leamigo.com/agent/panel/esim/create-booking`;
          
          const responseEsim = await axios.post(
            LEAMIGO_ENDPOINT_ESIM,
            bookingDataEsimCreate,
            config
          );

          return res.status(200).json({
            status: true,
            message: "Payment confirmed and eSIM booking created successfully in Leamigo",
            booking_type: "esim",
            data: responseEsim.data
          });

        } else if (bookingData.bo_type === "transfer" || bookingData.bo_type === "rental") {
          const LEAMIGO_ENDPOINT = `https://staging.leamigo.com/agent/panel/booking/create-booking`;

          const response = await axios.post(
            LEAMIGO_ENDPOINT,
            bookingDataOfTCreateBooking,
            config
          );

          return res.status(200).json({
            status: true,
            message: "Payment confirmed and transfer booking created successfully in Leamigo",
            booking_type: "transfer",
            data: response.data
          });

        } else {
          // Handle unknown booking types
          return res.status(400).json({
            status: false,
            message: `Unknown booking type: ${bookingData.bo_type}`,
          });
        }

      } catch (leamigoError) {
        console.error("Leamigo API error:", leamigoError);
        
        // Payment was successful but Leamigo booking failed
        return res.status(500).json({
          status: false,
          message: "Payment confirmed but booking creation failed in Leamigo. Please contact support.",
          error: leamigoError.response?.data || leamigoError.message
        });
      }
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
      error: err.message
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