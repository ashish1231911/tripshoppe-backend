const Wallet = require("../../models/wallet");
const WalletTransaction = require("../../models/wallet_transaction");
const { logger, addModuleTransport } = require("../../helpers/logger.helper");
const {
  convertCurrency,
  getCurrencySymbol,
} = require("../../helpers/currency.helper");
const Joi = require("joi");
const Recharge = require("../../models/recharge");
const { Op } = require("sequelize");

const { default: axios } = require("axios");
const {
  encryptString,
  decryptString,
} = require("../../helpers/encoder.helper");
const PaymentService = require("../../services/payments/payment.service");
const AgentRewardService = require("../../services/agent/AgentReward.service");
const WalletService = require("../../services/agent/wallet.service");
const AgentActiveProgram = require("../../models/agentActiveProgram");
const AgentRewardWalletTransactions = require("../../models/AgentRewardWalletTransactions");

addModuleTransport("wallet");




const getBalance = async (req, res, next) => {
  try {
    var user_id = req.user.id;
    //get wallet from it
    var walletData = await Wallet.findOne({
      where: {
        wa_user_id: user_id,
      },
    });

    if (walletData) {
      return res.status(200).json({
        status: true,
        message: "balance fetched!",
        balance: walletData.wa_amount_balance,
      });
    } else {
      return res.status(400).json({
        status: false,
        message: "Wallet not found!",
      });
    }
  } catch (e) {
    next(e);
  }
};

const getTransactions = async (req, res, next) => {
  try {
    const schema = Joi.object({
      agent_id:Joi.number().required(),
      page: Joi.number().required(),
      limit: Joi.number().required(),
      start_date: Joi.date(),
      end_date: Joi.date(),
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

    var user_id = value.agent_id;

    //get wallet from it
    var walletData = await Wallet.findOne({
      where: {
        wa_user_id: user_id,
      },
    });

    if (walletData) {
      var whereClause = {
        wat_wa_id: walletData.wa_id,
      };
      if (value.start_date && value.end_date) {
        whereClause = {
          ...whereClause,
          createdAt: {
            [Op.between]: [value.start_date, value.end_date],
          },
        };
      }

      var transactionsData = await WalletTransaction.findAll({
        where: whereClause,
        limit: value.limit,
        offset: (value.page - 1) * value.limit,
        order: [["wat_id", "DESC"]],
      });

      var transactions = [];

      if (transactionsData) {
        transactions = transactionsData.map((el) => {
          var currency = getCurrencySymbol(el.wat_currency);
          var amount = currency + " " + el.wat_amount;
          return {
            type: el.wat_type,
            amount: amount,
            date: el.createdAt,
            narration: el.wat_narration,
          };
        });
      }
      var totalTransactions = await WalletTransaction.count({
        where: whereClause,
      });
      return res.status(200).json({
        status: true,
        message: "transactions fetched!",
        data: {
          transactions: transactions,
          total_count: totalTransactions,
        },
      });
    } else {
      return res.status(400).json({
        status: false,
        message: "Wallet not found!",
      });
    }
  } catch (e) {
    next(e);
  }
};

const getRewardTransactions = async (req, res, next) => {
  try {
    const schema = Joi.object({
      page: Joi.number().required(),
      limit: Joi.number().required(),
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

    var transactionsData = await AgentRewardService.getTransactionHistory(
      req.user.id,
      value.page,
      value.limit,
    );

    var transactions = [];

    if (transactionsData) {
      transactions = transactionsData.map((el) => {
        return {
          type: el.type,
          amount: el.points,
          date: el.createdAt,
          narration: el.narration,
        };
      });
    }
    var totalTransactions = await AgentRewardWalletTransactions.count();
    return res.status(200).json({
      status: true,
      message: "transactions fetched!",
      data: {
        transactions: transactions,
        total_count: totalTransactions,
      },
    });
  } catch (e) {
    next(e);
  }
};

const getDashboardStats = async (req, res) => {
  try {

    const {agent_id} = req.body;

    if (!agent_id) {
      return res.status(400).json({
        status: false,
        message: "agent_id is required",
      });
    }

    //find wallet for user
    var wallet = await Wallet.findOne({
      where: {
        wa_user_id: agent_id,
      },

      include:[
        {
          association: 'user', // 'as' defined in Wallet.belongsTo(Agent)
          attributes: ['currency'],
        }
      ]
    });
    console.log(wallet.wa_id);

    if (wallet) {
      var balance = wallet.wa_amount_balance;
      var currency = getCurrencySymbol(req.user.currency);

      var last_transaction = await WalletTransaction.findOne({
        where: {
          wat_wa_id: wallet.wa_id,
        },
        order: [["wat_id", "DESC"]],
      });

      var lastTransaction = {
        amount: 0,
        type: "credit",
      };
      console.log(last_transaction);
      if (last_transaction) {
        lastTransaction.amount = await convertCurrency(
          last_transaction.wat_currency,
          req.user.currency,
          last_transaction.wat_amount,
        );
        lastTransaction.type = last_transaction.wat_type;
      }

      var wallet = {
        balance,
        lastTransaction,
      };

      

      

      

      return res.status(200).json({
        status: true,
        message: "data found",
        data: {
          wallet,
          currency,
        
        },
      });
    } else {
      return res.status(200).json({
        status: false,
        message: "No wallet found",
      });
    }
  } catch (e) {
    console.log(e);
    return res.status(500).json({
      status: false,
      message: "Something went wrong!",
    });
  }
};



module.exports = {
  getBalance,
  getTransactions,
  getRewardTransactions,
  getDashboardStats,
  // rechargeInit,
  // rechargePayment,
  // updateRechargePayment,
  // confirmPayment,
  // redeemRewardPointsInit,
  // RewardRedeemRecharge,
  // RewardRedeemPlan,
};
