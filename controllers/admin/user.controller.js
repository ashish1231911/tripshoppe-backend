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


    let whereClause = {
      user_role:"employee"

    };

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


exports.rechargeWallet = async (req, res,next) =>{
 const t = await sequelize.transaction();

 try {

    const schema = Joi.object({
        user_id:Joi.number().required(),
        amount:Joi.number().required().min(1),
        currency:Joi.string().required(),
        type:Joi.string().required().valid("debit","credit"),
        narration:Joi.string().allow("",null)
    });

      const { error, value } = schema.validate(req.body, { abortEarly: false });
    if (error) {
      const errors = error.details.map((el) => el.message);
      await t.rollback();
      return res.status(422).json({
        status: false,
        message: "validation error",
        data: errors,
      });
    }

    const agentDetails = await User.findOne({
        where:{
            user_id:value.user_id
        }
    });


    if(agentDetails){

        const amount =  await convertCurrency(
            value.currency,
            agentDetails.currency,
            value.amount
        );


        const walletData =  await Wallet.findOne({
            where:{
                wa_user_id: agentDetails.user_id
            }
        });

        if(value.type == "credit"){
            walletData.wa_amount_balance = (
          parseFloat(walletData.wa_amount_balance) + parseFloat(amount)
        ).toFixed(2);
        }else{
            walletData.wa_amount_balance =   (parseFloat(walletData.wa_amount_balance) - parseFloat(amount)
        ).toFixed(2);
        }

            await walletData.save({ transaction: t });


             await WalletTransaction.create(
        {
          wat_wa_id: walletData.wa_id,
          wat_amount: value.amount,
          wat_type: value.type,
          wat_ref_id: 0,
          wat_currency: value.currency,
          wat_narration: value.narration
            ? value.narration
            : "WALLET_RECHARGE_ADMIN",
        },
        { transaction: t },
      );

      await t.commit();

return res.status(200).json({
        status: true,
        message: "Recharge successful",
      });



    }else{
      await t.rollback();
      return res.status(200).json({
        status: false,
        message: "Invalid Agent",
      });  
    }

    
 } catch (error) {
     await t.rollback();
    next(error);
 }
}



exports.rechargeInit = async (req, res) => {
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
        wa_user_id: req.user.id,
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
  } catch (e) {
    console.log(e);
    return res.status(500).json({
      status: false,
      message: "Something went wrong!",
    });
  }
};

exports.rechargePayment = async (req, res) => {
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


      if(activeGateways.includes("razorpay") && req.user.currency == "INR"){
        try {
          var paymentResult = await PaymentService.processPayment(
            "razorpay",
            "re" + recharge_id,
            rechargeTransaction.re_currency
          );


          console.log("payment result", paymentResult);


          payment_details = {
            razorpay: {
              order_id:paymentResult.id,
              amount:rechargeTransaction.re_amount,
              currency: rechargeTransaction.re_currency
            }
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

      if(allowedGateways.length > 0) {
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
        })
      }else{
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

exports.updateRechargePayment = async (req, res) => {
  try {
    const schema = Joi.object({
      encodedURL: Joi.string().required(),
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


    let paymentProcessed = false;
    let paymentVerified = false;

   if(!rechargeTransaction){
    return res.status(200).json({
      status:false,
      message:"Invalid url"
    });
   }else{
    if(value.paymentMethod === "razorpay"){
       console.log("details", rechargeTransaction.payment_details);

       try {
        const verificationData = {
          orderId:value.razorpay_order_id,
          paymentId:value.razorpay_payment_id,
          signature:value.razorpay_signature
        }


        paymentVerified = await PaymentService.verifyPayment(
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

       if(!paymentProcessed){
         return res.status(400).json({
        status: false,
        message: "Payment processing failed",
      });
       }


    }
   }

    console.log("payment method ", value.paymentMethod);
    rechargeTransaction.re_payment_gateway = value.paymentMethod;
    await rechargeTransaction.save();

    //add money to wallet
    var wallet = await Wallet.findOne({
      where: {
        wa_user_id: req.user.id,
      },
    });

    if (wallet) {
      wallet.wa_amount_balance = +wallet.wa_amount_balance + +rechargeTransaction.re_amount;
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

exports.confirmPayment = async (req, res, next) => {
  try {
    const schema = Joi.object({
      encodedURL: Joi.string().required(),
        razorpay_order_id : Joi.string().required(),
          razorpay_payment_id:Joi.string().required(),
          razorpay_signature : Joi.string().required()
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
   

    let paymentProcessed = false;
    let paymentVerified = false;


    if(rechargeTransaction){
      if(rechargeTransaction.re_payment_gateway == "razorpay"){
        try {
          const verificationData = {
             orderId:value.razorpay_order_id,
              paymentId:value.razorpay_payment_id,
              signature: value.razorpay_signature
          }

          paymentVerified = await PaymentService.verifyPayment(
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



        if(!paymentProcessed){
          return res.status(400).json({
              status: false,
        message: "Payment processing failed",
          })
        }

      }
    }else{
        return res.status(200).json({
          status:false,
          message:"Unable to process try again "
        })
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




// save agent details
exports.saveAgentDetails = async (req, res) => {
  try {
    const schema = Joi.object({
      agent_id: Joi.number().optional(),
      company_name: Joi.string().required(),
      city: Joi.string().required(),
      first_name: Joi.string().required(),
      last_name: Joi.string().required(),
      email: Joi.string().required(),
      password: Joi.string().optional(),
      company_type: Joi.string().required(),
      job_title: Joi.string().optional().allow("", null),
      website_url: Joi.string().required(),
      phone_number: Joi.string().required(),
      currency: Joi.string().required(),
      commission_value: Joi.number().optional(),
      commission_type: Joi.string().optional(),
      master_agent: Joi.string().optional(),
      agent_phone_number: Joi.string().optional(),
      brand_name: Joi.string().optional(),
      gst: Joi.string().optional(),
      com_reg_no: Joi.string().optional(),
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      return res.status(422).json({
        status: false,
        message: "validation error",
        data: error.details.map((el) => el.message),
      });
    }

    // UPDATE
    if (value.agent_id) {
      let hashedPassword = value.password
        ? await bcrypt.hash(value.password, 10)
        : undefined;

      await User.update(
        {
          user_fname: value.first_name,
          user_lname: value.last_name,
          user_email: value.email,
          user_password: hashedPassword,
          user_company_name: value.company_name,
          user_company_type: value.company_type,
          user_legal_city_name: value.city,
          user_job_title: value.job_title,
          user_website_url: value.website_url,
          user_phone_no: value.agent_phone_number,
          user_legal_contract_currency: value.currency,
          user_master_agent: value.master_agent,
          user_company_phone_no: value.phone_number,
          user_gst_number: value.gst,
          user_company_brand_name: value.brand_name,
          user_company_registration_number: value.com_reg_no,
          user_commission_value: value.commission_value || 0,
          user_commission_type: value.commission_type || 0,
        },
        { where: { user_id: value.agent_id } }
      );

      return res.status(200).json({
        status: true,
        message: "Agent updated successfully!",
      });
    }

    // CREATE NEW USER
    let hashedPassword = await bcrypt.hash(value.password, 10);

    const AgentData = await User.create({
      user_fname: value.first_name,
      user_lname: value.last_name,
      user_email: value.email,
      user_password: hashedPassword,
      user_company_name: value.company_name,
      user_company_type: value.company_type,
      user_legal_city_name: value.city,
      user_job_title: value.job_title,
      user_website_url: value.website_url,
      user_phone_no: value.agent_phone_number,
      user_legal_contract_currency: value.currency,
      user_email_verify: 1,
      user_company_brand_name: value.brand_name,
      user_company_registration_number: value.com_reg_no,
      user_company_phone_no: value.phone_number,
      user_gst_number: value.gst,
    });

    await Wallet.create({
      wa_user_id: AgentData.user_id,
      wa_wt_id: 1,
    });

    return res.status(200).json({
      status: true,
      message: "Agent created successfully!",
      data: { agentId: AgentData.user_id },
    });

  } catch (error) {
    console.log("SAVE AGENT ERROR", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

