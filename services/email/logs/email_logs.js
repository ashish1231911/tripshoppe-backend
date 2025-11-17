const EmailLogs = require("../../../models/email_logs");


class EmailLogsService{
    async logEmailStatus(
        transactionId,
        email,
        subject,
        provider,
        status,
        details,
        booking_id
    )
    {
        try {
           await EmailLogs.create({
            email_transaction_id: transactionId,
            email,
            type: subject,
            provider,
            status,
            details,
            booking_id
           })  
        } catch (error) {
            console.error("Error logging email status:", error);
        }
    }
}


module.exports = new EmailLogsService();