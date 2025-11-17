const User = require("../../../models/users");
const Joi =  require("joi");
const { sequelize } = require("../../../models/index");
const bcrypt = require("bcrypt");
const Wallet = require("../../../models/wallet");
const {
  convertCurrency,
  getCurrencySymbol,
} = require("../../../helpers/currency.helper");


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


module.exports = {
    getBasicDetails,
    saveBasicDetails,
    updatePassword
}
