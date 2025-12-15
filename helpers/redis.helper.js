const redis = require("redis");
const Currency = require("../models/currency");




const client =  redis.createClient({
    socket:{
        tls : true,
      rejectUnauthorized: false,
        host:process.env.REDIS_HOST,
        port:process.env.REDIS_PORT
    },
    password : process.env.REDIS_PASSWORD
});

client.on("error",(err) => {
     console.error("Redis client error:", err);
})

client.on("connect",() => {
    console.log("Connected to Redis");
})

// Initialize exchange rates hashmap
const initExchangeRates = async () => {
  const currencies = await Currency.findAll();
  const exchangeRates = {};
  currencies.forEach((currency) => {
    exchangeRates[currency.cur_code] = currency.cur_exchange_rate;
  });

  console.log("Exchange data:", exchangeRates);
  client.HSET("exchange_rates", exchangeRates);
};

// Function to get exchange rate for a particular currency
const getExchangeRate = async (currencyCode) => {
  try {
    const data = await client.HGET("exchange_rates", currencyCode);
    if (!data) {
      // If not found in Redis, fetch from database
      const currency = await Currency.findOne({
        where: { cur_code: currencyCode },
      });
      console.log("currency code",currencyCode);
      if (!currency) {
        throw new Error("Invalid currency code",currencyCode);
      }
      const exchangeRate = currency.cur_exchange_rate;
      // Cache the exchange rate and symbol in Redis
      // client.HSET("exchange_rates", currencyCode, exchangeRate);
      return exchangeRate;
    }
    console.log("data", data);
    return data;
  } catch (err) {
    console.error("Error getting exchange rate:", err);
    return null;
  }
};


/**
 * Save booking data to Redis session
 * @param {string} sessionKey - Unique session key
 * @param {object} bookingData - Booking data to store
 * @param {number} expirySeconds - Session expiry time (default: 3600 = 1 hour)
 */


const saveBookingSession = async (sessionKey, bookingData, expirySeconds = 3600) =>{
  try {
    
    await client.setEx(
      sessionKey,
      expirySeconds,
       JSON.stringify(bookingData)
    );
console.log(`✅ Booking session saved: ${sessionKey}`);
        return true;


  } catch (error) {
    console.error("Error saving booking session:", error);
        throw error;
  }
}

/**
 * Get booking data from Redis session
 * @param {string} sessionKey - Session key to retrieve
 * @returns {object|null} - Booking data or null if not found
 */


const getBookingSession = async (sessionKey) => {
  try {
    const data= await client.get(sessionKey);
     if (!data) {
            console.log(`❌ Session not found or expired: ${sessionKey}`);
            return null;
        }
console.log(`✅ Booking session retrieved: ${sessionKey}`);

return JSON.parse(data);

  } catch (error) {
      console.error("Error getting booking session:", error);
        throw error;
  }
}


/**
 * Delete booking session from Redis
 * @param {string} sessionKey - Session key to delete
 */

const deleteBookingSession = async (sessionKey) =>{
  try {
    
    await client.del(sessionKey);
    console.log(`✅ Booking session deleted: ${sessionKey}`);
        return true;
  } catch (error) {
    console.error("Error deleting booking session:", error);
        throw error;
  }
}


/**
 * Update booking session (extend expiry or modify data)
 * @param {string} sessionKey - Session key
 * @param {object} bookingData - Updated booking data
 * @param {number} expirySeconds - New expiry time
 */

const updateBookingSession = async (sessionKey, bookingData, expirySeconds = 3600) => {
  try {
    await client.setEx(
      sessionKey,
      expirySeconds,
      JSON.stringify(bookingData)
    )
     console.log(`✅ Booking session updated: ${sessionKey}`);
 return true;

  } catch (error) {
     console.error("Error updating booking session:", error);
        throw error;
  }
}


/**
 * Check if booking session exists
 * @param {string} sessionKey - Session key to check
 * @returns {boolean} - True if exists, false otherwise
 */

const hasBookingSession = async (sessionKey) => {
  try {
    const exists = await client.exists(sessionKey);
    return exists === 1;
  } catch (error) {
    console.error("Error checking booking session:", error);
        return false;
  }
}

/**
 * Get remaining TTL (time to live) for a session
 * @param {string} sessionKey - Session key
 * @returns {number} - Remaining seconds, -1 if no expiry, -2 if doesn't exist
 */

const getSessionTTL = async (sessionKey) => {
  try {
     const ttl = await client.ttl(sessionKey);
     return ttl;
  } catch (error) {
    console.error("Error getting session TTL:", error);
        return -2;
  }
}

/**
 * Generate a unique session key for booking
 * @param {number} userId - User ID
 * @returns {string} - Unique session key
 */

const generateSessionKey = (userId) => {
   return `booking_session:${userId}:${Date.now()}`;
}

module.exports = {
    client,
    getExchangeRate,
    initExchangeRates,
    // Booking session functions
    saveBookingSession,
    getBookingSession,
    deleteBookingSession,
    updateBookingSession,
    hasBookingSession,
    getSessionTTL,
    generateSessionKey
}
