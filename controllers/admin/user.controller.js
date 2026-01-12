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
const commissionService = require("../../services/agentCommission/commission.service");
const UserCommission = require("../../models/user_commission");


const SERVICE_TYPES = [

    "transfer",
    "rental",
    "esim",
    "ferry",
    "hotel",
    "flights",
    "insurance"

]

exports.agentDetails = async (req, res, next) => {
  try {
    const schema = Joi.object({
      page: Joi.number().required(),
      limit: Joi.number().required(),
      search: Joi.string().allow("", null),
      status: Joi.string()
        .valid("pending", "requested", "blocked", "active")
        .allow("", null),
      user_id: Joi.number().allow("", null),
    });

    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
    });

    if (error) {
      const errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "validation error",
        data: errors,
      });
    }

    /* ===============================
       ADMIN ACCESS CHECK
    ================================ */
    if (req.user.user_role !== "admin") {
      return res.status(403).json({
        status: false,
        message: "Access denied. Only admin can view this list.",
      });
    }

    /* ===============================
       WHERE CONDITION
    ================================ */
    let whereClause = {
      user_role: "admin",
    };

    /* ===============================
       SEARCH FILTER
    ================================ */
    if (value.search) {
      whereClause = {
        ...whereClause,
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
            user_company_name: {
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

    if(value.city){
      whereClause = {
        ...whereClause,
        user_legal_city_name :{
             [Op.like]: `%${value.city}%`,
        },
        user_city_name:{
          [Op.like]: `%${value.city}%`,
        }
      }
    }

    /* ===============================
       STATUS FILTER
    ================================ */
    if (value.status) {
      whereClause = {
        ...whereClause,
        user_account_status: value.status,
      };
    }

    /* ===============================
       PARENT USER FILTER
    ================================ */
    if (value.user_id) {
      whereClause = {
        ...whereClause,
        user_parent_agent_id: value.user_id,
      };
    }

    /* ===============================
       DB QUERY
    ================================ */
  const { count, rows } = await User.findAndCountAll({
  where: whereClause,

  distinct: true,        // ⭐ FIX duplicate users
  col: "user_id",        // ⭐ count unique users
  subQuery: false,       // ⭐ FIX pagination + JOIN issue

  attributes: [
    "user_id",
    "user_fname",
    "user_lname",
    "user_company_name",
    "user_legal_city_name",
    "user_city_name",
    "user_email",
    "user_account_status",
    ["created_at", "createdAt"],
  ],
  include: [
    {
      model: Wallet,
      as: "wallet",
      required: false,
      attributes: ["wa_amount_balance", "wa_currency"],
    },
  ],
  limit: value.limit,
  offset: value.limit * (value.page - 1),
  order: [["user_id", "DESC"]],
});


    /* ===============================
       RESPONSE
    ================================ */
    return res.status(200).json({
      status: true,
      message: "Agents fetched successfully!",
      data: {
        list: rows,
        total: count,
      },
    });
  } catch (error) {
    next(error);
  }
};


exports.adminEmployee = async (req, res, next) => {
  try {
    const schema = Joi.object({
      page: Joi.number().required(),
      limit: Joi.number().required(),
      search: Joi.string().allow("", null),
      status: Joi.string()
        .valid("pending", "requested", "blocked", "active")
        .allow("", null),
      user_id: Joi.number().allow("", null),
    });

    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
    });

    if (error) {
      const errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "validation error",
        data: errors,
      });
    }

    /* ===============================
       ACCESS CHECK
    ================================ */
    const loggedInUserId = req.user.id;
    const loggedInUserRole = req.user.user_role;

    /* ===============================
       WHERE CONDITION
    ================================ */
    let whereClause = {
      user_role: "employee",
    };

    /* ===============================
       ROLE-BASED FILTER
    ================================ */
    // 🔹 If NOT admin → restrict to own employees only
    if (loggedInUserRole !== "admin") {
      whereClause.user_parent_agent_id = loggedInUserId;
    }
    // 🔹 If admin → can see all employees (no parent restriction)

    /* ===============================
       SEARCH FILTER
    ================================ */
    if (value.search) {
      whereClause = {
        ...whereClause,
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
            user_company_name: {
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


      if(value.city){
      whereClause = {
        ...whereClause,
        user_legal_city_name :{
             [Op.like]: `%${value.city}%`,
        },
        user_city_name:{
          [Op.like]: `%${value.city}%`,
        }
      }
    }

    /* ===============================
       STATUS FILTER
    ================================ */
    if (value.status) {
      whereClause = {
        ...whereClause,
        user_account_status: value.status,
      };
    }

    /* ===============================
       PARENT USER FILTER (optional override)
    ================================ */
    if (value.user_id) {
      whereClause = {
        ...whereClause,
        user_parent_agent_id: value.user_id,
      };
    }

    /* ===============================
       DB QUERY
    ================================ */
    const { count, rows } = await User.findAndCountAll({
      where: whereClause,
      distinct: true,        // ⭐ FIX duplicate users
      col: "user_id",        // ⭐ count unique users
      subQuery: false,       // ⭐ FIX pagination + JOIN issue
      attributes: [
        "user_id",
        "user_fname",
        "user_lname",
        "user_company_name",
        "user_legal_city_name",
        "user_city_name",
        "user_email",
        "user_account_status",
        "user_parent_agent_id",
        ["created_at", "createdAt"],
      ],
      include: [
        {
          model: Wallet,
          as: "wallet",
          required: false,
          attributes: ["wa_amount_balance", "wa_currency"],
        },
      ],
      limit: value.limit,
      offset: value.limit * (value.page - 1),
      order: [["user_id", "DESC"]],
    });

    /* ===============================
       RESPONSE
    ================================ */
    return res.status(200).json({
      status: true,
      message: "Employees fetched successfully!",
      data: {
        list: rows,
        total: count,
      },
    });
  } catch (error) {
    next(error);
  }
};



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
                user_id:id,}
                ,
               attributes: [
        'user_id',
        'user_tax_certificate'
      ]
          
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





// fetch agent details by ID

exports.getAgentCommissionsById = async (req, res,next) => {
  try {

    const schema = Joi.object({
      id: Joi.number().integer().positive().required()
    })

    const { error, value } = schema.validate(req.params, { abortEarly: false });

    if (error) {
      const errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: errors,
      });
    }

    const agentId = value.id;

    // Get all commission types for the agent (no filter = get all types)
    const commissions =  await commissionService.getCommissions(agentId);

    // Check if any commissions exits

    const hasCommissions = (commissions.own &&  commissions.own.length > 0) ||
      (commissions.operose && commissions.operose.some(c => c.id !== null)) ||
      (commissions.parent && commissions.parent.length > 0);


      let agent = await User.findOne({
        where:{
          user_id:agentId
        }
      });


      if(!agent){
        return res.status(200).json({
        status : false,
        message : "Agent not found!"
      })
      }

      let haveParentAgent = agent.user_parent_agent_id;

      if (!hasCommissions) {
      return res.status(200).json({
        status: false,
        message: "No commission settings found for this agent",
        data: {
          own: [],
          operose: commissions.operose || [], // Still return default leamigo commissions
          parent: [],
          haveParentAgent : haveParentAgent ? true : false,
        }
      });
    }


console.log("Commissions:", commissions);

return res.status(200).json({
  status: true,
  message: "Commission settings found",
  data: {
    own: commissions.own || [],
    operose: commissions.operose  || [],
    parent: commissions.parent || [],
    haveParentAgent: !!haveParentAgent
  }
});


    
    
  } catch (error) {
    next(error)
  }
}


exports.updateAgentCommissions = async (req, res, next) => {
  try {

    // Validate request body
    const bodySchema = Joi.object({
      agentId: Joi.number().integer().required(),
      commission_type: Joi.string().valid("own", "operose", "parent").required(),
      commissions: Joi.array().items(
        Joi.object({
          id: Joi.number().integer().allow(null).optional(),
          commission_type: Joi.string().valid("own", "operose", "parent").required(),
          service: Joi.string().valid(
            "transfer",
            "rental",
            "esim",
            "ferry",
            "hotel",
            "flights",
            "insurance"
          ).required(),
          commission_value: Joi.number().min(0).required(),
          commission_value_type: Joi.string().valid("percentage", "fixed").required(),
          status: Joi.boolean().optional().default(true)
        })
      ).min(1).required()
    });

    const { error: bodyError, value: bodyValue } = bodySchema.validate(req.body, { abortEarly: false });

    if (bodyError) {
      const errors = bodyError.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "Request body validation error",
        data: errors,
      });
    }

    const { commission_type, commissions, agentId } = bodyValue;

    // Additional validation based on commission type
    if (commission_type === "own" || commission_type === "parent") {
      const activeCommissions = commissions.filter(c => c.status && c.commission_value > 0);
      if (activeCommissions.length === 0) {
        return res.status(422).json({
          status: false,
          message: "Please set at least one active commission with a value greater than zero.",
        });
      }
    }

    if (commission_type === "operose") {
      const hasPositiveCommission = commissions.some(c => c.commission_value > 0 && c.status);
      if (!hasPositiveCommission) {
        return res.status(422).json({
          status: false,
          message: "Please enter a commission value greater than zero in at least one active service.",
        });
      }
    }

    // Update commissions using the service
    await commissionService.setCommissions(agentId, commissions, commission_type);

    return res.status(200).json({
      status: true,
      message: `${commission_type.charAt(0).toUpperCase() + commission_type.slice(1)} commissions updated successfully`,
    });
  } catch (error) {
    next(error);
  }
};


// Save agent details
exports.updateAgentDetails = async (req, res, next) => {
  try {
    const schema = Joi.object({
      user_id: Joi.number().required(),
      user_fname: Joi.string().optional(),
      user_lname: Joi.string().optional(),
      user_phone_no: Joi.string().optional(),
      user_company_name: Joi.string().optional().allow(null),
      user_company_website: Joi.string().optional().allow(null),
      user_company_phone: Joi.string().optional().allow(null),
      user_city_id: Joi.number().optional().allow(null),
      user_tax_id_number: Joi.string().optional().allow(null),
      user_company_type: Joi.string().optional().allow(null),
      user_legal_entity_name: Joi.string().optional().allow(null),
      user_legal_entity_city_id: Joi.number().optional().allow(null),
      user_legal_address: Joi.string().optional().allow(null),
      user_legal_address_postcode: Joi.string().optional().allow(null),
      user_legal_contract_currency: Joi.string().optional().allow(null),
      user_brand_name: Joi.string().optional().allow(null),
      user_master_agent: Joi.boolean().optional(),
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });
    
    if (error) {
      const errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: errors,
      });
    }

    const { user_id, user_city_id, user_legal_entity_city_id, ...restFields } = value;

    // Check if agent exists
    const agent = await User.findOne({ where: { user_id } });
    if (!agent) {
      return res.status(404).json({
        status: false,
        message: "Agent not found",
      });
    }

    // Only include fields that are not undefined
    const updateData = {};
    for (const [key, val] of Object.entries(restFields)) {
      if (val !== undefined) {
        updateData[key] = val;
      }
    }

    // Handle city update
    if (user_city_id !== undefined && user_city_id !== null) {
      const city = await HotelCity.findOne({ where: { id: user_city_id } });
      if (city) {
        updateData.user_city_id = user_city_id;
        updateData.user_city_name = city.name;
        updateData.user_country_name = city.country_name;
      }
    }

    // Handle legal entity city update
    if (user_legal_entity_city_id !== undefined && user_legal_entity_city_id !== null) {
      const legalCity = await HotelCity.findOne({ where: { id: user_legal_entity_city_id } });
      if (legalCity) {
        updateData.user_legal_entity_city_id = user_legal_entity_city_id;
        updateData.user_legal_city_name = legalCity.name;
        updateData.user_legal_country_name = legalCity.country_name;
      }
    }

    console.log(updateData);

    const [affectedRows] = await User.update(updateData, {
      where: { user_id },
    });

    return res.status(200).json({
      status: true,
      message: "Agent details updated successfully!",
      data: { updated: affectedRows > 0 },
    });
  } catch (error) {
    next(error);
  }
};


exports.updatePassword = async (req, res, next)=>{
  try {
    
    const {agentId, password} = req.body;

     if (!agentId || !password) {
      return res.status(400).json({
        status: false,
        message: "Agent ID and password are required",
      });
    }

    const agent = await User.findOne({
      where:{
        user_id:agentId
      }
    })

    if (!agent) {
      return res.status(404).json({
        status: false,
        message: "Agent not found",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    agent.user_password = hashedPassword;
    await agent.save();

    res.status(200).json({
      status: true,
      message: "Password updated successfully",
    });

  } catch (error) {
    next(error)
  }
}


exports.updateAccountStatus = async (req, res, next) => {
  const transaction = await User.sequelize.transaction();
  let isCommitted = false;
  
  try {
    const schema = Joi.object({
      user_id: Joi.number().required(),
      user_account_status: Joi.string().valid("pending", "requested", "blocked", "active").required(),
    });
    
    const { error, value } = schema.validate(req.body, { abortEarly: false });
    if (error) {
      const errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: errors,
      });
    }
    
    const { user_id, user_account_status } = value;
    
    // Fetch the agent
    const agent = await User.findByPk(user_id, { transaction });
    if (!agent) {
      return res.status(404).json({
        status: false,
        message: "Agent not found",
      });
    }
    
    const previousStatus = agent.user_account_status;
    const statusChangedToActive = previousStatus === "requested" || previousStatus ==="pending" && user_account_status === "active";
    
    await agent.update(
      { user_account_status, user_currency: agent.user_legal_contract_currency },
      { transaction }
    );
    
    if (statusChangedToActive) {
      // Check existing commissions
      const existingCommission = await UserCommission.findAll({
        where: {
          agent_id: user_id,
          service: SERVICE_TYPES,
        },
        attributes: ["service", "commission_type"],
        transaction
      });
      
      const existingMap = new Map();
      for (const c of existingCommission) {
        if (!existingMap.has(c.service)) {
          existingMap.set(c.service, new Set());
        }
        existingMap.get(c.service).add(c.commission_type);
      }
      
      const newCommissions = [];
      for (const service of SERVICE_TYPES) {
        const existingTypes = existingMap.get(service) || new Set();
        
        // Always create 'own' commission if missing
        if (!existingTypes.has("own")) {
          newCommissions.push({
            agent_id: user_id,
            service,
            commission_type: "own",
            commission_value: 0,
            commission_value_type: "fixed",
            status: true,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
        }
        
        // If agent has a parent, create 'parent' commission if missing
        if (agent.user_parent_agent_id && !existingTypes.has("parent")) {
          newCommissions.push({
            agent_id: user_id,
            service,
            commission_type: "parent",
            commission_value: 0,
            commission_value_type: "fixed",
            status: true,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
        }
      }
      
      // Bulk create new commissions if any
      if (newCommissions.length > 0) {
        await UserCommission.bulkCreate(newCommissions, { transaction });
      }
    }
    
    await transaction.commit();
    isCommitted = true;
    
    return res.status(200).json({
      status: true,
      message: `Agent account status updated to ${user_account_status}`, // Fixed typo here
      data: { user_account_status },
    });
    
  } catch (error) {
    if (!isCommitted) {
      await transaction.rollback();
    }
    next(error);
  }
};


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

