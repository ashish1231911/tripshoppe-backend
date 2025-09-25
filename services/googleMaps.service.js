const axios = require('axios');

class GoogleMapsService {
    constructor() {
        this.apiKey = process.env.GOOGLE_MAPS_API_KEY;
        this.baseUrl = 'https://maps.googleapis.com/maps/api';
    }

    /**
     * Search for locations based on a query string
     * @param {string} query - The search query
     * @param {Object} options - Additional options for the search
     * @param {string} options.language - Language code (default: 'en')
     * @param {string} options.region - Region code (default: 'us')
     * @param {Object} options.location - {lat, lng} for biasing results
     * @param {number} options.radius - Search radius in meters
     * @returns {Promise<Array>} Array of location results
     */
    async searchLocations(query, options = {}) {
        try {
            const {
                language = 'en',
                region = 'us',
                location,
                radius
            } = options;

            const params = {
                input: query,
                key: this.apiKey,
                language,
                region
            };

            if (location) {
                params.location = `${location.lat},${location.lng}`;
            }

            if (radius) {
                params.radius = radius;
            }

            const response = await axios.get(`${this.baseUrl}/place/autocomplete/json`, {
                params
            });

            if (response.data.status !== 'OK') {
                throw new Error(`Google Places API error: ${response.data.status}`);
            }

            return response.data.predictions.map(prediction => ({
                placeId: prediction.place_id,
                description: prediction.description,
                mainText: prediction.structured_formatting?.main_text,
                secondaryText: prediction.structured_formatting?.secondary_text,
                types: prediction.types
            }));
        } catch (error) {
            console.error('Error searching locations:', error);
            //throw error;
            return []
        }
    }

    /**
     * Get detailed information about a place using its place_id
     * @param {string} placeId - The Google Places place_id
     * @returns {Promise<Object>} Detailed place information
     */
    async getPlaceDetails(placeId) {
        try {
            const response = await axios.get(`${this.baseUrl}/place/details/json`, {
                params: {
                    place_id: placeId,
                    key: this.apiKey,
                    fields: 'geometry,formatted_address,name,place_id,types'
                }
            });

            if (response.data.status !== 'OK') {
                throw new Error(`Google Places API error: ${response.data.status}`);
            }

            const result = response.data.result;
            return {
                placeId: result.place_id,
                name: result.name,
                formattedAddress: result.formatted_address,
                location: result.geometry?.location,
                types: result.types
            };
        } catch (error) {
            console.error('Error getting place details:', error);
            throw error;
        }
    }

    /**
     * Get coordinates (latitude and longitude) for a place
     * @param {string} placeId - The Google Places place_id
     * @returns {Promise<Object>} {lat, lng} coordinates
     */
    async getCoordinates(placeId) {
        try {
            const placeDetails = await this.getPlaceDetails(placeId);
            return placeDetails.location;
        } catch (error) {
            console.error('Error getting coordinates:', error);
            throw error;
        }
    }

    /**
     * Get the distance between two locations
     * @param {Object} origin - {lat, lng} of origin
     * @param {Object} destination - {lat, lng} of destination
     * @returns {Promise<Object>} Distance information
     */
    async getDistance(origin, destination) {
        try {
            const response = await axios.get(`${this.baseUrl}/distancematrix/json`, {
                params: {
                    origins: `${origin.lat},${origin.lng}`,
                    destinations: `${destination.lat},${destination.lng}`,
                    key: this.apiKey
                }
            });

            if (response.data.status !== 'OK') {
                throw new Error(`Google Distance Matrix API error: ${response.data.status}`);
            }

            const result = response.data.rows[0].elements[0];
            return {
                distance: result.distance,
                duration: result.duration
            };
        } catch (error) {
            console.error('Error getting distance:', error);
            throw error;
        }
    }

    async getDistanceAndTimeGoogle(origin, destination){
        const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${origin.lat},${origin.long}&destination=${destination.lat},${destination.long}&key=${this.apiKey}`;
        console.log("url", url);

        try {

            const {data} = await axios.get(url);

            if(data.status === "OK" && data.routes.length > 0) {
                 const route = data.routes[0].legs[0];
                 const distanceInKm = route.distance.value / 1000;
                 const timeInMinutes = Math.round(route.duration.value / 60);

                    return {
                distance: parseFloat(distanceInKm.toFixed(2)),
                time: timeInMinutes,
            };
            }else{
                 console.warn('No route found:', data.status);
            return null;
            }

         
            
        } catch (error) {
             console.error('Error fetching directions from Google Maps:', error.message);
          return null;
        }
    }
}

module.exports = new GoogleMapsService(); 