const Joi = require("joi");
const Currency = require("../../models/currency");
const {Op} = require("sequelize");
const {getLiveRate} = require("../../helpers/exchangeRate.helper");



const listCurrencies = async (req, res, next) => {
    try {
        const schema = Joi.object({
            page: Joi.number().required(),
      limit: Joi.number().required(),
      search: Joi.string().allow(null, "")  
        });


           const { error, value } = schema.validate(req.body, { abortEarly: false });
    if (error) {
      var errors = [];
      errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "validation error",
        data: errors
      });
    }

    var whereClause = {};

     if (value.search) {
      whereClause = {
        cur_name: {
          [Op.like]: `%${value.search}%`
        }
      };
    }


    const currencies = await Currency.findAll({
        where:whereClause,
        limit: value.limit,
        offset:(value.page -1) * value.limit
    });

    var total_count = await Currency.count({where: whereClause});


    return res.status(200).json({
        status:true,
        message:"List Fetched",
        data:{
            list:currencies,
            total_count:total_count
        }
    })



    } catch (error) {
        next(error)
    }
}


const updateExchangeRates = async(req, res) => {
    try {
        
        const delta = parseFloat(req.body.delta) || 0;

        const liveRates =  await getLiveRate();

        const currencyList = await Currency.findAll({attributes:['cur_code']});


        if(!liveRates){
            return res.status(500).json({success:false, message:"Failed to fetch live rates"});

        }

        const exitingsCodes = currencyList.map(c => c.cur_code);

        const updatedCurrencies = [];

        for(const code of exitingsCodes){
            const rateData = liveRates.data[code];
             console.log("RateData:",liveRates);

             if(rateData && rateData.value){
                const originalRate = rateData.value;
                const adjustedRate = code === "USD" ? originalRate :originalRate * (1 + delta / 100);
       

                const [updatedCount] = await Currency.update(
                    {
                        cur_exchange_rate:adjustedRate
                    },
                    {
                        where:{cur_code:code}
                    }
                );

                if(updatedCount > 0) {
                    updatedCurrencies.push(code);
                }

             }
        }


        return res.status(200).json({
            success:true,
              message: `Exchange rates updated for ${updatedCurrencies.length} currencies`,
      updatedCurrencies,
        })

    } catch (error) {
            console.error("Update Error:", err);
    return res.status(500).json({ success: false, message: "Internal server error" });
    }
}



const saveCurrency = async (req, res, next) => {
    try {

        const schema = Joi.object({
               cur_id: Joi.number(),
      cur_name: Joi.string().required(),
      cur_code: Joi.string().required(),
      cur_symbol: Joi.string().required(),
      cur_exchange_rate: Joi.string().required(),
      cur_global: Joi.string().required() 
        });


        const { error, value } = schema.validate(req.body, { abortEarly: false });
    if (error) {
      var errors = [];
      errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "validation error",
        data: errors
      });
    }

     if (value.cur_id) {
      await Currency.update(
        {
          cur_name: value.cur_name,
          cur_code: value.cur_code,
          cur_symbol: value.cur_symbol,
          cur_exchange_rate: value.cur_exchange_rate,
          cur_global: value.cur_global
        },
        {
          where: {
            cur_id: value.cur_id
          }
        }
      );
    } else {
      await Currency.create({
        cur_name: value.cur_name,
        cur_code: value.cur_code,
        cur_symbol: value.cur_symbol,
        cur_exchange_rate: value.cur_exchange_rate,
        cur_global: value.cur_global
      });
    }

  return res.status(200).json({
      status: true,
      message: "created"
    });
  } catch (error) {
    next(error);
  }
}


const getCurrency = async (req, res, next) => {
    try {

        const schema = Joi.object({
      id: Joi.number().required()
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });
    if (error) {
      var errors = [];
      errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "validation error",
        data: errors
      });
    }

     var currency = await Currency.findOne({
      attributes: [
        "cur_id",
        "cur_name",
        "cur_code",
        "cur_symbol",
        "cur_global",
        "cur_exchange_rate"
      ],
      where: { cur_id: value.id }
    });

     return res.status(200).json({
      status: true,
      message: "created",
      data: currency
    });

        
    } catch (error) {
           next(error);
    }
}


const getCurrencyCodes = async (req, res, next) => {
  try {
    const currencyCodes = await Currency.findAll({
      attributes: ["cur_code"]
    }).then((currencies) => currencies.map((currency) => currency.cur_code));

    return res.status(200).json({
      status: true,
      message: "fetched",
      data: currencyCodes
    });
  } catch (error) {
    next(error);
  }
};


module.exports = { listCurrencies, updateExchangeRates, saveCurrency, getCurrency, getCurrencyCodes };