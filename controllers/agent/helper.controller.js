const {Op, literal} = require("sequelize");
const HotelCity = require("../../models/hotelCities");
const Currency = require("../../models/currency");

const city_search = async (req, res, next) => {
    try {

        let {search= "", limit=5 } = req.query;

        // Strip wrapping quotes if they exist (e.g., from "dubai")
        search = search.trim().replace(/^"+|"+$/g, '').replace(/^'+|'+$/g, '');

         // Escape single quotes for SQL safety in literal
        const safeSearch = search.replace(/'/g, "''");

        const cities = await HotelCity.findAll({
           attributes: ["id", "name", "country_name"],
           where: {
                name: {
                    [Op.like]: `%${search}%`
                }
            },
            raw: true,
            limit: parseInt(limit, 10) || 5,
            order: [
                [
                    literal(`
                        CASE 
                          WHEN name = '${safeSearch}' THEN 1
                          WHEN name LIKE '${safeSearch}%' THEN 2
                          ELSE 3
                        END
                    `),
                    "ASC"
                ],
                ["name", "ASC"],
            ],

        });


         return res.status(200).json({
            status: true,
            data: cities
        });

        
    } catch (error) {
         console.error("Error in city_search:", e);
        next(error);
    }
}

const getCurrencyCodes = async (req, res,next) => {
    try {

       const currencyCodes = await Currency.findAll({
        attributes: ["cur_code"],
        where: {
          cur_global: true,
        },
      }).then((currencies) => currencies.map((currency) => currency.cur_code));
  
      return res.status(200).json({
        status: true,
        message: "fetched",
        data: currencyCodes,
      });
        
    } catch (error) {
        next(error)
    }
}


module.exports = {
    city_search,
    getCurrencyCodes
};

