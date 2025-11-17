const { default: axios } = require("axios");
const moment = require("moment");

//function to return hours left before booking start
const HoursBeforeBooking = (bookingDate, bookingTime) => {
  const bookingDateTime = moment(
    `${bookingDate} ${bookingTime}`,
    "YYYY-MM-DD HH:mm:ss",
  );

  // Get the current date and time
  const currentMoment = moment();

  // Calculate the difference in hours between the current time and booking time
  const hoursLeft = bookingDateTime.diff(currentMoment, "hours");

  return hoursLeft;
};

/**
 * Calculate the fare for a ride based on the given parameters.
 *
 * @param {number} base_fare - The base fare for the ride.
 * @param {number} base_km - The base km for the ride.
 * @param {Object.<string, number>} steps - An object containing the step rates for additional kilometers.
 * @param {number} distance - The distance of the ride.
 * @returns {number} - The total fare for the ride.
 */
const TransferFareCalculate = (base_fare, base_km, steps, distance) => {
  let fare = 0;

  if (distance < base_km) {
    fare = base_fare;
  } else {
    // Sort pricing steps by step_km ascending
    steps.sort((a, b) => a.step_km - b.step_km);

    for (let i = 0; i < steps.length; i++) {
      const currentStep = steps[i];

      if (distance > currentStep.step_km) {
        const nextStep = steps[i + 1];
        const stepDistance = nextStep
          ? Math.min(distance, nextStep.step_km) - currentStep.step_km
          : distance - currentStep.step_km;

        fare += stepDistance * currentStep.step_price;
      }
    }

    fare += base_fare;
  }

  return fare;
};

function generateInvoiceNumber(sequenceNumber) {
  const prefix = "LMG";
  const date = new Date();
  const month = ("0" + (date.getMonth() + 1)).slice(-2); // Get current month and pad with zero if needed
  const year = date.getFullYear();

  let formattedSequenceNumber;
  if (sequenceNumber >= 10000) {
    formattedSequenceNumber = sequenceNumber.toString();
  } else {
    formattedSequenceNumber = ("0000" + sequenceNumber).slice(-4); // Pad sequence number with zeros if less than 4 digits
  }

  return `${prefix}-${month}${year}-${formattedSequenceNumber}`;
}

function calculateCommission(commissionValue, commissionType, fawc) {
  // Ensure commissionValue and fawc are treated as numbers
  commissionValue = Number(commissionValue);
  fawc = Number(fawc);
  var commission_amt = 0;

  // Check if commissionValue is a valid number (not NaN)
  if (!isNaN(commissionValue) && commissionValue !== 0) {
    if (commissionType == 1) {
      // It's a percentage
      var commissionAmt = (commissionValue / 100) * fawc;
      fawc += commissionAmt;
      commission_amt = commissionAmt;
    } else {
      // It's a fixed amount
      fawc += commissionValue;
      commission_amt = commissionValue;
    }
  }
  
  return { totalAmt: fawc, commission: commission_amt };
}

function isTimeInRange(datetime, startTime, endTime) {
  const time = moment.utc(datetime).format("HH:mm:ss");
  // Parse times as UTC to prevent timezone adjustments
  const timeMoment = moment.utc(time, "HH:mm:ss");
  const startMoment = moment.utc(startTime, "HH:mm:ss");
  const endMoment = moment.utc(endTime, "HH:mm:ss");

  console.log(
    "time old",
    time,
    "time",
    timeMoment.format("HH:mm:ss"),
    "start",
    startMoment.format("HH:mm:ss"),
    "end",
    endMoment.format("HH:mm:ss"),
  );

  // Handle the case where the range spans midnight (e.g., 22:00 to 04:00)
  if (endMoment.isBefore(startMoment)) {
    // Check if the time is after the start time or before the end time
    return (
      timeMoment.isSameOrAfter(startMoment) || timeMoment.isBefore(endMoment)
    );
  } else {
    // Standard case where end time is after start time
    return timeMoment.isBetween(startMoment, endMoment, undefined, "[]");
  }
}


const fs = require('fs').promises;
const path = require('path');

/**
 * Logs webhook events to a file with timestamp and details
 * @param {string} level - Log level (INFO, ERROR, WARNING)
 * @param {string} message - Log message
 * @param {Object} data - Additional data to log
 */
const logToFile = async (level, message, fileName, data = {}) => {
  try {
    // Set log directory at root of project
    const logDir = path.join(process.cwd(), 'logs');
    
    // Get complete path of file from logs folder
    const logFile = path.join(logDir, fileName);
    
    // Ensure logs directory exists
    await fs.mkdir(logDir, { recursive: true });
    
    const timestamp = new Date().toISOString();
    const logEntry = {
      timestamp,
      level,
      message,
      ...data
    };
    
    const logLine = JSON.stringify(logEntry) + '\n';
    
    // Append to log file
    await fs.appendFile(logFile, logLine);
    
    // Also log to console for immediate visibility
    console.log(`[${timestamp}] ${level}: ${message}`, data);
  } catch (error) {
    console.error('Failed to write to log file:', error);
  }
};

/**
 * Sends webhook notifications for booking updates
 * @param {Object} booking - Booking object containing booking details
 * @param {string} type - Type of webhook event (e.g., "status", "amend_request")
 * @param {string} webhook_url - Target webhook URL
 * @returns {Promise<boolean>} - Returns true if successful, false otherwise
 */
const BookingUpdateWebhook = async (booking, type, webhook_url) => {
  const startTime = Date.now();
  
  try {
    // Validate inputs
    if (!booking || !type || !webhook_url) {
      await logToFile('ERROR', 'Missing required parameters for webhook', "webhook.log", {
        booking_id: booking?.bo_booking_id || 'unknown',
        type,
        webhook_url,
        error: 'Invalid parameters'
      });
      return false;
    }

    // Log webhook attempt
    await logToFile('INFO', 'Webhook request initiated', "webhook.log", {
      booking_id: booking.bo_booking_id,
      booking_ref_id: booking.bo_partner_ref_id,
      type,
      webhook_url,
      timestamp: new Date().toISOString()
    });

    // Create webhook payload based on type
    const timestamp = new Date().toISOString();
    const basePayload = {
      booking_id: booking.bo_booking_id,
      booking_ref_id: booking.bo_partner_ref_id,
      timestamp
    };

    let webhookPayload;
    
    if (type === "status") {
      webhookPayload = {
        event: "BOOKING_STATUS_CHANGED",
        status: booking.booking_status_text,
        ...basePayload
      };
    } else if (type === "amend_request") {
      webhookPayload = {
        event: "BOOKING_AMEND_REQUEST_STATUS_CHANGED",
        amend_request_id: booking.amend_request_id,
        status: booking.amend_request_status,
        amendment_details : booking.amendment_details,
        ...basePayload
      };
    } else {
      await logToFile('WARNING', 'Unsupported webhook type', "webhook.log", {
        booking_id: booking.bo_booking_id,
        type,
        webhook_url
      });
      return false;
    }

    // Log the payload being sent
    await logToFile('INFO', 'Sending webhook payload', "webhook.log", {
      booking_id: booking.bo_booking_id,
      payload: webhookPayload,
      webhook_url
    });

    // Send webhook with timeout
    const response = await axios.post(webhook_url, webhookPayload, {
      timeout: 10000, // 10 seconds timeout
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'BookingSystem-Webhook/1.0'
      }
    });

    const duration = Date.now() - startTime;

    // Log successful webhook
    await logToFile('INFO', 'Webhook sent successfully', "webhook.log", {
      booking_id: booking.bo_booking_id,
      webhook_url,
      response_status: response.status,
      response_data: response.data,
      duration_ms: duration
    });

    return true;

  } catch (error) {
    const duration = Date.now() - startTime;
    
    // Enhanced error logging
    const errorDetails = {
      booking_id: booking?.bo_booking_id || 'unknown',
      webhook_url,
      type,
      error_message: error.message,
      error_code: error.code,
      duration_ms: duration
    };

    // Add axios-specific error details
    if (error.response) {
      errorDetails.response_status = error.response.status;
      errorDetails.response_data = error.response.data;
      errorDetails.response_headers = error.response.headers;
    } else if (error.request) {
      errorDetails.request_timeout = true;
    }

    await logToFile('ERROR', 'Webhook request failed', "webhook.log", errorDetails);
    return false;
  }
};

/**
 * Utility function to read recent webhook logs
 * @param {number} lines - Number of recent lines to read (default: 100)
 * @returns {Promise<Array>} - Array of log entries
 */
const getRecentWebhookLogs = async (lines = 100) => {
  try {
    const logFile = path.join(__dirname, 'logs', 'webhook.log');
    const data = await fs.readFile(logFile, 'utf8');
    const logLines = data.trim().split('\n').slice(-lines);
    
    return logLines.map(line => {
      try {
        return JSON.parse(line);
      } catch {
        return { raw: line };
      }
    });
  } catch (error) {
    console.error('Failed to read log file:', error);
    return [];
  }
};

/**
 * Utility function to clear old logs (keep last N days)
 * @param {number} daysToKeep - Number of days to keep logs for (default: 30)
 */
const cleanupOldLogs = async (daysToKeep = 30) => {
  try {
    const logFile = path.join(__dirname, 'logs', 'webhook.log');
    const data = await fs.readFile(logFile, 'utf8');
    const logLines = data.trim().split('\n');
    
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);
    
    const filteredLines = logLines.filter(line => {
      try {
        const logEntry = JSON.parse(line);
        return new Date(logEntry.timestamp) > cutoffDate;
      } catch {
        return true; // Keep malformed lines
      }
    });
    
    await fs.writeFile(logFile, filteredLines.join('\n') + '\n');
    
    console.log(`Cleaned up logs, kept ${filteredLines.length} entries out of ${logLines.length}`);
  } catch (error) {
    console.error('Failed to cleanup logs:', error);
  }
};


let bookingCounter = 0;

const generateBookingId = (userId) => {
    bookingCounter += 1;
    return `OPE-${userId}-${bookingCounter}`;
};



module.exports = {
  HoursBeforeBooking,
  TransferFareCalculate,
  generateInvoiceNumber,
  calculateCommission,
  isTimeInRange,
  BookingUpdateWebhook,
  logToFile,
  generateBookingId
};
