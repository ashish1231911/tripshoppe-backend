const Wallet = require("../../models/wallet");
const WalletTransaction = require("../../models/wallet_transaction");
const { convertCurrency, getCurrencySymbol } = require("../../helpers/currency.helper");

const Joi = require("joi");
const Recharge = require("../../models/recharge");
const {Op} = require("sequelize");

const {encryptString, decryptString} = require("../../helpers/encoder.helper")
const PaymentSerivce = require("../../services/payments/payment.service");
const AgentRewardService = require("../../services/agent/AgentReward.service");
const AgentRewardWalletTransactions = require("../../models/AgentRewardWalletTransactions");
const AgentRewardWallet = require("../../models/agentRewardWallet");
const { addModuleTransport } = require("../../helpers/logger.helper");
const { v1ToV6 } = require("uuid");
const AgentActiveProgram = require("../../models/agentActiveProgram");

addModuleTransport("wallet");

const getBalance = async (req, res, next) => {
  try {
    var user_id = req.user.id;

    var walletData = await Wallet.findOne({
      where:{
        wa_user_id: user_id
      }
    });

    if(walletData) {
      return res.status(200).json({
        status: true,
        message: "balance fetched!",
        balance: walletData.wa_amount_balance,
      })
    }else{
       return res.status(400).json({
        status: false,
        message: "Wallet not found!",
      });
    }

  } catch (error) {
    next(error)
  }
}

const getTransactions = async(req, res, next) => {
    try {
        const schema = Joi.object({
      page: Joi.number().required(),
      limit: Joi.number().required(),
      start_date: Joi.date().optional(),
      end_date: Joi.date().optional(), 
        })

         const { error, value } = schema.validate(req.body, { abortEarly: false });

         
    if (error) {
      const errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: errors,
      });
    }

      const user_id = req.user.id;

      const walletData = await Wallet.findOne({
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

    }
    else{
      return res.status(400).json({
        status: false,
        message: "Wallet not found!",
      });
    }


     // Format response
   

        
    } catch (error) {
        next(error); 
    }
}

const getRewardTransactions = async (req, res,next) => {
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
      value.limit
    )

    var transactions = [];

    if(transactionsData){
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
   

    } catch (error) {
      next(error)  
    }
}

const getDashboardStats = async (req, res) =>{
  try {
    var wallet = await Wallet.findOne({
       where: {
        wa_user_id: req.user.id,
      },
    });
  if (!wallet) {
      return res.status(200).json({
        status: false,
        message: "No wallet found",
      });
    }

    console.log(wallet.wa_id); 
    if(wallet){
      var balance = wallet.wa_amount_balance;
      var currency = getCurrencySymbol(req.user.currency);

      var last_transaction = await WalletTransaction.findOne({
        where:{
          wat_wa_id: wallet.wa_id,
        },
        order: [["wat_id", "DESC"]],
      });

      var lastTransaction = {
        amount:0,
        type: "credit",
      }

      console.log(lastTransaction);

      if(last_transaction) {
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

      // var reward_points = await AgentRewardService.getBalance(req.user.id);
      //   console.log("reward points", reward_points);

      // var reward_last_transaction = await AgentRewardService.getLastTransactionHistory(req.user.id);
      
      // var reward = {
      //   balance: reward_points,
      //   lastTransaction: reward_last_transaction,
      // };

       return res.status(200).json({
        status: true,
        message: "data found",
        data: {
          wallet,
          currency,
          
        },
      });

    }
     else {
      return res.status(200).json({
        status: false,
        message: "No wallet found",
      });
    }
    
  } catch (error) {
     console.log(error);
    return res.status(500).json({
      status: false,
      message: "Something went wrong!",
    });
  }
}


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

    var wallet = await Wallet.findOne({
       where: {
        wa_user_id: req.user.id,
      },
    });
      if (!wallet) {
      return res.status(200).json({
        status: false,
        message: "Wallet not found",
      });
    }
    else {
      console.log("currency", req.user.currency);
      var resObj = {
        re_wa_id: wallet.wa_id,
        re_user_id: req.user.id,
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

  } catch (error) {
    console.log(error);
    return res.status(500).json({
      status: false,
      message: "Something went wrong!",
    });
  }
}

const rechargePayment = async (req, res) => {
  const activeGateways = ["razorpay"];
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
      
      // FIX: Changed != to == (Razorpay works with INR)
      if (activeGateways.includes("razorpay") && req.user.currency == "INR") {
        try {
          var paymentResult = await PaymentSerivce.processPayment(
            "razorpay",
            "re" + recharge_id,
            rechargeTransaction.re_amount,
            rechargeTransaction.re_currency
          );

          console.log("Payment result", paymentResult);

          payment_details = {
            razorpay: {
              order_id: paymentResult.id,
              amount: rechargeTransaction.re_amount,
              currency: rechargeTransaction.re_currency,
            },
          };

          allowedGateways.push("razorpay");
        } catch (paymentError) {
          console.error("Error creating Razorpay payment:", paymentError);
          return res.status(500).json({
            status: false,
            message: "Failed to create payment session",
            error: paymentError.message,
          });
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
    }
  } catch (error) {
    console.log(error);
    return res.status(500).json({
      status: false,
      message: "something went wrong!",
    });
  }
};
const updateRechargePayment = async (req, res) => {
  try {
     const schema = Joi.object({
      encodedURL : Joi.string().required(),
      paymentMethod: Joi.string(),
     razorpay_order_id: Joi.string().when('paymentMethod', {
           is: 'razorpay',
           then: Joi.required(),
           otherwise: Joi.forbidden()
         }),
         razorpay_payment_id: Joi.string().when('paymentMethod', {
           is: 'razorpay',
           then: Joi.required(),
           otherwise: Joi.forbidden()
         }),
         razorpay_signature: Joi.string().when('paymentMethod', {
           is: 'razorpay',
           then: Joi.required(),
           otherwise: Joi.forbidden()
         }),
     })

      const { error, value } = schema.validate(req.body, { abortEarly: false });

           console.log(value.razorpay_order_id, value.razorpay_payment_id, value.razorpay_signature)
 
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
      where:{
        re_id:recharge_id
      },
    });

    let paymentProcessed = false;
    let paymentVerified = false;

    if(!rechargeTransaction){
      return res.status(200).json({
         status: false,
        message: "Invalid url",
      });
    }
    else{
      if(value.paymentMethod === "razorpay"){
           console.log("details", rechargeTransaction.payment_details);
          try {
            const verificationData = {
              orderId: value.razorpay_order_id,
              paymentId: value.razorpay_payment_id,
              signature:value.razorpay_signature
            }

            paymentVerified = await PaymentSerivce.verifyPayment(
              "razorpay",
              verificationData
            )

            if(!paymentVerified){
               return res.status(400).json({
          status: false,
          message: "Payment signature verification failed",
        });

      }
      paymentProcessed = true;
          } catch (verificationError) {
             console.error("Razorpay payment verification error:", verificationError);
      return res.status(500).json({
        status: false,
        message: "Payment verification failed",
        error: verificationError.message
      });
          }

           if (!paymentProcessed) {
      return res.status(400).json({
        status: false,
        message: "Payment processing failed",
      });
    }
           
      }
    }

    console.log("payment method", value.paymentMethod);
    rechargeTransaction.re_payment_gateway = value.paymentMethod;
    await rechargeTransaction.save();


    var wallet = await Wallet.findOne({
      where:{
        wa_user_id:req.user.user_id, 
      }
    });

    if(wallet){
      wallet.wa_amount_balance = +wallet.wa_amount_balance + rechargeTransaction.re_amount;
      await wallet.save();

      await WalletTransaction.create({
        wat_wa_id: wallet.wa_id,
        wat_amount: rechargeTransaction.re_amount,
        wat_type:"credit",
        wat_ref_id:rechargeTransaction.re_id,
        wat_currency: req.user.currency,
        wat_narration:"RECHARGE"
      })
    }
    return res.status(200).json({
      status:true,
      message: "Transaction completed!",
    })

  } catch (e) {
    console.log(e);
    return res.status(500).json({
      status: false,
      message: "something went wrong!",
    });
  }
}


const confirmPayment = async (req, res, next) => {
  try {
    
    const schema = Joi.object({
      encodedURL : Joi.string().required(),
    razorpay_order_id : Joi.string().required(),
    razorpay_payment_id:Joi.string().required(),
    razorpay_signature : Joi.string().required()

    });

    const {error, value} = schema.validate(req.body, {abortEarly:false});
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
        where:{
          re_id:rechargeId,
        }
      });


      console.log("gateway", rechargeTransaction);

  let paymentProcessed = false;
    let paymentVerified = false;

      if(rechargeTransaction) {
        if(rechargeTransaction.re_payment_gateway == "razorpay"){
          try {
             const verificationData = {
              orderId:value.razorpay_order_id,
              paymentId:value.razorpay_payment_id,
              signature: value.razorpay_signature
             }

             paymentVerified = await PaymentSerivce.verifyPayment(
              "razorpay",
              verificationData
             )

             if(!paymentVerified){
                return res.status(400).json({
          status: false,
          message: "Payment signature verification failed",
        });
             }
           
             paymentProcessed = true

          } catch (verificationError) {
             console.error("Razorpay payment verification error:", verificationError);
      return res.status(500).json({
        status: false,
        message: "Payment verification failed",
        error: verificationError.message
      });
          }


            if (!paymentProcessed) {
      return res.status(400).json({
        status: false,
        message: "Payment processing failed",
      });
    }
        }
      } else{
        return res.status(200).json({
          status:false,
          message:"Unable to process try again "
        })
      }


  } catch (error) {
    next(error)
  }
}

const redeemRewardPointsInit = async (req, res) => {
  try {

    var reward_balance= await AgentRewardService.getBalance(req.user.id);
    var convertion_rate = await convertCurrency("EUR", req.user.currency,1);
    var currency = await getCurrencySymbol(req.user.currency);
    var wallet_credit_amt = ((reward_balance/100) * convertion_rate).toFixed(2);
    var available_plans = ["operose_essentials", "operose_plus", "operose_pro"];
    var active_plan = null;

    var active_program = await AgentActiveProgram.getActiveProgramByAgentId(
      req.user.id
    )

    console.log("active", active_program);

    if(active_program){
      active_plan = active_program.program_name;
    }

    if(active_plan){
      const currentPlanIndex = available_plans.indexOf(
        active_program.program_name,
      )
 console.log("plan index", currentPlanIndex);

   if (currentPlanIndex !== -1) {
        available_plans = available_plans.slice(currentPlanIndex + 1);
      }


 console.log("plans", available_plans);


    }


    return res.status(200).json({
      status:true,
      message:"Details Fetched!",
      data:{
        reward_balance,
        convertion_rate,
        currency,
        wallet_credit_amt,
        available_plans:available_plans,
        active_plan
      }
    })
    

  } catch (error) {
    console.log(error);
    return res.status(500).json({
      status:false,
      message:"Something went wrong!"
    })
  }
}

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
    const plans_list = ["operose_essentials", "operose_plus", "operose_pro"];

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

    if (value.plan === "operose_essentials") {
      required_points = 20000;
      reimburse_percentage = 0;
      no_show_allowed = 0;
      free_rides = 0;
    } else if (value.plan === "operose_plus") {
      required_points = 40000;
      reimburse_percentage = 0.5;
      no_show_allowed = 3;
      free_rides = 3;
    } else if (value.plan === "operose_pro") {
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
            user_id: req.user.id,
            status: true,
          },
        },
      );
    }

    // Activate new plan
    await AgentActiveProgram.create({
      user_id: req.user.id,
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
  RewardRedeemPlan
}