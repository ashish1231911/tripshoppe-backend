const Users = require("../../models/users");

const bcrypt = require("bcrypt");

const jwt = require("jsonwebtoken");
const  Joi = require("joi");


const login = async(req, res) => {
    try {
        
        const schema = Joi.object({
            email: Joi.string().required(),
            password:Joi.string().required(),
            remember_me: Joi.boolean().required(),
        });

        const {error, value}  = schema.validate(req.body,{abortEarly:false});


        if (error) {
      var errors = [];
      errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "validation error",
        data: errors,
      });
    }

    var user= await Users.findOne({
        where:{
            user_email: value.email,
        },
    })

    if(!user){
        return res.status(200).json({status:false, message:"Invalid Email" });
    }

    //check if user role is admin
    if(user.user_role !== 'admin'){
        return res.status(403).json({
             status: false, 
                message: "Access denied. Admin privileges required."
        })
    }


    const passwordMatch = await bcrypt.compare(
        value.password,
        user.user_password
    );

    if(!passwordMatch){
        return res.status(200).json({status:false, message:"Invalid Password" });
    }

    


    const token = jwt.sign({user: user},process.env.JWT_SECRET,{
        expiresIn: value.remember_me == true ? "12h" : "1h",
    });

    return res.status(200).json({
        status:true,
        message:"Login Successful",
        data:{
            userName: user.user_fname+ " "+ user.user_lname,
            accessToken: token
        }
    })

    } catch (error) {
        console.log(error);
        return res.status(500).json({
            status:false,
            message:"Something went wrong",
        })
    }
}



module.exports = {
    login
}