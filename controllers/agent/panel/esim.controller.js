const axios = require("axios");
const Booking = require("../../../models/booking");
const EsimBooking = require("../../../models/EsimBooking");
const { encryptString } = require("../../../helpers/encoder.helper");
const Joi = require("joi");
const moment = require("moment");
const { generateSessionKey, saveBookingSession } = require("../../../helpers/redis.helper");
const User = require("../../../models/users");
const commissionService = require("../../../services/agentCommission/commission.service");
const { getCountryCode } = require("../../../helpers/country.helper");


const getPopularDestinations = async (req, res, next) => {
  try {
    const { limit } = req.query;
    const LEAMIGO_ENDPOINT = `https://api.leamigo.com/agent/panel/esim/popular-destinations?limit=${limit || 5}`;
    // const LEAMIGO_ENDPOINT = `https://staging.leamigo.com/agent/panel/esim/popular-destinations?limit=${limit || 5}`;

    console.log("Using API Key:", process.env.LEAMIGO_API_KEY);

     const config = {
    headers:{
     "x-api-key": process.env.LEAMIGO_API_KEY,
        "Content-Type": "application/json"
  }
}

    const response = await axios.get(LEAMIGO_ENDPOINT, config);

     const destinations = response.data?.data || [];

     const agent = await User.findOne({
      where:{user_id:req.user.id}
     });

     if(!agent){
        return res.status(400).json({
        status: false,
        message: "Unable to fetch agent",
      });
     }

     for(let dest of destinations){
      let fare = Number(dest.starting_price);

      
      if (isNaN(fare)) {
        console.error("Invalid starting_price:", dest.starting_price);
        continue;
      }

      const commissionResult = await commissionService.calculateCommission(
        agent.user_id,
        "esim",
        fare
      );

        dest.starting_price = commissionResult.finalAmount;

     }



    return res.status(200).json({
      status: true,
      message: "Popular destinations fetched successfully",
      data: destinations,

     
    });
  } catch (error) {
    console.error("Error fetching popular destinations:", error.response?.data || error.message);
    return res.status(500).json({
      status: false,
      message: "Failed to fetch popular destinations",
      error: error.response?.data || error.message,
    });
  }
};

const getRegionsWithStartingPrice = async(req, res, next) => {
    try {

        const LEAMIGO_ENDPOINT = `https://api.leamigo.com/agent/panel/esim/regions`;
        // const LEAMIGO_ENDPOINT = `https://staging.leamigo.com/agent/panel/esim/regions`;

          const config = {
    headers:{
     "x-api-key": process.env.LEAMIGO_API_KEY,
        "Content-Type": "application/json"
  }
}

       const response = await axios.get(LEAMIGO_ENDPOINT, config);

       const  data = response.data.data

      

         const agent = await User.findOne({
      where:{user_id:req.user.id}
     });

     if(!agent){
        return res.status(400).json({
        status: false,
        message: "Unable to fetch agent",
      });
     }

     for(let reg of data){
      let fare = Number(reg.starting_price);
       console.log("fare", fare)
      
      if (isNaN(fare)) {
        console.error("Invalid starting_price:", dest.starting_price);
        continue;
      }

      const commissionResult = await commissionService.calculateCommission(
        agent.user_id,
        "esim",
        fare
      );

        reg.starting_price = commissionResult.finalAmount;
       
        console.log("fareupadte", fare)
     }


     



        return res.status(200).json({
      status: true,
      message: "Popular destinations fetched successfully",
      data: data,
    });



        
    } catch (error) {

        console.error("Error fetching popular destinations:", error.response?.data || error.message);
    return res.status(500).json({
      status: false,
      message: "Failed to fetch popular destinations",
      error: error.response?.data || error.message,
    });
        
    }
}



const getPlansforCountry = async (req, res, next) => {
  try {
    const { type, code } = req.params;

    const LEAMIGO_ENDPOINT = `https://api.leamigo.com/agent/panel/esim/plans/${type}/${code}`;



    const config = {
      headers: {
        "x-api-key": process.env.LEAMIGO_API_KEY,
        "Content-Type": "application/json",
      },
    };

    const response = await axios.get(LEAMIGO_ENDPOINT, config);
    const data = response.data.data;



    // Fetch agent details
    const agent = await User.findOne({
      where: { user_id: req.user.id },
    });

    if (!agent) {
      return res.status(400).json({
        status: false,
        message: "Unable to fetch agent",
      });
    }

    // ------------------------------
    // APPLY COMMISSION TO EACH PLAN
    // ------------------------------
    if (Array.isArray(data.plans)) {
      for (let plan of data.plans) {
        let fare = Number(plan.plan_price);

        if (isNaN(fare)) {
          console.error("Invalid plan_price:", plan.plan_price);
          continue; // skip invalid plans safely
        }

        // Calculate commission
        const commissionResult = await commissionService.calculateCommission(
          agent.user_id,
          "esim",
          fare
        );

        // Replace plan price with commission-applied price
        plan.plan_price = commissionResult.finalAmount;
      }
    }

    return res.status(200).json({
      status: true,
      message: "esim data",
      data: data,
    });
  } catch (error) {
    next(error);
  }
};


const searchEsim = async (req,res, next) => {

    try {

        const {query } = req.query;

        const LEAMIGO_ENDPOINT =`https://api.leamigo.com/agent/panel/esim/search?query=${query}`
        // const LEAMIGO_ENDPOINT =`https://staging.leamigo.com/agent/panel/esim/search?query=${query}`


        const config = {
    headers:{
     "x-api-key": process.env.LEAMIGO_API_KEY,
        "Content-Type": "application/json"
  }
}
        const response = await axios.get(
    LEAMIGO_ENDPOINT,
    config
)
let data = response.data.data;

// Fetch agent details
    const agent = await User.findOne({
      where: { user_id: req.user.id },
    });

    if (!agent) {
      return res.status(400).json({
        status: false,
        message: "Unable to fetch agent",
      });
    }

    // ------------------------------
    // APPLY COMMISSION TO EACH PLAN
    // ------------------------------
    for(let reg of data){
      let fare = Number(reg.starting_price);
       console.log("fare", fare)
      
      if (isNaN(fare)) {
        console.error("Invalid starting_price:", dest.starting_price);
        continue;
      }

      const commissionResult = await commissionService.calculateCommission(
        agent.user_id,
        "esim",
        fare
      );

        reg.starting_price = commissionResult.finalAmount;
       
        console.log("fareupadte", fare)
     }




  return res.status(200).json({
    status:true,
    message:"esim searched sucessfully",
    data: data
  })



        
    } catch (error) {
        console.error("searchEsim error:", error.response?.data || error.message);
    return res.status(error.response?.status || 500).json({
      status: false,
      message: error.response?.data?.message || "Failed to search eSIM",
    });
    }

}


const bookingCheckout = async (req, res, next) => {
    try {

        const {planId} = req.query;

        const LEAMIGO_ENDPOINT =`https://api.leamigo.com/agent/panel/esim/booking-checkout?planId=${planId}`
        // const LEAMIGO_ENDPOINT =`https://staging.leamigo.com/agent/panel/esim/booking-checkout?planId=${planId}`
        const config = {
    headers:{
     "x-api-key": process.env.LEAMIGO_API_KEY,
        "Content-Type": "application/json"
  }
}

        const response = await axios.get(LEAMIGO_ENDPOINT,config )

        const data = response.data.data

        // Fetch agent details
    const agent = await User.findOne({
      where: { user_id: req.user.id },
    });

    if (!agent) {
      return res.status(400).json({
        status: false,
        message: "Unable to fetch agent",
      });
    }

    let fare = data.plan_price

    const response_data = await commissionService.calculateCommission(
       agent.user_id,
        "esim",
        fare
    )

    let finalFare = response_data.finalAmount;

    data.plan_price = finalFare;



        return res.status(200).json({
            status:true,
            message:"bookingCheckout sucessfully",
            data: data
        })


        
    } catch (error) {

         console.error("bookingCheckout error:", error.response?.data || error.message);
    return res.status(error.response?.status || 500).json({
      status: false,
      message: error.response?.data?.message || "Failed to checkout booking",
    });
        
    }
}


const createBooking = async (req, res,next) => {
    try {

      const schema = Joi.object({
         guest_name: Joi.string().required(),
            email: Joi.string().required(),
            phone: Joi.string().required(),
            plan_id: Joi.string().required(),
            agent_reference_id: Joi.string().allow("", null),
            coupon: Joi.string().allow("", null),
      })
        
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

    const {guest_name, email, phone, plan_id , agent_reference_id, coupon} = value


        


//         const {guest_name, email, phone, plan_id,agent_reference_id, coupon} = req.body;

//         const LEAMIGO_ENDPOINT =`https://staging.leamigo.com/agent/panel/esim/create-booking`;
        const config = {
       headers:{
     "x-api-key": process.env.LEAMIGO_API_KEY,
        "Content-Type": "application/json"
  }
}
//  const response = await axios.post(LEAMIGO_ENDPOINT,
//     {guest_name, email, phone, plan_id,agent_reference_id, coupon},
//     config
//   )

//   const encodedUrl = response.data.data.encodedURL;
//   const bookingids = response.data.data.bookingId;
//   console.log(encodedUrl)

  const LEAMIGO_ENDPOINT1 =`https://api.leamigo.com/agent/panel/esim/booking-checkout?planId=${plan_id}`
  // const LEAMIGO_ENDPOINT1 =`https://staging.leamigo.com/agent/panel/esim/booking-checkout?planId=${plan_id}`
       

        const response1 = await axios.get(LEAMIGO_ENDPOINT1,config )

        const data = response1.data.data

        let fare = data.plan_price;


        var agent_data = await User.findOne({
        where:{
          user_id:req.user.id
        }
       })


       if(!agent_data) {
       return res.status(200).json({
            status: false,
            message: "Unable to fetch route",
          });
    }

    let response_data = await commissionService.calculateCommission(agent_data.user_id, "esim",fare)
    
           
           let finalFare  = response_data.finalAmount



        console.log("data",data)

      const code = getCountryCode(data.flag_region || data.location_name) || '';
        console.log("code", code)
        const type =data.type
        


       const LEAMIGO_ENDPOINT2 = `https://api.leamigo.com/agent/panel/esim/plans/${type}/${code}`;     
  // const LEAMIGO_ENDPOINT2 = `https://staging.leamigo.com/agent/panel/esim/plans/${type}/${code}`;     
   

  console.log("URL CALLING",LEAMIGO_ENDPOINT2)
      const response2 = await axios.get(LEAMIGO_ENDPOINT2, config);

       const conData = response2.data.data; 


  


  console.log(conData, "condata")




  const matchingPlan = conData.plans.find(plan => plan.plan_product_id === plan_id)


  console.log("matching plan", matchingPlan)

    if (!matchingPlan) {
            return res.status(400).json({
                status: false,
                message: `Plan with product_id ${targetProductId} not found`,
            });
        }
  

              // Generate booking ID
            const lastBooking = await Booking.findOne({
              attributes: ["bo_id"],
              order: [["bo_id", "DESC"]],
            });
        
             const nextBookingId = lastBooking ? lastBooking.bo_id + 1 : 1;
             const baseBookingId = `OPE-${req.user.id}-${nextBookingId}`;
        
 // ✅ Prepare booking data for Redis session

 const bookingSessionData = {
     bo_user_id: req.user.id,
            bo_booking_id: baseBookingId,
            bo_quotation_id: matchingPlan.plan_id,
            bo_child_id: 0,
            bo_vehicle_id: 0,
            bo_type: "esim",
            bo_journey_type: "esim",
            bo_city: "",
            bo_duration: 0,
            bo_location_type: "",
            bo_booked_by: "agent",
            cancellation_policy_id: 0,
            bo_currency: req.user.currency,
            bo_passenger_count: 1,
            bo_adults: 1,
            bo_child: 0,
            bo_booking_date: moment.utc(new Date()).format("YYYY-MM-DD"),
            bo_booking_time: moment.utc(new Date()).format("HH:mm:ss"),
            bo_from: data.plan_name,
            bo_destination: "",
            bo_fare: finalFare,
            bo_coupon_code: coupon,
            bo_guest_name: guest_name,
            bo_guest_email: email,
            bo_guest_phone: phone,
            bo_partner_ref_id: agent_reference_id,
            bo_extra_info: {
                plan_id: matchingPlan.plan_id,
                plan_product_id: matchingPlan.plan_product_id,
                plan_name: matchingPlan.plan_name,
                plan_currency: matchingPlan.plan_currency,
                plan_price: matchingPlan.plan_price,
                plan_currency_symbol: matchingPlan.plan_currency_symbol,
                plan_currency_code: matchingPlan.plan_currency_code,
                plan_data_allowed: matchingPlan.plan_data_allowed,
                plan_duration: matchingPlan.plan_duration,
                product_name: data.plan_name,
                data_allowed: matchingPlan.plan_data_allowed,
                supported_sim_type: "all"
            },
            session_created_at: new Date().toISOString()
 }

 const userId = req.user?.id

// ✅ Generate session key
        const sessionKey = generateSessionKey(userId);

        // ✅ Store in Redis with 1 hour expiry
        await saveBookingSession(sessionKey, bookingSessionData, 3600);

             console.log(`✅ eSIM Booking session saved to Redis: ${sessionKey}`);


                  // ✅ Encrypt session key for frontend
        const encodedURL = encryptString(sessionKey);

  // let booking = await Booking.create({
  //   bo_user_id: req.user.id,
  //   bo_booking_id:baseBookingId,
  //   bo_quotation_id: matchingPlan.plan_id,
  //   bo_child_id: 0,
  //   bo_vehicle_id: 0,
  //   bo_type: "esim",
  //   bo_journey_type: "esim",
  //   bo_city: "",
  //   bo_duration: 0,
  //   bo_location_type: "",
  //   bo_booked_by: "agent",
  //    bo_guest_name: guest_name,
  //   bo_guest_email: email,
  //   bo_guest_phone: phone,
  //     bo_passenger_count: 1,
  //     bo_adults: 1,
  //     bo_child: 0,
  //     cancellation_policy_id: 0,
  //           bo_currency: req.user.currency,
  //            bo_booking_date:moment.utc(new Date()).format("YYYY-MM-DD"),  // Date as string
  //           bo_booking_time: moment.utc(new Date()).format("HH:mm:ss"),  // Time as string
  //           bo_coupon_code: coupon,
  //           bo_commission_amt: 0,
  //           bo_parent_agent_commission_amt: 0,
  //           bo_payment_status: 0,
  //           bo_from:data.plan_name,
  //           bo_fare:data.plan_price,
  //           bo_destination:   "",
  //           bo_partner_ref_id: agent_reference_id || null,
  //           bo_extra_info: {
  //             plan_id:matchingPlan.plan_id,
  //             plan_product_id:matchingPlan.plan_product_id,
  //             plan_name:matchingPlan.plan_name,
  //             plan_currency: matchingPlan.plan_currency,
  //     plan_price: matchingPlan.plan_price,
  //     plan_currency_symbol: matchingPlan.plan_currency_symbol,
  //     plan_currency_code: matchingPlan.plan_currency_code,
  //     plan_data_allowed: matchingPlan.plan_data_allowed,
  //     plan_duration: matchingPlan.plan_duration,
  //           }         

  // })

  //  await booking.save();


   
  //  const encodedURL = encryptString(JSON.stringify([booking.bo_id]))


  

  




  return res.status(200).json({
    status:true,
    message:"Booking created sucessfully",
    data: {
      encodedURL:encodedURL,
      bookingId:baseBookingId,
       session_expires_in: 3600 
    }
  })

       

    } catch (error) {

        console.error("createBooking error:", error.response?.data || error.message);
    return res.status(error.response?.status || 500).json({
      status: false,
      message: error.response?.data?.message || "Failed to create booking",
    });
        
    }
}




module.exports = {
    getPopularDestinations,
    getRegionsWithStartingPrice,
    getPlansforCountry, 
    bookingCheckout,
    searchEsim,
    createBooking,

}