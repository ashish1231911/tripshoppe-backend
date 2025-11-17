const Country = require("../../models/country");
const City = require("../../models/city");
const { default: axios } = require("axios");

const getCities = async (req, res, next) => {
  try {
    let { city } = req.query;

    if (!city) {
      return res.status(422).json({
        status: false,
        message: "no city provided",
      });
    }

    const LEAMIGO_ENDPOINT = `https://api.leamigo.com/agent/rental/getCities?city=${city}`;
    // const LEAMIGO_ENDPOINT = `https://staging.leamigo.com/agent/rental/getCities?city=${city}`;

    const config = {
      headers: {
        "x-api-key": process.env.LEAMIGO_API_KEY,
        "Content-Type": "application/json",
      },
    };

    const response = await axios.get(LEAMIGO_ENDPOINT, config);

    const data = response.data.data;

    return res.status(200).json({
      status: true,
      data: data,
    });
  } catch (error) {
    next(error);
  }
};

const getRentals = async (req, res, next) => {
  try {
    const { city_id, pickup, pickup_date, duration } = req.body;
    const LEAMIGO_ENDPOINT =
      "https://api.leamigo.com/agent/rental/getRentals";
      // "https://staging.leamigo.com/agent/rental/getRentals";

    const config = {
      headers: {
        "x-api-key": process.env.LEAMIGO_API_KEY,
        "Content-Type": "application/json",
      },
    };

    const response = await axios.post(
      LEAMIGO_ENDPOINT,
      { city_id, pickup, pickup_date, duration },
      config
    );

    return res.status(200).json({
      status: true,
      message: "Quote fetched successfully",
      data: response.data
    });
  } catch (error) {
    console.error(
      "Error fetching quote from Leamigo:",
      error.response?.data || error.message
    );
    return res.status(500).json({
      status: false,
      message: "Failed to fetch quote from Leamigo",
      error: error.response?.data || error.message,
    });
  }
};

module.exports = {
  getCities,
  getRentals,
};
