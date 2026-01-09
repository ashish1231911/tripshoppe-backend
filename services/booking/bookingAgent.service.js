const Booking = require("../../models/booking");
const BookingService = require("./booking.service");
const AgentRewardService = require("../agent/AgentReward.service");
const User = require("../../models/users");
const Vehicle = require("../../models/vehicle");
const mailService = require("../email/mail.service");
const Wallet = require("../../models/wallet");
const EsimBooking = require("../../models/EsimBooking");
const { HoursBeforeBooking } = require("../../helpers/booking.helper");
const { convertCurrency, getCurrencySymbol } = require("../../helpers/currency.helper");
const WalletTransaction = require("../../models/wallet_transaction");
const { decryptString } = require("../../helpers/encoder.helper");
const { getBookingSession } = require("../../helpers/redis.helper"); // ADD THIS IMPORT
const { Op } = require("sequelize");
const PaymentService = require("../payments/payment.service");
const moment = require("moment");

class BookingAgentService extends BookingService {

  async updateBookingPaymentStatus(bookings, gateway, type, totalAmount = 0) {
    const bookingIds = Array.isArray(bookings)
      ? bookings.map((b) => b.bo_booking_id)
      : [bookings.bo_booking_id];

    console.log("Booking IDs to update:", bookingIds);
    console.log("Updating booking payment status in database...");
    
    const updateResult = await Booking.update(
      {
        bo_payment_status: 1,
        bo_payment_type: "online",
        bo_payment_gateway: gateway,
      },
      {
        where: {
          bo_booking_id: { [Op.in]: bookingIds },
          bo_payment_status: 0,
        },
      }
    );
    
    console.log("Booking update result - rows affected:", updateResult[0]);
    console.log("Checking booking type for email notification...");
    console.log("Booking Type:", bookings[0]?.bo_type);

    if (type === "booking" && bookings[0].bo_type == "transfer") {
      console.log("Sending transfer booking confirmation email...");
      await this.sendBookingConfirmationEmail(
        bookings,
        totalAmount,
        bookings[0].bo_booking_id,
        "online"
      );
      console.log("Transfer booking confirmation email sent");
    } else if (bookings[0].bo_type == "esim") {
      console.log("Sending eSIM confirmation email...");
      await this.sendEsimConfirmationEmail(
        bookings,
        totalAmount,
        bookings[0].bo_booking_id,
        "online"
      );
      console.log("eSIM confirmation email sent");
    } else {
      console.log("No confirmation email sent - booking type:", bookings[0]?.bo_type);
    }
  }

  async sendPaymentConfirmationEmail(
    currency,
    user,
    booking_id,
    type = "booking",
    amount,
    mode,
    paymentGateway,
    transaction_id
  ) {
    var amount_currency = await getCurrencySymbol(currency);

    console.log("Sending payment completed email...");
    await mailService.sendEmailTemplate(
      user.user_email,
      "emails/payment",
      "payment_completed",
      {
        subject: "Your Payment Receipt from Operose",
        name: user.user_fname + " " + user.user_lname,
        booking_id: booking_id,
        type: type,
        date: moment().format("DD-MM-YYYY"),
        amount: amount_currency + " " + amount,
        mode: mode,
      }
    );
    console.log("Payment completed email sent");

    if (paymentGateway == "wallet") {
      console.log("Processing wallet payment email...");
      var wallet = await Wallet.findOne({
        where: {
          wa_user_id: user.user_id,
        },
      });

      if (wallet) {
        console.log("Wallet found - Balance:", wallet.wa_amount_balance);
        var wallet_currency = await getCurrencySymbol(user.currency);
        
        console.log("Sending wallet deduction email...");
        await mailService.sendEmailTemplate(
          user.user_email,
          "emails/payment",
          "wallet_payment",
          {
            subject: "Amount Deduction from Your Operose Wallet",
            name: user.user_fname + " " + user.user_lname,
            transaction_id: transaction_id,
            purpose: "Booking",
            date: moment().format("DD-MM-YYYY"),
            amount: amount_currency + " " + amount,
            balance: wallet_currency + " " + wallet.wa_amount_balance,
          }
        );
        console.log("Wallet deduction email sent");
      } else {
        console.log("Wallet not found for user:", user.user_id);
      }
    }

    console.log("=== sendPaymentConfirmationEmail END ===");
  }

  async sendBookingConfirmationEmail(bookings, amount, transaction_id, mode) {
    console.log("=== sendBookingConfirmationEmail START ===");
    console.log("Bookings count:", bookings?.length);
    console.log("Amount:", amount);
    console.log("Transaction ID:", transaction_id);
    console.log("Mode:", mode);

    console.log("Fetching user details...");
    const user = await User.findOne({
      where: {
        user_id: bookings[0].bo_user_id,
      },
    });
    console.log("User found:", user ? user.user_email : "Not found");

    if (!user) {
      console.error("ERROR: User not found for booking");
      return false;
    }

    console.log("Sending booking confirmations for each booking...");
    for (const booking of bookings) {
      console.log("Processing booking:", booking.bo_booking_id);

      var obj = {
        subject: "Your Operose Transfer: Booking Confirmation",
        name: user.user_fname + " " + user.user_lname ?? "",
        booking_id: booking.bo_booking_id,
        booking_date_time: booking.bo_booking_date + " " + booking.bo_booking_time,
        from: booking.bo_from,
        to: booking.bo_destination,
        vehicle: booking.bo_extra_info?.vehicle_name || " ",
        max_passengers: booking.bo_extra_info?.max_passenger ?? booking.bo_passenger_count,
        max_luggage: booking.bo_extra_info?.max_luggage ?? booking.bo_luggage,
        flight_no: booking.bo_extra_info?.flight_number ?? "",
        guest_name: booking.bo_guest_name,
        guest_email: booking.bo_guest_email,
        guest_phone: booking.bo_guest_phone,
        note: booking.bo_comment,
      };

      console.log("Sending email to:", booking.bo_guest_email);
      await mailService.sendEmailTemplate(
        booking.bo_guest_email,
        "emails/booking",
        "booking_confirmation",
        obj
      );
      console.log("Booking confirmation email sent for:", booking.bo_booking_id);
    }

    console.log("Sending payment confirmation email...");
    await this.sendPaymentConfirmationEmail(
      bookings[0].bo_currency,
      user,
      bookings[0].bo_booking_id,
      "booking",
      amount,
      mode,
      mode,
      transaction_id
    );

    console.log("=== sendBookingConfirmationEmail END ===");
    return true;
  }

  async sendEsimConfirmationEmail(bookings, amount, transaction_id, mode) {
    const user = await User.findOne({
      where: {
        user_id: bookings[0].bo_user_id,
      },
    });
    
    console.log("User found:", user ? user.user_email : "Not found");
    
    if (!user) {
      throw new Error(`User not found for user_id: ${bookings[0].bo_user_id}`);
    }
    
    const booking = bookings[0];
    console.log("Booking ID:", booking.bo_id);
  
    const activationDeadline = new Date(
      Date.now() + 30 * 24 * 60 * 60 * 1000
    ).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    
    const emailData = {
      subject: "Your Operose eSIM Booking Confirmation",
      name: (user.user_fname || "") + " " + (user.user_lname || ""),
      booking_id: booking.bo_booking_id,
      guest_name: booking.bo_guest_name,
      guest_email: booking.bo_guest_email,
      guest_phone: booking.bo_guest_phone,
      plan_name: booking.bo_extra_info?.plan_name || "",
      data: booking.bo_extra_info?.plan_data_allowed || "",
      validity: booking.bo_extra_info?.plan_duration + " days",
      activation_deadline: activationDeadline,
      voice: "0 min",
      sms: "0 msgs",
      agent_ref_id: booking.bo_partner_ref_id,
    };
    
    try {
      await mailService.sendEmailTemplate(
        booking.bo_guest_email,
        "emails/booking",
        "esim_booking_confirm",
        emailData
      );
      console.log("Email sent successfully to:", booking.bo_guest_email);
    } catch (error) {
      console.error("Failed to send email:", error);
      throw error;
    }

    await this.sendPaymentConfirmationEmail(
      bookings[0].bo_currency,
      user,
      bookings[0].bo_booking_id,
      "eSIM Booking",
      amount,
      mode,
      mode,
      transaction_id
    );
  }

  async cancelBooking(bookingId, userId, userName) {
    console.log("Fetching booking...");
    const bookingObj = await Booking.findOne({
      where: {
        bo_booking_id: bookingId,
        bo_user_id: userId
      }
    });
    console.log("Booking found:", bookingObj ? "Yes" : "No");

    if (!bookingObj) {
      console.error("ERROR: Invalid booking ID");
      throw new Error("Invalid booking ID");
    }

    console.log("Current booking status:", bookingObj.bo_status);
    bookingObj.bo_status = 3;
    console.log("New booking status:", bookingObj.bo_status);

    await bookingObj.save();
    console.log("Booking status updated to cancelled");

    let type = null;
    if (bookingObj.bo_type) {
      type = bookingObj.bo_type.charAt(0).toUpperCase() + bookingObj.bo_type.slice(1).toLowerCase();
      console.log("Booking type:", type);
    }

    let dynamicSubject = `Your Operose ${type} Booking Cancellation`;
    console.log("Email subject:", dynamicSubject);

    try {
      console.log("Sending cancellation email to:", bookingObj.bo_guest_email);
      await mailService.sendEmailTemplate(
        bookingObj.bo_guest_email,
        "emails/booking",
        "booking_cancelled",
        {
          subject: dynamicSubject,
          name: userName,
          booking_id: bookingObj.bo_booking_id,
          booking_date_time: bookingObj.bo_booking_date + " " + bookingObj.bo_booking_time,
          booking_from: bookingObj.bo_from,
          booking_destination: bookingObj.bo_destination,
        }
      );
      console.log("Cancellation email sent successfully");
    } catch (error) {
      console.error("Email Sending Error:", error);
    }

    console.log("=== cancelBooking END ===");
    return { message: "Booking cancelled sucessfully" };
  }

  async updateBooking(userId, bookingId, updateData, userName) {
    console.log("Fetching booking...");
    const bookingObj = await Booking.findOne({
      where: {
        bo_booking_id: bookingId,
        bo_user_id: userId,
      },
    });

    console.log("Booking found:", bookingObj ? "Yes" : "No");

    if (!bookingObj) {
      console.error("ERROR: Invalid booking ID");
      throw new Error("Invalid booking ID");
    }

    console.log("Calculating hours left for booking...");
    const hoursLeft = HoursBeforeBooking(
      bookingObj.bo_booking_date,
      bookingObj.bo_booking_time
    );
    console.log("Hours left:", hoursLeft);

    if (hoursLeft <= 24) {
      console.error("ERROR: Booking amendment not allowed - less than 24 hours left");
      throw new Error(
        "Amendment of booking is only available if more than 24 hours are left"
      );
    }

    console.log("Updating booking fields...");
    if (updateData.guest_name) {
      console.log("Updating guest_name:", updateData.guest_name);
      bookingObj.bo_guest_name = updateData.guest_name;
    }
    if (updateData.guest_email) {
      console.log("Updating guest_email:", updateData.guest_email);
      bookingObj.bo_guest_email = updateData.guest_email;
    }
    if (updateData.guest_phone) {
      console.log("Updating guest_phone:", updateData.guest_phone);
      bookingObj.bo_guest_phone = updateData.guest_phone;
    }
    if (updateData.booking_date) {
      console.log("Updating booking_date:", updateData.booking_date);
      bookingObj.bo_booking_date = updateData.booking_date;
    }
    if (updateData.booking_time) {
      console.log("Updating booking_time:", updateData.booking_time);
      bookingObj.bo_booking_time = updateData.booking_time;
    }

    await bookingObj.save();
    console.log("Booking saved successfully");

    console.log("Fetching vehicle details...");
    const vehicle = await Vehicle.findOne({
      where: {
        ve_id: bookingObj.bo_vehicle_id,
      },
    });
    console.log("Vehicle found:", vehicle ? vehicle.ve_class : "Not found");

    console.log("Sending booking updated email...");
    await mailService.sendEmailTemplate(
      bookingObj.bo_guest_email,
      "emails/booking",
      "booking_updated",
      {
        subject: "Your Operose Chauffeur-Drive Booking Has Been Modified",
        name: userName,
        booking_id: bookingObj.bo_booking_id,
        booking_date_time: bookingObj.bo_booking_date + " " + bookingObj.bo_booking_time,
        from: bookingObj.bo_from,
        to: bookingObj.bo_destination,
        vehicle: vehicle?.ve_class ?? " ",
        passenger: vehicle?.ve_max_capacity ?? bookingObj.bo_passenger_count,
        max_luggage: vehicle?.ve_luggage_capacity ?? bookingObj.bo_luggage,
        flight_no: bookingObj.bo_extra_info?.flight_number ?? "",
        guest_name: bookingObj.bo_guest_name,
        guest_email: bookingObj.bo_guest_email,
        guest_phone: bookingObj.bo_guest_phone,
        comment: bookingObj.bo_comment,
      }
    );
    console.log("Booking updated email sent");

    console.log("=== updateBooking END ===");
    return { message: "Booking updated successfully" };
  }

  async getTodaysBookings(userId) {
    console.log("=== getTodaysBookings START ===");
    console.log("User ID:", userId);

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    console.log("Start of day:", startOfDay);

    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);
    console.log("End of day:", endOfDay);

    console.log("Fetching today's bookings...");
    const bookings = await Booking.findAll({
      include: {
        model: Vehicle,
        as: "vehicle",
      },
      where: {
        bo_user_id: userId,
        bo_booking_date: {
          [Op.gte]: startOfDay,
          [Op.lte]: endOfDay,
        },
      },
      order: [["bo_booking_date", "ASC"]],
    });

    console.log("Today's bookings found:", bookings?.length);
    console.log("=== getTodaysBookings END ===");
    return bookings;
  }

  async getNextUpcomingBookingDate(userId) {
    console.log("=== getNextUpcomingBookingDate START ===");
    console.log("User ID:", userId);

    const now = new Date();
    console.log("Current date/time:", now);

    console.log("Fetching next upcoming booking...");
    const booking = await Booking.findOne({
      where: {
        bo_user_id: userId,
        bo_booking_date: {
          [Op.gt]: now,
        },
      },
      order: [["bo_booking_date", "ASC"]],
    });

    console.log("Next booking found:", booking ? booking.bo_booking_id : "None");
    console.log("=== getNextUpcomingBookingDate END ===");
    return booking;
  }

  async processWalletPayment(
    bookings,
    userId,
    userCurrency,
    totalAmount,
    bookingCurrency
  ) {
    const result = await this.processWalletPaymentCore({
      booking: bookings,
      bookingIds: bookings.map((b) => b.bo_booking_id),
      userId,
      userCurrency,
      totalAmount,
      bookingCurrency,
      type: bookings[0].bo_type == "ferry" ? "ferry" : "booking",
      narrationPrefix: "BOOKING_CREATED_",
    });

    return result;
  }

  async processWalletPaymentCore({
    booking,
    bookingIds,
    userId,
    userCurrency,
    totalAmount,
    bookingCurrency,
    type = "booking",
    narrationPrefix = "BOOKING_CREATED_",
  }) {
    if (!userId) {
      console.error("ERROR: User ID is missing");
      throw new Error("User ID is required for wallet payment processing");
    }

    console.log("Processing wallet payment for user:", userId);

    const wallet = await Wallet.findOne({
      where: { wa_user_id: userId }
    });

    console.log("Wallet found:", wallet ? "Yes" : "No");
    if (wallet) {
      console.log("Wallet ID:", wallet.wa_id);
      console.log("Wallet Balance:", wallet.wa_amount_balance);
    }

    if (!wallet) {
      console.error("ERROR: Wallet not found for user:", userId);
      throw new Error("Wallet not found for user");
    }

    console.log("Converting currency from", bookingCurrency, "to", userCurrency);
    const paymentAmount = await convertCurrency(
      bookingCurrency,
      userCurrency,
      totalAmount
    );
    console.log("Converted Payment Amount:", paymentAmount);

    console.log("Checking wallet balance...");
    console.log("Payment Amount:", paymentAmount);
    console.log("Wallet Balance:", wallet.wa_amount_balance);

    if (paymentAmount > wallet.wa_amount_balance) {
      console.error("ERROR: Insufficient wallet balance");
      console.error("Required:", paymentAmount, "Available:", wallet.wa_amount_balance);
      throw new Error("Insufficient wallet balance");
    }

    console.log("Deducting amount from wallet...");
    const previousBalance = wallet.wa_amount_balance;
    wallet.wa_amount_balance -= paymentAmount;
    console.log("Previous Balance:", previousBalance);
    console.log("New Balance:", wallet.wa_amount_balance);
    
    await wallet.save();
    console.log("Wallet balance updated successfully");

    console.log("Creating wallet transaction...");
    const transactionData = {
      wat_wa_id: wallet.wa_id,
      wat_amount: totalAmount,
      wat_type: "debit",
      wat_ref_id: bookingIds.join(", "),
      wat_currency: bookingCurrency,
      wat_narration: `${narrationPrefix}${type == "experience" ? "EXPERIENCE_" : ""}${bookingIds}`,
    };
    console.log("Transaction Data:", transactionData);

    var transaction = await WalletTransaction.create(transactionData);
    console.log("Transaction created with ID:", transaction.wat_id);

    console.log("Updating booking payment status...");
    const updateResult = await Booking.update(
      {
        bo_payment_status: 1,
        bo_payment_type: "wallet",
        bo_payment_gateway: "wallet",
      },
      {
        where: {
          bo_booking_id: {
            [Op.in]: Array.isArray(bookingIds) ? bookingIds : [bookingIds],
          },
          bo_payment_status: 0,
        },
      }
    );
    console.log("Booking update result - rows affected:", updateResult[0]);

    console.log("--------------------Payment Mail---------------------");
    console.log("Booking Type:", booking[0]?.bo_type);

    if (type === "booking" && booking[0].bo_type == "transfer") {
      console.log("Sending transfer booking confirmation email...");
      await this.sendBookingConfirmationEmail(
        booking,
        totalAmount,
        transaction.wat_id,
        "wallet"
      );
      console.log("Transfer booking confirmation email sent");
    } else if (booking[0].bo_type == "esim") {
      console.log("Sending eSIM confirmation email...");
      await this.sendEsimConfirmationEmail(
        booking,
        totalAmount,
        transaction.wat_id,
        "wallet"
      );
      console.log("eSIM confirmation email sent");
    } else {
      console.log("No confirmation email sent - booking type:", booking[0]?.bo_type);
    }

    const response = {
      status: true,
      message: `Payment completed${type == "experience" ? " for experience bookings" : ""}!`,
      payment_id: transaction.wat_id
    };

    console.log("=== processWalletPaymentCore END ===");
    console.log("Response:", response);
    return response;
  }

  // ✅ UPDATED METHOD - Now works with Redis session data
  async updateBookingPayment(encodedURL, paymentMethod, userId, userCurrency, razorpay_order_id, razorpay_payment_id, razorpay_signature) {
    console.log("=== updateBookingPayment START ===");
    console.log("Payment Method:", paymentMethod);
    console.log("Encoded URL (session key):", encodedURL);

    // ✅ Decrypt session key
    const sessionKey = await decryptString(encodedURL);
    console.log("Decrypted session key:", sessionKey);

    // ✅ Retrieve booking data from Redis
    const bookingData = await getBookingSession(sessionKey);
    console.log("Booking data from Redis:", bookingData ? "Found" : "Not found");

    if (!bookingData) {
      console.error("ERROR: Booking session not found in Redis");
      throw new Error("Session expired. Please create booking again.");
    }

    // ✅ Calculate total amount from session data
    console.log("Calculating total amount from session data...");
    let totalAmount = parseFloat(bookingData.bo_fare);
    console.log("Base fare:", totalAmount);

    const addonAmount = bookingData.bo_extra_info?.addon_total_amount || 0;
    if (addonAmount > 0) {
      totalAmount += parseFloat(addonAmount);
      console.log("Including addon amount:", addonAmount);
    }

    const discountAmount = bookingData.bo_discount_amount || 0;
    if (discountAmount > 0) {
      totalAmount -= parseFloat(discountAmount);
      console.log("Subtracting discount amount:", discountAmount);
    }

    console.log("Total Amount:", totalAmount);
    const currency = bookingData.bo_currency;
    console.log("Booking Currency:", currency);

    // ✅ Process payment based on method
    if (paymentMethod === "wallet") {
      console.log("Processing as wallet payment...");
      
      // Verify wallet balance
      const wallet = await Wallet.findOne({
        where: { wa_user_id: userId }
      });

      if (!wallet) {
        throw new Error("Wallet not found for user");
      }

      const paymentAmount = await convertCurrency(currency, userCurrency, totalAmount);
      
      if (paymentAmount > wallet.wa_amount_balance) {
        throw new Error("Insufficient wallet balance");
      }

      // Deduct from wallet
      wallet.wa_amount_balance -= paymentAmount;
      await wallet.save();

      // Create wallet transaction
      const transaction = await WalletTransaction.create({
        wat_wa_id: wallet.wa_id,
        wat_amount: totalAmount,
        wat_type: "debit",
        wat_ref_id: bookingData.bo_booking_id,
        wat_currency: currency,
        wat_narration: `BOOKING_CREATED_${bookingData.bo_booking_id}  `,
         wat_additional_data: {
         booking_type: bookingData.bo_type,
         booking_id: bookingData.bo_booking_id,
        user_id: bookingData.bo_user_id,
        created_at: new Date(),
        description: "Booking created debit transaction"
  }

      });

      console.log("Wallet payment processed successfully");
      return {
        status: true,
        payment_method: "wallet",
        payment_id: transaction.wat_id,
        message: "Payment completed!"
      };

    } else if (paymentMethod === "razorpay") {
      console.log("Processing as Razorpay payment...");
      
      // Verify Razorpay signature
      const crypto = require("crypto");
      const generatedSignature = crypto
        .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
        .update(razorpay_order_id + "|" + razorpay_payment_id)
        .digest("hex");

      if (generatedSignature !== razorpay_signature) {
        console.error("ERROR: Razorpay signature verification failed");
        throw new Error("Payment verification failed. Invalid signature!");
      }

      console.log("Razorpay payment verified successfully");
      return {
        status: true,
        payment_id: razorpay_payment_id,
        order_id: razorpay_order_id,
        message: "Payment verified successfully"
      };

    } else {
      console.error("ERROR: Unsupported payment method:", paymentMethod);
      throw new Error("Unsupported payment method");
    }
  }

  async processOnlinePayment(paymentMethod, bookings, totalAmount, razorpay_order_id, razorpay_payment_id, razorpay_signature) {
    console.log("=== processOnlinePayment START ===");

    const result = await this.processOnlinePaymentCore({
      paymentMethod,
      bookings,
      type: "booking",
      totalAmount,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    });

    console.log("=== processOnlinePayment END ===");
    return result;
  }

  async processOnlinePaymentCore({
    paymentMethod,
    bookings,
    type,
    totalAmount,
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature
  }) {
    console.log("=== processOnlinePaymentCore START ===");
    console.log("Payment Method:", paymentMethod);
    console.log("Type:", type);
    console.log("Total Amount:", totalAmount);
    console.log("Razorpay Order ID:", razorpay_order_id);
    console.log("Razorpay Payment ID:", razorpay_payment_id);
    
    const booking = Array.isArray(bookings) ? bookings[0] : bookings;
    console.log("Primary booking:", booking?.bo_id);

    let paymentStatus;

    switch (paymentMethod) {
      case "razorpay":
        console.log("Processing Razorpay payment...");
        
        try {
          const verificationData = {
            orderId: razorpay_order_id,
            paymentId: razorpay_payment_id,
            signature: razorpay_signature
          };
          console.log("Verification Data:", verificationData);

          console.log("Calling PaymentService.verifyPayment...");
          paymentStatus = await PaymentService.verifyPayment(
            "razorpay",
            verificationData
          );
          console.log("Payment Status:", paymentStatus);

          if (!paymentStatus || (paymentStatus !== "PAYMENT_SUCCESS" && paymentStatus !== true)) {
            console.error("ERROR: Payment verification failed");
            console.error("Payment Status:", paymentStatus);
            return {
              status: false,
              message: "Payment verification failed"
            };
          }

          console.log("Payment verified successfully");
          console.log("Updating booking payment status...");
          await this.updateBookingPaymentStatus(
            bookings,
            "razorpay",
            type,
            totalAmount
          );
          console.log("Booking payment status updated");

          return {
            status: true,
            message: "Payment verified successfully"
          };

        } catch (verificationError) {
          console.error("=== Razorpay payment verification error ===");
          console.error("Error:", verificationError);
          console.error("Error message:", verificationError.message);
          console.error("Error stack:", verificationError.stack);
          
          return {
            status: false,
            message: `Payment verification failed: ${verificationError.message}`
          };
        }
       
      default:
        console.error("ERROR: Unsupported payment method:", paymentMethod);
        return {
          status: false,
          message: "Unsupported payment method"
        };
    }
  }
}

module.exports = new BookingAgentService();