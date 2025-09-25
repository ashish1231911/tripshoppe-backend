const { convertCurrency } = require("../../helpers/currency.helper");
const Booking = require("../../models/booking");
const DiscountCoupons = require("../../models/discountCoupons");



class BookingService {
  async createBookingPayload(
    userId,
    bookingId,
    gusetDetails,
    bookingData,
    bookedBy,
    ref_id= ""
  ){
    return{
     bo_user_id: userId,
     bo_booking_id:bookingId,
     bo_guest_name: `${gusetDetails.first_name} ${gusetDetails.last_name}`,
     bo_guest_email:gusetDetails.email,
     bo_guset_phone:gusetDetails.phone,
      bo_passenger_count: bookingData.total_passenger,
      bo_status: 0,
      bo_payment_status: 0,
      bo_comment: bookingData.comments,
         bo_partner_ref_id: ref_id,
      bo_booked_by: bookedBy,
      bo_adults: bookingData.adults_count || bookingData.total_passenger,
      bo_child: bookingData.children_count || 0,
    }
  }


  async applyDiscount(couponCode, amount, targetCurrency) {
    if(!couponCode) return {discountAmount:0, finalAmount:amount};

    const coupon =  await DiscountCoupons.findOne({
        where: {co_code: couponCode},
    });

    if(!coupon) return {discountAmount:0, finalAmount:amount};

    let discountAmount = 0;

    if(coupon.co_amount_type) {
 discountAmount = parseFloat((amount * coupon.co_amount) / 100);
  }else{
    discountAmount = await convertCurrency(
        coupon.co_currency,
        targetCurrency,
        coupon.co_amount
    );
}
  return {
    discountAmount,
    finalAmount : amount -discountAmount
  }

  }

  async manageBookingIds(bookings) {
    if(bookings && Array.isArray(bookings)) {
        const updatedBookings = [];
        for (const booking of bookings){
            if(!booking.bo_user_id ||  !booking.bo_id) {
                console.warn(
            `Skipping booking due to missing 'bo_ag_id' or 'bo_id': ${JSON.stringify(booking)}`,
          );
          continue; 
            }

            const bo_booking_id = `LMG-${booking.bo_user_id}- ${booking.bo_id}`;

            try {

                const updatedBooking =  await Booking.update(
                    {bo_booking_id},
                    {where: {
                        bo_id: booking.bo_id
                    }}
                );

                if(updatedBooking.affectedRows > 0) {
                    updatedBookings.push(booking)
                }else {
                    updatedBookings.push(booking);
                     console.warn(`No rows affected for booking with ID ${booking.id}`);
                }
                
            } catch (error) {
                console.error(
            `Error updating booking ID for booking with ID ${booking.bo_id}:`,
            error,
          );
          continue; 
            }

        }

        return updatedBookings;
    } else {
        console.warn(
        "Invalid or empty bookings array passed to manageBookingIds.",
      );
      return []; 
    }
  }

}

module.exports = BookingService;