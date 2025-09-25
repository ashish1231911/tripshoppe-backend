const { Op } = require("sequelize");
const { convertCurrency, getCurrencySymbol } = require("../../helpers/currency.helper");
const Hotel = require("../../models/hotel");
const hotelService = require("./hotel.service");
const HotelCity = require("../../models/hotelCities");
const moment = require("moment");
const storageService = require("./storage.service");
const { client } = require("../../helpers/redis.helper");

class HotelServiceV2 {

    constructor() {
        this.sseClients = new Map(); // Map<searchKey, Set<clientId>>
        this.sseClientDetails = new Map(); // Map<clientId, { response, searchKey }>
    }

    generateSearchSessionId(searchParams) {
        // Create a unique, stable ID for this specific search query
        // Using a hash of the search parameters is common
        const crypto = require('crypto');
        const paramString = JSON.stringify(searchParams); // Ensure consistent ordering
        return crypto.createHash('sha256').update(paramString).digest('hex');
    }

    // Call this at the end of startNewSearch, before returning the response
    async cacheSearchContext(searchSessionId, whereClause, searchCity, searchParams, totalHotels) {
        try {
            const searchContext = {
                whereClause: whereClause,
                searchCity: {
                    id: searchCity.id,
                    country_code: searchCity.country_code,
                    name: searchCity.name // If needed
                },
                searchParams: searchParams, // Already formatted
                totalHotels: totalHotels,
                pageSize: 50, // Make sure this matches the limit used in queries
                createdAt: Date.now()
            };

            // Store in Redis with a TTL (e.g., 30 minutes)
            // Using a prefix makes it easier to manage/expire keys
            const cacheKey = `hotel_search_context:${searchSessionId}`;
            await redis.setex(cacheKey, 30 * 60, JSON.stringify(searchContext));
            console.log(`Cached search context for session: ${searchSessionId}`);
        } catch (error) {
            console.error("Failed to cache search context:", error);
            // Don't throw, as this is auxiliary; search can still proceed, but pagination might fail
        }
    }

    async getSearchContext(searchSessionId) {
        try {
            const cacheKey = `hotel_search_context:${searchSessionId}`;
            const cachedData = await redis.get(cacheKey);
            if (cachedData) {
                const context = JSON.parse(cachedData);
                // Basic validation
                if (context.whereClause && context.searchCity && context.searchParams) {
                    console.log(`Retrieved search context for session: ${searchSessionId}`);
                    return context;
                } else {
                    console.warn(`Invalid search context structure found for session: ${searchSessionId}`);
                }
            } else {
                console.log(`No cached search context found for session: ${searchSessionId}`);
            }
            return null;
        } catch (error) {
            console.error("Failed to retrieve search context:", error);
            return null;
        }
    }

    // Generate a unique, URL-safe key for the search parameters
    // Add or ensure this method exists in HotelServiceV2 class
    generateSearchKey(searchParams) {
        if (!searchParams) return null;
        try {
            const keyString = `${searchParams.checkIn}_${searchParams.checkOut}_${searchParams.adults}_${searchParams.children}_${searchParams.rooms}_${searchParams.city_id}_${searchParams.nationality}`;
            return Buffer.from(keyString).toString('base64url');
        } catch (error) {
            console.error("Error generating search key:", error);
            return null;
        }
    }

    // Add a client to the SSE broadcast list
    addSSEClient(clientId, searchKey, response) {
        if (!clientId || !searchKey || !response) {
            console.warn("Invalid arguments to addSSEClient");
            return;
        }

        // Store client details
        this.sseClientDetails.set(clientId, { response, searchKey });

        // Add client ID to the set for this search key
        if (!this.sseClients.has(searchKey)) {
            this.sseClients.set(searchKey, new Set());
        }
        this.sseClients.get(searchKey).add(clientId);

        console.log(`Client ${clientId} added to SSE stream for search key ${searchKey}. Total clients for this key: ${this.sseClients.get(searchKey).size}`);
    }

    // Remove a client from the SSE broadcast list
    removeSSEClient(clientId, searchKey) {
        if (!clientId) return; // searchKey might be derivable, but passed for efficiency

        const clientDetails = this.sseClientDetails.get(clientId);
        if (clientDetails) {
            const sk = searchKey || clientDetails.searchKey;

            // Remove from search key set
            if (sk && this.sseClients.has(sk)) {
                const clientSet = this.sseClients.get(sk);
                clientSet.delete(clientId);
                console.log(`Client ${clientId} removed from SSE stream for search key ${sk}. Remaining clients: ${clientSet.size}`);
                if (clientSet.size === 0) {
                    this.sseClients.delete(sk);
                    console.log(`No more clients for search key ${sk}, removed key.`);
                }
            }

            // Remove from global details map
            this.sseClientDetails.delete(clientId);
        }
    }

    // Broadcast price updates to all clients listening for a specific search key
    async broadcastPriceUpdates(searchKey, hotelUpdates) {
        const clientIds = this.sseClients.get(searchKey);
        if (!clientIds || clientIds.size === 0) {
            console.log(`No clients connected for search key ${searchKey}, skipping broadcast.`);
            return;
        }

        const updateMessage = {
            type: 'PRICE_UPDATE',
            timestamp: Date.now(),
            hotels: hotelUpdates
        };

        const message = `data: ${JSON.stringify(updateMessage)}\n\n`;
        let sentCount = 0;
        let removedCount = 0;

        // Iterate over a copy of the set to avoid modification during iteration issues
        const clientsToSendTo = new Set(clientIds);
        for (const clientId of clientsToSendTo) {
            const clientDetails = this.sseClientDetails.get(clientId);
            if (clientDetails && clientDetails.response && !clientDetails.response.writableEnded) {
                try {
                    clientDetails.response.write(message);
                    sentCount++;
                } catch (error) {
                    console.error(`Error sending SSE message to client ${clientId}:`, error.message);
                    // If sending fails, assume client disconnected
                    this.removeSSEClient(clientId, searchKey);
                    removedCount++;
                }
            } else {
                // Client seems disconnected, clean up
                console.log(`Client ${clientId} appears disconnected, cleaning up.`);
                this.removeSSEClient(clientId, searchKey);
                removedCount++;
            }
        }

        console.log(`Broadcasted price updates for search key ${searchKey} to ${sentCount} clients. Removed ${removedCount} disconnected clients.`);
    }

    async fetchAndPriceHotelPage(searchSessionId, page, user) {
        try {
            console.log(`Fetching and pricing page ${page} for search session ${searchSessionId}`);

            // 1. Retrieve the search context
            const sessionRequestData = await storageService.getSessionRequest(searchSessionId);

            if (!sessionRequestData || !sessionRequestData._searchContext) {
                throw new Error(`Search context not found for session ID: ${searchSessionId}. Session might be invalid or expired.`);
            }

            const searchContext = sessionRequestData._searchContext;
            console.log("Search context", searchContext);
            const { whereClause, searchCity, searchParams } = searchContext;
            // Retrieve session meta for total count and page size
            const sessionMeta = await storageService.getSessionMeta(searchSessionId);
            console.log("Session Meta", sessionMeta);
            const totalHotels = sessionMeta?.meta?.totalRecords || 0;
            const pageSize = 50; // Define your page size consistently (match the query limit)
            const totalPages = Math.ceil(totalHotels / pageSize);

            if (page < 1 || page > totalPages) {
                return {
                    status: true, // Not necessarily an error, just no data
                    data: {
                        list: [],
                        current_page: page,
                        total_records: totalHotels,
                        total_pages: totalPages,
                        processing_status: "completed",
                        message: page > totalPages ? "No more pages available." : "Invalid page number."
                    }
                };
            }

            console.log("data", page, totalPages);

            const offset = (page - 1) * pageSize;

            console.log("where clause", whereClause);

            let newWhereClause = {
                is_deleted: 0,
                city_id: whereClause.city_id,
                rating: {
                    [Op.in]: searchParams.ratings
                }
            }

            // 2. Fetch the specific page of hotels from the database
            const hotels = await Hotel.findAll({
                attributes: [
                    "id",
                    "name",
                    "rating",
                    "geolocation",
                    "address",
                    "thumb_img",
                    "provider_ids",
                    "review_rating",
                    "review_count",
                    "facilities",
                ],
                where: newWhereClause,
                limit: pageSize,
                offset: offset,
                // Consider adding an explicit ORDER BY for consistent pagination
                order: [['id', 'ASC']] // Or another stable column
            });

            console.log(`Fetched ${hotels.length} hotels for page ${page} (Session: ${searchSessionId})`);

            if (hotels.length === 0) {
                // Return an appropriate response for no more hotels
                return {
                    status: true,
                    data: {
                        list: [],
                        current_page: page,
                        total_records: searchContext.totalHotels,
                        total_pages: Math.ceil(searchContext.totalHotels / pageSize),
                        processing_status: "completed",
                        message: "No more hotels available for this page."
                    }
                };
            }

            // 3. Prepare hotels with basic data (like initial search)
            const hotelsBasic = hotels.map(hotel => ({
                id: hotel.id,
                name: hotel.name,
                rating: hotel.rating,
                geolocation: hotel.geolocation,
                address: hotel.address,
                thumb_img: hotel.thumb_img,
                provider_ids: hotel.provider_ids,
                review_rating: hotel.review_rating,
                review_count: hotel.review_count,
                facilities: hotel.facilities,
                price: null,
                pricing_status: "loading", // Indicate pricing will start
                currency: user?.currency || "USD"
            }));

            // 4. Start background pricing for this page (similar to initial search)
            // Do not await this, let it run in the background and notify via SSE
            setImmediate(async () => {
                try {
                    console.log(`Starting background pricing for page ${page}...`);
                    await this.processBatchWithPricingAndNotify(
                        hotelsBasic,
                        searchParams,
                        { // Reconstruct searchCity object minimally
                            id: searchCity.id,
                            country_code: searchCity.country_code
                            // Add name if needed by processBatchWithPricingAndNotify
                        },
                        user
                    );
                    console.log(`Background pricing initiated for page ${page}.`);
                } catch (pricingError) {
                    console.error(`Background pricing failed for page ${page}:`, pricingError);
                    // Consider notifying frontend about this specific page pricing error via SSE
                    // You'd need to adapt notifyBatchError or create a new notifier for this
                }
            });

            // 5. Return the basic hotel list immediately
            return {
                status: true,
                message: "Hotel page fetched successfully. Pricing in progress.",
                data: {
                    list: hotelsBasic,
                    current_page: page,
                    total_records: searchContext.totalHotels,
                    total_pages: Math.ceil(searchContext.totalHotels / pageSize),
                    processing_status: "started", // Or "processing" if you prefer
                    // search_params is usually not needed in paginated response
                    // search_key/session_id is usually not needed in paginated response
                }
            };

        } catch (error) {
            console.error(`Error fetching/pricing page ${page} for session ${searchSessionId}:`, error);
            // Return a user-friendly error response
            return {
                status: false,
                message: "Failed to fetch hotel page.",
                data: null,
                // Consider including error details in development
                // error: error.message 
            };
        }
    }

    // Start new search and background processing
    startNewSearch = async (value, req, res) => {
        try {
            const { checkIn, checkOut, ratings } = value;

            // Build where clause for filtering
            const whereClause = {
                is_deleted: 0,
                rating: { [Op.in]: [5, 4, 3] },
            };

            // Handle destination type - hotel or city
            if (value.destination.type == "hotel") {
                whereClause.id = value.destination.id;
            } else {
                whereClause.city_id = value.destination.id;
            }

            // Apply ratings filter if provided
            if (ratings && ratings.length > 0) {
                whereClause.rating = { [Op.in]: ratings };
            }

            let citySearchWhere = {};
            let searchCity;

            if (value.destination.type == "hotel") {
                // For hotel destination, first get the hotel to find its city_id
                const hotel = await Hotel.findOne({
                    where: { id: value.destination.id, is_deleted: 0 },
                    attributes: ["city_id", "name", "address"],
                });

                if (!hotel) {
                    return res.status(200).json({
                        status: false,
                        message: "Hotel not found!",
                    });
                }

                // Now find the city using hotel's city_id
                citySearchWhere.id = hotel.city_id;
                value.destination.name = hotel.name;
                value.destination.address = hotel.address;
                searchCity = await HotelCity.findOne({
                    where: citySearchWhere,
                });
            } else {
                // For city destination
                citySearchWhere.id = value.destination.id;
                searchCity = await HotelCity.findOne({
                    where: citySearchWhere,
                });
                value.destination.name = searchCity.name;
            }

            if (!searchCity) {
                return res.status(200).json({
                    status: false,
                    message: "No Results Found!",
                });
            }

            // Get total count first
            const totalHotels = await Hotel.count({
                where: whereClause,
            });

            console.log("Total Hotels", totalHotels);

            if (totalHotels === 0) {
                return {
                    status: true,
                    message: "No hotels found",
                    data: { list: [] },
                };
            }

            // Format dates
            let checkInFormat = moment(checkIn).format("DD/MM/YYYY");
            let checkOutFormat = moment(checkOut).format("DD/MM/YYYY");
            value.checkIn = checkInFormat;
            value.checkOut = checkOutFormat;
            value.destination.id = searchCity.id;

            const total_nights = moment(checkOut).diff(moment(checkIn), "days");

            // Create search parameters object for caching
            const searchParams = {
                checkIn: checkInFormat,
                checkOut: checkOutFormat,
                rooms: value.rooms,
                nationality: value.guest_nationality,
                city_id: searchCity.id,
                country_code: searchCity.country_code,
                ratings: ratings
            };

            // Get first batch for immediate response (without waiting for pricing)
            const firstBatch = await Hotel.findAll({
                attributes: [
                    "id",
                    "name",
                    "rating",
                    "geolocation",
                    "address",
                    "thumb_img",
                    "provider_ids",
                    "review_rating",
                    "review_count",
                    "facilities",
                ],
                where: whereClause,
                limit: 50, // Reduced from 100 for faster initial response
                offset: 0,
            });

            const searchSessionId = this.generateSearchSessionId(searchParams);
            console.log("New Search Session ID:", searchSessionId);

            // Prepare hotels with basic data (no pricing yet)
            const firstBatchBasic = firstBatch.map(hotel => ({
                id: hotel.id,
                name: hotel.name,
                rating: hotel.rating,
                geolocation: hotel.geolocation,
                address: hotel.address,
                thumb_img: hotel.thumb_img,
                provider_ids: hotel.provider_ids,
                review_rating: hotel.review_rating,
                review_count: hotel.review_count,
                facilities: hotel.facilities,
                price: null,
                pricing_status: "loading",
                currency: req.user?.currency || "USD"
            }));


            // Prepare response data
            let responseData = {
                search_params: searchParams, // Include search params instead of session_id
                search_session_id: searchSessionId,
                list: firstBatchBasic,
                current_page: 1,
                total_records: totalHotels,
                total_pages: Math.ceil(totalHotels / 50),
                request_data: {
                    ...value,
                    country_code: searchCity.country_code,
                    total_nights
                },
                processing_status: "started"
            };

            const searchKey = this.generateSearchKey(searchParams);
            if (searchKey) {
                responseData.search_key = searchKey; // Optional: include key in initial response
            }

            setImmediate(async () => {
                try {
                    // Prepare data to store in session metadata
                    const sessionContext = {
                        whereClause: whereClause, // The complex Sequelize where object
                        searchCity: {
                            id: searchCity.id,
                            country_code: searchCity.country_code,
                            // name: searchCity.name // Add if needed by pagination logic
                        },
                        searchParams: searchParams, // The processed search parameters
                        // Add any other relevant context like ratings filter if it's dynamic
                        // ratings: ratings 
                    };

                    // Initialize the session using your storage service
                    // The initializeSession method stores basic metadata. We can extend it or
                    // store the context separately. Let's store it in the request data for now,
                    // or create a new method if needed. For simplicity, let's add it to request data.
                    const requestDataWithContext = {
                        ...responseData.request_data, // Existing request data
                        _searchContext: sessionContext // Add context (prefixed to avoid clashes)
                    };

                    await storageService.initializeSession(
                        searchSessionId,
                        requestDataWithContext, // Pass the extended request data
                        totalHotels
                    );
                    console.log(`Initialized session ${searchSessionId} in HotelSessionStorage`);
                } catch (storageError) {
                    console.error("Failed to initialize session in HotelSessionStorage:", storageError);
                    // Decide if this is fatal. Probably not, search can proceed, but pagination might fail.
                    // You might want to return an error to the frontend indicating pagination won't work.
                }
            });

            // Send immediate response (< 1 second)
            const responsePromise = {
                status: true,
                message: "Search initiated successfully!",
                data: responseData, // Make sure responseData includes search_params
            };

            // Start background processing for pricing AFTER sending response

            setImmediate(async () => {
                try {
                    await this.processBatchWithPricingAndNotify(
                        firstBatchBasic, // Pass the hotel objects directly
                        searchParams,
                        searchCity,
                        req.user,
                        true
                    );
                } catch (error) {
                    console.error("Background pricing process failed:", error);
                }
            });

            return responsePromise;

        } catch (error) {
            console.error("Error in startNewSearch:", error);
            return {
                status: false,
                message: "Internal server error",
                data: null
            };
        }
    };


    // services/HotelServiceV2.js (replacement for processBatchWithPricingAndNotify)
    // Make sure this updated version is in your Pasted_Text_1753529622617.txt file

    processBatchWithPricingAndNotify = async (
        hotels,
        searchParams,
        searchCity,
        user,
        isInitialBatch = false
    ) => {
        try {
            console.log(`[Pricing Flow] START: Processing batch of ${hotels.length} hotels for pricing. User: ${user?.id || 'anonymous'}`);
            console.log(`[Pricing Flow] Search Context - CheckIn: ${searchParams.checkIn}, CheckOut: ${searchParams.checkOut}, Nationality: ${searchParams.nationality}, City: ${searchParams.city_id}`);

            // Create provider mapping from the hotel objects we already have
            const hotelProviderMap = new Map();
            hotels.forEach((hotel) => {
                try {
                    const providerIds = hotel.provider_ids;

                    if (!providerIds || typeof providerIds !== "object" || Array.isArray(providerIds)) {
                        return;
                    }

                    const hotelEntry = { hotel: hotel };
                    for (const [providerName, providerId] of Object.entries(providerIds)) {
                        if (providerId) {
                            hotelEntry[providerName] = providerId;
                        }
                    }

                    const hasProviderIds = Object.keys(hotelEntry).some(key => key !== "hotel");
                    if (hasProviderIds) {
                        hotelProviderMap.set(hotel.id, hotelEntry);
                    }
                } catch (err) {
                    console.error("[Pricing Flow] Error processing hotel mapping:", hotel.id, err.message);
                }
            });

            const hotelsWithProvidersCount = hotelProviderMap.size;
            console.log(`[Pricing Flow] Hotels with valid provider IDs: ${hotelsWithProvidersCount} out of ${hotels.length} requested.`);

            if (hotelsWithProvidersCount === 0) {
                console.log("[Pricing Flow] No hotels with provider IDs found, notifying completion with empty results.");
                await this.notifyBatchCompletion(hotels.map(h => h.id), searchParams, [], user);
                return [];
            }

            // --- NEW: Check Cache First using HotelSessionStorage ---
            const hotelIds = hotels.map(h => h.id);
            console.log(`[Pricing Flow] [CACHE CHECK] Checking cache for ${hotelIds.length} hotels...`);
            const cachedPricesMap = await storageService.getSearchPrices(searchParams, hotelIds);
            const cacheHitCount = Object.keys(cachedPricesMap).length;
            console.log(`[Pricing Flow] [CACHE CHECK] RESULT: Found prices for ${cacheHitCount} hotels in cache.`);

            // --- NEW: Separate hotels based on cache status ---
            const cachedHotelsData = [];   // Data for hotels found in cache
            const hotelsToPrice = [];      // Hotels that need provider lookup
            let earlyPriceRangeFiltersSent = false; // Flag to track if filters were sent early
            for (const hotel of hotels) {
                const cachedData = cachedPricesMap[hotel.id];
                if (cachedData) {
                    //convert currency to users
                    if(cachedData.currency != user.currency){
                        cachedData.price = await convertCurrency(cachedData.currency,user.currency,cachedData.price)
                        cachedData.currency = user.currency;
                        cachedData.currency_symbol = getCurrencySymbol(user.currency);
                    }
                    // Prepare enriched data from cache
                    const enrichedCachedData = {
                        id: hotel.id,
                        ...cachedData,
                        pricing_status: cachedData.pricing_status || "completed"
                    };
                    cachedHotelsData.push(enrichedCachedData);
                    console.log(`[Pricing Flow] [CACHE HIT] Hotel ID ${hotel.id} - Price: ${cachedData.price} ${cachedData.currency}, Provider: ${cachedData.provider}`);
                } else {
                    hotelsToPrice.push(hotel);
                    console.log(`[Pricing Flow] [CACHE MISS] Hotel ID ${hotel.id} - Will request price from provider.`);
                }
            }

            const hotelsToPriceCount = hotelsToPrice.length;
            console.log(`[Pricing Flow] CACHE SUMMARY: ${cacheHitCount} from cache, ${hotelsToPriceCount} to be priced by providers.`);

            // --- NEW: Notify immediately with cached prices ---
            if (cacheHitCount > 0) {
                console.log(`[Pricing Flow] [NOTIFICATION] Sending ${cacheHitCount} cached prices to frontend immediately.`);
                const isLikelyInitialBatch = hotels.length > 0 && hotels[0]?.id !== undefined; // Basic check
                const notificationDelayMs = isLikelyInitialBatch ? 2000 : 0;

                if (notificationDelayMs > 0) {
                    console.log(`[Pricing Flow] [NOTIFICATION] Applying ${notificationDelayMs}ms delay for initial batch cache notification.`);
                }

                // Send the cached prices immediately
                setTimeout(async () => {
                    console.log(`[Pricing Flow] [NOTIFICATION] Sending ${cacheHitCount} cached prices to frontend (after delay if any).`);
                    // Send the cached prices
                    await this.notifyBatchCompletion(
                        cachedHotelsData.map(h => h.id),
                        searchParams,
                        cachedHotelsData,
                        user
                    );
                    console.log(`[Pricing Flow] [NOTIFICATION] Sent ${cacheHitCount} cached prices.`);
                }, notificationDelayMs);

                //
                if (isInitialBatch) {
                    if (cacheHitCount >= 30) {
                        console.log(`[PRICE_RANGES] High cache hit (${cacheHitCount} >= 30). Calculating and sending price range filters immediately using cached data only.`);
                        try {
                            // 1. Filter cached data for successfully priced hotels
                            const successfullyCachedHotels = cachedHotelsData.filter(
                                hotel => hotel.pricing_status === "completed" &&
                                    !isNaN(hotel.price)
                            );

                            console.log("PRICE RANGE ERROR COUNT", cachedHotelsData, successfullyCachedHotels);

                            if (successfullyCachedHotels.length >= 30) { // Double-check after filtering
                                console.log(`[PRICE_RANGES] Found ${successfullyCachedHotels.length} valid cached prices. Proceeding with filter generation.`);

                                // 2. Generate price ranges using cached data only
                                const priceRangesFromCache = this.calculatePriceRanges(successfullyCachedHotels, user?.currency);

                                if (priceRangesFromCache && priceRangesFromCache.length > 0) {
                                    // 3. Send price ranges via SSE immediately
                                    const searchKey = this.generateSearchKey(searchParams);
                                    if (searchKey) {

                                        const priceRangeFilterUpdateMessage = {
                                            type: 'PRICE_RANGE_FILTER_UPDATE',
                                            priceRanges: priceRangesFromCache,
                                            currency: {
                                                code: user?.currency || 'USD',
                                                symbol: user?.currency ? await getCurrencySymbol(user.currency) : '$'
                                            }
                                        };
                                        console.log(`[PRICE_RANGES] Broadcasting early price range filters (${priceRangesFromCache.length} ranges) via SSE.`);
                                        setTimeout(async () => {
                                            await this.broadcastPriceRangeFilterUpdates(searchKey, [priceRangeFilterUpdateMessage]);
                                        }, 2000);
                                        
                                        earlyPriceRangeFiltersSent = true; // Mark that filters were sent early
                                        console.log(`[PRICE_RANGES] Early price range filters sent successfully.`);
                                    } else {
                                        console.error("[PRICE_RANGES] Could not generate search key for early SSE broadcast.");
                                    }
                                } else {
                                    console.log("[PRICE_RANGES] Calculation returned no valid ranges from cached data.");
                                }
                            } else {
                                console.log(`[PRICE_RANGES] After filtering, only ${successfullyCachedHotels.length} valid cached prices. Not enough for early filter send.`);
                            }
                        } catch (earlyCalcError) {
                            console.error("[PRICE_RANGES] Error during early price range calculation from cache:", earlyCalcError);
                            // Continue processing, don't let early calc error break everything
                        }
                    }
                } else {
                    console.log(`[PRICE_RANGES] Cache hit (${cacheHitCount} < 30). Will calculate filters after waiting for provider results.`);
                }

            } else {
                console.log(`[Pricing Flow] [NOTIFICATION] No cached prices to send immediately.`);
            }

            // --- Handle hotels that need pricing from providers ---
            if (hotelsToPriceCount === 0) {
                console.log("[Pricing Flow] [PROVIDER] All hotels were found in cache. No provider pricing needed for this batch.");
            } else {
                console.log(`[Pricing Flow] [PROVIDER] Preparing to fetch prices from providers for ${hotelsToPriceCount} hotels.`);
            }

            // Create provider mapping only for hotels that need pricing
            const hotelProviderMapForPricing = new Map();
            const hotelIdsToPrice = hotelsToPrice.map(h => h.id);
            hotelsToPrice.forEach((hotel) => {
                const entry = hotelProviderMap.get(hotel.id);
                if (entry) {
                    hotelProviderMapForPricing.set(hotel.id, entry);
                }
            });

            // --- If there are hotels to price, proceed with provider call ---
            let providerResults = [];
            let providerError = null;

            if (hotelProviderMapForPricing.size > 0) {
                console.log(`[Pricing Flow] [PROVIDER CALL] Initiating call to hotelService.searchPricing for ${hotelProviderMapForPricing.size} hotels.`);
                try {
                    // Get pricing from providers
                    const hotelSearchResponse = await hotelService.searchPricing(
                        searchParams.checkIn,
                        searchParams.checkOut,
                        hotelProviderMapForPricing, // Use the filtered map
                        searchParams.rooms,
                        searchCity.country_code,
                        searchCity.id,
                        searchParams.nationality,
                        false // debug flag?
                    );

                    if (!hotelSearchResponse || hotelSearchResponse.length === 0) {
                        console.log("[Pricing Flow] [PROVIDER CALL] WARNING: No pricing data received from providers for this batch.");
                        providerResults = [];
                    } else {
                        providerResults = hotelSearchResponse;
                        console.log(`[Pricing Flow] [PROVIDER CALL] SUCCESS: Received pricing data for ${providerResults.length} hotels from providers.`);
                    }

                } catch (error) {
                    console.error("[Pricing Flow] [PROVIDER CALL] ERROR: Hotel pricing search failed:", error.message);
                    providerError = error.message;
                    providerResults = [];
                }
            } else {
                console.log(`[Pricing Flow] [PROVIDER CALL] Skipping provider call as no hotels require pricing.`);
            }

            // --- Process provider results ---
            const enrichedListFromProvider = [];
            const hsidCacheUpdates = [];
            const pricedHotelsForCacheStorage = []; // Prepare data for storing in the search hash map

            if (providerResults.length > 0) {
                console.log(`[Pricing Flow] [PROCESSING PROVIDER RESULTS] Starting to process ${providerResults.length} results from providers.`);
                for (const pricingData of providerResults) {
                    let hotel = null;
                    let provider = null;
                    let hsid = null;
                    let originalHotelId = null;

                    // Find matching hotel and provider
                    for (const [hotelId, hotelEntry] of hotelProviderMapForPricing.entries()) {
                        if (hotelEntry.rezlive === pricingData.hotelId) {
                            hotel = hotelEntry.hotel;
                            provider = "rezlive";
                            originalHotelId = hotelId;
                            console.log(`[Pricing Flow] [MATCHING] Matched Rezlive ID ${pricingData.hotelId} to internal hotel ID ${hotelId}`);
                            break;
                        } else if (hotelEntry.tripjack === pricingData.hotelId) {
                            hotel = hotelEntry.hotel;
                            provider = "tripjack";
                            hsid = pricingData.hsid;
                            originalHotelId = hotelId;
                            console.log(`[Pricing Flow] [MATCHING] Matched Tripjack ID ${pricingData.hotelId} to internal hotel ID ${hotelId}, HSID: ${hsid}`);
                            break;
                        }
                    }

                    if (!hotel || !originalHotelId) {
                        console.warn(`[Pricing Flow] [MATCHING] Could not find matching hotel object for provider ID: ${pricingData.hotelId}`);
                        continue;
                    }

                    // Currency conversion
                    const sourceCurrency = provider === "rezlive" ? "AED" : "INR";
                    console.log(`[Pricing Flow] [CURRENCY] Converting ${sourceCurrency} ${pricingData.price} to ${user.currency} for user ${user?.id || 'anonymous'}`);
                    const agentCurrencyAmount = await convertCurrency(
                        sourceCurrency,
                        user.currency,
                        pricingData.price
                    );
                    const agentCurrencySymbol = await getCurrencySymbol(user.currency);
                    console.log(`[Pricing Flow] [CURRENCY] Converted price for hotel ${originalHotelId}: ${sourceCurrency} ${pricingData.price} -> ${user.currency} ${agentCurrencyAmount}`);

                    // Prepare enriched hotel data for notification
                    const hotelDataForNotification = {
                        id: hotel.id,
                        price: agentCurrencyAmount,
                        currency: user.currency,
                        currency_symbol: agentCurrencySymbol,
                        provider: provider,
                        hsid: hsid,
                        pricing_status: "completed"
                    };
                    enrichedListFromProvider.push(hotelDataForNotification);
                    console.log(`[Pricing Flow] [ENRICHMENT] Enriched data for hotel ${hotel.id} from ${provider}: ${user.currency} ${agentCurrencyAmount}`);

                    // Prepare data for storing in the search-specific hash map cache
                    const hotelDataForCache = {
                        id: hotel.id,
                        price: agentCurrencyAmount,
                        currency: user.currency,
                        currency_symbol: agentCurrencySymbol,
                        provider: provider,
                        pricing_status: "completed",
                        timestamp: Date.now(), // Add timestamp for cache expiry check
                        hsid : hsid
                    };
                    pricedHotelsForCacheStorage.push(hotelDataForCache);

                    // Prepare individual cache updates (HSID)
                    // Recalculate totals for individual key consistency if needed
                    const total_adults_for_key = Array.isArray(searchParams.rooms) ?
                        searchParams.rooms.reduce((sum, room) => sum + (room.adults || room.adult || 0), 0) : searchParams.adults;
                    const total_children_for_key = Array.isArray(searchParams.rooms) ?
                        searchParams.rooms.reduce((sum, room) => sum + (room.children || room.child || 0), 0) : searchParams.children;
                    const total_rooms_for_key = Array.isArray(searchParams.rooms) ?
                        searchParams.rooms.length : searchParams.rooms;

                    if (originalHotelId && hsid) {
                        const hsidCacheKey = `hsid:${originalHotelId}:${searchParams.checkIn}:${searchParams.checkOut}:${total_adults_for_key}A:${total_children_for_key}C:${total_rooms_for_key}R`;
                        hsidCacheUpdates.push({
                            key: hsidCacheKey,
                            value: hsid,
                            ttl: 1800 // 30 minutes
                        });
                        console.log(`[Pricing Flow] [HSID CACHE] Prepared HSID cache update for hotel ${originalHotelId}, key: ${hsidCacheKey}`);
                    }
                }
                console.log(`[Pricing Flow] [PROCESSING PROVIDER RESULTS] Finished processing. Successfully enriched ${enrichedListFromProvider.length} hotels from provider data.`);
            } else if (hotelProviderMapForPricing.size > 0) {
                console.log(`[Pricing Flow] [PROCESSING PROVIDER RESULTS] No provider results to process.`);
            }

            // --- NEW: Store provider results in the search-specific hash map cache ---
            if (pricedHotelsForCacheStorage.length > 0) {
                console.log(`[Pricing Flow] [CACHE STORE] Storing ${pricedHotelsForCacheStorage.length} newly priced hotels in search cache (hash map).`);
                const cacheStoreSuccess = await storageService.storeSearchPrices(searchParams, pricedHotelsForCacheStorage);
                if (cacheStoreSuccess) {
                    console.log(`[Pricing Flow] [CACHE STORE] SUCCESS: Stored ${pricedHotelsForCacheStorage.length} prices in search cache.`);
                } else {
                    console.error(`[Pricing Flow] [CACHE STORE] ERROR: Failed to store prices in search cache.`);
                }
            } else if (providerResults.length > 0) {
                console.log(`[Pricing Flow] [CACHE STORE] No new prices to store in cache (hash map).`);
            }

            // --- Batch cache updates for HSIDs ---
            if (hsidCacheUpdates.length > 0) {
                console.log(`[Pricing Flow] [HSID CACHE] Updating ${hsidCacheUpdates.length} HSIDs in Redis cache.`);
                //await this.batchCacheUpdates([], hsidCacheUpdates); // Pass empty array for priceCacheUpdates if not used
                console.log(`[Pricing Flow] [HSID CACHE] Updated ${hsidCacheUpdates.length} HSIDs.`);
            } else {
                console.log(`[Pricing Flow] [HSID CACHE] No HSIDs to update.`);
            }

            // --- Combine cached and provider results for final notification ---
            const allEnrichedResults = [...cachedHotelsData, ...enrichedListFromProvider];
            const finalResultCount = allEnrichedResults.length;
            console.log(`[Pricing Flow] [FINAL NOTIFICATION] Preparing final notification. Total results: ${finalResultCount} (${cacheHitCount} cached, ${enrichedListFromProvider.length} from provider).`);

            // --- Final Notification ---
            const allHotelIdsInBatch = hotels.map(h => h.id);
            if (providerError) {
                console.log(`[Pricing Flow] [FINAL NOTIFICATION] Provider error occurred. Notifying completion with available data and separate error.`);
                await this.notifyBatchCompletion(allHotelIdsInBatch, searchParams, allEnrichedResults, user);
                await this.notifyBatchError(hotelIdsToPrice, searchParams, `Provider pricing failed: ${providerError}`, user);
                console.log(`[Pricing Flow] [FINAL NOTIFICATION] Sent completion (with data) and error notifications.`);
            } else {
                console.log(`[Pricing Flow] [FINAL NOTIFICATION] Sending normal completion notification for ${allHotelIdsInBatch.length} hotels with ${finalResultCount} results.`);
                await this.notifyBatchCompletion(allHotelIdsInBatch, searchParams, allEnrichedResults, user);
                console.log(`[Pricing Flow] [FINAL NOTIFICATION] Sent normal completion notification.`);
            }

            console.log(`[Pricing Flow] END: Batch processing complete. Total results sent: ${finalResultCount} (${cacheHitCount} from cache, ${enrichedListFromProvider.length} from provider).`);
            if (isInitialBatch) {
                if (!earlyPriceRangeFiltersSent) {
                    console.log("[PRICE_RANGES] Calculating final price ranges (either cache < 30 or early send failed).");

                    // --- Use the existing combined logic for final calculation ---
                    // 1. Combine all priced hotels (cached that were sent early + newly fetched from provider)
                    //    Note: We don't re-use cachedHotelsData here if filters were sent early,
                    //    as we want to include any provider results that came in.
                    const allSuccessfullyPricedHotels = [...cachedHotelsData, ...enrichedListFromProvider].filter(
                        hotel => hotel.pricing_status === "completed" &&
                            !isNaN(hotel.price)
                    );

                    if (allSuccessfullyPricedHotels.length > 0) {
                        console.log(`[PRICE_RANGES] Found ${allSuccessfullyPricedHotels.length} total priced hotels for final range calculation.`);

                        try {
                            // 2. Generate price ranges using combined data
                            const finalPriceRanges = this.calculatePriceRanges(allSuccessfullyPricedHotels, user?.currency);

                            if (finalPriceRanges && finalPriceRanges.length > 0) {
                                // 3. Send final price ranges via SSE
                                const searchKey = this.generateSearchKey(searchParams);
                                if (searchKey) {
                                    const priceRangeFilterUpdateMessage = {
                                        type: 'PRICE_RANGE_FILTER_UPDATE', // Same message type
                                        priceRanges: finalPriceRanges,
                                        currency: {
                                            code: user?.currency || 'USD',
                                            symbol: user?.currency ? await getCurrencySymbol(user.currency) : '$'
                                        }
                                    };
                                    console.log(`[PRICE_RANGES] Broadcasting final price range filters (${finalPriceRanges.length} ranges) via SSE.`);
                                    setTimeout(async () => {
                                        await this.broadcastPriceRangeFilterUpdates(searchKey, [priceRangeFilterUpdateMessage]);
                                    }, 2000);
                                    console.log(`[PRICE_RANGES] Final price range filters sent successfully.`);
                                } else {
                                    console.error("[PRICE_RANGES] Could not generate search key for final SSE broadcast.");
                                }
                            } else {
                                console.log("[PRICE_RANGES] Final calculation returned no valid ranges.");
                                // Optionally, send an empty array or a specific message if no ranges can be made
                                // This might happen if all priced hotels have invalid prices somehow.
                            }
                        } catch (finalCalcError) {
                            console.error("[PRICE_RANGES] Error during final price range calculation:", finalCalcError);
                            // Consider sending an error message via SSE or just logging
                        }
                    } else {
                        // This scenario might occur if cache < 30 AND provider returned no results/errors
                        console.log("[PRICE_RANGES] No successfully priced hotels available for final range calculation.");
                        // Depending on requirements, you might want to send default ranges or an empty state
                        // const searchKey = this.generateSearchKey(searchParams);
                        // if (searchKey) {
                        //    await this.broadcastPriceUpdates(searchKey, [{type: 'PRICE_RANGE_FILTER_UPDATE', priceRanges: [], currency: {...}}]);
                        // }
                    }
                } else {
                    console.log("[PRICE_RANGES] Skipping final calculation as filters were already sent based on high cache hit.");
                }
            }
            return allEnrichedResults;

        } catch (error) {
            console.error("[Pricing Flow] CRITICAL ERROR: Error processing batch with pricing:", error);
            // Notify about the overall processing error for all hotels in the batch
            await this.notifyBatchError(hotels.map(h => h.id), searchParams, "Processing failed", user);
            console.log(`[Pricing Flow] CRITICAL ERROR: Sent error notification to frontend for ${hotels.length} hotels.`);
            return [];
        }
    };

    calculatePriceRanges = (pricedHotelsArray, userCurrencyFallback) => {
        try {
            if (!pricedHotelsArray || pricedHotelsArray.length === 0) {
                console.log("[PRICE_RANGES_CALC] No hotels provided for calculation.");
                return [];
            }

            // 1. Get currency info
            const sampleHotel = pricedHotelsArray[0];
            const currencyCode = sampleHotel.currency || userCurrencyFallback || 'USD';
            const currencySymbol = sampleHotel.currency_symbol || '$'; // Fallback handled by caller

            // 2. Extract and sort prices
            const prices = pricedHotelsArray
                .map(hotel => parseFloat(hotel.price))
                .filter(p => !isNaN(p))
                .sort((a, b) => a - b);

            if (prices.length === 0) {
                console.log("[PRICE_RANGES_CALC] No valid prices found in hotel data.");
                return [];
            }

            // 3. Determine min and max prices
            const minPriceRaw = prices[0];
            const maxPriceRaw = prices[prices.length - 1];

            // 4. Round max price up to a "nice" number
            const roundedMaxPrice = this.roundToNiceNumber(maxPriceRaw, currencyCode);
            console.log(`[PRICE_RANGES_CALC] Price range: ${currencySymbol}${minPriceRaw} - ${currencySymbol}${maxPriceRaw}. Rounded Max: ${currencySymbol}${roundedMaxPrice}`);

            // 5. Define static number of ranges
            const numberOfRanges = 5;
            const rangeStep = Math.ceil(roundedMaxPrice / numberOfRanges);

            // 6. Create price range filter objects
            const priceRanges = [];
            for (let i = 0; i < numberOfRanges; i++) {
                const min = i * rangeStep;
                let max = (i + 1) * rangeStep;
                let label;

                if (i === numberOfRanges - 1) {
                    max = Infinity;
                    label = `Over ${currencySymbol}${min.toLocaleString()}`;
                } else {
                    const formattedMin = min.toLocaleString();
                    const formattedMax = max.toLocaleString();
                    label = `${currencySymbol}${formattedMin} - ${currencySymbol}${formattedMax}`;
                }

                priceRanges.push({
                    min: min,
                    max: max,
                    label: label
                });
            }
            console.log(`[PRICE_RANGES_CALC] Generated ${priceRanges.length} price ranges.`);
            return priceRanges;

        } catch (calcError) {
            console.error("[PRICE_RANGES_CALC] Error calculating price ranges:", calcError);
            return []; // Return empty array on error
        }
    };

    // --- Ensure roundToNiceNumber helper exists (add if missing) ---
    roundToNiceNumber = (value, currency) => {
        if (value <= 0) return 100;
        const magnitude = Math.floor(Math.log10(value));
        let base;
        if (magnitude <= 1) base = 10;
        else if (magnitude === 2) base = 50;
        else if (magnitude === 3) base = 100;
        else if (magnitude === 4) base = 500;
        else if (magnitude === 5) base = 1000;
        else base = Math.pow(10, magnitude - 1);
        return Math.ceil(value / base) * base;
    };

    // Helper function to generate cache key
    generateSearchCacheKey = (searchParams) => {
        return `${searchParams.checkIn}_${searchParams.checkOut}_${searchParams.adults}A_${searchParams.children}C_${searchParams.rooms}R_${searchParams.nationality}`;
    };

    // Helper function to convert search params to room config
    generateRoomConfig = (searchParams) => {
        // Convert your searchParams format to the room configuration your provider expects
        // This is an example - adjust based on your actual room structure
        return [{
            adult: Math.floor(searchParams.adults / searchParams.rooms) || 1,
            child: Math.floor(searchParams.children / searchParams.rooms) || 0,
            child_ages: [] // Add child ages logic if needed
        }];
    };

    // Helper function for batch cache updates
    batchCacheUpdates = async (priceUpdates, hsidUpdates) => {
        try {
            const pipeline = redis.pipeline();

            // Add price cache updates
            priceUpdates.forEach(update => {
                pipeline.setex(update.key, update.ttl, update.value);
            });

            // Add HSID cache updates
            hsidUpdates.forEach(update => {
                pipeline.setex(update.key, update.ttl, update.value);
            });

            await pipeline.exec();
            console.log(`Cached ${priceUpdates.length} prices and ${hsidUpdates.length} HSIDs`);
        } catch (error) {
            console.error("Batch cache update failed:", error);
        }
    };

    // Inside HotelServiceV2 class (e.g., in Pasted_Text_1753529622617.txt or your main service file)

    /**
     * Broadcasts price range filter updates to all clients listening for a specific search.
     * @param {string} searchKey - The unique search key identifying the SSE stream.
     * @param {Array} priceRangeFilterMessages - An array of price range filter update messages.
     *                           Each message should have a `type` (e.g., 'PRICE_RANGE_FILTER_UPDATE')
     *                           and the relevant data (e.g., `priceRanges`, `currency`).
     */
    async broadcastPriceRangeFilterUpdates(searchKey, priceRangeFilterMessages) {
        try {
            // Basic validation
            if (!searchKey || !Array.isArray(priceRangeFilterMessages)) {
                console.warn(`[BROADCAST_FILTERS] Invalid arguments: searchKey=${searchKey}, messages=${Array.isArray(priceRangeFilterMessages) ? 'array' : typeof priceRangeFilterMessages}`);
                return;
            }

            const clientIds = this.sseClients.get(searchKey);
            if (!clientIds || clientIds.size === 0) {
                console.log(`[BROADCAST_FILTERS] No clients connected for search key ${searchKey}, skipping broadcast.`);
                return;
            }

            let sentCount = 0;
            let removedCount = 0;

            // Iterate over the client IDs for this search key
            // Use a copy of the set to avoid modification issues during iteration
            const clientsToSendTo = new Set(clientIds);
            for (const clientId of clientsToSendTo) {
                const clientDetails = this.sseClientDetails.get(clientId);
                // Check if the client connection is still valid and writable
                if (clientDetails && clientDetails.response && !clientDetails.response.writableEnded) {
                    try {
                        // Send each message in the array to the client
                        // Using Promise.allSettled for robustness if sending multiple messages
                        const sendPromises = priceRangeFilterMessages.map(messageObj => {
                            // Ensure the message object is serializable
                            const messageString = JSON.stringify(messageObj);
                            const sseFormattedMessage = `data: ${messageString}\n\n`;
                            return new Promise((resolve, reject) => {
                                // write can potentially call callback immediately or queue it
                                // Let's assume success unless an error is thrown
                                clientDetails.response.write(sseFormattedMessage, (err) => {
                                    if (err) {
                                        reject(err);
                                    } else {
                                        resolve(true);
                                    }
                                });
                            });
                        });

                        // Wait for all messages for this client to attempt sending
                        const results = await Promise.allSettled(sendPromises);
                        results.forEach((result, index) => {
                            if (result.status === 'fulfilled') {
                                sentCount++;
                                console.log(`[BROADCAST_FILTERS] Sent message ${index + 1}/${priceRangeFilterMessages.length} to client ${clientId}`);
                            } else {
                                console.error(`[BROADCAST_FILTERS] Error sending message ${index + 1} to client ${clientId}:`, result.reason);
                                // If sending fails, assume client disconnected
                                this.removeSSEClient(clientId, searchKey);
                                removedCount++;
                            }
                        });

                    } catch (error) {
                        console.error(`[BROADCAST_FILTERS] Unexpected error sending messages to client ${clientId}:`, error);
                        // If sending fails, assume client disconnected
                        this.removeSSEClient(clientId, searchKey);
                        removedCount++;
                    }
                } else {
                    // Client seems disconnected, clean up
                    console.log(`[BROADCAST_FILTERS] Client ${clientId} appears disconnected (before send), cleaning up.`);
                    this.removeSSEClient(clientId, searchKey);
                    removedCount++;
                }
            }

            console.log(`[BROADCAST_FILTERS] Broadcasted ${priceRangeFilterMessages.length} filter update message(s) for search key ${searchKey} to ${sentCount} client message(s). Removed ${removedCount} disconnected clients.`);

        } catch (error) {
            console.error(`[BROADCAST_FILTERS] Critical error broadcasting price range filter updates for search key ${searchKey}:`, error);
            // Don't throw, as this is a notification step, failure shouldn't break the main flow
            // that triggered the broadcast (e.g., pricing completion)
        }
    }

    // Helper function to notify frontend via WebSocket/SSE
    // Inside your HotelServiceV2 class

    notifyPriceRangeFilter = async (requestedHotelIds, searchParams, pricedHotels, user) => {
        try {
            console.log(`Preparing to notify user ${user?.id || 'anonymous'} about ${pricedHotels.length} priced hotels out of ${requestedHotelIds.length} requested.`);

            const searchKey = this.generateSearchKey(searchParams); // Ensure generateSearchKey is defined in your class
            if (!searchKey) {
                console.warn("Could not generate search key for SSE broadcast");
                return;
            }

            // 1. Create a Set of successfully priced hotel IDs for quick lookup
            const pricedHotelIdsSet = new Set(pricedHotels.map(hotel => hotel.id));

            // 2. Identify hotel IDs that were requested but did not receive a price
            const failedHotelIds = requestedHotelIds.filter(id => !pricedHotelIdsSet.has(id));

            console.log(`Batch Summary - Requested: ${requestedHotelIds.length}, Priced: ${pricedHotelIdsSet.size}, Failed: ${failedHotelIds.length}`);

            // 3. Prepare updates for hotels that failed to get priced
            const failedHotelUpdates = failedHotelIds.map(hotelId => ({
                id: hotelId,
                pricing_status: "error", // Indicate failure or unavailability
                price: null,
                currency: null,
                currency_symbol: null,
                // Optional: Add a specific message
                // error_message: "Price not available"
            }));

            // 4. Combine successful priced hotels and failed hotel notifications
            // It's important that pricedHotels objects already have pricing_status: "completed"
            const allUpdatesForThisBatch = [...pricedHotels, ...failedHotelUpdates];

            // 5. Always broadcast updates for the entire batch
            if (allUpdatesForThisBatch.length > 0) {
                await this.broadcastPriceUpdates(searchKey, allUpdatesForThisBatch); // Ensure broadcastPriceUpdates is defined
                console.log(`Broadcasted ${allUpdatesForThisBatch.length} total updates (${pricedHotelIdsSet.size} priced, ${failedHotelIds.length} failed) via SSE for search key ${searchKey}`);
            } else if (requestedHotelIds.length > 0) {
                // Edge case: No hotels were requested or no updates to send, but log if unexpected
                console.log(`Batch completion notification involved 0 updates for ${requestedHotelIds.length} requested hotels via SSE for search key ${searchKey}`);
                // You might still want to send a signal if the frontend needs it, even if empty
                // await this.broadcastPriceUpdates(searchKey, []);
            }

            console.log(`Completed notification process for batch of ${requestedHotelIds.length} hotels.`);
        } catch (error) {
            console.error("SSE Notification failed:", error);
            // Don't throw, as this is a notification step, failure shouldn't break the main flow
            // Consider: Optionally notify frontend about this internal notification failure?
            // e.g., await this.broadcastPriceUpdates(searchKey, [{ type: 'INTERNAL_NOTIFICATION_ERROR', message: error.message }]);
        }
    };


    notifyBatchCompletion = async (requestedHotelIds, searchParams, pricedHotels, user) => {
        try {
            console.log(`Preparing to notify user ${user?.id || 'anonymous'} about ${pricedHotels.length} priced hotels out of ${requestedHotelIds.length} requested.`);

            const searchKey = this.generateSearchKey(searchParams); // Ensure generateSearchKey is defined in your class
            if (!searchKey) {
                console.warn("Could not generate search key for SSE broadcast");
                return;
            }

            // 1. Create a Set of successfully priced hotel IDs for quick lookup
            const pricedHotelIdsSet = new Set(pricedHotels.map(hotel => hotel.id));

            // 2. Identify hotel IDs that were requested but did not receive a price
            const failedHotelIds = requestedHotelIds.filter(id => !pricedHotelIdsSet.has(id));

            console.log(`Batch Summary - Requested: ${requestedHotelIds.length}, Priced: ${pricedHotelIdsSet.size}, Failed: ${failedHotelIds.length}`);

            // 3. Prepare updates for hotels that failed to get priced
            const failedHotelUpdates = failedHotelIds.map(hotelId => ({
                id: hotelId,
                pricing_status: "error", // Indicate failure or unavailability
                price: null,
                currency: null,
                currency_symbol: null,
                // Optional: Add a specific message
                // error_message: "Price not available"
            }));

            // 4. Combine successful priced hotels and failed hotel notifications
            // It's important that pricedHotels objects already have pricing_status: "completed"
            const allUpdatesForThisBatch = [...pricedHotels, ...failedHotelUpdates];

            // 5. Always broadcast updates for the entire batch
            if (allUpdatesForThisBatch.length > 0) {
                await this.broadcastPriceUpdates(searchKey, allUpdatesForThisBatch); // Ensure broadcastPriceUpdates is defined
                console.log(`Broadcasted ${allUpdatesForThisBatch.length} total updates (${pricedHotelIdsSet.size} priced, ${failedHotelIds.length} failed) via SSE for search key ${searchKey}`);
            } else if (requestedHotelIds.length > 0) {
                // Edge case: No hotels were requested or no updates to send, but log if unexpected
                console.log(`Batch completion notification involved 0 updates for ${requestedHotelIds.length} requested hotels via SSE for search key ${searchKey}`);
                // You might still want to send a signal if the frontend needs it, even if empty
                // await this.broadcastPriceUpdates(searchKey, []);
            }

            console.log(`Completed notification process for batch of ${requestedHotelIds.length} hotels.`);
        } catch (error) {
            console.error("SSE Notification failed:", error);
            // Don't throw, as this is a notification step, failure shouldn't break the main flow
            // Consider: Optionally notify frontend about this internal notification failure?
            // e.g., await this.broadcastPriceUpdates(searchKey, [{ type: 'INTERNAL_NOTIFICATION_ERROR', message: error.message }]);
        }
    };

    // Helper function to notify errors
    notifyBatchError = async (hotelIds, searchParams, errorMessage, user) => {
        try {
            console.log(`Preparing to notify user ${user?.id || 'anonymous'} about pricing error: ${errorMessage}`);

            // 1. Broadcast error via SSE
            const searchKey = this.generateSearchKey(searchParams);
            if (searchKey) {
                // Send a specific error message structure or mark hotel IDs with an error status
                const errorNotification = [{
                    type: 'BATCH_PROCESSING_ERROR', // Specific type for batch errors
                    message: errorMessage,
                    affected_hotel_ids: hotelIds, // Inform frontend which hotels are affected
                    timestamp: Date.now()
                }];

                await this.broadcastPriceUpdates(searchKey, errorNotification);
                console.log(`Broadcasted pricing error via SSE for search key ${searchKey}`);
            } else {
                console.warn("Could not generate search key for SSE error broadcast");
            }

            console.log(`Completed error notification for batch of ${hotelIds.length} hotels: ${errorMessage}`);
        } catch (error) {
            console.error("SSE Error Notification failed:", error);
        }
    };

    async fetchHotelWithPrice(sessionId, hotelId, user) {
        try {
          console.log(`[FETCH_HOTEL_PRICE] Request for Hotel ID: ${hotelId}, Session ID: ${sessionId}`);
      
          // 1. Retrieve the search context using the sessionId
          const sessionRequestData = await storageService.getSessionRequest(sessionId);
          if (!sessionRequestData || !sessionRequestData._searchContext) {
            console.error(`[FETCH_HOTEL_PRICE] Search context not found for session ID: ${sessionId}`);
            return { status: 'error', message: 'Invalid session or search context not found.' };
          }
      
          const searchContext = sessionRequestData._searchContext;
          const { searchParams } = searchContext;
          console.log(`[FETCH_HOTEL_PRICE] Search Params retrieved for session ${sessionId}`);
      
          // 2. Fetch hotel details from the database
          const hotelDb = await Hotel.findByPk(hotelId, {
            attributes: [
              "id",
              "name",
              "rating",
              "geolocation",
              "address",
              "thumb_img",
              "provider_ids",
              "review_rating",
              "review_count",
              "facilities",
            ],
            raw: true,
          });
      
          if (!hotelDb) {
            console.log(`[FETCH_HOTEL_PRICE] Hotel ID ${hotelId} not found in database.`);
            return { status: 'error', message: 'Hotel not found.' };
          }
      
          
          console.log(`[FETCH_HOTEL_PRICE] Hotel details fetched for ID ${hotelId}`);
      
          // 3. Prepare for price check - get provider IDs
          const providerIds = hotelDb.provider_ids;
          if (!providerIds || typeof providerIds !== "object" || Array.isArray(providerIds)) {
            console.log(`[FETCH_HOTEL_PRICE] No valid provider IDs found for Hotel ID ${hotelId}`);
            return {
              status: 'success',
              data: { ...hotelDb, pricing_status: "unavailable", price: null, currency: null, currency_symbol: null, hsid: null }
            };
          }
      
          // --- Use HotelSessionStorage to get the correct global cache key ---
          const searchPricesKey = storageService.generateSearchPricesKey(searchParams);
          console.log(`[FETCH_HOTEL_PRICE] Using global search prices key: ${searchPricesKey}`);
      
          const cachedPricesMap = await storageService.getSearchPrices(searchParams, [hotelId]);

          if(Object.keys(cachedPricesMap).length > 0 ){
            try {
                const cachedPriceData = cachedPricesMap[hotelId];
                // Optional: Check staleness (requires timestamp in cached data)
                const isStale = cachedPriceData.timestamp && (Date.now() - cachedPriceData.timestamp > 15 * 60 * 1000);
                
                if (!isStale) {
                  console.log(`[FETCH_HOTEL_PRICE] Cache HIT for Hotel ID ${hotelId}`);
                  return {
                    status: 'success',
                    data: {
                      ...hotelDb,
                      pricing_status: "completed",
                      price: cachedPriceData.price,
                      currency: cachedPriceData.currency,
                      currency_symbol: cachedPriceData.currency_symbol || await getCurrencySymbol(cachedPriceData.currency),
                      provider: cachedPriceData.provider,
                      hsid: cachedPriceData.hsid
                    }
                  };
                } else {
                  console.log(`[FETCH_HOTEL_PRICE] Cache STALE for Hotel ID ${hotelId}`);
                  // Proceed to fetch new price if stale
                }
              } catch (parseError) {
                 console.error(`[FETCH_HOTEL_PRICE] Error parsing cached price for Hotel ID ${hotelId}:`, parseError);
                 // Proceed to fetch new price if cache is corrupted
              }
          }else {
             console.log(`[FETCH_HOTEL_PRICE] Cache MISS for Hotel ID ${hotelId}`);
          }
          // --- END Cache Check ---
      
          // 4. Cache Miss or Stale/Invalid Cache: Initiate Provider Fetch
          console.log(`[FETCH_HOTEL_PRICE] Initiating provider fetch for Hotel ID ${hotelId}`);
      
          // 5. Start background pricing process (non-blocking)
          setImmediate(async () => {
            try {
              console.log(`[FETCH_HOTEL_PRICE] [BACKGROUND] Starting pricing for Hotel ID ${hotelId}`);
              
              // Create a minimal hotelProviderMap for this single hotel
              const hotelProviderMap = new Map();
              const hotelEntry = { hotel: hotelDb };
              for (const [providerName, providerId] of Object.entries(providerIds)) {
                if (providerId) {
                  hotelEntry[providerName] = providerId;
                }
              }
              if (Object.keys(hotelEntry).some(key => key !== "hotel")) {
                  hotelProviderMap.set(hotelId, hotelEntry);
              }
      
              if (hotelProviderMap.size === 0) {
                   console.log(`[FETCH_HOTEL_PRICE] [BACKGROUND] No provider IDs for Hotel ID ${hotelId}`);
                   await redis.client.del(fetchingStatusKey);
                   return;
              }
              
              // Ensure generateRoomConfig handles searchParams.rooms array correctly
              const generateRoomConfig = (params) => {
                   if (Array.isArray(params.rooms)) {
                       return params.rooms.map(room => ({
                           adult: room.adults || room.adult || 0,
                           child: room.children || room.child || 0,
                           child_ages: room.childAges || room.child_ages || []
                       }));
                   }
                   return [{ adult: params.adults || 0, child: params.children || 0, child_ages: [] }];
              };
      
              const hotelSearchResponse = await hotelService.searchPricing(
                  searchParams.checkIn,
                  searchParams.checkOut,
                  hotelProviderMap,
                  generateRoomConfig(searchParams),
                  searchContext.searchCity?.country_code || 'AE',
                  searchContext.searchCity?.id || 0,
                  searchParams.nationality,
                  false
              );
      
              console.log(`[FETCH_HOTEL_PRICE] [BACKGROUND] Provider response for Hotel ID ${hotelId}: ${hotelSearchResponse?.length || 0} results`);
      
              if (!hotelSearchResponse || hotelSearchResponse.length === 0) {
                   console.log(`[FETCH_HOTEL_PRICE] [BACKGROUND] No pricing data for Hotel ID ${hotelId}`);
                   await redis.client.del(fetchingStatusKey);
                   return;
              }
      
              // Process the first result
              const pricingData = hotelSearchResponse[0];
              let matchedHotel = null;
              let matchedProvider = null;
              let hsid = pricingData.hsid || null;
      
              for (const [hId, hEntry] of hotelProviderMap.entries()) {
                  if (hEntry.rezlive === pricingData.hotelId) {
                      matchedHotel = hEntry.hotel;
                      matchedProvider = "rezlive";
                      break;
                  } else if (hEntry.tripjack === pricingData.hotelId) {
                      matchedHotel = hEntry.hotel;
                      matchedProvider = "tripjack";
                      break;
                  }
              }
      
              if (!matchedHotel || !matchedProvider) {
                   console.log(`[FETCH_HOTEL_PRICE] [BACKGROUND] Could not match provider response to Hotel ID ${hotelId}`);
                   await redis.client.del(fetchingStatusKey);
                   return;
              }
      
              // Currency conversion
              const sourceCurrency = matchedProvider === "rezlive" ? "AED" : "INR";
              console.log(`[FETCH_HOTEL_PRICE] [BACKGROUND] Converting ${sourceCurrency} ${pricingData.price} for user ${user?.id || 'anonymous'}`);
              const agentCurrencyAmount = await convertCurrency(sourceCurrency, user.currency, pricingData.price);
              const agentCurrencySymbol = await getCurrencySymbol(user.currency);
              console.log(`[FETCH_HOTEL_PRICE] [BACKGROUND] Converted price for hotel ${hotelId}: ${sourceCurrency} ${pricingData.price} -> ${user.currency} ${agentCurrencyAmount}`);
      
              // Prepare data for storing in the global cache (hash map)
              const pricedHotelForCacheStorage = {
                  id: matchedHotel.id,
                  price: agentCurrencyAmount,
                  currency: user.currency,
                  currency_symbol: agentCurrencySymbol,
                  provider: matchedProvider,
                  hsid: hsid,
                  pricing_status: "completed",
                  timestamp: Date.now()
              };
      
              // --- Store in Global Cache (Hash Map) using HotelSessionStorage ---
              console.log(`[FETCH_HOTEL_PRICE] [BACKGROUND] Storing price in global search cache (hash map) for Hotel ID ${hotelId}`);
              const cacheStoreSuccess = await storageService.storeSearchPrices(searchParams, [pricedHotelForCacheStorage]); // Pass array
              if (cacheStoreSuccess) {
                   console.log(`[FETCH_HOTEL_PRICE] [BACKGROUND] SUCCESS: Stored price in global search cache.`);
              } else {
                   console.error(`[FETCH_HOTEL_PRICE] [BACKGROUND] ERROR: Failed to store price in global search cache.`);
              }
              // --- END Store ---
      
              // --- Clear fetching status ---
              console.log(`[FETCH_HOTEL_PRICE] [BACKGROUND] Cleared fetching status for Hotel ID ${hotelId}`);
              // --- END Clear ---
      
            } catch (backgroundError) {
              console.error(`[FETCH_HOTEL_PRICE] [BACKGROUND] Error fetching price for Hotel ID ${hotelId}:`, backgroundError);
             
            }
          });
      
          // 6. Return hotel details with "fetching" status immediately
          console.log(`[FETCH_HOTEL_PRICE] Returning hotel details with 'fetching' status for Hotel ID ${hotelId}`);
          return {
            status: 'success',
            data: { ...hotelDb, pricing_status: "loading", price: null, currency: null, currency_symbol: null, hsid: null }
          };
      
        } catch (error) {
          console.error(`[FETCH_HOTEL_PRICE] Critical error for Hotel ID ${hotelId}, Session ${sessionId}:`, error);
          return { status: 'error', message: 'An internal error occurred.' };
        }
      }
}

module.exports = new HotelServiceV2();