const User = require("../../../models/users");
const Joi =  require("joi");
const { sequelize } = require("../../../models/index");
const bcrypt = require("bcrypt");
const Wallet = require("../../../models/wallet");
const {
  convertCurrency,
  getCurrencySymbol,
} = require("../../../helpers/currency.helper");
const { generateFileName, uploadFile } = require("../../../helpers/file.helper");

const HotelCity = require("../../../models/hotelCities");
const commissionService = require("../../../services/agentCommission/commission.service");



const getBasicDetails = async (req, res, next) =>{ 
    try {

        var user = await User.findOne({
            where:{
                user_id: req.user.id
            }
        });

        if(!user){
            return res.status(200).json({
                status:true,
                message:"User not found"
            })
        }

        var obj = {
            fname: user.user_fname,
            lname:user.user_lname,
            email:user.user_email,
            phone:user.user_phone_no
        }

        return res.status(200).json({
            status:true,
            message:"User details fetched successfully",
            data: obj
        })
        
    } catch (error) {
        next(error);
    }
}


const saveBasicDetails = async (req, res, next) => {
    try {

         const schema = Joi.object({
      fname: Joi.string().required(),
      lname: Joi.string().required(),
      phone: Joi.string().required(),
      email: Joi.string().email().required(),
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

    var user = await User.findOne({
        where:{
            user_id: req.user.id
        }
    })

    if(!user){
        return res.status(200).json({
        status: true,
        message: "Agent Not found!",
      }); 
    }

    user.user_fname = value.fname;
    user.user_lname = value.lname;
    user.user_email = value.email;
    user.user_phone_no = value.phone;

    await user.save();
    return res.status(200).json({
        status:true,
        message:"User details updated successfully"
    })
        
    } catch (error) {
        next(error);
    }
}


const updatePassword = async (req, res,next) => {
    try {

        const schema = Joi.object({
      old_password: Joi.string().required(),
      new_password: Joi.string().required(),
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


    const user = await User.findOne({
        where:{
            user_id: req.user.id
        }
    })

    if(!user){
        return res.status(200).json({
        status: true,
        message: "User Not found!",
      }); 
    }

    const match = await bcrypt.compare(value.old_password,user.user_password);

    
    if (!match) {
      return res.status(200).json({
        status: false,
        message: "Invalid Old Password",
      });
    }


var salt = await bcrypt.hash(value.new_password, 10);
user.user_password = salt;
await user.save();

 return res.status(200).json({
      status: true,
      message: "Password updated!",
    });

    } catch (error) {
       next(error); 
    }
}



const getCompanyDetails = async(req, res, next) => {
  try {

    const user = await User.findOne({
      where:{
        user_id: req.user.id,
      }
    });

    if(!user){
      return res.status(200).json({
        status:false,
        message:"Agent not found"
      })
    }


    const obj = {
     company_name: user.user_company_name,
     company_type: user.user_company_type,
     company_phone:user.user_company_phone,
     city_id:user.user_city_id,
     city_name: user.user_city_name,
     country_name: user.user_country_name,
     brand_name: user.user_brand_name,
     company_website:user.user_company_website,
     logo: user.user_brand_logo

    }

    return res.status(200).json({
      status:true,
      message:"Company details fetched!",
      data:obj
    })
    
  } catch (error) {
    next(error)
  }
}


const saveCompanyDetails = async (req, res, next) => {
  try {
    /* ================= VALIDATION ================= */
    const schema = Joi.object({
      company_name: Joi.string().required(),
      company_type: Joi.string()
        .valid("partner firm", "proprietorship", "llc", "pvt ltd", "other")
        .required(),
      company_phone: Joi.string().optional().allow(null, ""),
      city_id: Joi.required(), // accept number OR object
      brand_name: Joi.string().optional().allow(null, ""),
      company_website: Joi.string().uri().optional().allow(null, ""),
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });
    if (error) {
      return res.status(422).json({
        status: false,
        message: "validation error",
        data: error.details.map((el) => el.message),
      });
    }

    /* ================= NORMALIZE CITY ID ================= */
    const cityId =
      typeof value.city_id === "object"
        ? value.city_id.id
        : value.city_id;

    if (!cityId || isNaN(cityId)) {
      return res.status(422).json({
        status: false,
        message: "Invalid city id",
      });
    }

    /* ================= FILE UPLOAD ================= */
    const file = req.file;
    if (file) {
      const uniqueFileName = generateFileName(file.originalname);

      const uploadFileResponse = await uploadFile(
        `agents/${req.user.id}/brand/${uniqueFileName}`,
        file.buffer,
        file.mimetype
      );

      if (uploadFileResponse?.status === true) {
        await User.update(
          { user_brand_logo: uploadFileResponse.url },
          { where: { user_id: req.user.id } }
        );
      }
    }

    /* ================= CITY CHECK ================= */
    const city = await HotelCity.findOne({
      where: { id: cityId },
    });

    if (!city) {
      return res.status(200).json({
        status: false,
        message: "Invalid city id",
      });
    }

    /* ================= USER CHECK ================= */
    const user = await User.findOne({
      where: { user_id: req.user.id },
    });

    if (!user) {
      return res.status(200).json({
        status: false,
        message: "Agent not found!",
      });
    }

    /* ================= UPDATE USER ================= */
    user.user_company_name = value.company_name;
    user.user_company_type = value.company_type;
    user.user_company_phone = value.company_phone || null;
    user.user_city_id = city.id;
    user.user_city_name = city.name;
    user.user_country_name = city.country_name;
    user.user_brand_name = value.brand_name || null;
    user.user_company_website = value.company_website || null;

    await user.save();

    return res.status(200).json({
      status: true,
      message: "Company details saved successfully!",
    });
  } catch (error) {
    next(error);
  }
};



const getCompanyLegalDetails = async (req, res, next) => {
  try {

    const user = await User.findOne({
      where:{
        user_id: req.user.id,
      }
    });

    if(!user){
      return res.status(200).json({
        status:false,
        message:"Agent not found"
      });
    }


    const obj = {
           tax_id: user.user_tax_id_number,
      tax_certificate: user.user_tax_certificate,
      entity_name: user.user_legal_entity_name,
      city_id: user.user_city_id,
      city_name: user.user_city_name,
      country_name: user.user_country_name,
      legal_address: user.user_legal_address,
      postal_code: user.user_legal_address_postcode,
      contract_currency: user.user_legal_contract_currency,

    }


    console.log("obj",obj);

    return res.status(200).json({
      status:true,
      message:"company details fetched!",
      data:obj
    });


   
  } catch (error) {
    next(error)
  }
}


const saveCompanyLegalDetails = async(req, res,next ) => {
  try {

    const schema = Joi.object({
      tax_id:Joi.string().required(),
      entity_name:Joi.string().required(),
      city_id:Joi.number().required(),
      legal_address : Joi.string().required(),
      postal_code:Joi.string().required(),
      contract_currency:Joi.string().required()
    })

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


    var user = await User.findOne({
      where:{
        user_id:req.user.id
      }
    });


    if(!user){
      return res.status(200).json({
        status:true,
        message:"Agent Not Found!"
      })
    }

    const file = req.file;


     if(file){
      var uniqueFileName = generateFileName(file.originalname);
      const fileType = file.mimetype;
      var uploadFileResponse = await  uploadFile(
        "agents/" + req.user.id + "/brand/" + uniqueFileName,
        file.buffer,
      );

      if(uploadFileResponse.status == true){
        await User.update(
          {

            user_tax_certificate: uploadFileResponse.url
          },
          {
            where:{
              user_id: req.user.id
            }
          }
        )
      }

    }else if(!user.user_tax_certificate){
      return res.status(200).json({
          status: false,
        message: "Certificate file required!"
      })
    }


    let city = await HotelCity.findOne({
      where:{
        id:value.city_id
      }
    })

    if(!city){
      return res.status(200).json({
        status:false,
        message:"Invalid city id"
      })
    }


    user.user_tax_id_number = value.tax_id;
    user.user_legal_entity_name = value.entity_name;
    user.user_company_type = value.company_type;
    user.user_legal_entity_city_id =city.id;
    user.user_legal_city_name = city.name;
    user.user_legal_country_name = city.country_name;
    user.user_legal_address = value.legal_address;
    user.user_legal_address_postcode = value.postal_code;
    user.user_legal_contract_currency = value.contract_currency;
    await user.save();

    return res.status(200).json({
      status:true,
      message:"Company legal details saved!"
    })

    
  } catch (error) {
    next(error)
  }
}

const getAgreementDetails = async (req, res, next) => {
  try {
    const user = await User.findOne({
      where: {
        user_id: req.user.id,
      },
    });

    if (!user) {
      return res.status(200).json({
        status: false,
        message: "Agent not found!",
      });
    }
    const obj = {
      user_name: user.user_fname + " " + user.user_lname,
      user_email: user.user_email,
      company_type: user.user_company_type,
      company_phone: user.user_company_phone,
      brand_name: user.user_brand_name,
      tax_id: user.user_tax_id_number,
      entity_name: user.user_legal_entity_name,
      legal_address: user.user_legal_address,
      postal_code: user.user_legal_address_postcode,
      contract_currency: user.user_legal_contract_currency,
    };
    console.log("obj", obj);

    return res.status(200).json({
      status: true,
      message: "Agreement details fetched!",
      data: obj,
    });
  } catch (e) {
    next(e);
  }
};



const getCommissionSetting = async(req, res, next) => {
  try {

    const agentId = req.user.id;

 // Use the new service method with filtering for "own" commissions
    const commissions = await commissionService.getCommissions(agentId,["own"]);


    // Check if own commissions exist
    if(!commissions.own || commissions.own.length === 0){
      return res.status(200).json({
         status: false,
        message: "No commission settings found for this agent",
        data: []
      })
    }

    return res.status(200).json({
        status: true,
      message: "Commission settings found",
      data: commissions.own,
    })
    
    
  } catch (error) {
    next(error)
  }
}


const updateCommissionStatus = async (req, res, next) => {
  try {
    
    const schema = Joi.object({
      id:Joi.number().integer().positive().required(),
    })

    const {error, value} = schema.validate(req.body,{abortEarly:false});

    if(error){
       const errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: errors,
      });
    }

    const agentId = req.user.id;


    try {

      const updatedCommission = await commissionService.toggleCommissionStatus(value.id, agentId);

      return res.status(200).json({
        status: true,
        message: "Commission status updated successfully",
        data: {
          id: updatedCommission.id,
          status: updatedCommission.status
        }
      })
      
    } catch (serviceError) {
      if(serviceError.message === "Commission not found"){
         return res.status(404).json({
          status: false,
          message: "Commission setting not found",
        });
      }
      throw serviceError;
    }

  } catch (error) {
    next(error)
  }
}

const saveCommissionSettings = async(req, res, next) => {
  try {

    const schema = Joi.array().items(
      Joi.object({
          id: Joi.number().integer().allow(null).optional(),
         service: Joi.string().valid(
          "transfer",
          "rental",
          "flights",
          "insurance",
          "esim",
          "ferry",
          "hotel"
        ).required(),
        commission_value: Joi.number().min(0).required(),
        commission_value_type: Joi.string().valid("percentage", "fixed").required(),
        status: Joi.boolean().optional().default(true) 
      })
    ).min(1);

    const { error, value } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      const errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: errors,
      });
    }

    const agentId = req.user.id;
 // No percentage limit - agents can set any percentage value they want


   // Use the new service method
   await commissionService.setCommissions(agentId, value, "own");

   return res.status(200).json({
    status:true,
      message: "Commission settings updated successfully",
   })


    
  } catch (error) {
    next(error)
  }
}


// Additional helper function to get commission by service (bonus feature)
const getCommissionByService = async (req, res, next) => {
  try {
    const schema = Joi.object({
      service: Joi.string().valid(
        "transfer",
        "rental",
        "activity",
        "land_package",
        "esim",
        "ferry",
        "hotel"
      ).required(),
    });

    const { error, value } = schema.validate(req.params, { abortEarly: false });

    if (error) {
      const errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: errors,
      });
    }

    const agentId = req.user.id;
    const commission = await commissionService.getCommissionByService(agentId, value.service, "own");

    return res.status(200).json({
      status: true,
      message: commission.id ? "Commission found" : "Default commission returned",
      data: commission,
    });
  } catch (error) {
    next(error);
  }
};

// Additional helper function to set commission for specific service (bonus feature)
const setCommissionForService = async (req, res, next) => {
  try {
    const paramSchema = Joi.object({
      service: Joi.string().valid(
        "transfer",
        "rental",
        "activity",
        "land_package",
        "esim",
        "ferry",
        "hotel"
      ).required(),
    });

    const bodySchema = Joi.object({
      commission_value: Joi.number().min(0).required(),
      commission_value_type: Joi.string().valid("percentage", "fixed").required(),
      status: Joi.boolean().optional().default(true)
    });

    // Validate params
    const { error: paramError, value: paramValue } = paramSchema.validate(req.params, { abortEarly: false });
    if (paramError) {
      const errors = paramError.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "URL parameter validation error",
        data: errors,
      });
    }

    // Validate body
    const { error: bodyError, value: bodyValue } = bodySchema.validate(req.body, { abortEarly: false });
    if (bodyError) {
      const errors = bodyError.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "Request body validation error",
        data: errors,
      });
    }

    // No percentage limit - agents can set any percentage value

    const agentId = req.user.id;

    const commission = await commissionService.setCommissionForService(
      agentId,
      paramValue.service,
      {
        ...bodyValue,
        commission_type: "own"
      }
    );

    return res.status(200).json({
      status: true,
      message: "Commission set successfully",
      data: {
        id: commission.id,
        service: commission.service,
        commission_value: commission.commission_value / 100, // Convert back from cents
        commission_value_type: commission.commission_value_type,
        status: commission.status
      }
    });
  } catch (error) {
    next(error);
  }
};

// Additional helper function to delete commission (bonus feature)
const deleteCommission = async (req, res, next) => {
  try {
    const schema = Joi.object({
      id: Joi.number().integer().positive().required(),
    });

    const { error, value } = schema.validate(req.params, { abortEarly: false });

    if (error) {
      const errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: errors,
      });
    }

    const agentId = req.user.id;
    const deleted = await commissionService.deleteCommission(value.id, agentId);

    if (!deleted) {
      return res.status(404).json({
        status: false,
        message: "Commission not found or already deleted",
      });
    }

    return res.status(200).json({
      status: true,
      message: "Commission deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};


module.exports = {
    getBasicDetails,
    saveBasicDetails,
    updatePassword,
    getCompanyDetails,
    saveBasicDetails,
    getCompanyLegalDetails,
    saveCompanyLegalDetails,
    getAgreementDetails,
    saveCompanyDetails,
    getCommissionSetting,
    updateCommissionStatus,
    saveCommissionSettings
}
