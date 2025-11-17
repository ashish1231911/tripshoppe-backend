const bcrypt = require("bcrypt");
const Joi = require("joi");
const moment = require("moment");
const User = require("../../models/users");
const  OtpRequest = require("../../models/otpRequest"); // Add this import
const { encryptArray } = require("../../helpers/encoder.helper");
const { errorHandler } = require("../../utils/error"); // Add this import
const jwt = require("jsonwebtoken");
const mailService = require("../email/mail.service");
const nodemailerProvider = require("../email/providers/nodemailer.provider");

class AuthService {

    async login(req, res, next) {
        try {
            const { email, password } = req.body;
            
            if (!email || !password) {
                return next(errorHandler(400, "Please fill all fields"));
            }


            // Check if user exists & email verified
            const user = await User.findOne({
                where: { 
                    user_email: email, 
                    user_email_verified: 1 
                },
            });

            if (!user) {
                return next(errorHandler(404, "Invalid Email or Password"));
            }

            // Check password
            const isMatch = await bcrypt.compare(password, user.user_password);
            if (!isMatch) {
                return next(errorHandler(401, "Invalid Email or Password"));
            }

            // Create JWT payload
            const payload = {
                id: user.user_id,
                email: user.user_email,
                role: user.user_role,
            };

            // Sign JWT
            const token = jwt.sign(payload, process.env.JWT_SECRET);

            // Remove password from response
            const { user_password, ...userWithoutPassword } = user.dataValues || user;

            res.cookie("access_token", token, { httpOnly: true })
                .status(200)
                .json({
                    message: "Login successful",
                    token,
                    user: {
                        id: user.id,
                        email: user.user_email,
                        name: `${user.user_fname} ${user.user_lname}`,
                        ...userWithoutPassword
                    },
                });

        } catch (error) {
            next(error);
        }
    }

   

    splitName(name) {
        const [first_name, ...last] = name.trim().split(" ");
        const last_name = last.join(" ") || first_name;
        return [first_name, last_name];
    }

   async generateOTP(user_id) {
    const otp = Math.floor(1000 + Math.random() * 9000);

    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 5); 

    await OtpRequest.create({
        user_id,
        otp,
        expires_at: expiresAt
    });

    return otp;
}


    async sendEmailVerificationOtp(user_id, email, name) {
    const otp = await this.generateOTP(user_id);

    let user = await User.findOne({
        where: {
            user_email:email,
            },
    })
    
    if(user){
        user.user_email_otp= otp;
        await user.save();
    }
   

    console.log(`Generated OTP for user ${user_id}: ${otp} `);

    // await sendOTPEmail(
    //     email, 
    //     otp,  
    // );

    console.log(`Sending OTP ${otp} to email ${email}`);

    await nodemailerProvider.sendOtpGmail(

        email,
        name,
        otp
    )
}

    async verifyEmail(req, res, next) {
        try {
            const { email, otp } = req.body;

            if (!email || !otp) {
                return next(errorHandler(400, "Email and OTP are required"));
            }

            const normalizedEmail = email.toLowerCase();
            
            const user = await User.findOne({ where: { user_email: normalizedEmail } });
            if (!user) {
                return next(errorHandler(404, "User not found"));
            }

            // Find valid OTP
            const otpRecord = await OtpRequest.findOne({
                where: {
                    user_id: user.id,
                    otp: parseInt(otp),
                    expiry: {
                        [require('sequelize').Op.gt]: new Date()
                    }
                }
            });

            if (!otpRecord) {
                return next(errorHandler(400, "Invalid or expired OTP"));
            }

            // Update user as verified
            await User.update(
                { user_email_verified: 1 },
                { where: { id: user.id } }
            );

            // Delete used OTP
            await OtpRequest.destroy({ where: { id: otpRecord.id } });

            res.status(200).json({
                message: "Email verified successfully"
            });

        } catch (error) {
            next(error);
        }
    }

    async forgotPasswordSendOTP(email) {

        const user =  await User.findOne({where: {user_email:email}});
        if(!user){
            throw new Error("User not found");
        }

        await this.sendEmailVerificationOtp(
            user.user_id, 
            email,
            `${user.user_fname} ${user.user_lname}`

        )



    
    }

    async verifyForgotPasswordOtp(email, otp) {
        const user = await User.findOne({
            where:{
                user_email:email
            }
        })

        if(!user){
            throw new Error("User not found");
        }

    const otpRequest = await OtpRequest.findOne({
        where: {
            user_id: user.user_id,
            otp,
            status: "pending",
        },
        order: [["created_at", "DESC"]],
    });

    console.log("request", user.user_id, otp, otpRequest);

    if(!otpRequest){
        throw new Error("Invalid OTP");
    }

    const currentTime = moment();
    const otpExpiryTime = moment(otpRequest.expires_at);


    if(currentTime.isAfter(otpExpiryTime)){
      // Mark the OTP as expired if it's past the expiration time

        await otpRequest.update({status:"expired"});
        throw new Error("OTP has expired");
    }

    // Mark the OTP as validated
    await otpRequest.update({status:"validated" , validated_at: new Date()});


    return {message: "OTP verified successfully"};
    }


    async resetPassword(email, otp, newPassword) {
        const user = await User.findOne({
            where:{
                user_email:email
            }
        })

        if(!user) {
            throw new Error("User not found");
        }

        const otpRequest = await  OtpRequest.findOne({
            where:{
                user_id:user.user_id,
                otp,
                status:"validated",
            },
            order: [["created_at", "DESC"]],
        });

        if(!otpRequest){
            throw new Error("Invalid or already used OTP");
        }


        const hashedPassword = await bcrypt.hash(newPassword, 10);

        user.user_password =  hashedPassword;
        await user.save();

        return {message: "Password reset successfully"};

    }

    

}

module.exports = new AuthService();