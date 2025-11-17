const bcrypt = require("bcrypt");
const Wallet = require("../../models/wallet");
const User = require("../../models/users");
const {convertCurrency} = require("../../helpers/currency.helper");
const {sequelize} = require("../../models/index");
const Joi = require("joi");
const WalletTransaction = require("../../models/wallet_transaction");
const {Op} = require("sequelize");
const HotelCity = require("../../models/hotelCities");
const createWalletService = require("../../services/wallet/wallet.service");


const SERVICE_TYPES = [

    "transfer",
    "rental",
    "esim",
    "ferry",
    "hotel"

]

exports.agentDetails = async (req, res, next) => {
    try {
        const schema = Joi.object({
            page:Joi.number().required(),
            limit:Joi.number().required(),
            search:Joi.string().allow("",null),
              status: Joi.string().valid("pending", "requested", "blocked", "active").allow("", null),
              user_id:Joi.number().allow("",null)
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


    let whereClause = {};

    if(value.search) {
        whereClause ={
            [Op.or]:[
                {
                    user_fname:{
                    [Op.like]: `%${value.search}%`,
                    }
                },
                {
                    user_lname:{
                        [Op.like]: `%${value.search}%`,
                    }
                },
                {
                    user_email:{
                        [Op.like]: `%${value.search}%`,  
                    }
                },
                {
                    user_company_name:{
                        [Op.like]: `%${value.search}%`,
                    }
                },
                {
                    createdAt: {
              [Op.like]: `%${value.search}%`,
            },
                }
            ]
        }
    }

    if(value.city){
        whereClause ={
            ...whereClause,
            user_legal_city_name:{
                [Op.like]: `%${value.city}%`,
            },
            user_city_name:{
               [Op.like]: `%${value.city}%`,
            }
        }
    }

    if(value.status){
        whereClause={
            ...whereClause,
            user_account_status:{
                  [Op.like]: `%${value.status}%`,
            }
        }
    }

    if(value.user_id){
        whereClause = {
            ...whereClause,
            user_parent_agent_id:value.user_id
        }
    }


    const {count, rows} = await User.findAndCountAll({
        where:whereClause,
        attributes:[
            "user_id",
            "user_fname",
            "user_lname",
        "user_company_name",
        "user_legal_city_name",
        "user_email",
        "user_account_status",
       ['created_at', 'createdAt']
        ],
        include:[{
            model:Wallet,
            as:"wallet",
          attributes: ["wa_amount_balance","wa_currency"],
        }],
        limit:value.limit,
         offset: value.limit * (value.page - 1),
      order: [["user_id", "DESC"]],
    });

    console.log("Agent List", rows);

    res.status(200).json({
        status:true,
        message:"Agents fetched sucessfully!",
        data:{
            list:rows,
            total:count
        }
    })


    } catch (error) {
        next(error)
    }
}


exports.getAgentDetailById = async(req, res,next) => {
    try {
        const user=  await User.findOne({
            where:{
                user_id:req.params.id
            }
        });

        if(user){
         user.dataValues.master_agent = Boolean(user.dataValues.master_agent);
        }

        if(!user){
            return res.status(404).json({
        status: false,
        message: "Agent not found",
      });
        }

        res.status(200).json({
            status:true,
            message:"Agent details fetched successfully!",
            data:user
        })

        
    } catch (error) {
        next(error)
    }
}

exports.getAgentDocuments = async (req, res, next) => {
    try {
        const {id} = req.query;

        if(!id){
           return res.status(400).json({
        status: false,
        message: "Agent ID is required",
      });
        }


        const user = await User.findOne({
            where:{
                user_id:id,
                attributes: ["user_id", "user_tax_certificate"],
            }
        })
         if (!user) {
      return res.status(404).json({
        status: false,
        message: "Agent not found",
      });
    }


    return res.status(200).json({
      status: true,
      message: "Agent documents fetched successfully",
      data: {
        user_tax_certificate: user.user_tax_certificate || null,
      },
    });

    } catch (error) {
        next(error)
    }
}


