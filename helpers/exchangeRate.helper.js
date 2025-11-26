const axios = require("axios");

const API_KEY = process.env.FREE_CURRENCY_API_KEY;
const BASE_URL = "https://api.currencyapi.com/v3/latest";

const getLiveRate = async () => {

  try {
    const url = `${BASE_URL}?apikey=${API_KEY}`;

    const response = await axios.get(url);
   console.log("Response_healper:",response.data);
    if (response.data) {
      return response.data;
    } else {
      console.error("❌ Unexpected response shape");
      return null;
    }
  } catch (error) {
    console.error("Currency API Error:", error.message);
    return null;
  }
};

module.exports = { getLiveRate };
