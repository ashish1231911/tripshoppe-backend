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
const { termsAndConditions } = require("../../config/hotel.config");
const Locality = require("../../models/locality");


const getHotelBookingList = async (req, res, next) => {
    try {
        const schema = Joi.object({
            page: Joi.number().required(),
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
        
        if (value.search) {
            whereClause[Op.or] = [{ bo_id: { [Op.like]: `%${value.search}%` } }];
        }
        
        const bookings = await Booking.findAll({
            where: whereClause,
            include: [
                {
                    model: HotelBooking,
                    as: "hotelBooking",
                    where: value.search ? {
                        hb_hotel_name: { [Op.like]: `%${value.search}%` },
                    } : undefined,
                    required: true
                },
                {
                    model: User,
                    as: "users",
                    attributes: [
                        "user_id",
                        "user_fname",
                        "user_lname",
                        "user_email",
                        "user_company_name",
                        "user_role" // Added user_role to attributes
                    ],
                    where: {
                        user_role: "employee" // Filter for employees only
                    },
                    required: true // Only return bookings with employee users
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
                    model: HotelBooking,
                    as: "hotelBooking",
                    where: value.search ? {
                        hb_hotel_name: { [Op.like]: `%${value.search}%` },
                    } : undefined,
                    required: true
                },
                {
                    model: User,
                    as: "users",
                    attributes: [], // Empty array for count
                    where: {
                        user_role: "employee" // Same filter for accurate count
                    },
                    required: true
                }
            ],
            distinct: true // Important for accurate count with includes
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



const getHotelBookingListForAdmin = async (req, res, next) => {
    try {
        const schema = Joi.object({
            page: Joi.number().required(),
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
        
        if (value.search) {
            whereClause[Op.or] = [{ bo_id: { [Op.like]: `%${value.search}%` } }];
        }
        
        const bookings = await Booking.findAll({
            where: whereClause,
            include: [
                {
                    model: HotelBooking,
                    as: "hotelBooking",
                    where: value.search ? {
                        hb_hotel_name: { [Op.like]: `%${value.search}%` },
                    } : undefined,
                    required: true
                },
                {
                    model: User,
                    as: "users",
                    attributes: [
                        "user_id",
                        "user_fname",
                        "user_lname",
                        "user_email",
                        "user_company_name",
                        "user_role"
                    ],
                    where: {
                        user_role: "admin" // Filter for admins only
                    },
                    required: true // Only return bookings with admin users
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
                    model: HotelBooking,
                    as: "hotelBooking",
                    where: value.search ? {
                        hb_hotel_name: { [Op.like]: `%${value.search}%` },
                    } : undefined,
                    required: true
                },
                {
                    model: User,
                    as: "users",
                    attributes: [],
                    where: {
                        user_role: "admin" // Same filter for accurate count
                    },
                    required: true
                }
            ],
            distinct: true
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
        console.error("Error in getHotelBookingListForAdmin:", error);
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


const getHotelBookingDetails = async (req, res, next) => {
  try {
    const schema = Joi.object({
      bookingId: Joi.number().required(), // bo_id
    });
    
    const { error, value } = schema.validate(req.body, { abortEarly: false });
    
    if (error) {
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: error.details.map((el) => el.message),
      });
    }
    
    const booking = await Booking.findOne({
      where: {
        bo_id: value.bookingId,
        bo_type: "hotel",
      },
      include: [
        {
          model: HotelBooking,
          as: "hotelBooking",
        },
        {
          model: User,
          as: "users",
          attributes: [
            "user_id",
            "user_fname",
            "user_lname",
            "user_email",
            "user_company_name",
            "user_role"
          ],
        },
      ],
    });
    
    if (!booking) {
      return res.status(404).json({
        status: false,
        message: "Booking not found or not a hotel booking",
      });
    }
    
    console.log("Bookings:", booking);
    
    let hotel_booking = booking.hotelBooking;
    let allow_booking_on_provider = false;
    let expires_at = null;
    let remaining_seconds = null;
    
    if(hotel_booking){
      let provider_booking = hotel_booking.hb_provider_booking_details;
      
      if(provider_booking){
        if(provider_booking.provider_booking_created == false){
          if(provider_booking.pre_booking_session){
            // Check if expires_at exists and is still valid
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
          }
        }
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
    
  } catch (e) {
    console.error("Error in getHotelBookingDetails:", e);
    next(e);
  }
};

const providerBookingConfirmation = async(req,res,next) => {
  try{
    const schema = Joi.object({
      bookingId: Joi.number().required(), // bo_id
      confirmation : Joi.boolean().required()
    });
    
    const { error, value } = schema.validate(req.body, { abortEarly: false });
    
    if (error) {
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: error.details.map((el) => el.message),
      });
    }

    let booking = await HotelBooking.findOne({
      where : {
        bo_id  : value.bookingId
      }
    })

    if(!booking){
      return res.status(200).json({
        status : false
      })
    }

    let provider_booking = booking.hb_provider_booking_details;
    if(provider_booking){
      if(provider_booking.provider_booking_created == false){
        if(provider_booking.pre_booking_session){
          if(value.confirmation == true){
            console.log("booking created");
            provider_booking_res = await hotelService.createBooking(
            "rezlive",
            provider_booking.pre_booking_session.pre_booking_id,
            provider_booking.pre_booking_session.hsid,
            provider_booking.pre_booking_session.booking_id,
            provider_booking.pre_booking_session.check_in,
            provider_booking.pre_booking_session.check_out,
            provider_booking.pre_booking_session.nationality,
            provider_booking.pre_booking_session.country_code,
            provider_booking.pre_booking_session.city_id,
            provider_booking.pre_booking_session.provider_hotel_id,
            provider_booking.pre_booking_session.hotel_name,
            provider_booking.pre_booking_session.hotel_address,
            provider_booking.pre_booking_session.room,
            provider_booking.pre_booking_session.guests
          );

          if (provider_booking_res.booking_status != "Fail" || provider_booking_res.booking_status != "Rejected") {
            // Update booking with Rezlive details within transaction
            await Booking.update(
              {
                bo_assigned_price: provider_booking_res.booking_price,
                bo_assigned_currency: provider_booking_res.booking_currency,
                bo_extra_info: provider_booking_res,
              },
              {
                where: { bo_id: booking.bo_id },
               // transaction: t,
              }
            );

            // Update hotel booking with provider details within transaction
            await HotelBooking.update(
              {
                hb_provider: "rezlive",
                hb_status: "Confirmed",
                hb_supplier_status: "Confirmed",
                hb_provider_booking_details: provider_booking_res,
              },
              {
                where: { hb_id: booking.hb_id },
                //transaction: t,
              }
            );
          } else {
            return res.status(200).json({
              status : false,
              message : "Unable to update booking!"
            })
            console.warn("Rezlive booking creation returned null/undefined");
          }
          }else{
            booking.hb_provider_booking_details=null;
            await booking.save();
          }
        }
      }
    }

    return res.status(200).json({
      status : true,
      message : "Provider booking updated!"
    })
  }catch(e){
    next(e);
  }
}


const updateHotelBookingDetails = async(req, res,next) => {
  const t= await sequelize.transaction();

  try {

    const schema = Joi.object({
       bookingId: Joi.number().required(),
      // fare: Joi.number().required(),
      // currency: Joi.string().required(),
      // checkInDate: Joi.date().iso().required(),
      // checkOutDate: Joi.date().iso().required(),
      reference_number: Joi.string().allow("", null).optional(),
      comment: Joi.string().allow("", null).optional(),
      hotel_voucher_number: Joi.string().allow("", null),
      pr_booking_id: Joi.string().allow("", null),
      hb_provider: Joi.string().allow("", null),
     
      hb_guest_names: Joi.array().items(
        Joi.object({
          type: Joi.string().valid("adult", "child").required(),
          firstName: Joi.string().required("First name is required for all guests"),
          lastName: Joi.string().required("Last name is required for all guests"),
          
          // Salutation is required for adults, optional for children
          salutation: Joi.when('type', {
            is: 'adult',
            then: Joi.string().required("Salutation is required for adults"),
            otherwise: Joi.string().allow("", null).optional()
          }),
          
          passport: Joi.string().allow("", null).optional(),
          pancard: Joi.string().allow("", null).optional(),
          
          // Age is required for child type, optional for adult
       age: Joi.when('type', {
  is: 'child',
  then: Joi.number()
    .min(0)
    .max(17)
    .required("Age is required for children"),
  otherwise: Joi.number().allow("", null).optional()
})
        })
      ).required("Guest names are required"),
      assignedPrice: Joi.number().required(),

      assignedCurrency: Joi.string().required(),
      hb_supplier_status: Joi.string().valid("Confirmed", "Vouchered", "Cancelled", "Hold", "Pending").required(),
      hb_check_in_time: Joi.string().allow("", null).optional(),
      hb_check_out_time: Joi.string().allow("", null).optional(),
      hb_policy: Joi.object().allow(null).optional(),
    });


     const { error, value } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      await t.rollback();
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: error.details.map((el) => el.message),
      });
    }


    const booking = await Booking.findOne({
      where:{
         bo_id: value.bookingId, bo_type: "hotel"
      },
      include:[
         {
          model: HotelBooking,
          as: "hotelBooking",
          required: true,
          where: { bo_id: value.bookingId },
        },
      ],
      transaction: t,
    });


     if (!booking) {
      await t.rollback();
      return res
        .status(404)
        .json({ status: false, message: "Invalid Booking" });
    }



    const user = await User.findOne({
        where: {
          user_id: booking.bo_user_id,
        },
    })


     if (!user || !user.user_email) {
        console.error(
          "Agent not found or missing email for booking:",
          booking.bo_booking_id
        );
        return; 
      }


      const hotelBooking = await HotelBooking.findOne({
      where: { bo_id: value.bookingId },
    });
    if (!hotelBooking) {
      await t.rollback();
      return res
        .status(404)
        .json({ status: false, message: "Hotel booking data not found" });
    }

if (!hotelBooking) {
      await t.rollback();
      return res
        .status(404)
        .json({ status: false, message: "Hotel booking data not found" });
    }


    let confirmation_mail = false;
    let voucher_mail = false;
    let voucher_update_mail = false;



    if(value.hb_provider){
      if(!hotelBooking.hb_provider){
        confirmation_mail = true;

        console.log("confirmation_mail", confirmation_mail);
      }
    }


    if(value.hotel_voucher_number) {
      const existingVoucher = hotelBooking.hb_hotel_voucher_number;

      if(!existingVoucher || existingVoucher === "" || existingVoucher=== "null"){
        voucher_mail = true;

          console.log("voucher_mail", voucher_mail);
      }
      else if(existingVoucher !== value.hotel_voucher_number){
        voucher_update_mail = true;
        console.log("voucher_update_mail", voucher_update_mail);
      }

      hotelBooking.hb_hotel_voucher_number = value.hotel_voucher_number;
    }

    if(value.hotel_voucher_number?.trim()){
      // Priority: Vouchered
      hotelBooking.hb_status = "Vouchered";

    }else if(
        value.hb_provider &&
      value.assignedPrice &&
      value.assignedCurrency &&
      value.pr_booking_id
    ){
      // Only set Confirmed if voucher not present
      hotelBooking.hb_status = "Confirmed";
    }

      booking.bo_partner_ref_id = value.reference_number;
    booking.bo_comment = value.comment;
    booking.bo_assigned_price = value.assignedPrice;
    booking.bo_assigned_currency = value.assignedCurrency;


    
    hotelBooking.hb_hotel_voucher_number = value.hotel_voucher_number;
    hotelBooking.hb_provider = value.hb_provider;
    hotelBooking.pr_booking_id = value.pr_booking_id;
    hotelBooking.hb_supplier_status = value.hb_supplier_status;
    hotelBooking.hb_check_in_time = value.hb_check_in_time;
    hotelBooking.hb_check_out_time = value.hb_check_out_time;
    hotelBooking.hb_policy = value.hb_policy;
    hotelBooking.hb_guest_names = value.hb_guest_names;


       await booking.save({ transaction: t });
    await hotelBooking.save({ transaction: t });


      // Get the updated booking record with associated data
    const updatedBooking = await Booking.findOne({
      where: { bo_id: value.bookingId },
      include: [
        {
          model: HotelBooking,
          as: "hotelBooking",
          where: { bo_id: value.bookingId },
        },
      ],
      transaction: t,
    });

      const bookingData = {
      bo_booking_id: updatedBooking.bo_booking_id,
      hb_hotel_voucher_number: updatedBooking.hotelBooking.hb_hotel_voucher_number,
      guest_name: updatedBooking.hotelBooking.hb_guest_names[0].firstName + " " + updatedBooking.hotelBooking.hb_guest_names[0].lastName,
      guest_count: updatedBooking.hotelBooking.hb_guest_names.length - 1,
      bo_destination: updatedBooking.bo_destination,
      address: updatedBooking.hotelBooking?.hb_hotel_details?.address ?? "N/A",
      check_in_date: updatedBooking.hotelBooking?.hb_check_in_date,
      check_in_time: updatedBooking.hotelBooking.hb_check_in_time,
      check_out_date: updatedBooking.hotelBooking?.hb_check_out_date,
      check_out_time: updatedBooking.hotelBooking.hb_check_out_time,
      room_count: updatedBooking.hotelBooking.hb_room_count,
      room_type: updatedBooking.hotelBooking.hb_room_details?.rooms?.[0]?.room_name ?? "N/A",
      boardBasis: updatedBooking.hotelBooking.hb_room_details?.plan ?? "N/A",
      agentRefId: updatedBooking.bo_partner_ref_id,
      free_cancellation: updatedBooking.hotelBooking.hb_free_cancellation_available ?? false,
      cancel_policy: updatedBooking.hotelBooking.hb_cancel_policy?.timeline ?? [],
      policy: updatedBooking.hotelBooking.hb_policy ?? {},
      termsAndConditions: termsAndConditions
    };



 

    if  (confirmation_mail) {
 
      hotelNotificationService.sendBookingCreated({
        bookingType: "CONFIRMED",
        data: bookingData,
       email: user.user_email
      })
     
      // await bookingAgentService.hotelBookingConfirmationMail(updatedBooking, "confirmation_mail");
    }

    if (voucher_mail) {


      hotelNotificationService.sendBookingCreated({
        bookingType: "VOUCHER",
        data: bookingData,
        email: user.user_email,
      })
       
      // await bookingAgentService.hotelBookingVoucherConfirmationMail(updatedBooking, "voucher_mail");

    }

    if (voucher_update_mail) {

       hotelNotificationService.sendBookingCreated({
        bookingType: "VOUCHER_UPDATE",
        data: bookingData,
        email: user.user_email,
       })


      // await bookingAgentService.hotelBookingVoucherConfirmationMail(
      //   updatedBooking,
      //   "voucher_update_mail"
      // );

    }

    await t.commit();

    return res.status(200).json({
      status: true,
      
      message: "Hotel booking updated successfully",
    });


    
  } catch (error) {
     await t.rollback();
    next(error);
  }
}




const cancelBooking = async (req, res, next) => {
  try {
    const schema = Joi.object({
      bookingId: Joi.number().required(),
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });
    if (error) {
    
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: error.details.map((el) => el.message),
      });
    }

    const booking = await Booking.findOne({
      where: { bo_id: value.bookingId ,
          bo_type:"hotel",
          bo_status:{
            [Op.ne]: 3, 
          }

      },
      include: [
        {
          model: HotelBooking,
          as: "hotelBooking",
          where: { bo_id: value.bookingId },
          required:true
        },
      ]
    });


    if (!booking) {
      return res.status(404).json({
        status: false,
        message: "Booking not found",
      });
    }


    await HotelBooking.update(
      {
        hb_status: "Cancelled",
      },
      {
        where: { bo_id: value.bookingId },
      
      }
    );

     booking.bo_status = 3; // Cancelled
    await booking.save();

    const user = await User.findOne({
        where: {
          user_id: booking.bo_user_id,
        },
      });

      if (!user || !user.user_email) {
        console.error(
          "Agent not found or missing email for booking:",
          booking.bo_booking_id
        );

        return;
       
      }

        await BookingRefund.create(
      {
        bo_id: booking.bo_id,
        bo_booking_id: booking.bo_booking_id,
        amount: booking.bo_fare,
        currency: booking.bo_currency,
        status: 0, // unpaid
      },

    
    );

      const bookingData = {
      bo_booking_id: booking.bo_booking_id,
      hb_hotel_voucher_number: booking.hotelBooking.hb_hotel_voucher_number,
      guest_name: booking.hotelBooking.hb_guest_names[0].firstName + " " + booking.hotelBooking.hb_guest_names[0].lastName,
      guest_count: booking.hotelBooking.hb_guest_names.length - 1,
      bo_destination: booking.bo_destination,
      address: booking.hotelBooking?.hb_hotel_details?.address ?? "N/A",
      check_in_date: booking.hotelBooking?.hb_check_in_date,
      check_in_time: booking.hotelBooking.hb_check_in_time,
      check_out_date: booking.hotelBooking?.hb_check_out_date,
      check_out_time: booking.hotelBooking.hb_check_out_time,
      room_count: booking.hotelBooking.hb_room_count,
      room_type: booking.hotelBooking.hb_room_details?.rooms?.[0]?.room_name ?? "N/A",
      boardBasis: booking.hotelBooking.hb_room_details?.plan ?? "N/A",
      agentRefId: booking.bo_partner_ref_id,
      free_cancellation: booking.hotelBooking.hb_free_cancellation_available ?? false,
      cancel_policy: booking.hotelBooking.hb_cancel_policy?.timeline ?? [],
      policy: booking.hotelBooking.hb_policy ?? {},
      termsAndConditions: termsAndConditions
    };


   
  


    // ✅ Call cancellation service
    // const cancelled = await bookingAgentService.hotelCancelBooking(
    //   value.bookingId
    // );

    // / ✅ Add refund entry
  

     hotelNotificationService.sendBookingCancelled(
         bookingData,
       agent.ag_email
      )

     

    return res.status(200).json({
      status: true,
      message: "Booking cancelled and refund initiated",
    });
  } catch (error) {
   
    next(error);
  }
};


const getHotelDetails = async (req, res, next) => {
  try {
    const schema = Joi.object({
      id:Joi.number().required(),
    });


    const { error, value } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: error.details.map((el) => el.message),
      });
    }

    const hotel = await Hotel.findOne({
      where:{
        id:value.id,

      },
      include:[
         {
          model: HotelCity,
          as: "hotelCity",
          attributes: ["name"],
        },
        {
          model: Locality,
          as: "localities", // alias if defined in association
          attributes: ["id"],
          through: {
            attributes: [], // exclude join table fields
          },
        },
      ]
    })

    if (!hotel) {
      return res.status(404).json({
        status: false,
        message: "Hotel not found",
      });
    }
    // console.log("Hotel Data:",JSON.stringify(hotel));
    return res.status(200).json({
      status: true,
      message: "Fetched Hotel details successfully",
      data: hotel,
    });

  } catch (error) {
    console.error("Error in get Hotel detail:", e);
    next(e);
  }
}

const getCityLocalities = async (req, res, next) => {
  try {
    const schema = Joi.object({
      city_id: Joi.number().required(),
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: error.details.map((el) => el.message),
      });
    }

    const localities = await Locality.findAll({
      where: { city_id: value.city_id },
      attributes: ["id", "name"], // Return only required fields
      order: [["name", "ASC"]],
    });

    return res.status(200).json({
      status: true,
      data: localities,
    });
  } catch (e) {
    console.error("Error in getCityLocalities:", e);
    next(e);
  }
};


const addLocality = async (req, res) => {
  try {
    const schema = Joi.object({
      name: Joi.string().required(),
      city_id: Joi.number().required(),
      lat: Joi.alternatives().try(Joi.number(), Joi.string().allow(null, "")).optional(),
      lon: Joi.alternatives().try(Joi.number(), Joi.string().allow(null, "")).optional(),
      status: Joi.boolean().default(true),
      tags: Joi.array().items(Joi.string()).optional().allow(null),
    });

    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      allowUnknown: false, // disallow unknown keys to avoid junk data
    });

    if (error) {
      return res.status(422).json({
        message: "Validation error",
        details: error.details.map((err) => err.message),
      });
    }

    const { name, city_id, lat, lon, status, tags } = value;

    const newLocality = await Locality.create({
      name,
      city_id,
      lat: lat === "" ? null : Number(lat),
      lon: lon === "" ? null : Number(lon),
      status,
      tags: Array.isArray(tags) ? tags.filter(Boolean) : null, // remove undefineds
    });

    return res.status(200).json({ message: "Locality added successfully" });

  } catch (error) {
    console.error("Error in adding locality:", error);
    return res.status(500).json({
      message: "Internal server error",
      error: error.message,
    });
  }
};
const getFilteredHotelCities = async (req, res, next) => {
  try {
    const schema = Joi.object({
      search: Joi.string().allow("", null),
      limit: Joi.number().default(20),
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: error.details.map((el) => el.message),
      });
    }

    const whereClause = {};

    if (value.search) {
      const searchTerm = `%${value.search}%`;

      whereClause.name = { [Op.like]: searchTerm };
    }

    const cities = await HotelCities.findAll({
      where: whereClause,
      attributes: ["id", "name"], // ✅ lightweight response
      limit: value.limit,
      order: [["name", "ASC"]],
    });

    return res.status(200).json({
      status: true,
      data: cities,
    });
  } catch (e) {
    console.error("Error in getFilteredHotelCities:", e);
    next(e);
  }
};

const updateHotelBasicInfo = async (req, res) => {
  try {
    const schema = Joi.object({
      id: Joi.number().required().messages({
        "any.required": "Hotel ID is required",
        "number.base": "Hotel ID must be a number",
      }),
      name: Joi.string().optional(),
      rating: Joi.number().optional(),
      property_type: Joi.string().optional(),
      thumb_img: Joi.string().uri().optional(),
      geolocation: Joi.object({
        lt: Joi.alternatives().try(Joi.string(), Joi.number()).optional(),
        ln: Joi.alternatives().try(Joi.string(), Joi.number()).optional(),
      }).optional(),
    });

    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      allowUnknown: true,
    });

    if (error) {
      return res.status(422).json({
        message: "Validation error",
        details: error.details.map((err) => err.message),
      });
    }

    const { id, name, rating, property_type, thumb_img, geolocation } = value;

    const hotel = await Hotel.findByPk(id);
    if (!hotel) {
      return res.status(404).json({ message: "Hotel not found" });
    }

    await hotel.update({
      name,
      rating,
      property_type,
      geolocation,
      thumb_img: thumb_img,
    });

    return res.status(200).json({
      message: "Hotel basic info updated successfully",
      data: hotel,
    });
  } catch (error) {
    console.error("Error updating hotel basic info:", error);
    return res.status(500).json({
      message: "Internal server error",
      error: error.message,
    });
  }
};

const updateHotelDescription = async (req, res) => {
  try {
    const schema = Joi.object({
      id: Joi.number().required().messages({
        "any.required": "Hotel ID is required",
        "number.base": "Hotel ID must be a number"
      }),

      description: Joi.alternatives().try(
        Joi.string(),
        Joi.object()
      ).optional(),

    });

    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      allowUnknown: true,
    });

    if (error) {
      return res.status(422).json({
        message: "Validation error",
        details: error.details.map((err) => err.message),
      });
    }

    const {
      id,

      description,

    } = req.body;

    if (!id) {
      return res.status(400).json({ message: "Hotel ID is required" });
    }

    const hotel = await Hotel.findByPk(id);
    if (!hotel) {
      return res.status(404).json({ message: "Hotel not found" });
    }

    // Update the hotel fields
    await hotel.update({

      description: typeof description === "object" ? JSON.stringify(description) : description,

    });

    return res.status(200).json({ message: "Hotel updated successfully", data: hotel });
  } catch (error) {
    console.error("Error updating hotel:", error);
    return res.status(500).json({ message: "Internal server error", error });
  }
};

const updateHotelFacilities = async (req, res) => {
  try {
    const schema = Joi.object({
      id: Joi.number().required().messages({
        "any.required": "Hotel ID is required",
        "number.base": "Hotel ID must be a number"
      }),

      facilities: Joi.array().items(
        Joi.object({ name: Joi.string().required() })
      ).optional(),

    });

    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      allowUnknown: true,
    });

    if (error) {
      return res.status(422).json({
        message: "Validation error",
        details: error.details.map((err) => err.message),
      });
    }

    const {
      id,

      facilities,

    } = req.body;

    if (!id) {
      return res.status(400).json({ message: "Hotel ID is required" });
    }

    const hotel = await Hotel.findByPk(id);
    if (!hotel) {
      return res.status(404).json({ message: "Hotel not found" });
    }

    // Update the hotel fields
    await hotel.update({

      facilities,

    });

    return res.status(200).json({ message: "Hotel updated successfully", data: hotel });
  } catch (error) {
    console.error("Error updating hotel:", error);
    return res.status(500).json({ message: "Internal server error", error });
  }
};

const updateHotelMoreInfo = async (req, res) => {
  try {
    const schema = Joi.object({
      id: Joi.number().required().messages({
        "any.required": "Hotel ID is required",
        "number.base": "Hotel ID must be a number"
      }),

      review_rating: Joi.number().optional(),
      review_count: Joi.number().optional(),
      featured: Joi.boolean().optional(),
      trending: Joi.boolean().optional(),
      popular: Joi.boolean().optional(),
      tags: Joi.array().items(Joi.string()).optional(),
      is_deleted: Joi.boolean().optional(),
    });

    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      allowUnknown: true,
    });

    if (error) {
      return res.status(422).json({
        message: "Validation error",
        details: error.details.map((err) => err.message),
      });
    }

    const {
      id,

      review_rating,
      review_count,
      featured,
      trending,
      popular,
      tags,
      is_deleted
    } = req.body;

    if (!id) {
      return res.status(400).json({ message: "Hotel ID is required" });
    }

    const hotel = await Hotel.findByPk(id);
    if (!hotel) {
      return res.status(404).json({ message: "Hotel not found" });
    }

    // Update the hotel fields
    await hotel.update({

      review_rating,
      review_count,
      featured,
      trending,
      popular,
      tags,
      is_deleted
    });

    return res.status(200).json({ message: "Hotel updated successfully", data: hotel });
  } catch (error) {
    console.error("Error updating hotel:", error);
    return res.status(500).json({ message: "Internal server error", error });
  }
};

const updateHotelPrice = async (req, res) => {
  try {
    const schema = Joi.object({
      id: Joi.number().required().messages({
        "any.required": "Hotel ID is required",
        "number.base": "Hotel ID must be a number",
      }),
      price: Joi.number().optional(),
      currency: Joi.string().optional(),
      provider: Joi.string().optional(),
      nights: Joi.number().optional().default(1),
    });

    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      allowUnknown: true,
    });

    if (error) {
      return res.status(422).json({
        message: "Validation error",
        details: error.details.map((err) => err.message),
      });
    }
    console.log("Value:", value);
    const { id, price, currency, provider, nights } = value;

    const hotel = await Hotel.findByPk(id);
    if (!hotel) {
      return res.status(404).json({ message: "Hotel not found" });
    }

    let currentPrices = hotel.last_fetched_price;
    console.log("currentPrice:", currentPrices);
    // If null or not an array, initialize
    if (!Array.isArray(currentPrices)) {
      currentPrices = [];
    }

    const newPriceObj = {
      ...(price !== undefined && { price }),
      ...(currency !== undefined && { currency }),
      ...(provider !== undefined && { provider }),
      ...(nights !== undefined && { nights }),
    };

    console.log("NewPriceObj:", newPriceObj);
    if (currentPrices.length > 0) {
      // Update first object
      currentPrices[0] = {
        ...currentPrices[0],
        ...newPriceObj,
      };
    } else {
      // Insert new object
      currentPrices.push(newPriceObj);
    }
    console.log("currentPrice:", currentPrices);
    hotel.set("last_fetched_price", currentPrices);
    hotel.changed("last_fetched_price", true); // <-- important
    await hotel.save();

    console.log("Hotels:", hotel);
    return res.status(200).json({
      message: "Hotel price updated successfully",
      data: hotel,
    });
  } catch (error) {
    console.error("Error updating hotel:", error);
    return res.status(500).json({ message: "Internal server error", error });
  }
};

const updateHotelLocality = async (req, res) => {
  try {
    const schema = Joi.object({
      id: Joi.number().required().messages({
        "any.required": "Hotel ID is required",
        "number.base": "Hotel ID must be a number",
      }),
      localities: Joi.array()
        .items(Joi.number())
        .optional()
    });

    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      allowUnknown: true,
    });

    if (error) {
      return res.status(422).json({
        message: "Validation error",
        details: error.details.map((err) => err.message),
      });
    }

    const { id, localities = [] } = value;
    console.log("Value:",value);
    const hotel = await Hotel.findByPk(id);
    if (!hotel) {
      return res.status(404).json({ message: "Hotel not found" });
    }

    
    // Use Sequelize to sync many-to-many relation
    await hotel.setLocalities(localities);

    return res.status(200).json({
      message: "Hotel localities updated successfully",
    });

  } catch (error) {
    console.error("Error updating hotel Locality:", error);
    return res.status(500).json({ message: "Internal server error", error });
  }
};

module.exports = {
    getHotelBookingList,
    getHotelCityList,
    getHotelList,
    getHotelBookingDetails,
    providerBookingConfirmation,
    getHotelDetails,
    getCityLocalities,
    addLocality,
    getFilteredHotelCities,
    updateHotelBasicInfo,
    updateHotelDescription,
    updateHotelFacilities,
    updateHotelMoreInfo,
    updateHotelPrice,
    updateHotelLocality,
    updateHotelBookingDetails,
    getHotelBookingListForAdmin
}