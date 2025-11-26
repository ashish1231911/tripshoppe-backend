const Joi = require("joi");
const User = require("../../../models/users");
const Booking = require("../../../models/booking");
const Wallet =  require("../../../models/wallet");
const WalletTransaction = require("../../../models/wallet_transaction");
const moment = require("moment");
const {Op} = require("sequelize");
const Currency = require("../../../models/currency");
const {getCurrencySymbol} = require("../../../helpers/currency.helper");
const bookingAgentService = require("../../../services/booking/bookingAgent.service");

const {HoursBeforeBooking} = require("../../../helpers/booking.helper");
const {encryptString} = require("../../../helpers/encoder.helper");

const {client} = require("../../../helpers/redis.helper");

const DashboardStats = async (req, res, next) => {
    try {

        var booking_count = await Booking.count({
            where: {
                bo_user_id:req.user.id
            }
        });

        var last_bookings = await Booking.findOne({
            where:{
                bo_user_id:req.user.id,
            },
            order:[["bo_id","DESC"]]
        });

        var wallet = await Wallet.findOne({
            where:{
                wa_user_id:req.user.id
            }
        })

        var lastTransaction = await WalletTransaction.findOne({
            where:{
                wat_wa_id:wallet.wa_id,
            },
            order:[["wat_id","DESC"]]
        });

        if(lastTransaction) {
            var currency = await getCurrencySymbol(lastTransaction.wat_currency);
            var last_transaction = currency + " " + lastTransaction.wat_amount;
        }else{
            var last_transaction = "$ 0";
        }

        var wallet_currency = await getCurrencySymbol(req.user.currency);
        var balance = wallet_currency + " " + wallet.wa_amount_balance;


        return res.status(200).json({
            status:true,
            message:"stats",
            data:{
                bookings : {
                    value:booking_count,
                    last_updated: moment(last_bookings?.updatedAt).format(
                        "DD/MM/YYYY HH:mm",  
                    )
                },
                balance:{
                    value:balance,
                  last_updated: moment(lastTransaction?.updatedAt).format(
            "DD/MM/YYYY HH:mm",
          ),
                },
                last_transaction:{
                    value: last_transaction,
          last_updated: moment(lastTransaction?.updatedAt).format(
            "DD/MM/YYYY HH:mm",
          ),
                }
            }
        })
        
    } catch (error) {
        next(error)
    }
}


const getCurrencyCodes =  async(req, res, next) => {
    try {
        
        const currencyCodes = await Currency.findALl({
            attributes:["cur_code"],
            where:{
                cur_global:true
            }
        }).then((currencies) => currencies.map((currency) => currency.cur_code));


        return res.status(200).json({
            status:true,
            message:"fetched",
            data:currencyCodes
        })

    } catch (error) {
        next(error)
    }
}


module.exports = {
    DashboardStats,
    getCurrencyCodes
}