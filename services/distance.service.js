const axios=  require("axios");
const googleMapsService = require("./googleMaps.service");


class DistanceService {
   /**
     * Get distance and time between two locations
     * @param {Object} origin - {lat, lng/long}
     * @param {Object} destination - {lat, lng/long}
     * @returns {Promise<Object>} {distance: km, time: minutes} or null
     */

   async getDistance(origin, destination) {
      const originCoords = {
        lat:origin.lat,
        lng:origin.lng || origin.long,
        long:origin.long ||  origin.lng
      };

      const destCoords = {
        lat:destination.lat,
        lng: destination.lng || destination.long,
        long:destination.long || destination.lng
      };


      try {
        
        const googleResult = await googleMapsService.getDistanceAndTimeGoogle(originCoords, destCoords);
        if(googleResult?.distance && googleResult?.time){
            return {
                distance:googleResult.distance,
                time:googleResult.time
            }
        }

      } catch (error) {
           console.log('Google Maps failed');
      }


      return null;
   }
}

module.exports = new DistanceService();