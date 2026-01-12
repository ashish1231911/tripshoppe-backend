const {Op, literal, col, fn , Sequelize, where} = require("sequelize");
const Users =  require("../../models/users");
const Booking = require("../../models/booking");
const City = require("../../models/city");
const Vehicle = require("../../models/city");
const axios  = require("axios");
const moment = require("moment");
 const {sequelize} = require('../../models/index');

 const wallet = require("../../models/wallet");

 const WalletTransaction = require("../../models/wallet_transaction");
const Joi = require("joi");
const { convertCurrency, getCurrencySymbol } = require("../../helpers/currency.helper");
const googleMapsService = require("../../services/googleMaps.service");
const User = require("../../models/users");
const EsimBooking = require("../../models/EsimBooking");



 const getAllBookingsWithAgents= async (req, res, next) => {

    try {

        const schema = Joi.object({
            page:Joi.number().required(),
            limit:Joi.number().required(),
            search:Joi.string().allow(null,""),
            period:Joi.string(),
           startDate: Joi.string().optional(),
           endDate: Joi.string().optional(),
           createdDate: Joi.string().optional(),
           status: Joi.alternatives().try(
            Joi.number(),
            Joi.array().items(Joi.number())
           ),
           payment_status: Joi.number().optional(),
           booking_type: Joi.string().optional(),
           city: Joi.number().optional(),
            agent: Joi.number().optional(),
            negative: Joi.boolean().optional(),
        });

        const {error, value} = schema.validate(req.body,{abortEarly:false});

        if(error){
            var errors = [];
            errors = error.details.map((el) => el.message);
            return res.status(422).json({
                status:false,
                message:"validation error",
                data:errors,
            });
        }


        var whereClause = {
            bo_type:{
                [Op.not] : "hotel"
            }
        };

        if(value.negative === true) {
            whereClause = {
                ...whereClause,
                bo_converted_assign_fare: {
                    [Op.gt]:col("bo_fare")
                },
            }
        }
        if(value.search){
            whereClause = {
                ...whereClause,
                [Op.or] : [
                    {
                        bo_booking_id:{
                            [Op.like] : `%${value.search}%`,
                        }
                    },
                    {
                        bo_partner_ref_id:{
                          [Op.like] : `%${value.search}%`,  
                        }
                    }
                ]
            }
        }

        if(value.period){
            if(value.period === "today"){
                whereClause = {
                    ...whereClause,
                    bo_booking_date: moment().format("YYYY-MM-DD"),

                };

                console.log("Date", moment().format("YYYY-MM-DD"));
            }
            else if(value.period === "tommorrow"){
                whereClause = {
                    ...whereClause,
                    bo_booking_date: moment().add(1,"days").format("YYYY-MM-DD"),
                };
                console.log("Date", moment().add(1,"days")).format("DD-MM-YYYY");
            }
        }

        if(value.status !== undefined){
            if(Array.isArray(value.status) && value.status.length ){
                whereClause = {
                    ...whereClause,
                    bo_status:{
                        [Op.in]: value.status
                    }
                }
            } else if(!Array.isArray(value.status ) ){
                whereClause = {
                    ...whereClause,
                    bo_status: value.status
                }
            }
        }

        if(value.booking_type){
            whereClause = {
                ...whereClause,
                bo_type: value.booking_type
            }
        }

        if(value.payment_status >= 0){
            whereClause ={
                ...whereClause,
                bo_payment_status: value.payment_status
            }
        }

        if(value.city){
            whereClause = {
                ...whereClause,
                bo_city:value.city
            }
        }

          if(value.agent){
            whereClause = {
                ...whereClause,
                bo_user_id:value.agent
            };
          }

          if(value.startDate && value.endDate){
            whereClause = {
                ...whereClause,
                bo_booking_date:{
                    [Op.between]: [value.startDate, value.endDate]
                }
            };
          }


          if(value.createdDate){
            whereClause = {
                ...whereClause,
                createdAt: {
                    [Op.between]: [
            moment(value.createdDate).startOf('day').toDate(),
            moment(value.createdDate).endOf('day').toDate(),
          ], 
                }
            }
          }


          const [bookings, total_count] = await Promise.all([
            Booking.findAll({
                where: whereClause,
                limit: value.limit,
                  offset: value.limit * (value.page - 1),
               include:[
                {
                    model: Users,
                    as : "users",
                    attributes:[
                        "user_id",
                        "user_fname",
                        "user_lname",
                        "user_email",
                        

                    ],
                    required:true,
                }
                // {
                //     model: City,
                //     as: "city",
                //     attributes:[
                //         ["ci_id","id"],
                //         ["ci_name", "name"],
                //         "timezoneOffset"
                //     ]
                // }
               ],
               order:[["bo_booking_date","DESC"], ["bo_booking_time","ASC"]],
                  
            }),
            Booking.count({
                where: whereClause,

            }),

          ]);


          return res.status(200).json({
            status:true,
            message:"Bookings with agent details retrieved successfully!",
            data:{
                list: bookings,
                total_count: total_count
            }
          })


        
    } catch (error) {
        next(error);
    }
 };
const getAllBookingsWithEmployees = async (req, res, next) => {
    try {
        const schema = Joi.object({
            page: Joi.number().required(),
            limit: Joi.number().required(),
            search: Joi.string().allow(null, ""),
            period: Joi.string(),
            startDate: Joi.string().optional(),
            endDate: Joi.string().optional(),
            createdDate: Joi.string().optional(),
            status: Joi.alternatives().try(
                Joi.number(),
                Joi.array().items(Joi.number())
            ),
            payment_status: Joi.number().optional(),
            booking_type: Joi.string().optional(),
            city: Joi.number().optional(),
            agent: Joi.number().optional(),
            negative: Joi.boolean().optional(),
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

        // REMOVED the incorrect user_role from here
        var whereClause = {
            bo_type: {
                [Op.not]: "hotel"
            }
        };

        if (value.negative === true) {
            whereClause = {
                ...whereClause,
                bo_converted_assign_fare: {
                    [Op.gt]: col("bo_fare")
                },
            }
        }

        if (value.search) {
            whereClause = {
                ...whereClause,
                [Op.or]: [
                    {
                        bo_booking_id: {
                            [Op.like]: `%${value.search}%`,
                        }
                    },
                    {
                        bo_partner_ref_id: {
                            [Op.like]: `%${value.search}%`,
                        }
                    }
                ]
            }
        }

        if (value.period) {
            if (value.period === "today") {
                whereClause = {
                    ...whereClause,
                    bo_booking_date: moment().format("YYYY-MM-DD"),
                };
                console.log("Date", moment().format("YYYY-MM-DD"));
            }
            else if (value.period === "tommorrow") {
                whereClause = {
                    ...whereClause,
                    bo_booking_date: moment().add(1, "days").format("YYYY-MM-DD"),
                };
                console.log("Date", moment().add(1, "days").format("DD-MM-YYYY"));
            }
        }

        if (value.status !== undefined) {
            if (Array.isArray(value.status) && value.status.length) {
                whereClause = {
                    ...whereClause,
                    bo_status: {
                        [Op.in]: value.status
                    }
                }
            } else if (!Array.isArray(value.status)) {
                whereClause = {
                    ...whereClause,
                    bo_status: value.status
                }
            }
        }

        if (value.booking_type) {
            whereClause = {
                ...whereClause,
                bo_type: value.booking_type
            }
        }

        if (value.payment_status >= 0) {
            whereClause = {
                ...whereClause,
                bo_payment_status: value.payment_status
            }
        }

        if (value.city) {
            whereClause = {
                ...whereClause,
                bo_city: value.city
            }
        }

        if (value.agent) {
            whereClause = {
                ...whereClause,
                bo_user_id: value.agent
            };
        }

        if (value.startDate && value.endDate) {
            whereClause = {
                ...whereClause,
                bo_booking_date: {
                    [Op.between]: [value.startDate, value.endDate]
                }
            };
        }

        if (value.createdDate) {
            whereClause = {
                ...whereClause,
                createdAt: {
                    [Op.between]: [
                        moment(value.createdDate).startOf('day').toDate(),
                        moment(value.createdDate).endOf('day').toDate(),
                    ],
                }
            }
        }

        const [bookings, total_count] = await Promise.all([
            Booking.findAll({
                where: whereClause,
                limit: value.limit,
                offset: value.limit * (value.page - 1),
                include: [
                    {
                        model: Users,
                        as: "users",
                        attributes: [
                            "user_id",
                            "user_fname",
                            "user_lname",
                            "user_email",
                            "user_role"
                        ],
                        where: {
                            user_role: "employee" // ADDED HERE - Filter for employees only
                        },
                        required: true, // This ensures only bookings with employee users are returned
                    }
                    // {
                    //     model: City,
                    //     as: "city",
                    //     attributes:[
                    //         ["ci_id","id"],
                    //         ["ci_name", "name"],
                    //         "timezoneOffset"
                    //     ]
                    // }
                ],
                order: [["bo_booking_date", "DESC"], ["bo_booking_time", "ASC"]],
            }),
            Booking.count({
                where: whereClause,
                include: [
                    {
                        model: Users,
                        as: "users",
                        attributes: [], // Empty array for count - we don't need the actual data
                        where: {
                            user_role: "employee" // ADDED HERE - Same filter for accurate count
                        },
                        required: true,
                    }
                ],
                distinct: true, // IMPORTANT - ensures accurate count with includes
            }),
        ]);

        return res.status(200).json({
            status: true,
            message: "Bookings with agent details retrieved successfully!",
            data: {
                list: bookings,
                total_count: total_count
            }
        })

    } catch (error) {
        next(error);
    }
};


const getAgentsList = async (req, res, next) => {
  try {
    var list = await Users.findAll({
      where: {
       user_parent_agent_id: null,
       user_role: "admin"
      },
      attributes: [
        "user_id",
        "user_fname",
        "user_lname",
        "user_company_name",
        "user_legal_city_name",
        "user_parent_agent_id"
      ],
      order: [
        ['user_fname', 'ASC'],
        ['user_lname', 'ASC']
      ]
    });
    return res.status(200).json({
      status: true,
      message: "Parent agents list fetched",
      data: list
    })
  } catch (error) {
    next(error)
  }
}


const getEmployeesList = async (req, res, next ) => {
  try {

    var list = await Users.findAll({
      where:{
         user_role: "employee"
      },
 attributes: [
        "user_id",
        "user_fname",
        "user_lname",
        "user_email",
        "user_company_name",
        "user_legal_city_name",
        "user_parent_agent_id"
      ],
order: [
        ['user_fname', 'ASC'],
        ['user_lname', 'ASC']
      ]
    });

    return res.status(200).json({
      status: true,
      message: "Employees list fetched",
      data: list
    })
    
  } catch (error) {
    next(error)
  }
};


 const dashboardStats = async (req, res, next) => {
    try {

        const today = moment().format("YYYY-MM-DD");
        const bookings = await Booking.findAll({
            attributes:[
                    [Sequelize.fn("COUNT", Sequelize.col("*")), "totalBookings"],
                    [
          Sequelize.fn(
            "COUNT",
            Sequelize.literal(`CASE WHEN bo_status NOT IN (0, 3) THEN 1 END`),
          ),
          "assignedBooking",
        ],

         [
          Sequelize.fn(
            "COUNT",
            Sequelize.literal(`CASE WHEN bo_status IN (5,6,7) THEN 1 END`),
          ),
          "completedBooking",
        ],

            ],
            where: {
        bo_booking_date: today,
      },
      raw: true,
        })


       
        const statsObj = {
      todaysBookings: bookings[0].totalBookings || 0,
      assignedBooking: bookings[0].assignedBooking || 0,
      completedBooking: bookings[0].completedBooking || 0,
    };


    res.status(200).json({
        status: true,
        message: "Dashboard stats fetched successfully",
        data: statsObj,

    })
        
    } catch (error) {
        next(error);
    }
 }


const locationSearchGoogle = async (req, res,next) => {
    try {
        const {searchText, country} = req.body;

        if(!searchText){
            return res.status(422).json({
                status: false,
        message: "Search text required",
            })
        }


        const options =  {
            language: "en",
            region: country || "us",

        }

        const locations = await googleMapsService.searchLocations(searchText, options);


        return res.status(200).json({
            status:true,
            message:"Location search fetched successfully",
            data:locations
        })

    } catch (error) {
        next(error);
    }
}


const locationCoordinatesGoogle = async (req, res, next) => {
    try {
        const {placeId} = req.query;

        if(!placeId){
            return res.status(422).json({
                status:false,
        message:"placeId is required",
            })
        }

        const coordinates = await googleMapsService.getCoordinates(placeId);


        return res.status(200).json({
            status:true,
            message:"Location coordinates fetched successfully",
            data:coordinates
        })

    } catch (error) {
        console.error("Location coordinates error:", error);
        next(error);
    }
}


const getCites = async (req, res, next) => {
    try{
     var citesData = await City.findAll({
        attributes:[
["ci_id", "id"],
   ["ci_name", "name"],
        ],
        where: {
            ci_status: true
        }
      
     });

     return res.status(200).json({
        status:true,
        data:citesData
     });

     
    }
    catch(error){
        next(error);
    }
}



const getBookingByAgentId =  async (req, res) => {
    try {
        
        const schema = Joi.object({
            agentId : Joi.number().required(),
            page: Joi.number().required(),
            limit: Joi.number().required(),
        });

        const {error, value} = schema.validate(req.body,{abortEarly:false});
        if(error){
            var errors = [];
            errors = error.details.map((el) => el.message);
            return res.status(422).json({
                status:false,
                message:"validation error",
                data:errors,
            });
        }

        const {agentId, page, limit} = value;

        const bookings = await Booking.findAll({
            where:{
                bo_user_id: agentId
            },
            limit: limit,
            offset: limit * (page - 1),
            include:[
                {
                    model: Users,
                    as: "user",
                    attributes :[
                        "user_id",
                        "user_fname",
                        "user_lname",
                        "user_email",
                        "user_currency",
                    ]
                }
            ],
            order:[["bo_id","DESC"]],
        });

        const total_count = await Booking.count({
            where:{
                bo_user_id: agentId
            }
        });

        res.status(200).json({
            status:true,
            message:"Bookings fetched successfully",
            data:{
                list: bookings,
                total_count: total_count
            }   
        })

    } catch (error) {
       res.status(500).json({
      status: false,
      message: "Internal Server Error",
      error: error.message,
    }); 
    }
}



const createBooking = async (req, res, next) => {

    const t = await sequelize.transaction();
    
    try {

       const schema = Joi.object({
      agent_id: Joi.number().required(),
      booking_type: Joi.string().required().valid("oneway", "return", "rental"),
      from: Joi.string().when("booking_type", {
        is: "oneway" || "return",
        then: Joi.required(),
        otherwise: Joi.optional(),
      }),
      to: Joi.string().when("booking_type", {
        is: "oneway" || "return",
        then: Joi.required(),
        otherwise: Joi.optional(),
      }),
      pickup: Joi.string().when("booking_type", {
        is: "rental",
        then: Joi.required(),
        otherwise: Joi.optional(),
      }),
      rental_city: Joi.object().keys({
        id: Joi.number().required(),
        name: Joi.string().required(),
      }),
      hours: Joi.string().required(),
      booking_date: Joi.string().required(),
      booking_time: Joi.string().required(),
      return_date: Joi.string(),
      return_time: Joi.string(),
      guest_details: Joi.object().keys({
        name: Joi.string().required(),
        phone: Joi.string().required(),
      }),
      comments: Joi.string(),
      total_passenger: Joi.number().required(),
      luggage: Joi.number().required(),
      vehiclie_id: Joi.number().required(),
      currency: Joi.string().required(),
      amount: Joi.string().required(),
      flight_details: Joi.string().when("booking_type", {
        is: "oneway" || "return",
        then: Joi.required(),
        otherwise: Joi.optional().allow("", null),
      }),
      reference_number: Joi.string().optional(),
    });

      const { error, value } = schema.validate(req.body, { abortEarly: false });

       if (error) {
      var errors = [];
      errors = error.details.map((el) => el.message);
      await t.rollback();
      return res.status(422).json({
        status: false,
        message: "validation error",
        data: errors,
      });
    }


     var booking_rand_id =  `LMG-${value.agent_id}-${Date.now()% 1000} `;
     var payload = {
         bo_user_id: value.agent_id,
      bo_booking_id: booking_rand_id,
      bo_quotation_id: 0,
      bo_child_id: 0,
      bo_guest_name: req.body.guest_details.name,
      bo_vehicle_id: value.vehiclie_id,
      bo_guest_email: req.body.guest_details.email,
      bo_guest_phone: req.body.guest_details.phone,
      bo_passenger_count: value.total_passenger,
      bo_fare: value.amount,
      bo_status: 0,
      bo_payment_status: 0,
      bo_type: value.booking_type != "rental" ? "transfer" : "rental",
      bo_journey_type:
        value.booking_type == "rental" ? "oneway" : value.booking_type,
      bo_comment: value.comments,
      bo_booking_date: value.booking_date,
      bo_booking_time: value.booking_time,
      bo_currency: value.currency,
      bo_payment_type: "wallet",
      bo_booked_by: "admin",
      bo_partner_ref_id: value.reference_number,
      cancellation_policy_id: 3,
      bo_city: value.rental_city.id,
      //bo_partner_ref_id: value.partner_ref_id
     }


     if(value.booking_type != "rental"){
        payload.bo_from = removeAccents(value.from);
          payload.bo_destination = removeAccents(value.to);

          if(value.booking_type === "return"){
            payload.bo_return_date = value.return_date;
            payload.bo_return_time = value.return_time;
          }
     }
     else{
        payload.bo_from = value.pickup;
      payload.bo_destination = "";
      payload.bo_duration = value.hours; 
     }

     if(value.flight_details || value.hours) {
         payload.bo_extra_info = {
        hours: value?.hours,
        flight_number: value?.flight_details,
      };
     }

     if (req.body.luggage) {
      payload.bo_luggage = req.body.luggage;
    }


    var agentData = await Agent.findOne({
      where: {
        ag_id: value.agent_id,
      },
    });

    var WalletData = await Wallet.findOne({
      where: {
        wa_ag_id: value.agent_id,
      },
    });

     if (!WalletData) {
      return res.status(200).json({
        status: false,
        message: "wallet not found",
      });
    }

     var paymentAmount = await convertCurrency(
      value.currency,
      agentData.ag_currency,
      value.amount,
    );

    if(paymentAmount> WalletData.wa_amount_balance){
        return res.status(200).json({
        status: false,
        message: "Insufficient fund",
      });
    }


      var BookingData = await Booking.create(payload, { transaction: t });

       WalletData.wa_amount_balance = WalletData.wa_amount_balance - paymentAmount;
 await WalletData.save({ transaction: t });

 await WalletTransaction.create(
      {
        wat_wa_id: WalletData.wa_id,
        wat_amount: value.amount,
        wat_type: "debit",
        wat_ref_id: BookingData.bo_id,
        wat_currency: BookingData.bo_currency,
        wat_narration: "BOOKING_CREATED_" + BookingData.bo_booking_id,
      },
      { transaction: t },
    );


    const bookingToUpdate = await Booking.findByPk(BookingData.bo_id, {
      transaction: t,
    });


    if (bookingToUpdate) {
      bookingToUpdate.bo_booking_id = `LMG-${value.agent_id}-${BookingData.bo_id}`;
      bookingToUpdate.bo_payment_status = 1;
      bookingToUpdate.bo_payment_type = "wallet";
      await bookingToUpdate.save({ transaction: t });

      await t.commit();
      return res.status(201).json({
        status: true,
        message: "Booking created!",
      });
    } else {
      await t.rollback();
      return res.status(500).json({
        status: false,
        message: "Unable to create booking",
      });
      console.log("Booking record not found.");
    }

    
        
    } catch (error) {
       await t.rollback();
    next(error); 
    }
}


const saveBookingNote = async (req, res, next) => {
  try {
    const schema = Joi.object({
      type: Joi.string().required().valid("Client", "Supplier"),
      bo_id: Joi.number().required(),
      notes: Joi.string().required(),
      tags: Joi.array().items(Joi.string()).optional(),
    });
    const { error, value } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      const errors = error.details.map(el => el.message);
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: errors,
      });
    }

    const userId = req.user?.user_id;
    const userName = req.user?.user_fname + " " + req.user?.user_lname;

    if (!userId || !userName) {
      return res.status(401).json({
        status: false,
        message: "Unauthorized: user info missing",
      });
    }

    let imageUrls = [];
    if (req.files && req.files.images && req.files.images.length > 0) {
      for (const file of req.files.images) {
        const uniqueFileName = generateFileName(file.originalname);
        const uploadResponse = await uploadFile(
          `booking_notes/${value.bo_id}/${uniqueFileName}`,
          file.buffer
        );
        if (uploadResponse.status) {
          imageUrls.push(uploadResponse.url);
        }
      }
    }
    const payload = {
      type: value.type,
      bo_id: value.bo_id,
      notes: value.notes,
      tags: value.tags || [],
      images: imageUrls,
      added_by_id: userId,
      added_by_name: userName,
      added_on: new Date(),
    };

    await BookingNotes.create(payload);
    return res.status(201).json({
      status: true,
      message: "Booking note created successfully!",
    });

  } catch (e) {
    console.error("Error in saveBookingNote:", e);
    next(e);
  }
};

const getBookingNotesList = async(req, res, next) => {
    try {
        const schema = Joi.object({
            bo_id: Joi.number().required(),
        });
 const { error, value } = schema.validate(req.body, { abortEarly: false });


 if (error) {
      const errors = error.details.map(el => el.message);
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: errors,
      });
    }


    const bookingList = await BookingNotes.findAll({
      where: { bo_id: value.bo_id },
      order: [["added_on", "DESC"]],
    });

    if (!bookingList.length) {
      return res.status(200).json({
        status: true,
        message: "No booking notes found",
        data: [],
      });
    }

    return res.status(200).json({
      status: true,
      message: "Booking notes list retrieved",
      data: bookingList,
    });

  } catch (e) {
    console.error("Error in getBookingNotesList:", e);
    next(e);
    }
}


const getBookingDetails = async (req, res, next) => {
  try {
    const schema = Joi.object({
      booking_id: Joi.number().required(),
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

    let booking = null;

    let bookingData = await Booking.findOne({
      where: {
        bo_id: value.booking_id,
      },
    });

    if (!bookingData) {
      return res.status(200).json({
        status: false,
        message: "Booking Not Found!",
      });
    }

    if (bookingData.bo_type == "esim") {
      booking = await Booking.findOne({
        where: {
          bo_id: value.booking_id,
        },
        include: [
          {
            attributes: ["user_id", "user_fname", "user_lname", "user_company_name","user_role"],
            model: User,
            as: "users",
            // include: [
            //   {
            //     model: User,
            //     as: "PartnerAgent",
            //     attributes: ["user_id", "user_fname", "user_lname", "user_company_name"],
            //   },
            // ],
          },
          {
            model: EsimBooking,
            as: "esimBooking",
           
          }
        ],
      });

    } else if (bookingData.bo_type == "ferry") {
      booking = await Booking.findOne({
        where: {
          bo_id: value.booking_id,
        },
        include: [
          {
            attributes: ["user_id", "user_fname", "user_lname", "user_company_name","user_role"],
            model:User,
            as: "users",
            // include: [
            //   {
            //     model: User,
            //     as: "PartnerAgent",
            //     attributes: ["user_id", "user_fname", "user_lname", "user_company_name"],
            //   },
            // ],
          }, 
          
          // {
          //   attributes: ["op_id", "op_name", "op_company_name", "op_currency"],
          //   model: Operator,
          //   as: "operator",
          // },
          // {
          //   attributes: ["bl_id", "bl_log_type", "bl_msg", "createdAt"],
          //   model: BookingLogs,
          //   as: "bookingLogs",
          //   include: {
          //     attributes: ["user_fname", "user_lname", "user_id"],
          //     model: Users,
          //     as: "user",
          //   },
          // },
          // {
          //   model: BookingsAddons,
          //   as: "addons",
          //   include: {
          //     model: TransferServices,
          //     as: "addon",
          //   },
          // },
        ],
      });
      // const ferryBooking = await FerryBooking.findOne({
      //   where: {
      //     bo_id: booking.bo_id,
      //   },
      // });

      booking = {
        ...booking.toJSON(),
        // ferryBooking,
      };
    } else {
      booking = await Booking.findOne({
        where: {
          bo_id: value.booking_id,
        },
        include: [
          {
            attributes: ["user_id", "user_fname", "user_lname", "user_company_name","user_role"],
            model: User,
            as: "users",
            // include: [
            //   {
            //     model: User,
            //     as: "PartnerAgent",
            //     attributes: ["user_id", "user_fname", "user_lname", "user_company_name"],
            //   },
            // ],
          },
          // {
          //   attributes: ["ve_id", "ve_class", "ve_nick_name"],
          //   model: Vehicle,
          //   as: "vehicle",
          // },
          // {
          //   attributes: [
          //     ["ci_id", "id"],
          //     ["ci_pretty_name", "name"],
          //   ],
          //   model: City,
          //   as: "city",
          // },
          // {
          //   attributes: ["op_id", "op_name", "op_company_name", "op_currency"],
          //   model: Operator,
          //   as: "operator",
          // },
          // {
          //   attributes: ["bl_id", "bl_log_type", "bl_msg", "createdAt"],
          //   model: BookingLogs,
          //   as: "bookingLogs",
          //   include: {
          //     attributes: ["user_fname", "user_lname", "user_id"],
          //     model: Users,
          //     as: "user",
          //   },
          // },
          // {
          //   model: BookingsAddons,
          //   as: "addons",
          //   include: {
          //     model: TransferServices,
          //     as: "addon",
          //   },
          // },
          // {
          //   attributes: ["id", "amend_fields", "new_fare_currency", "new_fare", "status", "agent_status"],
          //   model: TransfersAmendmentRequest,
          //   as: "transferAmendmentRequests",
          // },

        ],
      });
    }

    if (!booking) {
      return res.status(200).json({
        status: false,
        message: "Booking Not Found!",
      });
    }

    return res.status(200).json({
      status: true,
      message: "Booking Details Found",
      data: booking,
    });
  } catch (e) {
    next(e);
  }
};


const updateBooking = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const schema = Joi.object({
      booking_id: Joi.string().required(),
      agent_id: Joi.number().required(),
      booking_type: Joi.string()
        .required()
        .valid("oneway", "return", "rental", "experience"),
      from: Joi.string().when("booking_type", {
        is: "oneway" || "return",
        then: Joi.required(),
        otherwise: Joi.optional(),
      }),
      to: Joi.string().when("booking_type", {
        is: "oneway" || "return",
        then: Joi.required(),
        otherwise: Joi.optional(),
      }),
      city_id: Joi.number().required(),
      rental_city: Joi.string().when("booking_type", {
        is: "rental",
        then: Joi.required(),
        otherwise: Joi.optional(),
      }),
      hours: Joi.number().when("booking_type", {
        is: "rental",
        then: Joi.required(),
        otherwise: Joi.optional(),
      }),
      booking_date: Joi.string().required(),
      booking_time: Joi.string().required(),
      return_date: Joi.string(),
      return_time: Joi.string(),
      guest_details: Joi.object().keys({
        name: Joi.string().required(),
        phone: Joi.string().required(),
      }),
      //comments: Joi.string(),
      total_passenger: Joi.number().when("booking_type", {
        is: "oneway" || "return" || "rental",
        then: Joi.required(),
        otherwise: Joi.optional(),
      }),
      luggage: Joi.number().when("booking_type", {
        is: "oneway" || "return" || "rental",
        then: Joi.required(),
        otherwise: Joi.optional(),
      }),
      adults: Joi.number().when("booking_type", {
        is: "experience",
        then: Joi.required(),
        otherwise: Joi.optional(),
      }),
      children: Joi.number().when("booking_type", {
        is: "experience",
        then: Joi.required(),
        otherwise: Joi.optional(),
      }),
      vehicle_id: Joi.number().when("booking_type", {
        is: "oneway" || "return" || "rental",
        then: Joi.required(),
        otherwise: Joi.optional(),
      }),
      file: Joi.string(),
      currency: Joi.string().required(),
      amount: Joi.number().required(),
      assign_amount: Joi.number(),
      flight_details: Joi.string().when("booking_type", {
        is: "oneway" || "return" || "rental",
        then: Joi.required(),
        otherwise: Joi.optional(),
      }),
      status: Joi.number().required(),
      pickup_point: Joi.string().when("booking_type", {
        is: "rental",
        then: Joi.required(),
        otherwise: Joi.optional().allow(null, ""),
      }),
      reference_number: Joi.string().optional(),
      flag: Joi.boolean().default(false),
      loss_assign_reason: Joi.string().when("flag", {
        is: true,
        then: Joi.required(),
        otherwise: Joi.optional(),
      }),
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });
    if (error) {
      var errors = [];
      errors = error.details.map((el) => el.message);
      await t.rollback();
      return res.status(422).json({
        status: false,
        message: "validation error",
        data: errors,
      });
    }
    console.log("Flag:", value.flag);
    console.log("Assign_Reason:", value.loss_assign_reason);
    console.log("Assign_amount:", value.assign_amount);
    console.log("Fare:", value.amount)
    console.log("Fare Currency:", value.currency);
    var bookingData = await Booking.findOne({
      where: {
        bo_id: value.booking_id,
      },
    });

    var PastBookingData = bookingData;

    if (!bookingData) {
      await t.rollback();
      return res.status(200).json({
        status: false,
        message: "Invalid Booking",
      });
    }

    //check if agent changed
    var agentChanged = false;

    if (value.agent_id != bookingData.bo_ag_id) {
      agentChanged = true;
    }

    //check if booking made by admin
    if (agentChanged == true && bookingData.bo_booked_by != "admin") {
      return res.status(200).json({
        status: false,
        message: "Cannot change Agent",
      });
    }

    //check if city is changed
    if (value.booking_type == "rental") {
      if (
        bookingData.bo_city != value.city_id ||
        bookingData.bo_vehicle_id != value.vehicle_id ||
        bookingData.bo_fare != value.amount ||
        bookingData.bo_currency != value.currency
      ) {
        bookingData.bo_quotation_id = 0;
        bookingData.bo_child_id = 0;
        bookingData.bo_from = value.rental_city;
        bookingData.bo_city = value.city_id;
        bookingData.bo_vehicle_id = value.vehicle_id;
        bookingData.bo_fare = value.amount;
        bookingData.bo_currency = value.currency;
      }
      bookingData.bo_duration = value.hours;
      bookingData.bo_from = value.pickup_point;
    } else if (
      value.booking_type == "oneway" ||
      value.booking_type == "return"
    ) {
      if (
        bookingData.bo_from != value.from ||
        bookingData.bo_to != value.to ||
        bookingData.bo_vehicle_id != value.vehicle_id ||
        bookingData.bo_fare != value.amount ||
        bookingData.bo_currency != value.currency ||
        bookingData.bo_city != value.city_id
      ) {
        console.log("city update", value.city_id);
        bookingData.bo_quotation_id = 0;
        bookingData.bo_child_id = 0;
        bookingData.bo_from = value.from;
        bookingData.bo_destination = value.to;
        bookingData.bo_vehicle_id = value.vehicle_id;
        bookingData.bo_fare = value.amount;
        bookingData.bo_currency = value.currency;
        bookingData.bo_city = value.city_id;
      }
    }

    if (value.booking_type == "experience") {
      bookingData.bo_adults = value.adults;
      bookingData.bo_child = value.children;
    } else {
      bookingData.bo_passenger_count = value.total_passenger;
      bookingData.bo_luggage = value.luggage;
    }

    if (value.booking_type == "oneway" || value.booking_type == "return") {
      bookingData.bo_extra_info = {
        ...bookingData.bo_extra_info,
        flight_number: value.flight_details,
      };
      bookingData.changed("bo_extra_info", true);
    }

    bookingData.bo_booking_date = value.booking_date;
    bookingData.bo_booking_time = value.booking_time;
    if (value.return_date) {
      bookingData.bo_return_date = value.return_date;
    }
    if (value.return_time) {
      bookingData.bo_return_time = value.return_time;
    }
    bookingData.bo_guest_name = value.guest_details.name;
    bookingData.bo_guest_phone = value.guest_details.phone;
    bookingData.bo_status = value.status;
    bookingData.bo_partner_ref_id = value.reference_number;

    if (value.operator_id) {
      let isSameCurrency = true;
      let isSameAmount = true;
      if (value.operator_id != bookingData.bo_op_id) {
        //check if operator is valid and active

        var OperatorData = await Operator.findOne({
          where: {
            op_id: value.operator_id,
            op_status: true,
          },
        });
        if (!OperatorData) {
          return res.status(200).json({
            status: false,
            message: "Invalid Operator",
          });
        }
        isSameCurrency = bookingData.bo_assigned_currency === OperatorData.op_currency;
        isSameAmount = bookingData.bo_assigned_price === value.assign_amount;

        bookingData.bo_op_id = value.operator_id;
        bookingData.bo_assigned_price = value.assign_amount;
        bookingData.bo_loss_assign_reason = value.loss_assign_reason;
        bookingData.bo_assigned_currency = OperatorData.op_currency;
        bookingData.bo_status = 8; // make status assigned

        //add booking log
        await BookingLogs.create(
          {
            bl_bo_id: bookingData.bo_id,
            bl_log_type: 2,
            bl_usr_id: req.user.user_id,
            bl_msg:
              "This booking is assigned to " +
              OperatorData.op_name +
              " - " +
              OperatorData.op_city,
          },
          { transaction: t },
        );

        //call webhook if needed
        let agentDetails = await Agent.findOne({
          where: {
            ag_id: bookingData.bo_ag_id
          }
        })

        if (agentDetails) {
          if (agentDetails.ag_booking_webhook) {
            BookingUpdateWebhook(bookingData, "status", agentDetails.ag_booking_webhook);
          }
        }
      } else {
        isSameAmount = bookingData.bo_assigned_price === value.assign_amount;

        bookingData.bo_assigned_price = value.assign_amount;
        bookingData.bo_loss_assign_reason = value.loss_assign_reason;
      }

      if (value.assign_amount) {

        console.log("IssameAmount:", isSameAmount);
        console.log("IsSameCurrency:", isSameCurrency);

        if (!isSameAmount || !isSameCurrency) {

          const converted = await convertCurrency(
            bookingData.bo_assigned_currency,
            bookingData.bo_currency,
            value.assign_amount,
          );
          console.log("convertedPrice:", converted);
          console.log("assigned Currency:", bookingData.bo_assigned_currency);
          console.log("Value.flag:", value.flag);
          console.log("Value.amount", value.amount);
          if (!value.flag && converted > value.amount) {
            await t.rollback();
            return res.status(400).json({
              status: false,
              code: "ASSIGN_HIGH",
              message: "Assigned fare exceeds fare. Reason required.",
            });
          }
          bookingData.bo_loss_assign_reason = value.loss_assign_reason ?? null;
          bookingData.bo_converted_assign_fare = converted;
        }
      }
    }

    await BookingLogs.create(
      {
        bl_bo_id: bookingData.bo_id,
        bl_log_type: 1,
        bl_usr_id: req.user.user_id,
        bl_msg: "This booking is updated",
        bl_additional_data: {
          bookingBeforeData: PastBookingData,
          bookingUpdatedData: bookingData,
        },
      },
      { transaction: t },
    );

    console.log("Updating Booking");
    bookingData.updatedAt = new Date();
    await bookingData.save({ transaction: t });

    await t.commit();

    return res.status(200).json({
      status: true,
      message: "Booking Updated",
    });
  } catch (e) {
    console.log(e);
    await t.rollback();
    next(e);
  }
};


const updateBookingStatus = async (req, res, next) => {
  try {
    const schema = Joi.object({
      booking_id: Joi.string().required(),
      status: Joi.number().required().valid(6, 3),
      refundAmt: Joi.number().when("status", {
        is: 3,
        then: Joi.required(),
        otherwise: Joi.optional(),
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

    var bookingData = await Booking.findOne({
      where: {
        bo_id: value.booking_id,
      },
    });

    bookingData.bo_status = value.status;
    await bookingData.save();

    if (value.status == 6) {
      //log no show
      await BookingLogs.create({
        bl_bo_id: bookingData.bo_id,
        bl_log_type: 4,
        bl_usr_id: req.user.user_id,
        bl_msg: "This booking is marked as No Show ",
      });
    } else if (value.status == 3) {
      //log cancel booking
      await BookingLogs.create({
        bl_bo_id: bookingData.bo_id,
        bl_log_type: 3,
        bl_usr_id: req.user.user_id,
        bl_msg: "This booking is cancelled ",
      });

      //create refund transcation
      if (value.refundAmt > 0) {
        await BookingRefund.create({
          bo_id: bookingData.bo_id,
          bo_booking_id: bookingData.bo_booking_id,
          amount: value.refundAmt, // Replace with actual amount
          currency: bookingData.bo_currency,
          status: 0,
        });
      }
    }

    let agentDetails = await Agent.findOne({
      where: {
        ag_id: bookingData.bo_ag_id
      }
    })

    if (agentDetails) {
      if (agentDetails.ag_booking_webhook) {
        BookingUpdateWebhook(bookingData, "status", agentDetails.ag_booking_webhook);
      }
    }

    return res.status(200).json({
      status: true,
      message: "Booking Updated",
    });
  } catch (e) {
    next(e);
  }
};


const bookingCancellationCharges = async (req, res, next) => {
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

    var bookingData = await Booking.findOne({
      where: {
        bo_id: value.booking_id,
      },
    });

    var hoursLeft = await HoursBeforeBooking(
      bookingData.bo_booking_date,
      bookingData.bo_booking_time,
    );

    console.log("cancellation hours", hoursLeft);
    if (hoursLeft <= 0) {
      return res.status(200).json({
        status: false,
        message: "Cancellation not allowed",
      });
    }

    console.log("id", bookingData);
    var cancelPolicy = await Policy.findOne({
      where: {
        po_id: bookingData.cancellation_policy_id,
      },
      include: {
        as: "threshold",
        model: PolicyThreshold,
        limit: 1,
        order: literal(`ABS(${hoursLeft} - pt_hours)`),
        where: {
          pt_hours: { [Op.lte]: hoursLeft },
        },
      },
    });

    if (!cancelPolicy) {
      return res.status(200).json({
        status: false,
        message: "Cancellation not allowed",
      });
    }

    let targetTime = moment(
      bookingData.bo_booking_date + " " + bookingData.bo_booking_time,
    );
    let diff = moment.duration(targetTime.diff(moment()));
    let timeLeft = `${diff.days()} day${diff.days() !== 1 ? "s" : ""
      } ${diff.hours()} hour${diff.hours() !== 1 ? "s" : ""
      } ${diff.minutes()} min`;

    var bookingAmt = bookingData.bo_fare;
    var charge = 0,
      refundAmt = 0;

    if (!cancelPolicy.threshold) {
      charge = bookingAmt;
    } else {
      var type = cancelPolicy.threshold[0].pt_charge_type;
      console.log(type);
      if (type == 0) {
        charge = cancelPolicy.threshold[0].pt_charge;
        console.log(charge);
      } else {
        var percentage = cancelPolicy.threshold[0].pt_charge;
        charge = (percentage / 100) * bookingAmt;
      }
    }
    refundAmt = bookingAmt - charge;

    var obj = {
      description: cancelPolicy.po_description,
      charge: charge,
      refundAmt: refundAmt < 0 ? 0 : refundAmt,
      timeLeft: timeLeft,
      currency: bookingData.bo_currency,
    };
    return res.status(200).json({
      status: true,
      message: "Cancellation Details Fetched!",
      data: obj,
    });
  } catch (e) {
    next(e);
  }
};


const updateBookingPayment = async (req, res, next) => {
  const t = await sequelize.transaction();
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

    var bookingData = await Booking.findOne({
      where: {
        bo_id: value.booking_id,
      },
    });

    var agentData = await Agent.findOne({
      where: {
        ag_id: bookingData.bo_ag_id,
      },
    });

    var WalletData = await Wallet.findOne({
      where: {
        wa_ag_id: agentData.ag_id,
      },
    });

    if (!WalletData) {
      return res.status(200).json({
        status: false,
        message: "wallet not found",
      });
    }

    var paymentAmount = await convertCurrency(
      bookingData.bo_currency,
      agentData.ag_currency,
      bookingData.bo_fare,
    );

    if (paymentAmount > WalletData.wa_amount_balance) {
      return res.status(200).json({
        status: false,
        message: "Insufficient fund",
      });
    }

    //deduct amount from wallet
    WalletData.wa_amount_balance = WalletData.wa_amount_balance - paymentAmount;
    await WalletData.save({ transaction: t });

    //   //create wallet transaction
    await WalletTransaction.create(
      {
        wat_wa_id: WalletData.wa_id,
        wat_amount: bookingData.bo_fare,
        wat_type: "debit",
        wat_ref_id: bookingData.bo_id,
        wat_currency: bookingData.bo_currency,
        wat_narration: "BOOKING_CREATED_" + bookingData.bo_booking_id,
      },
      { transaction: t },
    );

    const bookingToUpdate = await Booking.findByPk(bookingData.bo_id, {
      transaction: t,
    });

    // Update the record
    if (bookingToUpdate) {
      bookingToUpdate.bo_payment_status = 1;
      bookingToUpdate.bo_payment_type = "wallet";
      await bookingToUpdate.save({ transaction: t });

      await t.commit();
      return res.status(201).json({
        status: true,
        message: "Booking created!",
      });
    } else {
      await t.rollback();
      return res.status(500).json({
        status: false,
        message: "Unable to create booking",
      });
      console.log("Booking record not found.");
    }
  } catch (e) {
    await t.rollback();
    next(e);
  }
};

const getAllInvoiceBookings = async (req, res, next) => {
  try {
    const schema = Joi.object({
      page: Joi.number().required(),
      limit: Joi.number().required(),
      search: Joi.string().allow(null, ""),
      period: Joi.string(),
      startDate: Joi.string().optional(),
      endDate: Joi.string().optional(),
      booking_type: Joi.string().optional(),
      city: Joi.number().optional(),
      agent: Joi.number().optional(),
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
      bo_status: 5,
    };

    if (value.search) {
      whereClause = {
        ...whereClause,
        bo_booking_id: {
          [Op.like]: `%${value.search}%`,
        },
      };
    }

    if (value.period) {
      if (value.period == "today") {
        whereClause = {
          ...whereClause,
          bo_booking_date: moment().format("YYYY-MM-DD"),
        };
        console.log("Date", moment().format("DD-MM-YYYY"));
      } else if (value.period == "tommorrow") {
        whereClause = {
          ...whereClause,
          bo_booking_date: moment().add(1, "days").format("YYYY-MM-DD"),
        };
        console.log("Date", moment().add(1, "days").format("DD-MM-YYYY"));
      }
    }

    if (value.booking_type) {
      whereClause = {
        ...whereClause,
        bo_type: value.booking_type,
      };
    }

    if (value.city) {
      whereClause = {
        ...whereClause,
        bo_city: value.city,
      };
    }

    if (value.agent) {
      whereClause = {
        ...whereClause,
        bo_ag_id: value.agent,
      };
    }

    if (value.startDate && value.endDate) {
      whereClause = {
        ...whereClause,
        bo_booking_date: {
          [Op.between]: [value.startDate, value.endDate],
        },
      };
    }

    const bookings = await Booking.findAll({
      attributes: ["bo_id", "bo_booking_id", "bo_currency", "bo_fare"],
      where: whereClause,
      limit: value.limit,
      offset: value.limit * (value.page - 1),
      include: [
        {
          model: Agent,
          as: "agent", // Use the alias specified in the model association
          attributes: ["ag_id", "ag_first_name", "ag_last_name"], // Include relevant fields from Agent model,
          required: true,
        },
        {
          model: Invoice,
          as: "invoice",
          attributes: ["id", "invoice_url", "invoice_id"],
        },
      ],
      order: [["bo_id", "DESC"]],
    });

    var total_count = await Booking.count({
      where: whereClause,
    });

    res.status(200).json({
      status: true,
      message: "Bookings with agent details retrieved successfully!",
      data: {
        list: bookings,
        total_count: total_count,
      },
    });
  } catch (error) {
    next(error);
  }
};


const generateInvoice = async (req, res, next) => {
  try {
    const schema = Joi.object({
      booking_id: Joi.number().required(),
      company_id: Joi.number().required(),
      tax_id: Joi.number().required(),
      inclusive: Joi.boolean().optional().allow("", null),
      vendor_amount: Joi.number().required(),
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

    const Companies = [
      {
        id: 1,
        country: "India",
        name: "Leamigo Technologies",
        address:
          "A3, Execube, Noida Sector 4,,Delhi, Uttarakhand, India - 201301",
        gst: "05AAJFL8805H1Z7",
        pan: "AAJFL8805H",
        email: "amigo@leamigo.com",
        taxes: [
          {
            id: 1,
            name: "Flat 5%",
            percentage: 5,
            allowExclusion: true,
          },
          {
            id: 2,
            name: "Service GST",
            percentage: 18,
          },
          {
            id: 3,
            name: "Export Invoice",
            percentage: 0,
          },
        ],
      },
      {
        id: 2,
        country: "USA",
        name: "Leamigo Technologies, Ltd.",
        address: "10601 Clarence Drive Frisco, TX 75033 United States",
        vat: "NA",
        email: "amigo@leamigo.com ",
        taxes: [
          {
            id: 3,
            name: "Export Invoice",
            percentage: 0,
          },
        ],
      },
      {
        id: 3,
        country: "UAE",
        name: "LE A M I G O TECHNOLOGIES L.L.C",
        address:
          "Office 203-A6, SEDDIQ ALKAZEM BUILDING (133-251), Hor Al Anz East, Dubai, United Arab Emirates",
        vat: "NA",
        email: "amigo@leamigo.com ",
        taxes: [
          {
            id: 1,
            name: "Flat 5%",
            percentage: 5,
            allowExclusion: true,
          },
          {
            id: 3,
            name: "Export Invoice",
            percentage: 0,
          },
        ],
      },
    ];

    var companyData = Companies.find((el) => el.id == value.company_id);

    if (!companyData) {
      return res.status(200).json({
        status: false,
        message: "Invalid Company",
      });
    }

    var bookingData = await Booking.findOne({
      where: { bo_id: value.booking_id },
      include: {
        model: Agent,
        as: "agent",
        required: true,
      },
    });

    if (!bookingData) {
      return res.status(200).json({
        status: false,
        message: "Invalid Booking",
      });
    }

    var agent_currency = bookingData.agent.ag_currency;
    // console.log(bookingData);
    var fare = await convertCurrency(
      bookingData.bo_currency,
      agent_currency,
      bookingData.bo_fare,
    );
    var assign_amount = await convertCurrency(
      bookingData.bo_assigned_currency,
      agent_currency,
      bookingData.bo_assigned_price,
    );

    var margin_amount = fare - assign_amount;

    if (margin_amount < 0) {
      margin_amount = 0;
    } else {
      margin_amount = parseFloat(margin_amount).toFixed(2);
    }

    var tax_data = companyData.taxes.find((el) => el.id == value.tax_id);
    if (tax_data.id == 2) {
      var vendor_amount = await convertCurrency(
        "USD",
        agent_currency,
        value.vendor_amount,
      );
      margin_amount = fare - vendor_amount;
    }
    let netAmount, taxAmount, totalAmount;

    let taxPercentage = tax_data.percentage;

    if (tax_data.id == 3) {
      netAmount = margin_amount;
      taxAmount = 0;
      totalAmount = margin_amount;
    } else {
      if (tax_data.allowExclusion) {
        if (value.inclusive) {
          // Calculate the net amount (excluding tax) when tax is included in the amount
          netAmount = margin_amount / (1 + taxPercentage / 100);
          taxAmount = parseFloat(margin_amount) - parseFloat(netAmount);
          totalAmount = margin_amount;
        } else {
          // Calculate the tax and total amount when tax is not included in the amount
          netAmount = margin_amount;
          taxAmount = (margin_amount * taxPercentage) / 100;
          totalAmount = parseFloat(netAmount) + parseFloat(taxAmount);
          console.log("excluding", netAmount, taxAmount, totalAmount);
        }
      } else {
        // Calculate the net amount (excluding tax) when tax is included in the amount
        netAmount = margin_amount / (1 + taxPercentage / 100);
        taxAmount = parseFloat(margin_amount) - parseFloat(netAmount);
        totalAmount = margin_amount;
      }
    }

    netAmount = parseFloat(netAmount).toFixed(2);
    taxAmount = parseFloat(taxAmount).toFixed(2);
    totalAmount = parseFloat(totalAmount).toFixed(2);

    var lastInvoice = await Invoice.findOne({
      order: [["id", "DESC"]],
    });

    var sequence = 1;
    if (lastInvoice) {
      console.log("invoice", lastInvoice);
      sequence += lastInvoice.id;
    }

    var invoice_number = await generateInvoiceNumber(sequence);

    var invoice_data = {
      invoice_number: invoice_number,
      invoice_date: moment().format("MMM DD YYYY"),
      due_date: moment().add(7, "days").format("MMM DD YYYY"),
      billed_from: companyData,
      billed_to: {
        name: bookingData.agent.ag_company_name,
        address: bookingData.agent.ag_company_name,
        gst: bookingData.agent.ag_gst_number,
        //pan : ,
        email: bookingData.agent.ag_email,
      },
      items: [
        {
          item_name: "Transfer Booking",
          gst_rate: tax_data.percentage + "%",
          quantity: 1,
          rate: agent_currency + " " + netAmount,
          amount: agent_currency + " " + netAmount,
          tax: agent_currency + " " + taxAmount,
          total: agent_currency + " " + totalAmount,
        },
      ],
      words: await convertNumberToWords(totalAmount, "dollars", "cents"),
      amount: agent_currency + " " + netAmount,
      tax: agent_currency + " " + taxAmount,
      total: agent_currency + " " + totalAmount,
    };

    var _basePath = "file:///" + __dirname + "\\public\\";
    console.log("path", "file:///" + process.cwd() + "/public/images/");
    let options = {
      format: "A4",
      //path: "public/invoice.pdf",
      printBackground: true,
      base: "file:///" + process.cwd() + "/public/images/",
    };
    // Example of options with args //
    // let options = { format: 'A4', args: ['--no-sandbox', '--disable-setuid-sandbox'] };
    const path = require("path");
    const basePath = path.resolve("./");
    const emailTemplatePath = path.join(basePath, "views", "invoice.ejs");
    const emailTemplate = fs.readFileSync(emailTemplatePath, "utf-8");
    const html = ejs.render(emailTemplate, invoice_data);

    let file = { content: html };
    html_to_pdf
      .generatePdf(file, options)
      .then(async (pdfBuffer) => {
        var uploadFileResponse = await uploadFile(
          "invoices/" + invoice_number,
          pdfBuffer,
          "application/pdf",
        );

        if (uploadFileResponse.status == true) {
          await Invoice.create({
            invoice_id: invoice_number,
            booking_id: value.booking_id,
            invoice_url: uploadFileResponse.url,
          });
          console.log("PDF Buffer:-", pdfBuffer);
          //res.send(html_to_pdf);
          res.status(200).json({
            status: true,
            message: "Invoice Generated",
          });
        } else {
          res.status(200).json({
            status: false,
            message: "Unable to create Invoice",
          });
        }
      })
      .catch((e) => {
        console.log(e);
      });

    console.log(invoice_data);
  } catch (error) {
    next(error);
  }
};

const createCustomBooking = async (req, res, next) => {
  try {
    const schema = Joi.object({
      id: Joi.number(),
      agent_id: Joi.number().required(),
      booking_type: Joi.string().required(),
      city: Joi.object().keys({
        id: Joi.number().required(),
        name: Joi.string().required(),
      }),
      package_details: Joi.string().required(),
      booking_date: Joi.string().required(),
      booking_time: Joi.string().required(),
      guest_details: Joi.object().keys({
        name: Joi.string().required(),
        phone: Joi.string().required(),
      }),
      comments: Joi.string(),
      currency: Joi.string().required(),
      amount: Joi.string().required(),
      reference_number: Joi.string().optional(),
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });
    if (error) {
      var errors = [];
      errors = error.details.map((el) => el.message);
      await t.rollback();
      return res.status(422).json({
        status: false,
        message: "validation error",
        data: errors,
      });
    }

    var payload = {
      agent_id: value.agent_id,
      // booking_id: "LMG" + booking_rand_id,
      guest_name: req.body.guest_details.name,
      guest_phone: req.body.guest_details.phone,
      amount: value.amount,
      type: value.booking_type,
      notes: value.comments,
      date: value.booking_date,
      time: value.booking_time,
      currency: value.currency,
      agent_reference_id: value.reference_number,
      city_id: value.city.id,
      package_details: value.package_details,
    };

    if (value.id) {
      await CustomBooking.update(payload, {
        where: {
          id: value.id,
        },
      });
    } else {
      var booking_rand_id =
        Math.floor(Math.random() * (9 * Math.pow(10, 5))) + Math.pow(10, 5);
      payload.booking_id = booking_rand_id;
      await CustomBooking.create(payload);
    }

    return res.status(200).json({
      status: true,
      message: "Custom Booking Created!",
    });
  } catch (e) {
    console.log(e);
    next(e);
  }
};


const getAllCustomBookings = async (req, res, next) => {
  try {
    const schema = Joi.object({
      page: Joi.number().required(),
      limit: Joi.number().required(),
      search: Joi.string().allow(null, ""),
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

    var whereClause = {};
    if (value.search) {
      whereClause = {
        ...whereClause,
        [Op.or]: [
          {
            bo_booking_id: {
              [Op.like]: `%${value.search}%`,
            },
          },
          {
            bo_partner_ref_id: {
              [Op.like]: `%${value.search}%`,
            },
          },
        ],
      };
    }

    const [bookings, total_count] = await Promise.all([
      CustomBooking.findAll({
        where: whereClause,
        limit: value.limit,
        offset: value.limit * (value.page - 1),
        include: [
          {
            model: Agent,
            as: "custom_booking_agent", // Use the alias specified in the model association
            attributes: [
              "ag_id",
              "ag_first_name",
              "ag_last_name",
              "ag_email",
              "ag_legal_contract_currency",
              "createdAt",
            ], // Include relevant fields from Agent model,
            required: true,
          },
          {
            model: City,
            as: "custom_booking_city",
            attributes: [
              ["ci_id", "id"],
              ["ci_name", "name"],
            ],
          },
        ],
        order: [["id", "DESC"]],
      }),
      CustomBooking.count({
        where: whereClause,
      }),
    ]);

    res.status(200).json({
      status: true,
      message: "Bookings with agent details retrieved successfully!",
      data: {
        list: bookings,
        total_count: total_count,
      },
    });
  } catch (error) {
    next(error);
  }
};


const getCustomBookingDetails = async (req, res, next) => {
  try {
    const schema = Joi.object({
      booking_id: Joi.number().required(),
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

    var booking = await CustomBooking.findOne({
      where: {
        id: value.booking_id,
      },
      include: [
        {
          attributes: ["ag_id", "ag_first_name", "ag_last_name", "ag_company_name"],
          model: Agent,
          as: "custom_booking_agent",
        },

        {
          attributes: [
            ["ci_id", "id"],
            ["ci_pretty_name", "name"],
          ],
          model: City,
          as: "custom_booking_city",
        },
      ],
    });

    if (!booking) {
      return res.status(200).json({
        status: false,
        message: "Booking Not Found!",
      });
    }

    return res.status(200).json({
      status: true,
      message: "Booking Details Found",
      data: booking,
    });
  } catch (e) {
    next(e);
  }
};


const assignEsimBooking = async (req, res, next) => {
  try {
    const schema = Joi.object({
      booking_id: Joi.number().required(),
      work_order_id: Joi.string().required(),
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

    //check if booking is esim
    let booking = await Booking.findOne({
      where: {
        bo_id: value.booking_id,
        bo_type: "esim",
      },
      include: [
        {
          model: EsimBooking,
          as: "esimBooking",
          required: true,
        },
      ],
    });

    if (!booking) {
      return res.status(200).json({
        status: false,
        message: "Booking Not Found!",
      });
    }

    //check if work order id is valid
    let order = null;
    try {
      order = await axios.get(`https://ppo-api.telna.com/v1/ordering/work-orders/${value.work_order_id}`, {
        headers: {
          "Authorization": `eyJvcmciOiI2Mjg2MWUxZmY4YjU3ZDAwMDEzNmI1NjkiLCJpZCI6IjFjNjg5MDdkOTRhYTRkMzVhNDYxMGI0YWIzMGIxNmZhIiwiaCI6Im11cm11cjY0In0=`
        }
      })
    } catch (e) {
      console.log(e);
      return res.status(200).json({
        status: false,
        message: "Invalid Work Order ID!",
      });
    }
    console.log("status", order.status)

    if (order.status != 200) {
      return res.status(200).json({
        status: false,
        message: "Invalid Work Order ID!",
      });
    }

    // {
    //   "id": "67dca2a974fde41d3b1aad09",
    //   "customer_ref": "shahzad",
    //   "product": "66b5db0b899f794eccc8008d",
    //   "package": {
    //     "id": "977d01a5-4dd5-4ad9-b2c8-90aaa9eaac0c",
    //     "sim": "8910300000018189280",
    //     "expiry_date": 1745152041000,
    //     "created_date": 1742512810000,
    //     "activated_date": 1742560031000,
    //     "window_activation_start": 1742512810000,
    //     "window_activation_end": 1774048810000,
    //     "status": "ACTIVE",
    //     "voice_usage_remaining": 0,
    //     "data_usage_remaining": 10737052030,
    //     "sms_usage_remaining": 0,
    //     "time_allowance": 2592000,
    //     "package_template": {
    //       "id": 16177875,
    //       "name": "Saudi Arabia-10 GB 30 Days",
    //       "voice_usage_allowance": 0,
    //       "data_usage_allowance": 10737418240,
    //       "sms_usage_allowance": 0,
    //       "time_allowance": {
    //         "unit": "SECOND",
    //         "duration": 2592000
    //       },
    //       "activation_type": "AUTO",
    //       "activation_time_allowance": 31536000,
    //       "date_earliest_available": 1710699403000,
    //       "date_latest_available": 2057768203000,
    //       "date_earliest_activation": 1710699403000,
    //       "supported_countries": [
    //         "SAU"
    //       ]
    //     }
    //   },
    //   "euicc_profile": {
    //     "iccid": "8910300000018189280",
    //     "imsi": "310840104473768",
    //     "state": "ENABLED",
    //     "last_operation_date": 1742524162523,
    //     "activation_code": "LPA:1$consumer.e-sim.global$TN202404151220444589FD31",
    //     "reuse_remaining_count": 5,
    //     "reuse_enabled": true,
    //     "profile_reuse_policy": {
    //       "reuse_type": "SAME_EID_MID",
    //       "max_count": 5
    //     },
    //     "cc_required": false,
    //     "release_date": 1713265071213,
    //     "eid": "89049032007408882600203546222427"
    //   },
    //   "sim_registry": {
    //     "iccid": "8910300000018189280",
    //     "sim_status": "in_service",
    //     "provisioned_date": 1716296739000,
    //     "sim_type": 75
    //   },
    //   "created_date": 1742512809656,
    //   "status": "SHIPPED",
    //   "updated_date": 1742512810226
    // }

    let orderData = order.data;

    let data_usage_remaining_in_mb = orderData.package.data_usage_remaining / 1024 / 1024;
    let updatedBooking = await EsimBooking.update({
      work_order_id: value.work_order_id,
      iscc_code: orderData.sim_registry.iccid,
      expiry_date: new Date(orderData.package.expiry_date),
      activated_date: new Date(orderData.package.activated_date),
      status: orderData.package.status,
      data_usage_remaining: data_usage_remaining_in_mb,
      activation_code: orderData.euicc_profile.activation_code,
    }, {
      where: {
        bo_id: value.booking_id,
      },
    });

    return res.status(200).json({
      status: true,
      message: "Esim Booking Assigned!",
    });



  } catch (e) {
    next(e);
  }
};


const updateTransferAmendmentRequest = async (req, res, next) => {
  try {
    const schema = Joi.object({
      request_id: Joi.number().integer().positive().required(),
      booking_id: Joi.number().integer().positive().required(),
      status: Joi.string().valid('approved', 'rejected').required(),
      fare: Joi.number().positive().when('status', {
        is: 'approved',
        then: Joi.required(),
        otherwise: Joi.optional()
      }),
      currency: Joi.string().length(3).uppercase().when('status', {
        is: 'approved',
        then: Joi.required(),
        otherwise: Joi.optional()
      })
    });

    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
      convert: true
    });

    if (error) {
      const errors = error.details.map(detail => detail.message);
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: errors,
      });
    }

    const amendmentRequest = await TransfersAmendmentRequest.findOne({
      where: {
        id: value.request_id,
        bo_id: value.booking_id
      },
    });

    if (!amendmentRequest) {
      return res.status(404).json({
        status: false,
        message: "Amendment request not found",
      });
    }

    if (amendmentRequest.status && amendmentRequest.status !== 'pending') {
      return res.status(200).json({
        status: false,
        message: `Amendment request already ${amendmentRequest.status}`,
      });
    }

    // Update amendment request
    amendmentRequest.status = value.status;

    if (value.status === 'approved') {
      amendmentRequest.new_fare_currency = value.currency;
      amendmentRequest.new_fare = value.fare;
    }

    await amendmentRequest.save();

    // Calling agent webhook
    let booking = await Booking.findOne({
      where: {
        bo_id: value.booking_id
      }
    });

    let agent = await Agent.findOne({
      where: {
        ag_id: booking.bo_ag_id
      }
    })

    console.log("webhook", agent.ag_id, agent.ag_booking_webhook);


    //send webhook request
    if (agent.ag_booking_webhook) {
      BookingUpdateWebhook({
        bo_booking_id: booking.bo_booking_id,
        bo_partner_ref_id: booking.bo_partner_ref_id,
        amend_request_id: value.request_id,
        amend_request_status: value.status,
        amendment_details: {
          total_fare: value.fare,
          currency: value.currency
        }
      }, "amend_request", agent.ag_booking_webhook)
    }

    return res.status(200).json({
      status: true,
      message: "Amendment request updated successfully",
      data: {
        request_id: value.request_id,
        status: value.status
      }
    });

  } catch (error) {
    console.error('Update amendment request error:', error);
    next(error);
  }
};


module.exports = {
  getAllBookingsWithAgents,

  dashboardStats,
  locationSearchGoogle,
  locationCoordinatesGoogle,
  createBooking,
  saveBookingNote,
  getBookingNotesList,
  getBookingDetails,
  updateBooking,
  updateBookingStatus,
  bookingCancellationCharges,
  updateBookingPayment,

  getAllInvoiceBookings,
  generateInvoice,
  createCustomBooking,
  getAllCustomBookings,
  getCustomBookingDetails,
  assignEsimBooking,
  updateTransferAmendmentRequest,
  getAgentsList,
  getAllBookingsWithEmployees,
  getEmployeesList
};
