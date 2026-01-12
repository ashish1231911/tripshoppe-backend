const axios = require("axios");
const Joi = require("joi");
const City = require("../../models/city");
const Country = require("../../models/country");
const googleMapsService = require("../../services/googleMaps.service");
const Quote = require("../../models/quote");
const distanceService = require("../../services/distance.service");
const { logToFile, HoursBeforeBooking } = require("../../helpers/booking.helper");
const Vehicle = require("../../models/vehicle");
const Booking = require("../../models/booking");
const bookingAgentService = require("../../services/booking/bookingAgent.service");
const commissionService = require("../../services/agentCommission/commission.service");
const User = require("../../models/users");
const { convertCurrency, getCurrencySymbol } = require("../../helpers/currency.helper");



const locationSearchGoogle = async (req, res, next) =>{
  try {
    const {searchText, country} = req.query;

    if(!searchText){
      return res.status(422).json({
        status:false,
        message:"Search text required",
      });
    }

    const options = {
      language:'en',
      region:country || 'us'
    }

    const locations = await googleMapsService.searchLocations(searchText, options);

    return res.status(200).json({
      status:true,
      message:"locations fetched",
      data:locations
    })
    
  } catch (error) {
     console.error('Error in locationSearchGoogle:', error);
    next(error);
  }
}

const locationCoordinatesGoogle = async (req, res, next) =>{
  try {
    const {placeId}  = req.query;
    if(!placeId){
      return res.status(422).json({
        status:false,
         message: "Place ID is required",
      })
    }

    const coordinates = await googleMapsService.getCoordinates(placeId);

    return res.status(200).json({
      status:true,
      message: "Coordinates fetched successfully",
      data: coordinates
    });

    
  } catch (error) {
    console.error('Error in locationCoordinatesGoogle:', error);
    next(error);
  }
}


/**
 * Find the nearest airport within specified radius of a given latitude and longitude.
 *
 * @param {number} pickupLat - Latitude of the pickup location
 * @param {number} pickupLng - Longitude of the pickup location
 * @param {number} radiusKm - Search radius in kilometers (default: 0.5)
 * @returns {Promise<Object|null>} - Returns nearest airport object or null if not found
 */

async function findNearestAirport(pickupLat, pickupLng, radiusKm =2.0){
   try {
    const [results] = await sequelize.query(
      `
      SELECT
        id,
        name,
        lat,
        lng,
        city_id,
        (
          6371 * acos(
            LEAST(1.0, 
              cos(radians(:pickupLat)) *
              cos(radians(lat)) *
              cos(radians(lng) - radians(:pickupLng)) +
              sin(radians(:pickupLat)) *
              sin(radians(lat))
            )
          )
        ) AS distance_km
      FROM airport
      HAVING distance_km <= :radiusKm
      ORDER BY distance_km ASC
      LIMIT 1;
      `,
      {
        replacements: {
          pickupLat,
          pickupLng,
          radiusKm
        },
        type: sequelize.QueryTypes.SELECT
      }
    );

    console.log("results", results);

    return results ? results : null;
  } catch (error) {
    console.error('Error finding nearest airport:', error);
    throw error;
  }
}

const findCityByCoordinates = async (lat, long, includeStatus = true) => {
  const statusFilter = includeStatus ? " and ci_status=1" : "";
  return await City.findOne({
    where: literal(
      `ST_Contains(ci_polygon, ST_GeomFromText('POINT(${lat} ${long})'))${statusFilter}`,
    ),
  });
};


const getQuotes = async (req, res, next) => {
  try {
     const {  destination, origin, journey_type,  pickupDate,returnDate, fetch_quotes, passengers } = req.body;
     const LEAMIGO_ENDPOINT = "https://api.leamigo.com/agent/booking/get-quotes";
    //  const LEAMIGO_ENDPOINT = "https://staging.leamigo.com/agent/booking/get-quotes";
    const response = await axios.post(
      LEAMIGO_ENDPOINT,
      { destination, origin, journey_type,  pickupDate, returnDate , fetch_quotes, passengers},
      {
        headers: {
          "x-api-key":process.env.LEAMIGO_API_KEY,  
          "Content-Type": "application/json"
          
        },
      }
    );


    const data = response.data.data
  //  if(data.quotes.length> 0 && data.quotes[0].currency !== req.user.currency){
  //   // convert all quotes to user currency
  //   for(let i=0; i< data.quotes.length; i++){
  //     let orignalFare = data.quotes[i].fare;
  //     let convertedFare= await convertCurrency(
  //       data.quotes[i].currency,
  //       req.user.currency,
  //       orignalFare
  //     );

  //     data.quotes[i].fare = convertedFare;
  //     data.quotes[i].currency = req.user.currency;
  //     data.quotes[i].currency_symbol = getCurrencySymbol(req.user.currency);
  //   }
  //  }
   


    return res.status(200).json({
      status: true,
      message: "Quote fetched successfully",
      data: data,
    });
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
};


const getQuote = async (req, res, next) => {
  try {
    const { quote_id, child_id } = req.params;
    console.log(`Fetching quote: ${quote_id}, child: ${child_id}`);
    
    const LEAMIGO_ENDPOINT = `https://api.leamigo.com/agent/booking/get-quote/${quote_id}/${child_id}`;
     // const LEAMIGO_ENDPOINT = `https://staging.leamigo.com/agent/booking/get-quote/${quote_id}/${child_id}`;
    console.log("Endpoint:", LEAMIGO_ENDPOINT);
    console.log("API Key:", process.env.LEAMIGO_API_KEY ? "Present" : "Missing");
    
    const config = {
      headers: {
        "x-api-key": process.env.LEAMIGO_API_KEY,
        "Content-Type": "application/json"
      },
    };
    
    console.log("Request config:", config);
    
    const response = await axios.get(LEAMIGO_ENDPOINT, config);
    
    console.log("Response status:", response.status);
    console.log("Response data:", JSON.stringify(response.data, null, 2));
    
    const data = response.data.data;
    
    // Get agent data once
    const agent_data = await User.findOne({
      where: {
        user_id: req.user.id
      }
    });
    
    if (!agent_data) {
      return res.status(200).json({
        status: false,
        message: "Unable to fetch route",
      });
    }

    const journeyType = data.routeDetails?.journey_type === "rental" ? "rental" : "transfer";
    
    // Check if data.quote is an array or single object
    const quotes = Array.isArray(data.quote) ? data.quote : [data.quote];
    
    // Apply commission to all quotes
    for (let i = 0; i < quotes.length; i++) {
      const fare = quotes[i].fare;
      const response_data = await commissionService.calculateCommission(
        agent_data.user_id, 
        journeyType, 
        fare
      );
      
      quotes[i].fare = response_data.finalAmount;
      quotes[i].commissions = response_data.breakdown;
      quotes[i].total_commissions = response_data.totalCommission;
      quotes[i].fare_without_commission = response_data.baseAmount;
    }
    
    // Assign back to data (restore original structure)
    data.quote = Array.isArray(data.quote) ? quotes : quotes[0];


    
    
    return res.status(200).json({
      status: true,
      message: "Quote fetched successfully",
      data: data,
    });
   
  } catch (error) {
    console.error("Error details:");
    console.error("Status:", error.response?.status);
    console.error("Headers:", error.response?.headers);
    console.error("Data:", error.response?.data);
    console.error("Message:", error.message);
    
    return res.status(500).json({
      status: false,
      message: "Failed to fetch quote from Leamigo",
      error: {
        status: error.response?.status,
        data: error.response?.data,
        message: error.message
      },
    });
  }
}


const getQuotesById = async (req, res, next) => {
  try {
    const { quote_id } = req.params;
    
    // Validate quote_id
    const schema = Joi.object({
      quotation_id: Joi.string().required(),
    });
    const { error } = schema.validate({ quotation_id: quote_id });
    if (error) {
      return res.status(422).json({
        status: false,
        message: "validation error",
        data: error.details.map((el) => el.message),
      });
    }
    
    // Call Leamigo API
    const LEAMIGO_ENDPOINT = `https://api.leamigo.com/agent/booking/get-quotes/${quote_id}`;
     // const LEAMIGO_ENDPOINT = `https://staging.leamigo.com/agent/booking/get-quotes/${quote_id}`;
    const response = await axios.get(
      LEAMIGO_ENDPOINT,
      {
        headers: {
          "x-api-key": process.env.LEAMIGO_API_KEY,
          "Content-Type": "application/json"
        },
      }
    );
    
    if (!response.data || response.data.status === false) {
      return res.status(200).json({
        status: false,
        message: response.data?.message || "Unable to fetch route",
      });
    }
    
    const data = response.data.data;
    console.log("data", data);
    
    // Get agent data once
    const agent_data = await User.findOne({
      where: {
        user_id: req.user.id
      }
    });
    
    if (!agent_data) {
      return res.status(200).json({
        status: false,
        message: "Unable to fetch route",
      });
    }

        // Get journey type from selectedRoute
    const journeyType = data.selectedRoute?.journey_type === "rental" ? "rental" : "transfer";
    
    // Apply commission to all quotes
    for (let i = 0; i < data.quotes.length; i++) {
      const fare = data.quotes[i].fare;
    
      
      const response_data = await commissionService.calculateCommission(
        agent_data.user_id, 
        journeyType, 
        fare
      );
      
      data.quotes[i].fare = response_data.finalAmount;
      data.quotes[i].commissions = response_data.breakdown;
      data.quotes[i].total_commissions = response_data.totalCommission;
      data.quotes[i].fare_without_commission = response_data.baseAmount;
    }
    
    return res.status(200).json({
      status: true,
      message: "Quote fetched successfully",
      data: data,
    });
    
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
};


const createBooking = async (req, res, next) => {
  try {
   const {
  booking_date,
  booking_time,
  return_date,
  return_time,
  guest_details,
  quotation_id,
  quotation_child_id,
  comments,
  total_passenger,
  flight_number
} = req.body;

const LEAMIGO_ENDPOINT = `https://api.leamigo.com/agent/booking/create-booking`;
// const LEAMIGO_ENDPOINT = `https://staging.leamigo.com/agent/booking/create-booking`;

const config = {
  headers:{
     "x-api-key": process.env.LEAMIGO_API_KEY,
        "Content-Type": "application/json"
  }
}

 const response = await axios.post(
  LEAMIGO_ENDPOINT,
  { booking_date,
  booking_time,
  return_date,
  return_time,
  guest_details,
  quotation_id,
  quotation_child_id,
  comments,
  total_passenger,
  flight_number},
  config
 )


 const data = response.data.data

  
 return res.status(201).json({
  status:true,
  message:"Booking created ",
  data: data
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

const getBookingDetails = async (req, res,next) => {
  try {
    
    const schema = Joi.object({
          booking_id: Joi.string().required(),

    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });
    if (error) {
      var errors = [];
      errors = error.details.map((el) => el.message);
      console.log(errors);
      return res.status(422).json({
        status: false,
        message: "validation error",
        data: errors,
      });
    }

    console.log("booking_id", value.booking_id);

      var booking = await Booking.findOne({
      where: {
        [Op.or] : {
          bo_booking_id: value.booking_id,
          bo_partner_ref_id : value.booking_id
        },
        bo_user_id: req.user.user_id,
      },
    });

      if (!booking) {
      return res.status(400).json({
        status: false,
        message: "Booking Not Found!",
      });
    }

    var type = booking.bo_type;
    var resObj = {
      booking_id: booking.bo_booking_id,
      guest_name:booking.bo_guest_name,
       guest_email: booking.bo_guest_email,
      guest_phone: booking.bo_guest_phone,
      notes: booking.bo_comment,
      total: booking.bo_fare,
      currency: booking.bo_currency,
      payment_method: booking.bo_payment_type,
      payment_status: booking.bo_payment_status,
      booking_status: booking.booking_status_text,
      booking_date: booking.bo_booking_date,
      booking_time: booking.bo_booking_time,
      currency_fare: booking.currencyFare,
      passengers: booking.bo_passenger_count,
      luggage: booking.bo_luggage,
      is_amend_allow: booking.bo_amend_allow,
       is_cancel_allow: false,
      type: booking.bo_type,
      from: booking.bo_from,
      to: booking.bo_destination,
      created_date: booking.createdAt,
      journey_type: booking.bo_journey_type,
    }

    if(type == "transfer" || type == "rental"){
      if(booking.bo_vehicle_id){
        var vehicle = await Vehicle.findOne({
          where:{
            ve_id:booking.bo_vehicle_id
          }
        });

        if(vehicle) {
          resObj.vehicle = {
            id: vehicle.ve_id,
            class:vehicle.ve_class,
            capacity:vehicle.ve_max_capacity,
          }
        }
      }
    }

    if(booking.bo_payment_status != 1){
      resObj.is_amend_allow = false;
      resObj.is_cancel_allow = false;
    }else{
       //
      var hoursLeft = HoursBeforeBooking(
        booking.bo_booking_date,
        booking.bo_booking_time,
      );
      console.log(hoursLeft, hoursLeft < 24);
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

     return res.status(200).json({
      status: true,
      message:"Detail found",
      data: resObj
     })


  } catch (error) {
    next(error)
  }
}


const cancelBooking = async (req, res, next) => {
  try {
    const schema = Joi.object({
      booking_id:Joi.required()
    })

    const {error, value} = schema.validate(req.body, {abortEarly:false});

      if (error) {
      var errors = [];
      errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "validation error",
        data: errors,
      });
    }

     let whereClause = {
      bo_user_id: req.user.id
    }

    if (value.booking_id.includes("OPE")) {
      whereClause.bo_booking_id = value.booking_id;
    } else {
      whereClause.bo_id = value.booking_id
    }

     //get proper booking id from OPE booking id
    let booking = await Booking.findOne({
      where: whereClause
    })

    if (!booking) {
      return res.status(404).json({
        status: false,
        message: "Booking not found!"
      })
    }


    const response = await bookingAgentService.cancelBooking(
      booking.bo_booking_id,
      req.user.user_id,
      req.user.name
    )


    const config = {
      headers: {
        "x-api-key": process.env.LEAMIGO_API_KEY,
        "Content-Type": "application/json"
      }
    }
const leamigoBookingId = booking.bo_extra_info?.leamigo?.leamigo_booking_id;

     console.log("Leamigo Booking ID:", leamigoBookingId);

     let leamigoResponse = null;
     let leamigoCancelled = false;

     if(leamigoBookingId){
       try {
         
         console.log("Cancelling Leamigo booking:", leamigoBookingId);
         console.log("Leamigo data:", booking.bo_extra_info?.leamigo);
         const LEAMIGO_ENDPOINT = `https://api.leamigo.com/agent/booking/cancel-booking`;
        //  const LEAMIGO_ENDPOINT = `https://staging.leamigo.com/agent/booking/cancel-booking`;

         const responsel = await axios.post(
          LEAMIGO_ENDPOINT,
          {
            booking_id: leamigoBookingId
          },
          config
         );

          console.log("Leamigo cancellation response:", responsel.data);
          leamigoResponse = responsel.data;
        leamigoCancelled = true;


         const updatedExtraInfo = {
          ...booking.bo_extra_info,
          leamigo: {
            ...booking.bo_extra_info.leamigo,
            cancelled_at: new Date().toISOString(),
            cancellation_response: responsel.data
          }
        };

         await booking.update({ bo_extra_info: updatedExtraInfo });


        
      } catch (leamigoError) {
      console.error("Leamigo cancellation error:", leamigoError.response?.data || leamigoError.message);

       leamigoResponse = {
        error: true,
         message: leamigoError.response?.data?.message || "Failed to cancel in Leamigo"
       }
      }
     }else{
       console.warn("No Leamigo booking ID found - skipping Leamigo cancellation");
     }


    

    //  console.log("response",responsel)

   return res.status(200).json({
      status: true,
      message: response.message,
      leamigo_cancelled: leamigoCancelled,
      leamigo_response: leamigoResponse
    });

    


  } catch (error) {
    next(error)
  }
}


const amendmentRequest = async (req, res, next) => {
  try {
    const schema = Joi.object({
      booking_id: Joi.required(),
      guest_name: Joi.string().optional(),
      booking_date: Joi.date().greater(Date.now()).optional(),
      booking_time: Joi.string().optional(),
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });
    if (error) {
      const errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "validation error",
        data: errors,
      });
    }

    let booking = await Booking.findOne({
      where: {
        bo_booking_id: value.booking_id,
        bo_user_id: req.user.user_id
      }
    });

    if (!booking) {
      return res.status(404).json({
        status: false,
        message: "Booking not found"
      });
    }

    // Time left before booking 
    let hours_left = await HoursBeforeBooking(booking.bo_booking_date, booking.bo_booking_time);
    if (hours_left <= 1) {
      return res.status(400).json({
        status: false,
        message: "Cannot Request Amendment - Less than 1 hour before booking"
      });
    }

    const allowedStatuses = [0, 8];
    if (!allowedStatuses.includes(booking.bo_status)) {
      return res.status(400).json({
        status: false,
        message: "Booking status does not allow amendments"
      });
    }

    const updateData = {};

    if (value.booking_date) {
      updateData.bo_booking_date = value.booking_date;
    }

    if (value.booking_time) {
      updateData.bo_booking_time = value.booking_time;
    }

    // Update our booking
    await booking.update(updateData);
    await booking.save();

    // Get Leamigo booking ID
   const leamigoBookingId = booking.bo_extra_info?.leamigo?.leamigo_booking_id;

    let leamigoResponse = null;
    let leamigoAmended = false;

    if (leamigoBookingId) {
      try {
        console.log("Amending Leamigo booking:", leamigoBookingId);

        const LEAMIGO_ENDPOINT = `https://api.leamigo.com/agent/booking/amendment-booking`;
        // const LEAMIGO_ENDPOINT = `https://staging.leamigo.com/agent/booking/amendment-booking`;
        const config = {
          headers: {
            "x-api-key": process.env.LEAMIGO_API_KEY,
            "Content-Type": "application/json"
          }
        };

        // Prepare amendment data for Leamigo
        const leamigoAmendmentData = {
          booking_id: leamigoBookingId,  // Use Leamigo booking ID
          booking_date: value.booking_date || booking.bo_booking_date,
          booking_time: value.booking_time || booking.bo_booking_time,
          guest_name: value.guest_name || booking.bo_guest_name,
        };

        const response = await axios.put(LEAMIGO_ENDPOINT, leamigoAmendmentData, config);

        console.log("Leamigo amendment response:", response.data);
        leamigoResponse = response.data;
        leamigoAmended = true;

      } catch (leamigoError) {
        console.error("Leamigo amendment error:", leamigoError.response?.data || leamigoError.message);
        
        // Don't fail the whole operation if Leamigo amendment fails
        leamigoResponse = {
          error: true,
          message: leamigoError.response?.data?.message || "Failed to amend in Leamigo"
        };
      }
    } else {
      console.warn("No Leamigo booking ID found - skipping Leamigo amendment");
    }

    return res.status(201).json({
      status: true,
      message: "Amendment request created successfully",
      data: {
        booking_id: booking.bo_booking_id,
        leamigo_amended: leamigoAmended,
        leamigo_response: leamigoResponse,
      }
    });

  } catch (error) {
    next(error);
  }
};

const updateBooking = async (req, res, next) => {
  try {
    const schema = Joi.object({
      booking_id: Joi.required(),
      guest_name: Joi.string(),
      guest_email: Joi.string(),
      guest_phone: Joi.string(),
      booking_date: Joi.date().required().greater(Date.now()),
      booking_time: Joi.string(),
      origin: Joi.object().keys({
        type: Joi.string().optional().allow("airport", "location"),
        display_address: Joi.string().required(),
        lat: Joi.string().required(),
        long: Joi.string().required(),
      }),
      destination: Joi.object().keys({
        type: Joi.string().optional().allow("airport", "location"),
        display_address: Joi.string().required(),
        lat: Joi.string().required(),
        long: Joi.string().required(),
      }),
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

    let booking = await Booking.findOne({
      where: {
        bo_booking_id: value.booking_id
      }
    })

    if (!booking) {
      return res.status(200).json({
        status: false,
        message: "Invalid Booking id"
      })
    }

    //time left before booking 
    let hours_left = await HoursBeforeBooking(booking.bo_booking_date, booking.bo_booking_time);

    if (hours_left <= 24) {

    } else {
      //find data which updated
    }

    const response = await bookingAgentService.updateBooking(
      req.user.id,
      value.booking_id,
      value,
      req.user.name,
    );

    return res.status(200).json({
      status: true,
      message: response.message,
    });
  } catch (e) {
    next(e);
  }
};




module.exports = {
  locationSearchGoogle,
  locationCoordinatesGoogle,
  getQuotes,
  getQuotesById,
  getQuote,
  createBooking, 

  updateBooking,

  amendmentRequest,
  cancelBooking

}


