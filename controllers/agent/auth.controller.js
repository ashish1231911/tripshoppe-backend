const AuthService = require("../../services/agent/Auth.service");
const bcryptjs  = require("bcrypt");
const jwt = require("jsonwebtoken");
const User = require("../../models/users");
const Joi = require("joi");
const { encryptArray, decryptArray } = require("../../helpers/encoder.helper");
const Wallet = require("../../models/wallet");



const login = async (req, res) => {
  try {
    const schema = Joi.object({
      email: Joi.string().required(),
      password: Joi.string().required(),
      role: Joi.string().required()
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      let errors = [];
      errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: errors,
      });
    }

    let user = await User.findOne({
      where: {
        user_email: value.email
      }
    });

    if (!user) {
      return res.status(404).json({
        status: false,
        message: "User not found",
        errorCode: "USER_NOT_FOUND"
      });
    }

    const passwordMatch = await bcryptjs.compare(
      value.password,
      user.user_password
    );

    if (!passwordMatch) {
      return res.status(401).json({
        status: false,
        message: "Invalid email or password",
        errorCode: "INVALID_CREDENTIALS"
      });
    }

    // Check if the role matches the one stored in database
    if (user.user_role !== value.role) {
      return res.status(403).json({
        status: false,
        message: `Invalid role. Expected '${user.user_role}' but received '${value.role}'`,
        errorCode: "INVALID_ROLE"
      });
    }


    // Send OTP for login verification


    if(user.user_email_verified !== 1) {
      await AuthService.forgotPasswordSendOTP(value.email);
    }


    await Wallet.create({
         wa_user_id:user.user_id,
          wa_wt_id: 1,
          wa_status: 0,
    })


    
    const payload = {
      id: user.user_id,
      email: user.user_email,
      role: user.user_role,
    };

    const authtoken = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '7d' });

    const { user_password,user_email_otp,  ...userWithoutSenstiveData } = user.dataValues || user;

    const cookieOptions = {
      httpOnly:true,
      secure:process.env.NODE_ENV === 'production',
      sameSite:'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000, 
      path:"/"
    }

    res.cookie("access_token", authtoken, cookieOptions)
       .status(200)
       .json({
        status: true,
        message: "Login successful. OTP sent to your email for verification.",
        authtoken,
        user: {
          id: user.user_id,
          email: user.user_email,
          role: user.user_role,
          name: `${user.user_fname} ${user.user_lname}`,
          ...userWithoutSenstiveData
        }
       });

  } catch (error) {
    console.error('Login error:', error);
    
    res.status(500).json({
      status: false,
      message: "Internal Server Error",
      errorCode: "INTERNAL_SERVER_ERROR",
    });
  }
};





const register = async (req, res) => {
    try {
        // Enhanced validation schema with better rules
        const schema = Joi.object({
            name: Joi.string().trim().min(2).max(100).required(),
            email: Joi.string().email().trim().lowercase().required(),
            phone: Joi.string().required(),
            password: Joi.string().required(),
            role: Joi.string().valid("employee", "admin").default("employee")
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


        const ADMIN_WHITELIST= ['sandeep@operose.net.in'];
        

        // Check if trying to register as admin
        if(value.role === 'admin'){
          if(!ADMIN_WHITELIST.includes(value.email)){
             return res.status(403).json({
                    status: false,
                    message: "You are not authorized to register as admin",
                    errorCode: "ADMIN_REGISTRATION_FORBIDDEN"
                });
          }
        }

     

        // Check if user already exists
        const existingUser = await User.findOne({
            where: { user_email: value.email }
        });

        if (existingUser) {
            if (existingUser.user_email_verified === 1) {
                return res.status(409).json({
                    status: false,
                    message: "Email already exists",
                    errorCode: "EMAIL_EXISTS"
                });
            } else {
               
                await AuthService.forgotPasswordSendOTP(value.email);
                return res.status(200).json({
                  status: true,
                  message: "User already exists but not verified. OTP sent to email.",
                  requiresVerification: true
                });
                
            }
        }

        // Parse name properly
        const { firstName, lastName } = parseName(value.name);

        // Hash password
        const hashedPassword = await bcryptjs.hash(value.password, 12); // Increased rounds for better security

        // Create new user
        const newUser = await User.create({
            user_fname: firstName,
            user_lname: lastName,
            user_email: value.email,
            user_phone_no: value.phone,
            user_password: hashedPassword,
            user_role: value.role,
            user_email_verified: 0, // Explicitly set as unverified
            user_parent_agent_id:77,
            user_designation:"",
            created_at: new Date(),
            updated_at: new Date()
        });

        // Send verification OTP
       await AuthService.forgotPasswordSendOTP( value.email);

       let token = encryptArray({
        email: value.email,
        password: value.password,
       })

       

        return res.status(201).json({
            status: true,
            message: "User registered successfully. Please check your email for verification OTP.",
            data: {
                userId: newUser.user_id,
                email: value.email,
                requiresVerification: true,
                token: token
            }
        });

    } catch (error) {
        console.error('Registration error:', error);
        
        // Handle specific database errors
        if (error.name === 'SequelizeUniqueConstraintError') {
            return res.status(409).json({
                status: false,
                message: "Email already exists",
                errorCode: "EMAIL_EXISTS"
            });
        }

        if (error.name === 'SequelizeValidationError') {
            return res.status(422).json({
                status: false,
                message: "Database validation error",
                data: error.errors.map(err => err.message)
            });
        }

        return res.status(500).json({ 
            status: false,
            message: "Something went wrong during registration. Please try again.",
            errorCode: "INTERNAL_SERVER_ERROR"
        });
    }
};





const parseName = (fullName) => {
    const nameParts = fullName.trim().split(/\s+/); // Split by any whitespace
    
    let firstName = '';
    let lastName = '';
    
    if (nameParts.length === 1) {
        firstName = nameParts[0];
        lastName = ''; // Empty last name if only one name provided
    } else if (nameParts.length === 2) {
        firstName = nameParts[0];
        lastName = nameParts[1];
    } else if (nameParts.length > 2) {
        firstName = nameParts[0];
        lastName = nameParts.slice(1).join(' '); // Join remaining parts as last name
    }
    
    return { firstName, lastName };
};




const registerOTP = async (req, res) => {
  try {
    const schema = Joi.object({
      token: Joi.string().required(),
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

     var decryptData = decryptArray(value.token);

     var user =  await User.findOne({
      where:{
        user_email: decryptData.email
      }
     });

     if(!user){
      return res.status(404).json({
        status: false,
        message: "User not found",
        errorCode: "USER_NOT_FOUND"
      });
     }else{
      await AuthService.sendEmailVerificationOtp(
        
        user.user_email,
        `${user.user_fname} ${user.user_lname}`

      );
      return res.status(200).json({
        status: true,
        message: "OTP sent to email for verification",
        data:{
          email: user.user_email,
          password: decryptData.password
        }
      });
     }



  } catch (error) {
    console.error("Error in registerOTP:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      errorCode: "INTERNAL_SERVER_ERROR",
    });
  }
}

const resendOTP= async (req, res) => {
  try {
    const schema =Joi.object({
      email: Joi.string().required(),
    })


    const { error, value } = schema.validate(req.body, {abortEarly: false });

    if(error){
      let errors = [];
      errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "validation error",
        data: errors,
      });
    }
   

    let user  = await User.findOne({
      where:{
        user_email: value.email

      }
    })

    if(!user) {
      return res.status(200).json({
        status: false,
        message: "No user found!",
      });
    }
    else{
      await AuthService.forgotPasswordSendOTP(value.email);
      return res.status(200).json({

        status: true,
        message: "OTP Re-sent!",
      })
    }
 


  } catch (error) {
     console.log(error);
     return res.status(500).json({
      status: false,
      message: "Internal Server Error",
     })
  }
}


const verifyOTP = async (req, res) => {
  try {
    // Step 1: Validate input
    const schema = Joi.object({
      email: Joi.string().required(),
      otp: Joi.string().required(),
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: error.details.map((el) => el.message),
      });
    }

    
    const user = await User.findOne({
      where: { user_email: value.email },
    });

    if (!user) {
      return res.status(404).json({
        status: false,
        message: "User not found",
        errorCode: "USER_NOT_FOUND",
      });
    }



     let response =  await AuthService.verifyForgotPasswordOtp(
      value.email,
      value.otp
    );



    res.status(200).json({
      status: true,
      message:response.message
    });


   
   
  } catch (error) {
    console.error("Error in verifyOTP:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      errorCode: "INTERNAL_SERVER_ERROR",
    });
  }
};



const verifyLoginOtp = async (req, res) =>{
  try {
     // Step 1: Validate input
    const schema = Joi.object({
      email: Joi.string().required(),
      otp: Joi.string().required(),
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: error.details.map((el) => el.message),
      });
    }

    
    const user = await User.findOne({
      where: { user_email: value.email },
    });

    if (!user) {
      return res.status(404).json({
        status: false,
        message: "User not found",
        errorCode: "USER_NOT_FOUND",
      });
    }


     let response =  await AuthService.verifyForgotPasswordOtp(
      value.email,
      value.otp
    );

   

    user.user_email_verified = 1;
    await user.save();

    return res.status(200).json({
      status: true,
      message:response.message
    });

    
  } catch (error) {
    console.error("Error in verifyLoginOtp:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      errorCode: "INTERNAL_SERVER_ERROR",
    });
  }
}



const forgotPasswordSendOTP =  async (req, res) => {
  try {

    const schema = Joi.object({
      email: Joi.string().required(),
    })

    const {error, value} = schema.validate(req.body,{abortEarly:false});

    if(error){
      var errors = [];
      errors = error.details.map((el)=> el.message);
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data:errors

      })
    }

    await AuthService.forgotPasswordSendOTP(value.email);
    return res.status(200).json({
      status: true,
      message: "OTP sent successfully",
    })

    
  } catch (error) {
    console.log( "Error in forgotPasswordSendOTP:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      errorCode: "INTERNAL_SERVER_ERROR",
      });
  }
}

const verifyPasswordOTP = async (req, res) => {
  try {

    const schema = Joi.object({
      email: Joi.string().required(),
      otp: Joi.string().required(),
    })

    const {error, value} = schema.validate(req.body,{abortEarly:false});

    if(error) {
      var errors = [];
      errors = error.details.map((el)=> el.message);
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data:errors
        });
    }

    let response =  await AuthService.verifyForgotPasswordOtp(
      value.email,
      value.otp
    );

    res.status(200).json({
      status: true,
      message:response.message
    });



    
  } catch (error) {
    console.log("error",error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      errorCode: "INTERNAL_SERVER_ERROR",
      });
  }
}


const resetPassword = async(req, res) => {
  try {
    const schema = Joi.object({
      email: Joi.string().required(),
      otp: Joi.string().required(),
      password: Joi.string().required(),
    });

    const {error, value} = schema.validate(req.body,{abortEarly:false});
    if(error) {
      var errors = [];
      errors = error.details.map((el)=> el.message);
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data:errors
        });
        }

        const response = await AuthService.resetPassword(
          value.email,
          value.otp,
          value.password
        );

        return res.status(200).json({
          status: true,
          message: response.message
        });


  } catch (error) {
    console.error ("error", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      errorCode: "INTERNAL_SERVER_ERROR",
      });
  }
}


const getUserprofile = async (req, res, next) => {
  try {
    const user = req.user;
    
    // Destructure to exclude user_email_otp
    const { user_email_otp, ...userWithoutOtp } = user;
   
    res.status(200).json({
      status: true,
      message: "User profile retrieved successfully",
      user: userWithoutOtp
    });
  } catch (error) {
    console.error('Get user profile error:', error);
    res.status(500).json({
      status: false,
      message: "Internal Server Error",
      errorCode: "INTERNAL_SERVER_ERROR"
    });
  }
};
  


  


const signOut =(req, res, next) => {
        try {
             res.clearCookie("access_token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/'
    });
            res.status(200).json({
                message: 'User has been logged out successfully!'
            });
        } catch (error) {
           console.error('Logout error:', error);
    
    res.status(500).json({
      status: false,
      message: "Internal Server Error",
      errorCode: "INTERNAL_SERVER_ERROR"
    });
        }
    }



module.exports = {
    register,
    login,
    resendOTP,
    verifyOTP,
    verifyLoginOtp,
    forgotPasswordSendOTP,
    verifyPasswordOTP,
    resetPassword,
    getUserprofile,
    signOut
};