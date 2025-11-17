const bcrypt = require("bcrypt");
const Wallet = require("../../models/wallet");
const User =  require("../../models/users");
const {convertCurrency} = require("../../helpers/currency.helper");
const {sequelize} = require("../../models/index");

const WalletTransaction = require("../../models/wallet_transaction")
const {Op} = require("sequelize");
const HotelCity = require("../../models/hotelCities");
const createWalletService = require("../../services/wallet/wallet.service");
const Joi = require("joi");


const SERVICE_TYPES =[
    "transfer",
    "rental",
    "esim",
    "ferry",
    "hotel"
]


exports.agentDetails = async(req, res, next) =>{
    try {
        const schema =Joi.object({
            page:Joi.number().required(),
            limit:Joi.number().required(),
            search:Joi.string().allow("",null),
            city:Joi.string().allow("",null),
 status: Joi.string().valid("pending", "requested", "blocked", "active").allow("", null),
 user_id:Joi.number().allow("",null)

        })

       const { error, value } = schema.validate(req.body, { abortEarly: false });

       if (error) {
      const errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "validation error",
        data: errors,
      });
    }

    let whereClause ={};

    if(value.search){
         whereClause = {
        [Op.or]: [
          {
            user_fname: {
              [Op.like]: `%${value.search}%`,
            },
          },
          {
            user_lname: {
              [Op.like]: `%${value.search}%`,
            },
          },
          {
            user_email: {
              [Op.like]: `%${value.search}%`,
            },
          },
          {
            ag_company_name: {
              [Op.like]: `%${value.search}%`,
            },
          },
          {
            createdAt: {
              [Op.like]: `%${value.search}%`,
            },
          },
        ],
      };
    }


    } catch (error) {
        
    }
}
