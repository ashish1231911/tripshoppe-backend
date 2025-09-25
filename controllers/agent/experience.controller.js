const axios = require("axios");


const search = async (req, res, next) => {
    try {

        const {query} = req.query;
      

        if (!query) {
            return res.status(400).json({
                status: false,
                message: "Query parameter is required"
            });
        }


const LEAMIGO_ENDPOINT = `https://staging.leamigo.com/agent/experience/search?query=${query}`;

const config = {
    headers:{
     "x-api-key": process.env.LEAMIGO_API_KEY,
        "Content-Type": "application/json"
  }
}


const response = await axios.get(LEAMIGO_ENDPOINT, config);

 
const data = response.data.data

return res.status(200).json({
    status:true,
    message: "Data Found",
    data:data
})

  

        
    } catch (error) {
        next(error)
    }
}



const checkAvailabilty = async (req, res,next) => {
    try {
        

        let {dateFrom, dateTo, ticketId, timeSlot} = req.query;

        const LEAMIGO_ENDPOINT = `https://staging.leamigo.com/agent/experience/search?query=${query}`;
        const config = {
    headers:{
     "x-api-key": process.env.LEAMIGO_API_KEY,
        "Content-Type": "application/json"
  }
}






    } catch (error) {
        
    }
}


const categoriesList = async (req, res, next) => {

    try {


        const LEAMIGO_ENDPOINT = `https://staging.leamigo.com/agent/experience/category-list`;

        const config = {
    headers:{
     "x-api-key": process.env.LEAMIGO_API_KEY,
        "Content-Type": "application/json"
  }
}
 



const response = await axios.get(LEAMIGO_ENDPOINT, config)

  const data = response.data.data


  return res.status(200).json({
    status:true,
    message:"Data Found",
    data:data
  })



      
    } catch (error) {
        next(error)
    }
}



module.exports = {
    search,
    categoriesList
}