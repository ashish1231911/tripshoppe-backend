const ejs = require("ejs");
const fs = require("fs");
const path = require("path");
const nodemailerProvider = require("./providers/nodemailer.provider");




const EmailLogs = require("./logs/email_logs")

class MailService{
    constructor(){
        this.providers = [nodemailerProvider];
    }

    async isGmail(email){
         const gmailRegex = /^[a-zA-Z0-9._%+-]+@gmail\.com$/;
          return gmailRegex.test(email);
    }
    
    
    async sendEmail(email, subject, html, cc=null, type=null, booking_id=null){
    for(const provider of this.providers){
        try {
           console.log("provider", provider);
           const result = await provider.sendEmail(email, subject, html, cc);
           console.log("Email result", result);
           if(result.success){
              await EmailLogs.logEmailStatus(
               result.emailTransactionId,
               email,
               type ? type : subject,  // Fixed: Use type if provided, else subject
               provider.getName(),
               "send",
               {subject, body:html,cc},
               booking_id
              );
              return true;
           } 
        } catch (error) {
             console.error(`Error with ${provider.getName()}:`, error);
            const id = "unknown_" + Date.now();  // Fixed typo: "unknow" to "unknown_"
            await EmailLogs.logEmailStatus(
              id,
              email,
              type ? type : subject,  // Fixed: Use type if provided, else subject
              provider.getName(),
              "failed",
              { subject, body: html, cc, error: error.message },
              booking_id
            );
        }
    }

    return false;
}

  async bookingCreateMail(email, data, agent_name = ""){
    const subject = `Booking Confirmation - Booking ID: ${data.booking_id}`;
    const templatePath = path.join(
        __dirname,
        "../../views/booking_confirm.ejs"
    );


    console.log("email", data);

    const html = ejs.render(fs.readFileSync(templatePath, "utf-8"), data);

    console.log(email, subject, html);
    this.sendEmail(email, subject, html);

    var adminEmails = [
      "ashish@leamigo.com"
    ];

    const adminEmailSubject = `Booking Received from Agent ${agent_name}`;


     for (const emailAddress of adminEmails) {
      await this.sendEmail(emailAddress, adminEmailSubject, html);
    }
  }

   async hotelBookingTemplate(email, folder_path, templateName, data, subject = null) {

    const finalSubject = subject
    const templatePath = path.join(
      __dirname,
      `../../views/${folder_path}/${templateName}.ejs`,
    );

    try {
      console.log("Rendering EJS template:", templatePath);

      // Render the HTML from EJS
      const html = await ejs.renderFile(templatePath, data, {
        root: path.join(__dirname, "../../views"),
      });

      // Send email to customer
      await this.sendEmail(email, finalSubject, html);
    } catch (error) {
      console.error("Error rendering EJS template:", error);
      throw error;
    }

    // Admin Emails
    // let adminEmails = [];
    // if (process.env.NODE_ENV !== "development") {
    //   adminEmails = [
    //     "ops@leamigo.com",
    //     "farah@leamigo.com",
    //     "nazeeb@leamigo.com",
    //     "ronakonline1@gmail.com",
    //   ];
    // }

    // // Send email to each admin
    // for (const emailAddress of adminEmails) {
    //   await this.sendEmail(emailAddress, subject, html);
    // }
  }

  async agentCreateMail(email, data) {
    const subject = "Welcome to Leamigo! Your Login Details and API Key";
    const text = `Hi ${data.name}, ...`;

    return this.sendEmail(email, subject, text);
  }

  async otpVerificationMail(email, data) {
    const subject = "Verify Your Account - OTP Inside";
    const templatePath = path.join(__dirname, "../../views/otp_email.ejs");
    const html = ejs.render(fs.readFileSync(templatePath, "utf-8"), data);

    return this.sendEmail(email, subject, html);
  }

  async sendHtmlEmail(email, data) {
    const subject = "Leamigo Travel Deals";
    const templatePath = path.join(__dirname, "../views/email_template.ejs");
    const html = ejs.render(fs.readFileSync(templatePath, "utf-8"), data);

    return this.sendEmail(email, subject, html);
  }

  async sendEmailTemplate(email, folder_path, templateName, data) {
    const templatePath = path.join(
      __dirname,
      `../../views/${folder_path}/${templateName}.ejs`,
    );

    try {
      console.log("Rendering EJS template:", templatePath);
      // Use `ejs.renderFile` with root option for includes
      const html = await ejs.renderFile(templatePath, data, {
        root: path.join(__dirname, "../../views"),
      });
      return this.sendEmail(email, data.subject, html);
    } catch (error) {

      console.error("Error rendering EJS template:", error);
      throw error;
    }
  }

  async sendTemplatedEmail(data) {


    console.log("data", data);
    try {
      console.log("Rendering EJS template:", data.template);
      // Use `ejs.renderFile` with root option for includes
      const html = await ejs.renderFile(data.template, data.data, {
        root: path.join(__dirname, "../../views"),
      });
      return this.sendEmail(data.email, data.subject, html, data?.cc, data?.type, data?.booking_id);
    } catch (error) {

      console.error("Error rendering EJS template:", error);
      throw error;
    }
  }

  async sendEnquiryMail(agentEmail, data, agent_name = "", type) {

    const capitalizedType = type.charAt(0).toUpperCase() + type.slice(1).toLowerCase(); // Combo or Transfer
    const subject = `${capitalizedType} Enquiry Confirmation - ${data.packageName || ""}`;
    const templatePath = path.join(__dirname, `../../views/${type}_enquiry.ejs`);

    // 4. Render the EJS template with provided data
    const html = await ejs.renderFile(templatePath, {
      type: capitalizedType,
      data,
    });

    await this.sendEmail(agentEmail, subject, html);

    // Send to admin team
    const adminEmails = ["ashish@leamigo.com"];
    const adminSubject = `New ${capitalizedType} Enquiry from Agent ${agent_name}`;

    for (const adminEmail of adminEmails) {
      await this.sendEmail(adminEmail, adminSubject, html);
    }
  }
  async sendResponseMail(agentEmail, data, agent_name = "", type) {

    const capitalizedType = type.charAt(0).toUpperCase() + type.slice(1).toLowerCase(); // Combo or Transfer
    const subject = `Response to your ${data.packageName || ""} query`;
    const templatePath = path.join(__dirname, `../../views/${type}_response.ejs`);

    // 4. Render the EJS template with provided data
    const html = await ejs.renderFile(templatePath, {
      type: capitalizedType,
      data,
    });

    await this.sendEmail(agentEmail, subject, html);

    // Send to admin team
    const adminEmails = ["ashish@leamigo.com"];
    const adminSubject = `New ${capitalizedType} Enquiry from Agent ${agent_name}`;

    for (const adminEmail of adminEmails) {
      await this.sendEmail(adminEmail, adminSubject, html);
    }
  }


}

module.exports = new MailService();