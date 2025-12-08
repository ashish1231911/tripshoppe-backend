// @ts-nocheck
const tripjackProvider = require("./providers/tripjack.provider");

const { Client } = require('@opensearch-project/opensearch');
const providerRacer = require("./providerRacer");
const Hotel = require("../../models/hotel")
const {Op } = require("sequelize")

class HotelService {
    constructor() {
        this.providers = [tripjackProvider];
        this.racer = new providerRacer();
        this.initializeProviders();
        // this.opensearchClient = new Client({
        //     node: process.env.OPENSEARCH_URL,
        //     auth: {
        //         username: process.env.OPENSEARCH_USERNAME,
        //         password: process.env.OPENSEARCH_PASSWORD
        //     },
        //     ssl: {
        //         rejectUnauthorized: false,
        //     }
        // });
    }

    async searchHotelsByName(name, limit = 10) {
        try {

            const hotels = await Hotel.findAll({
                where:{
                    name:{
                        [Op.like]:`%${name}%`
                    }
                },
                limit:limit,
                raw:true
            });

            return hotels
            // const result = await this.opensearchClient.search({
            //     index: 'hotels',
            //     body: {
            //         size: limit,
            //         query: {
            //             match: {
            //                 name: {
            //                     query: name,
            //                     fuzziness: 'AUTO'
            //                 }
            //             }
            //         }
            //     }
            // });

            // return result.body.hits.hits.map(hit => ({
            //     ...hit._source
            // }));
        } catch (err) {
            console.error('❌ Error searching hotels by name:', err.message);
            return [];
        }
    }

    async searchSessionHotelsByName(name, cityId, limit = 10) {
        try {

            const hotels = await Hotel.findAll({
                where:{
                    [Op.and] : [
                        {
                            name:{
                                [Op.like]:`%${name}%`
                            }
                        },
                        {
                            city_id:cityId
                        }
                    ]
                },
                limit:limit,
                raw:true
            })

            return hotels
            // const result = await this.opensearchClient.search({
            //     index: 'hotels',
            //     body: {
            //         size: limit,
            //         query: {
            //             bool: {
            //                 must: [
            //                     {
            //                         match: {
            //                             name: {
            //                                 query: name,
            //                                 fuzziness: 'AUTO'
            //                             }
            //                         }
            //                     },
            //                     {
            //                         term: {
            //                             city_id: cityId  // Assuming your hotel document has a city_id field
            //                         }
            //                     }
            //                 ]
            //             }
            //         }
            //     }
            // });

            // return result.body.hits.hits.map(hit => ({
            //     ...hit._source
            // }));
        } catch (err) {
            console.error('❌ Error searching hotels by name and city:', err.message);
            return [];
        }
    }

    initializeProviders() {
        // Register all your providers
        this.racer.registerProvider('rezlive', this.callRezlive.bind(this));
        this.racer.registerProvider('tripjack', this.callTripjack.bind(this));
        // Easy to add more providers
        // this.racer.registerProvider('booking', this.callBooking.bind(this));
        // this.racer.registerProvider('expedia', this.callExpedia.bind(this));
    }

    async searchPricing(checkIn, checkOut, hotelProviderMap, rooms, country_code, city_id, guest_nationality, fetchRooms = false) {
        const calls = [];

        // Collect all hotel IDs by provider
        const rezliveIds = [];
        const tripjackIds = [];
        const bothProviderHotels = [];

        for (const [hotelId, providers] of hotelProviderMap.entries()) {
            if (providers.rezlive && providers.tripjack) {
                // Hotel has both providers - add to race
                bothProviderHotels.push({
                    rezlive: providers.rezlive,
                    tripjack: providers.tripjack
                });
            } else if (providers.rezlive) {
                rezliveIds.push(providers.rezlive);
            } else if (providers.tripjack) {
                tripjackIds.push(providers.tripjack);
            }
        }

        // Call rezlive for rezlive-only hotels
        if (rezliveIds.length > 0) {
            calls.push(this.callRezlive(checkIn, checkOut, rezliveIds, rooms, country_code, city_id, guest_nationality, fetchRooms));
        }

        // Call tripjack for tripjack-only hotels
        if (tripjackIds.length > 0) {
            calls.push(this.callTripjack(checkIn, checkOut, tripjackIds, rooms, guest_nationality));
        }

        // Race providers for hotels with both
        if (bothProviderHotels.length > 0) {
            const raceRezliveIds = bothProviderHotels.map(h => h.rezlive);
            const raceTripjackIds = bothProviderHotels.map(h => h.tripjack);

            calls.push(this.raceProviders(
                checkIn, checkOut, raceRezliveIds, raceTripjackIds,
                rooms, country_code, city_id, guest_nationality, fetchRooms
            ));
        }

        // Wait for all calls and combine results
        const results = await Promise.allSettled(calls);
        const allPricing = [];

        results.forEach(result => {
            if (result.status === 'fulfilled' && result.value) {
                const data = Array.isArray(result.value) ? result.value :
                    result.value.pricing ? result.value.pricing : [result.value];
                allPricing.push(...data);
            }
        });

        return allPricing;
    }

    async raceProviders(checkIn, checkOut, rezliveIds, tripjackIds, rooms, country_code, city_id, guest_nationality, fetchRooms) {
        const providerConfigs = [
            {
                name: 'rezlive',
                params: [checkIn, checkOut, rezliveIds, rooms, country_code, city_id, guest_nationality, fetchRooms]
            },
            {
                name: 'tripjack',
                params: [checkIn, checkOut, tripjackIds, rooms, guest_nationality]
            }
        ];

        const options = {
            timeoutMs: 55000,
            returnOnFirstValid: true,
            validationFn: this.validateHotelResult.bind(this)
        };

        try {
            const result = await this.racer.raceProviders(providerConfigs, options);
            console.log(`🎉 Got result from ${result.provider} in ${Date.now() - result.timestamp}ms`);
            return result.data;
        } catch (error) {
            console.error('All providers failed:', error.message);
            throw error;
        }
    }

    validateHotelResult(result) {
        if (!result) return false;
        console.log("result received", result);
        if (Array.isArray(result) && result.length === 0) return false;
        return true;
    }

    async callRezlive(checkIn, checkOut, hotelIds, rooms, country_code, city_id, guest_nationality, fetchRooms) {
        const result = await rezliveProvider.searchPricing(checkIn, checkOut, hotelIds, rooms, country_code, city_id, guest_nationality, fetchRooms);
        return result.pricing || result;
    }

    async callTripjack(checkIn, checkOut, hotelIds, rooms, guest_nationality) {
        console.log("Tripjack data", checkIn, checkOut, hotelIds, rooms, guest_nationality)
        return await tripjackProvider.searchPricing(checkIn, checkOut, hotelIds, rooms, guest_nationality);
    }

    /**
 * Retrieves room information from different hotel booking providers
 * @async
 * @function getRooms
 * @param {string} provider - The booking provider name ('tripjack' or 'rezlive')
 * @param {string} [hsid] - Hotel ID required for tripjack provider
 * @param {Object} [rezliveSearchQuery] - Search parameters object required for rezlive provider
 * @param {string} rezliveSearchQuery.checkIn - Check-in date (YYYY-MM-DD format)
 * @param {string} rezliveSearchQuery.checkOut - Check-out date (YYYY-MM-DD format)
 * @param {Array<string>} rezliveSearchQuery.hotelIds - Array of hotel IDs to search
 * @param {Array<Object>} rezliveSearchQuery.rooms - Array of room configurations
 * @param {string} rezliveSearchQuery.countryCode - Country code (e.g., 'US', 'UK')
 * @param {string} rezliveSearchQuery.cityCode - City code (e.g., 'NYC', 'LON')
 * @param {string} rezliveSearchQuery.guestNationality - Guest nationality code
 * @param {boolean} [rezliveSearchQuery.fetchRooms=false] - Whether to fetch room details
 * @returns {Promise<HotelData>} Promise that resolves to hotel data object with grouped room options from the specified provider
 * 
 * @typedef {Object} HotelData
 * @property {string|null} id - Hotel identifier
 * @property {string|null} name - Hotel name
 * @property {string} propertyType - Type of property (e.g., "Hotel")
 * @property {Array} images - Array of hotel images
 * @property {Array<RoomGroup>} options - Array of grouped room data with meal plan options
 * @property {string} session_id - Rezlive session id for futher process
 * 
 * @typedef {Object} RoomGroup
 * @property {Array<Room>} rooms - Array of room configurations for this group
 * @property {number} total_adults - Total number of adults across all rooms in this group
 * @property {number} total_children - Total number of children across all rooms in this group
 * @property {Array<MealPlan>} mealPlans - Array of meal plan options sorted by price (ascending)
 * 
 * @typedef {Object} Room
 * @property {string} room_name - Name/type of the room
 * @property {string|number} adults - Number of adults in this room
 * @property {string|number} children - Number of children in this room
 * @property {Array<number>} children_ages - Ages of children in this room
 * @property {Object} additional_details - Additional room details and amenities
 * 
 * @typedef {Object} MealPlan
 * @property {string} option_id - Unique identifier for this booking option
 * @property {string} plan - Meal plan type (e.g., 'breakfast', 'half-board', 'full-board')
 * @property {number} price - Price for this meal plan option
 * @property {string} currency - Currency code for the price
 * @property {Object} data_mandatory - Required booking data/fields
 * @property {boolean} free_cancellation - Whether free cancellation is available
 * @property {string} free_cancellation_till - Date/time until which free cancellation is allowed
 * 
 * @throws {Error} Throws error if provider is unsupported, required parameters are missing, or API call fails
 * 
 * @example
 * // Get rooms from tripjack provider
 * const tripjackRooms = await getRooms('tripjack', 'hotel123');
 * // Returns: {
 * //   id: "hotel123",
 * //   name: "Grand Hotel",
 * //   propertyType: "Hotel",
 * //   images: [...],
 * //   options: [
 * //     {
 * //       rooms: [{ room_name: 'Deluxe', adults: 2, children: 0, children_ages: [], additional_details: {} }],
 * //       total_adults: 2,
 * //       total_children: 0,
 * //       mealPlans: [
 * //         { option_id: 'opt1', plan: 'breakfast', price: 100, currency: 'USD', ... },
 * //         { option_id: 'opt2', plan: 'half-board', price: 150, currency: 'USD', ... }
 * //       ]
 * //     }
 * //   ]
 * // }
 * 
 * @example
 * // Get rooms from rezlive provider
 * const rezliveQuery = {
 *   checkIn: '2024-12-01',
 *   checkOut: '2024-12-03',
 *   hotelIds: ['hotel456'],
 *   rooms: [{ adults: 2, children: 1 }],
 *   countryCode: 'US',
 *   cityCode: 'NYC',
 *   guestNationality: 'US',
 *   fetchRooms: true
 * };
 * const rezliveRooms = await getRooms('rezlive', null, rezliveQuery);
 * // Returns: {
 * //   id: null,
 * //   name: null,
 * //   propertyType: "Hotel",
 * //   images: [],
 * //   options: []
 * //   session_id : "123"
 * // }
 */
    async getRooms(provider, hsid, rezliveSearchQuery) {
        // Input validation
        if (!provider) {
            throw new Error('Provider is required');
        }

        try {
            switch (provider.toLowerCase()) {
                case 'tripjack':
                    if (!hsid) {
                        throw new Error('hsid is required for tripjack provider');
                    }
                    return await tripjackProvider.getHotelDetails(hsid);

                case 'rezlive':
                    if (!rezliveSearchQuery) {
                        throw new Error('rezliveSearchQuery is required for rezlive provider');
                    }

                    // Destructure required parameters from rezliveSearchQuery
                    const {
                        checkIn,
                        checkOut,
                        hotelIds,
                        rooms,
                        countryCode,
                        cityCode,
                        guestNationality
                    } = rezliveSearchQuery;

                    // Validate required rezlive parameters
                    const requiredParams = { checkIn, checkOut, hotelIds, rooms, countryCode, cityCode, guestNationality };
                    const missingParams = Object.entries(requiredParams)
                        .filter(([key, value]) => !value)
                        .map(([key]) => key);

                    if (missingParams.length > 0) {
                        throw new Error(`Missing required parameters for rezlive: ${missingParams.join(', ')}`);
                    }

                    return await rezliveProvider.searchPricing(
                        checkIn,
                        checkOut,
                        hotelIds,
                        rooms,
                        countryCode,
                        cityCode,
                        guestNationality,
                        true
                    );

                default:
                    throw new Error(`Unsupported provider: ${provider}`);
            }
        } catch (error) {
            // Log the error for debugging
            console.error(`Error in getRooms for provider ${provider}:`, error);

            // Re-throw with more context
            throw new Error(`Failed to get rooms from ${provider}: ${error.message}`);
        }
    }


    async createBooking(provider, pre_booking_id, provider_session_id, leamigo_ref_booking_id, checkIn, checkOut, guest_Nationality, country_code, city_id, hotel_id, hotel_name, hotel_address, rooms, guests) {

        console.log("=========rooms======", rooms);
        if (provider === "rezlive") {
            return rezliveProvider.bookHotel({
                pre_booking_id: pre_booking_id,
                searchSessionId: provider_session_id,
                agentRefNo: leamigo_ref_booking_id,
                arrivalDate: checkIn,
                departureDate: checkOut,
                guestNationality: guest_Nationality,
                countryCode: country_code,
                city: city_id,
                hotelId: hotel_id,
                hotelName: hotel_name,
                hotelAddress: hotel_address,
                room: rooms,
                guests
            }).catch(error => {
                throw new Error(`Create booking failed: ${error.message}`);
            });
        } else if (provider === "tripjack") {
            return tripjackProvider.createBooking(provider_session_id, guests, {
                email: ["tripjack@operose.net.in"],
                contacts: ["8700187887"],
                code: ["+91"]
            }, null, true)
        } else {
            return Promise.reject(new Error(`Unsupported provider: ${provider}`));
        }
    }

    async getCancellationPolicy({
        hotelId, optionId
    }) {

        return await tripjackProvider.getCancellationPolicy(hotelId, optionId);
        // return rezliveProvider.getCancellationPolicy({
        //     arrivalDate,
        //     departureDate,
        //     hotelId,
        //     countryCode,
        //     city,
        //     guestNationality,
        //     currency,
        //     room
        // }).catch(error => {
        //     throw new Error(`Get cancellation policy failed: ${error.message}`);
        // });
    }

    /**
     * @typedef {Object} RoomDetails
     * @property {string} room_name - Name/type of the room
     * @property {string} adults - Number of adults
     * @property {string} children - Number of children
     * @property {Array<number>} children_ages - Array of children ages
     * @property {Object} additional_details - Additional room details
     */

    /**
     * @typedef {Object} DataMandatory
     * @property {boolean} passport_required - Whether passport is required
     * @property {boolean} pan_required - Whether PAN is required
     */

    /**
     * @typedef {Object} RoomObject
     * @property {string} option_id - Option ID for the room
     * @property {string} plan - Booking plan type (e.g., 'Room Only')
     * @property {number} price - Room price
     * @property {Array<string>} room_pricing - Array of individual room prices
     * @property {string} currency - Currency code (e.g., 'INR')
     * @property {DataMandatory} data_mandatory - Required data flags
     * @property {boolean} free_cancellation - Whether free cancellation is available
     * @property {string|null} free_cancellation_till - Free cancellation deadline
     * @property {number} providerPrice - Provider's price
     * @property {string} sumPrice - Total sum as string
     * @property {string} currency_symbol - Currency symbol (e.g., '₹')
     * @property {Array<RoomDetails>} rooms - Array of room objects
     */

    /**
     * @typedef {Object} RezliveBookingObj
     * @property {string} searchSessionId - Session ID for the search
     * @property {string} arrivalDate - Check-in date in ISO format
     * @property {string} departureDate - Check-out date in ISO format
     * @property {string} guestNationality - Guest nationality code
     * @property {string} countryCode - Country code
     * @property {string} city - City name
     * @property {string} hotelId - Unique hotel identifier
     * @property {RoomObject} room - Room details object with complete room information
     */

    /**
     * @typedef {Object} TripjackBookingObj
     * @property {string} hotelId - Unique hotel identifier
     * @property {string} optionId - Option ID for booking
     */

    /**
     * @typedef {RezliveBookingObj|TripjackBookingObj} PreBookingObj
     */

    /**
     * Pre-books a hotel room with the specified provider
     * @async
     * @param {string} provider - The booking provider ('rezlive' or 'tripjack')
     * @param {PreBookingObj} preBookingObj - The booking parameters object
     * @returns {Promise<Object>} Pre-booking response object containing booking details and status
     * @throws {Error} Throws error if provider is unsupported or booking fails
     */
    async preBooking(provider, preBookingObj) {
        try {
            switch (provider) {
                case "rezlive":
                    return await rezliveProvider.preBookHotel({
                        searchSessionId: preBookingObj.searchSessionId,
                        arrivalDate: preBookingObj.arrivalDate,
                        departureDate: preBookingObj.departureDate,
                        guestNationality: preBookingObj.guestNationality,
                        countryCode: preBookingObj.countryCode,
                        city: preBookingObj.city,
                        hotelId: preBookingObj.hotelId,
                        room: preBookingObj.room
                    });

                case "tripjack":
                    return await tripjackProvider.preBooking(
                        preBookingObj.hotelId,
                        preBookingObj.option_id
                    );

                default:
                    throw new Error(`Unsupported provider: ${provider}`);
            }
        } catch (error) {
            throw new Error(`Pre booking failed for ${provider}: ${error.message}`);
        }
    }
}

module.exports = new HotelService();