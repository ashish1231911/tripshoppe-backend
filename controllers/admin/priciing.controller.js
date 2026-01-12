const City = require("../../models/city");




const PricingCityList = async (req, res, next) => {
    try {
      
        var list = await City.findAll({
            attributes: [
        ["ci_id", "id"],
        ["ci_pretty_name", "name"],
      ],
        });

        return res.status(200).json({
      status: true,
      message: "City List Fetched",
      data: list,
    });
        
    } catch (error) {
       next(error)   
    }
}


module.exports = {
    PricingCityList
}