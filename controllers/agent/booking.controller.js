const axios = require("axios");
const Joi = require("joi");
const City = require("../../models/city");
const Country = require("../../models/country");
const googleMapsService = require("../../services/googleMaps.service");
const Quote = require("../../models/quote");
const distanceService = require("../../services/distance.service");
const { logToFile } = require("../../helpers/booking.helper");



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
     const LEAMIGO_ENDPOINT = "https://staging.leamigo.com/agent/booking/get-quotes";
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


   
   

    // await Quote.create({
    //   qu_quotation_id: data.quotation_id,
    //   qu_user_id: req.user.id,
    //   qu_request_body: {
    //         ...req.body,
    //         location_type:
    //           origin.type == "airport"
    //             ? "airport"
    //             : destination?.type == "airport"
    //               ? "airport"
    //               : "location",
    //         // city_id: city_id,
    //         // duration: time,
    //         // distance: distance,
    //         pickup_date: pickupDate,
    //         return_date: returnDate ? returnDate : null,
    //       },
    //       qu_booking_type: "transfer",
    //       qu_journey_type: journey_type,
    //       qu_quote_data: [],
    //       qu_status: "0",
    // })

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
    
    const LEAMIGO_ENDPOINT = `https://staging.leamigo.com/agent/booking/get-quote/${quote_id}/${child_id}`;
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
    
    const data =  response.data.data

    

    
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

    // Call Leamigo API (POST with body, not GET with param)
    const LEAMIGO_ENDPOINT = `https://staging.leamigo.com/agent/booking/get-quotes/${quote_id}`;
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


    const data = response.data.data

    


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

const LEAMIGO_ENDPOINT = `https://staging.leamigo.com/agent/booking/create-booking`;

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

module.exports = {
  locationSearchGoogle,
  locationCoordinatesGoogle,
  getQuotes,
  getQuotesById,
  getQuote,
  createBooking

}


