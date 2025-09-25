const mailService = require("../email/mail.service");
const ejs = require("ejs");
const path = require("path");

class HotelNotificationService {
  async sendBookingCreated(booking) {
    try {
      const { bookingType, data, email } = booking;

      if (!email) {
        console.error("Email is required");
        return;
      }

      if (!bookingType || !data) {
        console.error("Booking type and data are required");
        return;
      }

      let subject, templatePath;

      if (bookingType === "HOLD") {
        subject = `Hotel Booking on Hold`;
        templatePath = path.join(
          __dirname,
          "../../views/emails/hotels/hotel_booking_hold.ejs"
        );
      } else if (bookingType === "ON_REQUEST") {
        subject = `Hotel Booking Request Submitted - Awaiting Confirmation`;
        templatePath = path.join(
          __dirname,
          "../../views/emails/hotels/hotel_booking_on_request.ejs"
        );
      } else if (bookingType === "CONFIRMED") {
        subject = `Hotel Booking Confirmed`;
        templatePath = path.join(
          __dirname,
          "../../views/emails/hotels/hotel_booking_confirm.ejs"
        );
      } else if (bookingType === "VOUCHER1") {
        subject = `Hotel Voucher Confirmed`;
        templatePath = path.join(
          __dirname,
          "../../views/emails/hotels/hotel_vouchered_confirm.ejs"
        );
      } else if (bookingType === "VOUCHER_UPDATE1") {
        subject = `Hotel Voucher Updated`;
        templatePath = path.join(
          __dirname,
          "../../views/emails/hotels/hotel_vouchered_confirm.ejs" // Same template
        );
      } else {
        console.error(`Invalid booking type: ${bookingType}`);
        return;
      }

      return new Promise((resolve, reject) => {
        ejs.renderFile(
          templatePath,
          { data: data },
          { filename: templatePath },
          (err, html) => {
            if (err) {
              console.error("EJS render error:", err);
              reject(err);
              return;
            }

            try {
              mailService.sendEmail(email, subject, html);
              resolve();
            } catch (emailError) {
              console.error("Email sending error:", emailError);
              reject(emailError);
            }
          }
        );
      });
    } catch (error) {
      console.error("Error sending booking created notification:", error);
      throw error;
    }
  }

  async sendBookingCancelled(booking, email) {
    try {

      

      if (!email) {
        return null;
      }

      if (!booking) {
        console.error("Booking data is required");
        return null;
      }

      const subject = `Hotel Booking Cancelled`;
      const templatePath = path.join(
        __dirname,
        "../../views/emails/hotels/hotel_booking_cancelled.ejs"
      );

      return new Promise((resolve, reject) => {
        ejs.renderFile(
          templatePath,
          { data: booking },
          { filename: templatePath },
          (err, html) => {
            if (err) {
              console.error("EJS render error:", err);
              reject(err);
              return;
            }

            try {
              mailService.sendEmail(email, subject, html);
              resolve();
            } catch (emailError) {
              console.error("Email sending error:", emailError);
              reject(emailError);
            }
          }
        );
      });
    } catch (error) {
      console.error("Error sending booking cancelled notification:", error);
      throw error;
    }
  }

  async sendPaymentReminder(booking,email) {
    try {
      if (!email) {
        return null;
      }

      if (!booking) {
        console.error("Booking data is required");
        return null;
      }
      console.log("booking",booking);

      const subject = `Hotel Booking Cancelled`;
      const templatePath = path.join(
        __dirname,
        "../../views/emails/hotels/hotel_payment_reminder.ejs"
      );

      return new Promise((resolve, reject) => {
        ejs.renderFile(
          templatePath,
          booking,
          { filename: templatePath },
          (err, html) => {
            if (err) {
              console.error("EJS render error:", err);
              reject(err);
              return;
            }

            try {
              mailService.sendEmail(email, subject, html,null,"PAYMENT_REMINDER_24H",booking.bookingId);
              resolve();
            } catch (emailError) {
              console.error("Email sending error:", emailError);
              reject(emailError);
            }
          }
        );
      });
    } catch (error) {
      console.error("Error sending booking cancelled notification:", error);
      throw error;
    }
  }
}

module.exports = new HotelNotificationService();
