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
const stripe = require("stripe")(process.env.STRIPE_KEY);

const getBalance = async (req, res, next) => {
  try {
    var ag_id = req.user.id;
    //get wallet from it
    var walletData = await Wallet.findOne({
      where: {
        wa_ag_id: ag_id,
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

    var ag_id = req.user.id;

    //get wallet from it
    var walletData = await Wallet.findOne({
      where: {
        wa_ag_id: ag_id,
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
    //find wallet for user
    var wallet = await Wallet.findOne({
      where: {
        wa_ag_id: req.user.id,
      },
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

      var reward_points = await AgentRewardService.getBalance(req.user.id);

      console.log("reward points", reward_points);
      var reward_last_transaction =
        await AgentRewardService.getLastTransactionHistory(req.user.id);

      var reward = {
        balance: reward_points,
        lastTransaction: reward_last_transaction,
      };

      return res.status(200).json({
        status: true,
        message: "data found",
        data: {
          wallet,
          currency,
          reward,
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

const rechargeInit = async (req, res) => {
  try {
    const schema = Joi.object({
      amount: Joi.number().required(),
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

    //get wallet
    var wallet = await Wallet.findOne({
      where: {
        wa_ag_id: req.user.id,
      },
    });

    if (!wallet) {
      return res.status(200).json({
        status: false,
        message: "Wallet not found",
      });
    } else {
      console.log("currency", req.user.currency);
      var resObj = {
        re_wa_id: wallet.wa_id,
        re_ag_id: req.user.id,
        re_amount: value.amount,
        re_currency: req.user.currency,
        re_payment_status: 0,
      };

      var rechargeRes = await Recharge.create(resObj);

      var encodedURL = encryptString(rechargeRes.re_id.toString());

      return res.status(200).json({
        status: true,
        message: "Transaction initiated!",
        data: {
          encodedURL: encodedURL,
        },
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

const rechargePayment = async (req, res) => {
  const activeGateways = ["stripe", "phonepe", "payu"];
  const allowedGateways = [];
  try {
    const schema = Joi.object({
      encodedURL: Joi.string().required(),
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

    var recharge_id = decryptString(value.encodedURL);
    console.log("recharge id", recharge_id);

    var rechargeTransaction = await Recharge.findOne({
      where: {
        re_id: recharge_id,
      },
    });

    if (!rechargeTransaction) {
      return res.status(200).json({
        status: false,
        message: "Invalid url",
      });
    } else {
      var payment_details = {};
      if (activeGateways.includes("stripe") && req.user.currency != "INR") {
        var existing_details = rechargeTransaction.payment_details;
        if (!existing_details?.stripe?.paymentIntent) {
          var paymentIntent = await PaymentService.processPayment(
            "stripe",
            "re" + recharge_id,
            rechargeTransaction.re_amount,
            rechargeTransaction.re_currency,
          );

          payment_details = {
            stripe: {
              paymentIntent: paymentIntent.id,
              amount: rechargeTransaction.re_amount,
              currency: rechargeTransaction.re_currency,
              client_secret: paymentIntent.client_secret,
            },
          };
        } else {
          var paymentIntentResponse =
            await PaymentService.refetchPaymentSession(
              "stripe",
              existing_details?.stripe?.paymentIntent,
            );
          var clientSecret = null;
          var intent_id = existing_details?.stripe?.paymentIntent;

          if (paymentIntentResponse.status) {
            clientSecret = paymentIntentResponse.paymentIntent.client_secret;
          } else {
            var paymentIntent = await PaymentService.processPayment(
              "stripe",
              "re" + recharge_id,
              rechargeTransaction.re_amount,
              rechargeTransaction.re_currency,
            );
            intent_id = paymentIntent.id;
          }
          payment_details = {
            stripe: {
              paymentIntent: intent_id,
              amount: rechargeTransaction.re_amount,
              currency: rechargeTransaction.re_currency,
              client_secret: clientSecret,
            },
          };
        }
        allowedGateways.push("stripe");
      }

      if (activeGateways.includes("payu") && req.user.currency == "INR") {
        var existing_details = rechargeTransaction.payment_details;
        if (existing_details?.payu?.url) {
          payment_details.payu = {
            url: existing_details.payu.url,
          };
          allowedGateways.push("payu");
        } else {
          var response = await PaymentService.processPayment(
            "payu",
            value.encodedURL,
            rechargeTransaction.re_amount,
            rechargeTransaction.re_currency,
            "Wallet Recharge",
            {
              bo_guest_name : req.user.name,
              bo_guest_email : req.user.email,
              bo_guest_phone : req.user.phone
            },
            `${process.env.API_BASE_URL}payments/payu-recharge-payment`,
            `${process.env.API_BASE_URL}payments/payu-recharge-payment`,
          );

          if (response.status) {
            payment_details.payu = {
              url: response.paymentURL,
            };
            allowedGateways.push("payu");
          }
        }
      }

      if (activeGateways.includes("phonepe") && req.user.currency == "INR") {
        var response = await PaymentService.processPayment(
          "phonepe",
          rechargeTransaction.re_id,
          rechargeTransaction.re_amount,
          rechargeTransaction.re_currency,
        );

        console.log("phonepe gateway", response);
        if (response.status) {
          payment_details.phonepe = response.data.data;
          allowedGateways.push("phonepe");
        }
      }
    }

    if (allowedGateways.length > 0) {
      console.log("Details", payment_details);
      rechargeTransaction.payment_details = payment_details;
      await rechargeTransaction.save();
      return res.status(200).json({
        status: true,
        message: "process recharge payment",
        data: {
          amount: rechargeTransaction.re_amount,
          currency: rechargeTransaction.re_currency,
          active_payment_gateways: allowedGateways,
          payment_details: payment_details,
        },
      });
    } else {
      return res.status(200).json({
        status: false,
        message: "Recharge is not available!",
      });
    }
  } catch (e) {
    console.log(e);
    return res.status(500).json({
      status: false,
      message: "something went wrong!",
    });
  }
};

const updateRechargePayment = async (req, res) => {
  try {
    const schema = Joi.object({
      encodedURL: Joi.string().required(),
      paymentMethod: Joi.string(),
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

    var recharge_id = decryptString(value.encodedURL);

    var rechargeTransaction = await Recharge.findOne({
      where: {
        re_id: recharge_id,
      },
    });

    if (!rechargeTransaction) {
      return res.status(200).json({
        status: false,
        message: "Invalid url",
      });
    } else {
      if (value.paymentMethod == "stripe") {
        console.log("details", rechargeTransaction.payment_details);
        var intentid =
          rechargeTransaction.payment_details?.stripe?.paymentIntent ?? null;
        if (intentid) {
          var paymentStatus = await PaymentService.verifyPayment(
            "stripe",
            intentid,
          );
          console.log("payment status", paymentStatus);
          if (paymentStatus == false) {
            return res.status(200).json({
              status: false,
              message: "Payment Failed!",
            });
          }

          rechargeTransaction.re_payment_status = 1;
        } else {
          return res.status(200).json({
            status: false,
            message: "Unable to process try again!",
          });
        }
      } else if (value.paymentMethod == "phonepe") {
        var intentid =
          rechargeTransaction.payment_details?.phonepe?.merchantTransactionId;
        console.log("intent id", intentid);
        const status = await PaymentService.verifyPayment("phonepe", intentid);
        console.log(status);
        if (status == "PAYMENT_SUCCESS") {
          rechargeTransaction.re_payment_status = 1;
        } else {
          return res.status(200).json({
            status: false,
            message: "Payment Failed!",
          });
        }
      } else {
        return res.status(200).json({
          status: false,
          message: "Unable to process try again!",
        });
      }
    }

    console.log("payment method ", value.paymentMethod);
    rechargeTransaction.re_payment_gateway = value.paymentMethod;
    await rechargeTransaction.save();

    //add money to wallet
    var wallet = await Wallet.findOne({
      where: {
        wa_ag_id: req.user.id,
      },
    });

    if (wallet) {
      wallet.wa_amount_balance =
        +wallet.wa_amount_balance + +rechargeTransaction.re_amount;
      await wallet.save();

      //create transaction

      await WalletTransaction.create({
        wat_wa_id: wallet.wa_id,
        wat_amount: rechargeTransaction.re_amount,
        wat_type: "credit",
        wat_ref_id: rechargeTransaction.re_id,
        wat_currency: req.user.currency,
        wat_narration: "RECHARGE",
      });
    }

    return res.status(200).json({
      status: true,
      message: "Transaction completed!",
    });
  } catch (e) {
    console.log(e);
    return res.status(500).json({
      status: false,
      message: "something went wrong!",
    });
  }
};

const confirmPayment = async (req, res, next) => {
  try {
    const schema = Joi.object({
      encodedURL: Joi.string().required(),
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

    console.log("url", value.encodedURL);
    var rechargeId = await decryptString(value.encodedURL);

    console.log("id", rechargeId);

    var rechargeTransaction = await Recharge.findOne({
      where: {
        re_id: rechargeId,
      },
    });

    console.log("gateway", rechargeTransaction);
    if (rechargeTransaction) {
      if (rechargeTransaction.re_payment_gateway == "stripe") {
        var intent_id =
          rechargeTransaction.payment_details?.stripe?.paymentIntent ?? null;
        console.log("intent", intent_id);
        if (intent_id) {
          var response = await PaymentService.verifyPayment(
            "stripe",
            intent_id,
          );
          if (response) {
            return res.status(200).json({
              status: true,
            });
          } else {
            return res.status(200).json({
              status: false,
            });
          }
        } else {
          return res.status(200).json({
            status: false,
          });
        }
      } else if (rechargeTransaction.re_payment_gateway == "phonepe") {
        var intentid =
          rechargeTransaction.payment_details.phonepe.merchantTransactionId ??
          null;
        if (intentid) {
          const status = await PaymentService.verifyPayment(
            "phonepe",
            intentid,
          );
          if (status == "PAYMENT_SUCCESS") {
            return res.status(200).json({
              status: true,
            });
          }
        } else {
          return res.status(200).json({
            status: false,
            message: "Unable to process try again!",
          });
        }
      } else if (rechargeTransaction.re_payment_gateway == "payu") {
        if (
          rechargeTransaction.re_payment_status == 1 &&
          rechargeTransaction.re_payment_gateway == "payu"
        ) {
          return res.status(200).json({
            status: true,
          });
        } else {
          return res.status(200).json({
            status: false,
            message: "Unable to process try again!",
          });
        }
      } else {
        return res.status(200).json({
          status: false,
          message: "Unable to process try again!",
        });
      }
    } else {
      return res.status(200).json({
        status: false,
        message: "Unable to process try again!",
      });
    }
  } catch (e) {
    next(e);
  }
};

const redeemRewardPointsInit = async (req, res) => {
  try {
    var reward_balance = await AgentRewardService.getBalance(req.user.id);
    var convertion_rate = await convertCurrency("EUR", req.user.currency, 1);
    var currency = await getCurrencySymbol(req.user.currency);
    var wallet_credit_amt = ((reward_balance / 100) * convertion_rate).toFixed(
      2,
    );
    var available_plans = ["leamigo_essentials", "leamigo_plus", "leamigo_pro"];
    var active_plan = null;

    var active_program = await AgentActiveProgram.getActiveProgramByAgentId(
      req.user.id,
    );

    console.log("active", active_program);

    if (active_program) {
      active_plan = active_program.program_name;
    }

    if (active_plan) {
      const currentPlanIndex = available_plans.indexOf(
        active_program.program_name,
      );
      console.log("plan index", currentPlanIndex);

      if (currentPlanIndex !== -1) {
        available_plans = available_plans.slice(currentPlanIndex + 1);
      }

      console.log("plans", available_plans);
    }

    return res.status(200).json({
      status: true,
      message: "Details Fetched!",
      data: {
        reward_balance,
        convertion_rate,
        currency,
        wallet_credit_amt,
        avialble_plans: available_plans,
        active_plan,
      },
    });
  } catch (e) {
    console.log(e);
    return res.status(500).json({
      status: false,
      message: "Something went wrong!",
    });
  }
};

const RewardRedeemRecharge = async (req, res) => {
  try {
    var reward_balance = await AgentRewardService.getBalance(req.user.id);
    if (reward_balance < 100) {
      return res.status(200).json({
        status: false,
        message: "Insufficent Points",
      });
    }
    var convertion_rate = await convertCurrency("EUR", req.user.currency, 1);
    var wallet_credit_amt = ((reward_balance / 100) * convertion_rate).toFixed(
      2,
    );

    //debit points;
    await AgentRewardService.debitPoints(
      req.user.id,
      reward_balance,
      "Redeem for recharge",
    );

    //credit wallet balance
    await WalletService.creditWallet(
      req.user.id,
      wallet_credit_amt,
      req.user.id,
      "Recharge with reward points",
      req.user.currency,
    );

    return res.status(200).json({
      status: true,
      message: "successful!",
    });
  } catch (e) {
    console.log(e);
    return res.status(500).json({
      status: false,
      message: "Something went wrong!",
    });
  }
};

const RewardRedeemPlan = async (req, res) => {
  try {
    const schema = Joi.object({
      plan: Joi.string().required(),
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

    const active_plan = await AgentActiveProgram.getActiveProgramByAgentId(
      req.user.id,
    );
    const plans_list = ["leamigo_essentials", "leamigo_plus", "leamigo_pro"];

    if (active_plan) {
      const currentPlanIndex = plans_list.indexOf(active_plan.program_name);
      const newPlanIndex = plans_list.indexOf(value.plan);

      if (currentPlanIndex === -1 || newPlanIndex === -1) {
        return res.status(200).json({
          status: true,
          message: "Invalid Plan!",
        });
      }

      // Logic for activating plans
      if (newPlanIndex <= currentPlanIndex) {
        return res.status(200).json({
          status: false,
          message: "Cannot redeem this plan!",
        });
      }
    }

    // Check reward balance based on the selected plan
    const reward_balance = await AgentRewardService.getBalance(req.user.id);
    let required_points, reimburse_percentage, no_show_allowed, free_rides;

    if (value.plan === "leamigo_essentials") {
      required_points = 20000;
      reimburse_percentage = 0;
      no_show_allowed = 0;
      free_rides = 0;
    } else if (value.plan === "leamigo_plus") {
      required_points = 40000;
      reimburse_percentage = 0.5;
      no_show_allowed = 3;
      free_rides = 3;
    } else if (value.plan === "leamigo_pro") {
      required_points = 60000;
      reimburse_percentage = 1;
      no_show_allowed = 5;
      free_rides = 5;
    }

    if (reward_balance < required_points) {
      return res.status(200).json({
        status: false,
        message: "Insufficient Points",
      });
    }

    if (active_plan) {
      await AgentActiveProgram.update(
        { status: false },
        {
          where: {
            agent_id: req.user.id,
            status: true,
          },
        },
      );
    }

    // Activate new plan
    await AgentActiveProgram.create({
      agent_id: req.user.id,
      program_name: value.plan,
      activation_date: new Date(),
      expire_date: new Date(
        new Date().setFullYear(new Date().getFullYear() + 1),
      ), // Assuming 1-year validity
      reimburse_percentage: reimburse_percentage,
      no_show_allowed: no_show_allowed,
      free_rides: free_rides,
      status: true,
    });

    const formattedPlanName = AgentActiveProgram.formatPlanName(value.plan);

    // Debit points from the agent's reward balance
    await AgentRewardService.debitPoints(
      req.user.id,
      required_points,
      `Redeem for ${formattedPlanName}`,
    );

    return res.status(200).json({
      status: true,
      message: "Plan redeemed successfully!",
    });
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
  rechargeInit,
  rechargePayment,
  updateRechargePayment,
  confirmPayment,
  redeemRewardPointsInit,
  RewardRedeemRecharge,
  RewardRedeemPlan,
};
