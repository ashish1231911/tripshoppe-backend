const redis = require("redis");
const Currency = require("../models/currency");





const client =  redis.createClient({
    socket:{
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
  // client.HSET("exchange_rates", exchangeRates);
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

module.exports = {
    client,
    getExchangeRate,
    initExchangeRates
}
