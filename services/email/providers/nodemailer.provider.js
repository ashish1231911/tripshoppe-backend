const nodemailer = require("nodemailer");
require("dotenv").config();


// const sendOTPEmail = async (email, otp) => {
//   const transporter = nodemailer.createTransport({
//     host: "smtp.ethereal.email",
//     port: 587,
//     auth: {
//       user: "sylvester.terry45@ethereal.email",
//       pass: "PKVRHfh7gbFCYFCZfH",
//     },
//   });

//   const mailOptions = {
//     from: "sylvester.terry45@ethereal.email",
//     to: email,
//     subject: "Your OTP Code",
//     text: `Your OTP code is ${otp}. It is valid for 10 minutes.`,
//     html: `
//          <p>Your OTP code is <strong>${otp}</strong>.</p>`,
//   };

//   return transporter.sendMail(mailOptions);
// };





const sendOtpGmail = async (email,name,otp ) =>{


  const transporter = nodemailer.createTransport({
     service: 'gmail',
   host: 'smtp.gmail.com',
   port: 465,
   secure: true,
    auth:{
      user:process.env.APP_NAME,
      pass:process.env.APP_PASS
    },

  });

const mailOptions = {
  from: {
    name: "Operose",
    address: process.env.APP_NAME
  },
  to: email,
  subject: "Your OTP Code",
  text: `Hello ${name}, your verification code is ${otp}. Please use this code within 10 minutes to complete your verification.`,
  html: `
    <div style="font-family: Arial, sans-serif;">
      <h2>Hello ${name}!</h2>
      <p>Your verification code is:</p>
      <h1 style="color: #007bff; background-color: #f8f9fa; padding: 20px; text-align: center; border-radius: 5px;">${otp}</h1>
      <p>This code is valid for 10 minutes.</p>
      <p>If you didn't request this code, please ignore this email.</p>
    </div>
  `,
};


  return transporter.sendMail(mailOptions);



}


module.exports = {
  // sendOTPEmail,

  sendOtpGmail
};

