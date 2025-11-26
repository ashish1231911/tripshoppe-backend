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
      comments,
      addons
    } = value;
     

        const config = {
            headers: {
                "x-api-key": process.env.LEAMIGO_API_KEY,
                "Content-Type": "application/json"
            }
        }


        const userId = req.user?.id; // fallback check
        console.log("Booking triggered by userId:", userId);

        const quote = await axios.get(`https://api.leamigo.com/agent/booking/get-quote/${quotation_id}/${quotation_child_id}`, config)
        // const quote = await axios.get(`https://staging.leamigo.com/agent/booking/get-quote/${quotation_id}/${quotation_child_id}`, config)
      
          const LEAMIGO_ENDPOINT = `https://api.leamigo.com/agent/panel/booking/fetch-booking-addons`;
          // const LEAMIGO_ENDPOINT = `https://staging.leamigo.com/agent/panel/booking/fetch-booking-addons`;
        const fetchAddon =  await axios.post(
            LEAMIGO_ENDPOINT,
            { quotation_id },
            config
        )


        let fAddons = fetchAddon.data.data || [];

        let totalAddonAmount = 0;


        if(addons && addons.length > 0){
          for(const addonId of addons){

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



        const quoteData = quote.data.data

        console.log("quoteData", quoteData.routeDetails)

       // Generate booking ID
    const lastBooking = await Booking.findOne({
      attributes: ["bo_id"],
      order: [["bo_id", "DESC"]],
    });

     const nextBookingId = lastBooking ? lastBooking.bo_id + 1 : 1;
              const baseBookingId = `OPE-${userId}-${nextBookingId}`;

       const isReturnJourney = quoteData.routeDetails.return_date === "return"
    
       const isRental = quoteData.routeDetails.journey_type === "rental"
    
    
       let date = moment.utc(quoteData.routeDetails.pickup_date).format("YYYY-MM-DD");
       let time = moment.utc(quoteData.routeDetails.pickup_date).format("HH:mm:ss");
   
         


        let booking = await Booking.create({
            bo_user_id: req.user.id,
            bo_booking_id:`${baseBookingId}`,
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
            bo_passenger_count:total_passenger,
            bo_booking_date: date,
            bo_booking_time:time,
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
                city: quoteData.routeDetails.from,
                vehicle_name:quoteData.quote.vehicle?.ve_class,
                max_passenger:quoteData.quote.vehicle?.ve_max_capacity,
                max_luggage:quoteData.quote.vehicle?.ve_luggage_capacity,
                addons:addons || [],
                addon_total_amount : totalAddonAmount,
                vehicleData:quoteData.quote.vehicle,
                duration:quoteData.routeDetails.duration
            },
            bo_comment:comments,
            bo_partner_ref_id:partner_ref_id

        });

        await booking.save();

        
         const booking_id = baseBookingId
         const url = encryptString(JSON.stringify([booking.bo_id]))
        
        return res.status(201).json({
            status: true,
            message: "Booking created ",
            data: {
               booking_id : booking_id, 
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



const activeGateways = ["wallet", "razorpay"];

var allowedGateways = ["wallet"];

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


     // ✅ Store original fare before any modifications
    const originalFare = +booking.bo_fare;


    priceSum = originalFare;

    const addons = booking.bo_extra_info?.adddons || [];
    const addonAmount = booking.bo_extra_info?.addon_total_amount || 0;


  if (addons && addonAmount > 0) {
      priceSum += addonAmount;

      booking.bo_fare = priceSum;
      await booking.save();

       console.log("✅ Updated bo_fare in database:", {
        original: originalFare,
        addon: addonAmount,
        new_bo_fare: priceSum
      });

    }
   

    const bookingCurrency = booking.bo_currency;


     // ✅ Calculate discount BEFORE creating payment
    if (booking.bo_coupon_code) {
      discountAmount += booking.bo_discount_amount;
    }

    if (discountAmount > 0) {
      coupons.couponApplied = true;
      coupons.code = booking.bo_coupon_code;
      coupons.discountAmount = discountAmount;
      // ✅ Apply discount to priceSum
      priceSum -= discountAmount;
    }

    // Ensure priceSum is never negative
    if (priceSum < 0) {
      priceSum = 0;
    }

    const ticket = {
      booking_id: booking.bo_booking_id,
      booking_type: booking.bo_type,
      journey_type: booking.bo_journey_type,
      from: booking.bo_from,
      to: booking.bo_destination,
      passengers: booking.bo_passenger_count,
      booking_date: booking.bo_booking_date,
      booking_time: booking.bo_booking_time,
      full_amount: originalFare, // ✅ Original base fare (before addons)
      addon_amount: addonAmount, // ✅ Addon amount
      fare_with_addons: booking.bo_fare, // ✅ Updated bo_fare (base + addons)
      discount_amount: discountAmount, // ✅ Discount applied
      total_amount: priceSum,
      currency: bookingCurrency,
    };

   

    var wallet_data = {
      amount:0,
      currency:"USD",
      remaining_amount: 0,
    }


    if(activeGateways.includes("wallet")){
      var wallet_details = await Wallet.findOne({
        where:{
          wa_user_id : req.user.id
        }
      });


      if(wallet_details){
        wallet_data.amount = wallet_details.wa_amount_balance;
        wallet_data.currency = req.user.currency;
        wallet_data.remaining_amount = wallet_details.wa_amount_balance - priceSum;
      }

    }

    const booking_currency = booking.bo_currency;

    let payment_details = {};
    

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


        allowedGateways.push("razorpay");
      } 
      catch (paymentError) {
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
      wallet_data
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
      payment_method: Joi.string().valid("wallet", "razorpay").required(),
      // Add Razorpay verification fields
     razorpay_order_id: Joi.string().when('payment_method', {
             is: 'razorpay',
             then: Joi.required(),
             otherwise: Joi.forbidden()
           }),
           razorpay_payment_id: Joi.string().when('payment_method', {
             is: 'razorpay',
             then: Joi.required(),
             otherwise: Joi.forbidden()
           }),
           razorpay_signature: Joi.string().when('payment_method', {
             is: 'razorpay',
             then: Joi.required(),
             otherwise: Joi.forbidden()
           }),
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
      addons: bookingData.bo_extra_info?.addons || [],
      coupon: bookingData.bo_coupon_code || "",
    };



    //   // Handle wallet payment separately
    // if (bookingData.bo_payment_gateway === "wallet") {
    //   return res.status(200).json({
    //     status: true,
    //   });
    // }

    // // Verify Razorpay payment
    // if (bookingData.bo_payment_gateway !== "razorpay") {
    //   return res.status(400).json({
    //     status: false,
    //     message: "Invalid payment gateway",
    //   });
    // }


     // Process payment based on method
    let paymentProcessed = false;
    let walletTransaction = null;
    let walletData = null;
    let originalWalletBalance = null;


    if(value.payment_method === "wallet"){
      walletData = await Wallet.findOne({
        where:{
          wa_user_id : req.user.id
        },
         transaction: t,
      })
      if(!walletData){
         await t.rollback();
        return res.status(400).json({
          status: false,
          message: "Wallet not found",
        });
      }

// Store original balance for potential rollback
      originalWalletBalance = parseFloat(walletData.wa_amount_balance);




    }
    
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
    

      // if(bookingData.bo_type === "transfer"){
      //   const emailConfirm = await bookingAgentService.sendBookingConfirmationEmail()  
      // }



      // Now call Leamigo API to create booking
      try {

        // Check booking type and call appropriate endpoint
        if (bookingData.bo_type === "esim") {
          const LEAMIGO_ENDPOINT_ESIM = `https://api.leamigo.com/agent/panel/esim/create-booking`;
          // const LEAMIGO_ENDPOINT_ESIM = `https://staging.leamigo.com/agent/panel/esim/create-booking`;
          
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
          const LEAMIGO_ENDPOINT = `https://api.leamigo.com/agent/panel/booking/create-booking`;
          // const LEAMIGO_ENDPOINT = `https://staging.leamigo.com/agent/panel/booking/create-booking`;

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

    console.log("userid", req.user.id);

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

    

    // Process payment first
    console.log("Processing payment...");
    var paymentResponse = await bookingAgentService.updateBookingPayment(
      value.encodedURL,
      value.paymentMethod,
      req.user.id,
      req.user.currency,
      value.razorpay_order_id,
      value.razorpay_payment_id,
      value.razorpay_signature,
    );

    console.log("Payment processed successfully:", paymentResponse);

    // ✅ REFRESH booking data after payment to get updated bo_fare
    await booking.reload();
    const bookingData = booking.dataValues;

    console.log("Updated booking data after payment:", bookingData);

    // If payment is successful, create Leamigo booking
    if (paymentResponse.status === true) {
      // Prepare booking data based on type
      const [firstName, ...lastNameParts] = bookingData.bo_guest_name.split(' ');
      const lastName = lastNameParts.join(' ') || '';
      const bookingIdParts = bookingData.bo_booking_id;

      const config = {
        headers: {
          "x-api-key": process.env.LEAMIGO_API_KEY,
          "Content-Type": "application/json"
        }
      };

      try {
        // Check booking type and call appropriate endpoint
        if (bookingData.bo_type === "esim") {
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
          // const LEAMIGO_ENDPOINT_ESIM = `https://staging.leamigo.com/agent/panel/esim/create-booking`;
          
          const responseEsim = await axios.post(
            LEAMIGO_ENDPOINT_ESIM,
            bookingDataEsimCreate,
            config
          );

          console.log("eSIM booking created successfully in Leamigo");


          const currentExtraInfo = bookingData.bo_extra_info || {};

          const updatedExtraInfo = {
            ...currentExtraInfo,
            leamigo : {
                 leamigo_booking_id: responseEsim.data?.data?.booking_id,
             leamigo_encoded_url: responseEsim.data?.data?.encodedURL,
            leamigo_intent: responseEsim.data?.data?.intent,
            leamigo_created_at: new Date().toISOString(),
            booking_type: "esim"
            }
         
          }

           booking.bo_extra_info = updatedExtraInfo;
           booking.changed("bo_extra_info", true);
           await booking.save();
           
         

          console.log("AFTER UPDATE:", booking.bo_extra_info);
          console.log("Leamigo booking details saved to database")

          return res.status(200).json({
            status: true,
            message: "Payment confirmed and eSIM booking created successfully in Leamigo",
            booking_type: "esim",
            payment_data: paymentResponse,
            leamigo_data: responseEsim.data
          });

        } else if (bookingData.bo_type === "transfer" || bookingData.bo_type === "rental") {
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


          console.log("t", bookingDataOfTCreateBooking)

          const LEAMIGO_ENDPOINT = `https://api.leamigo.com/agent/panel/booking/create-booking`;
          // const LEAMIGO_ENDPOINT = `https://staging.leamigo.com/agent/panel/booking/create-booking`;

          const response = await axios.post(
            LEAMIGO_ENDPOINT,
            bookingDataOfTCreateBooking,
            config
          );

          console.log("Transfer booking created successfully in Leamigo");


            const currentExtraInfo = bookingData.bo_extra_info || {};

          const updatedExtraInfo = {
            ...currentExtraInfo,
            leamigo:{
            leamigo_booking_id: response.data?.data?.booking_id,
             leamigo_encoded_url: response.data?.data?.encodedURL,
            leamigo_intent: response.data?.data?.intent,
            leamigo_created_at: new Date().toISOString(),
            booking_type: "transfer"
            }
          
          }
          booking.bo_extra_info = updatedExtraInfo;
           booking.changed("bo_extra_info", true);
           await booking.save();

console.log("AFTER UPDATE:", booking.bo_extra_info);
          console.log("Leamigo booking details saved to database")

          return res.status(200).json({
            status: true,
            message: "Payment confirmed and transfer booking created successfully in Leamigo",
            booking_type: bookingData.bo_type,
            payment_data: paymentResponse,
            leamigo_data: response.data
          });

        } else {
          // Unknown booking type - payment was successful but can't create Leamigo booking
          console.warn("Unknown booking type:", bookingData.bo_type);
          return res.status(200).json({
            status: true,
            message: `Payment confirmed but unable to create Leamigo booking for type: ${bookingData.bo_type}`,
            payment_data: paymentResponse,
            warning: "Manual Leamigo booking creation may be required"
          });
        }

      } catch (leamigoError) {
        console.error("Leamigo API error:", leamigoError);
        
        // Payment was successful but Leamigo booking failed
        return res.status(200).json({
          status: true,
          message: "Payment confirmed but booking creation failed in Leamigo. Please contact support.",
          payment_data: paymentResponse,
          leamigo_error: leamigoError.response?.data || leamigoError.message,
          action_required: "Manual Leamigo booking creation needed"
        });
      }
    } else {
      // Payment failed
      return res.status(400).json({
        status: false,
        message: "Payment verification failed. Please try again!",
        payment_data: paymentResponse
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
    confirmPayment,
    bookingDetails,
    applyCoupon,
    bookingList,
    updateBookingPayment,
    voucherDetails
}