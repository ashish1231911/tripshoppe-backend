const nodemailer = require("nodemailer");
require("dotenv").config();

class NodemailerProvider {
  constructor() {
    this.transporter = nodemailer.createTransport({
      service: 'gmail',
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: process.env.APP_NAME,
        pass: process.env.APP_PASS
      },
    });
  }

  getName() {
    return "Nodemailer-Gmail";
  }

  async sendEmail(email, subject, html, cc = null) {
    try {
      const mailOptions = {
        from: {
          name: "Operose",
          address: process.env.APP_NAME
        },
        to: email,
        subject: subject,
        html: html,
      };

      // Add CC if provided
      if (cc && cc.length > 0) {
        mailOptions.cc = cc;
      }

      const info = await this.transporter.sendMail(mailOptions);

      return {
        success: true,
        emailTransactionId: info.messageId,
        response: info.response,
      };
    } catch (error) {
      console.error("Nodemailer error:", error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  // Keep the OTP method for backward compatibility
  async sendOtpGmail(email, name, otp) {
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

    return this.transporter.sendMail(mailOptions);
  }
}

module.exports = new NodemailerProvider();