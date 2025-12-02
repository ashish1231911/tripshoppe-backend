const Joi = require("joi");
const {Op, Sequelize} = require("sequelize");
const Hotel =  require("../../models/hotel");
const HotelCities = require("../../models/hotelCities");
const Booking = require("../../models/booking");
const HotelBooking = require("../../models/hotelBooking");
const Users = require("../../models/users");
const HotelCity  = require("../../models/hotelCities");
const {sequelize} = require("../../models/index")

const hotelNotificationService = require("../../services/hotel/hotel.notification.service");
const User = require("../../models/users");
const hotelService = require("../../services/hotel/hotel.service");


const getHotelBookingList = async (req, res, next) => {
    try {
        const schema = Joi.object({
            page:Joi.number().required(),
            limit: Joi.number().required(),
            search: Joi.string().allow("", null),
        })

         const { error, value } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: error.details.map((el) => el.message),
      });
    }

      const offset = value.limit * (value.page - 1);

      const whereClause = {
        bo_type: "hotel"
      }


      if(value.search) {
          whereClause[Op.or] = [{ bo_id: { [Op.like]: `%${value.search}%` } }];
      }

      const bookings =  await Booking.findAll({
        where: whereClause,
        include:[
            {
                model:HotelBooking,
                as:"hotelBooking",
                where: value.search ? {
                    hb_hotel_name: { [Op.like]: `%${value.search}%` },
                }
                : undefined,
                required: true
            },
            {
                model:User,
                as: "users",
                attributes: [
            "user_id",
            "user_fname",
            "user_lname",
            "user_email",
            "user_company_name",
          ],
            }
        ],
         limit: value.limit,
      offset,
      order: [["createdAt", "DESC"]],
      })


      const total_count = await Booking.count({
        where: whereClause,
        include: [
            {
                model:HotelBooking,
                as:"hotelBooking",
                where: value.search ? {
                     hb_hotel_name: { [Op.like]: `%${value.search}%` }, 
                }
                : undefined,
                required: true
            }
        ]
      });

      return res.status(200).json({
        status: true,
      message: "Hotel bookings fetched successfully",
      data: {
        list: bookings,
        total_count,
      },
      })
        
    } catch (error) {
        console.error("Error in getHotelBookingList:", error);
    next(error);
    }
}


const getHotelCityList = async (req, res, next) => {
    try {
      const schema =  Joi.object({
        page:Joi.number().required(),
        limit:Joi.number().required(),
        search:Joi.string().allow("",null),
        country_codes: Joi.array().items(Joi.string())
      });
      
        const { error, value } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: error.details.map((el) => el.message),
      });
    }


    const offset= value.limit * (value.page-1);

    const whereClause = {};

    if (value.search) {
      const searchTerm = `%${value.search}%`;

      whereClause[Op.or] = [
        { id: { [Op.like]: searchTerm } },
        { name: { [Op.like]: searchTerm } },
        { rezlive_city_code: { [Op.like]: searchTerm } },
        { country_code: { [Op.like]: searchTerm } },
        { createdAt: { [Op.like]: searchTerm } },
        { updatedAt: { [Op.like]: searchTerm } },
      ];
    }


    if(value.country_codes  && value.country_codes.length > 0){
         whereClause.country_code = { [Op.in]: value.country_codes };  
    }

    const cities = await HotelCities.findAll({
        where: whereClause,
        attributes:[
             "id",
        "name",
        "rezlive_city_code",
        "country_code",
        "createdAt",
        "updatedAt", 
        ],

        limit: value.limit,
        offset
    });

    const total_count = await HotelCities.count({where: whereClause});

    return res.status(200).json({
        status: true,
      message: "Hotel cities fetched successfully",
      data: {
        list: cities,
        total_count,
      },
    })

    } catch (error) {
       console.error("Error in getHotelCityList:", error);
    next(error); 
    }
}


const getHotelList = async (req, res, next) => {
    try {
         const schema = Joi.object({
      page: Joi.number().required(),
      limit: Joi.number().required(),
      search: Joi.string().allow("", null),
      city_ids: Joi.array().items(Joi.number()),     // Accept array of city IDs
      rating: Joi.array().items(Joi.number()),
    });

    
    const { error, value } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: error.details.map((el) => el.message),
      });
    }

    const offset = value.limit * (value.page - 1);


    const whereClause =  {
        is_deleted: false,
    };


    if(value.search){
        const searchTerm = `%${value.search}%`;
      const hotelList = await hotelService.searchHotelsByName(searchTerm, 10);
      const hotelIds = hotelList.map(hotel => hotel.id);

      if (hotelIds.length > 0) {
        whereClause.id = {
          [Op.in]: hotelIds,
        };
      }
    }


    // Apply city filter
    if (value.city_ids && value.city_ids.length > 0) {
      whereClause.city_id = { [Op.in]: value.city_ids };
    }
    // Apply rating filter
    if (value.rating && value.rating.length > 0) {
      whereClause.rating = { [Op.in]: value.rating };
    }


    // Fetch paginated hotels
    const hotels = await Hotel.findAll({
      where: whereClause,
      include: [
        {
          model: HotelCity,
          attributes: ["name"],
          as: "hotelCity",
        },
      ],
      attributes: [
        "id",
        "name",
        "rating",
        "address",
        "city_id",
        "created_at",
        "updated_at",
      ],
      limit: value.limit,
      offset,
      order: [["id", "ASC"]],
    });


     const transformedHotels = hotels.map(hotel => ({
      id: hotel.id,
      name: hotel.name,
      rating: hotel.rating,
      address: hotel.address,
      city_name: hotel.hotelCity?.name || null,
      created_at: hotel.created_at,
      updated_at: hotel.updated_at,
    }));

    const total_count = await Hotel.count({
      where: whereClause,
    });

    return res.status(200).json({
      status: true,
      message: "Hotel list fetched successfully",
      data: {
        list: transformedHotels,
        total_count,
      },
    });
        
    } catch (error) {
        console.error("Error in getHotelList:", error);
    next(error); 
    }
}


const getHotelBookingDetails = async (req, res, next) =>{
  try {
    const schema = Joi.object({
      bookingId: Joi.number().required()
    })

    const { error, value } = schema.validate(req.body, { abortEarly: false });
    
    if (error) {
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: error.details.map((el) => el.message),
      });
    }

    const booking = await Booking.findOne({
      where:{
        bo_id:value.bookingId,
        bo_type:"hotel",
      },
      include:[
        {
          model:HotelBooking,
          as:"hotelBooking"
        },
        {
          model:User,
          as:"users",
          attributes:[
            "user_id",
            "user_fname",
            "user_lname",
            "user_email",
            "user_company_name"
          ]
        }
      ]
    });


    if(!booking){
      return res.status(404).json({
        status: false,
        message: "Booking not found or not a hotel booking",
      })
    }

    console.log("Bookings", booking);

     let hotel_booking = booking.hotelBooking;
    let allow_booking_on_provider = false;
    let expires_at = null;
    let remaining_seconds = null;


    if(hotel_booking){
       let provider_booking = hotel_booking.hb_provider_booking_details;

       if(provider_booking){
        if(provider_booking.provider_booking_created  == false){
          expires_at = provider_booking.pre_booking_session.expires_at;

           if(expires_at){
              const expirationTime = new Date(expires_at).getTime();
              const currentTime = Date.now();
              
              // Check if not expired yet
              if(currentTime < expirationTime){
                allow_booking_on_provider = true;
                // Calculate remaining seconds
                remaining_seconds = Math.floor((expirationTime - currentTime) / 1000);
              }
            }

            const bookingData = booking.toJSON();

            return res.status(200).json({
      status: true,
      message: "Hotel booking details fetched successfully",
      data: {
        ...bookingData,
        allow_booking_on_provider,
        expires_at,
        remaining_seconds
      }
    });

        }
       }
    }


  } catch (error) {
    console.error("Error in getHotelBookingDetails:", error);
    next(error);
  }
}


module.exports = {
    getHotelBookingList,
    getHotelCityList,
    getHotelList,
    getHotelBookingDetails
}