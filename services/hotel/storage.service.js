const { client } = require("../../helpers/redis.helper");

// Redis Keys Configuration
const REDIS_KEYS = {
    LISTING_SESSION: {
        SESSION_META: "hotel:listing:meta:{SESSION_ID}",
        SESSION_PAGE: "hotel:listing:page:{SESSION_ID}:{PAGE_ID}",
        SESSION_REQUEST: "hotel:listing:request:{SESSION_ID}",
        SESSION_STATUS: "hotel:listing:status:{SESSION_ID}",
        PROCESSING_LOCK: "hotel:listing:lock:{SESSION_ID}",
        SESSION_EXPIRY: "hotel:listing:expiry:{SESSION_ID}",
        ACTIVE_SESSIONS: "hotel:listing:active",
        SESSION_STATS: "hotel:listing:stats:{SESSION_ID}",
        HOTEL_PAGE_INDEX: "hotel:listing:index:{SESSION_ID}"
    },
    DETAILS_SESSION: "hotel:details:{SESSION_ID}:{HOTEL_ID}",
    PREBOOKING_SESSION: "hotel:prebooking:{SESSION_ID}:{HOTEL_ID}:{ROOM_ID}",
    CANCELLATION_POLICY_SESSION: "hote:cancellation_policy:{HOTEL_ID}:{ROOM_ID}",
    PAYMENT_SESSION: "hotel:payment:${SESSION_ID}"
}
const SESSION_EXPIRY = 3600; // 30 minutes
const PAGE_SIZE = 10;

class HotelSessionStorage {

    // Initialize session with metadata only
    async initializeSession(sessionId, requestData, totalHotels) {
        const pipeline = client.multi();

        // Store session metadata
        const metaData = {
            session_id: sessionId,
            meta: {
                totalRecords: totalHotels,
                processedRecords: 0,
                totalPages: 0,
                availablePages: 0
            },
            created_at: new Date().toISOString(),
            processing_status: 'processing'
        };

        // Store request data separately
        const requestDataWithExtras = {
            ...requestData,
            total_rooms: requestData.total_rooms,
            total_nights: requestData.total_nights,
            total_adults: requestData.total_adults,
            total_children: requestData.total_children
        };

        // Store processing status
        const statusData = {
            status: 'processing',
            last_updated: new Date().toISOString(),
            current_batch: 0,
            total_batches: Math.ceil(totalHotels / 100)
        };

        pipeline.setEx(
            REDIS_KEYS.LISTING_SESSION.SESSION_META.replace("{SESSION_ID}", sessionId),
            SESSION_EXPIRY,
            JSON.stringify(metaData)
        );

        pipeline.setEx(
            REDIS_KEYS.LISTING_SESSION.SESSION_REQUEST.replace("{SESSION_ID}", sessionId),
            SESSION_EXPIRY,
            JSON.stringify(requestDataWithExtras)
        );

        pipeline.setEx(
            REDIS_KEYS.LISTING_SESSION.SESSION_STATUS.replace("{SESSION_ID}", sessionId),
            SESSION_EXPIRY,
            JSON.stringify(statusData)
        );

        await pipeline.exec();
        return metaData;
    }

    // Store hotels in pages (optimized)
    async storeHotelPages(sessionId, hotels, startingPageIndex = 0) {
        if (!hotels || hotels.length === 0) return { pagesStored: 0 };

        const pipeline = client.multi();
        let pageIndex = startingPageIndex;
        const pagesStored = [];

        // Create hotel-to-page index mapping for each hotel in this page
        const indexKey = REDIS_KEYS.LISTING_SESSION.HOTEL_PAGE_INDEX
            .replace("{SESSION_ID}", sessionId);


        // Split hotels into pages of 10
        for (let i = 0; i < hotels.length; i += PAGE_SIZE) {
            const pageData = hotels.slice(i, i + PAGE_SIZE);
            const pageKey = REDIS_KEYS.LISTING_SESSION.SESSION_PAGE
                .replace("{SESSION_ID}", sessionId)
                .replace("{PAGE_ID}", pageIndex.toString());

            pipeline.setEx(pageKey, SESSION_EXPIRY, JSON.stringify(pageData));


            pageData.forEach(hotel => {
                if (hotel.id) {
                    // Map hotel ID to page ID in the index
                    pipeline.hSet(indexKey, hotel.id, pageIndex.toString());
                }
            });

            pagesStored.push(pageIndex);
            pageIndex++;
        }

        pipeline.expire(indexKey, SESSION_EXPIRY);

        // Update metadata
        const metaKey = REDIS_KEYS.LISTING_SESSION.SESSION_META.replace("{SESSION_ID}", sessionId);
        const currentMeta = await client.get(metaKey);

        if (currentMeta) {
            const meta = JSON.parse(currentMeta);
            meta.meta.processedRecords += hotels.length;
            meta.meta.totalPages = pageIndex;
            meta.meta.availablePages = pageIndex;
            meta.last_updated = new Date().toISOString();

            // Store rezlive_session_id if available
            if (hotels[0]?.rezlive_session_id) {
                meta.rezlive_session_id = hotels[0].rezlive_session_id;
            }

            pipeline.setEx(metaKey, SESSION_EXPIRY, JSON.stringify(meta));
        }

        await pipeline.exec();

        return {
            pagesStored: pagesStored.length,
            pageIndices: pagesStored,
            totalHotels: hotels.length
        };
    }

    // Get specific page
    async getHotelPage(sessionId, pageId) {
        try {
            const pageKey = REDIS_KEYS.LISTING_SESSION.SESSION_PAGE
                .replace("{SESSION_ID}", sessionId)
                .replace("{PAGE_ID}", pageId.toString());

            const pageData = await client.get(pageKey);

            if (!pageData) {
                return { hotels: [], found: false };
            }

            return { hotels: JSON.parse(pageData), found: true };
        } catch (error) {
            console.error('Error getting hotel page:', error);
            return { hotels: [], found: false };
        }
    }

    // Get session metadata
    async getSessionMeta(sessionId) {
        try {
            const metaKey = REDIS_KEYS.LISTING_SESSION.SESSION_META.replace("{SESSION_ID}", sessionId);
            const metaData = await client.get(metaKey);

            if (!metaData) {
                return null;
            }

            return JSON.parse(metaData);
        } catch (error) {
            console.error('Error getting session meta:', error);
            return null;
        }
    }

    // Get session requestData
    async getSessionRequest(sessionId) {
        try {
            const metaKey = REDIS_KEYS.LISTING_SESSION.SESSION_REQUEST.replace("{SESSION_ID}", sessionId);
            const metaData = await client.get(metaKey);

            if (!metaData) {
                return null;
            }

            return JSON.parse(metaData);
        } catch (error) {
            console.error('Error getting session meta:', error);
            return null;
        }
    }

    // Get processing status
    async getProcessingStatus(sessionId) {
        try {
            const statusKey = REDIS_KEYS.SESSION_STATUS.replace("{SESSION_ID}", sessionId);
            const statusData = await client.get(statusKey);

            if (!statusData) {
                return { status: 'not_found' };
            }

            return JSON.parse(statusData);
        } catch (error) {
            console.error('Error getting processing status:', error);
            return { status: 'error' };
        }
    }

    // Update processing status
    async updateProcessingStatus(sessionId, status, additionalData = {}) {
        try {
            const statusKey = REDIS_KEYS.SESSION_STATUS.replace("{SESSION_ID}", sessionId);
            const currentStatus = await client.get(statusKey);

            let statusData = currentStatus ? JSON.parse(currentStatus) : {};

            statusData = {
                ...statusData,
                ...additionalData,
                status: status,
                last_updated: new Date().toISOString()
            };

            await client.setEx(statusKey, SESSION_EXPIRY, JSON.stringify(statusData));

            return statusData;
        } catch (error) {
            console.error('Error updating processing status:', error);
            throw error;
        }
    }

    // Get multiple pages at once (for bulk operations)
    async getMultiplePages(sessionId, pageIds) {
        try {
            const pipeline = client.multi();

            pageIds.forEach(pageId => {
                const pageKey = REDIS_KEYS.SESSION_PAGE
                    .replace("{SESSION_ID}", sessionId)
                    .replace("{PAGE_ID}", pageId.toString());
                pipeline.get(pageKey);
            });

            const results = await pipeline.exec();
            const pages = {};

            results.forEach((result, index) => {
                const pageId = pageIds[index];
                if (result[1]) { // result[0] is error, result[1] is value
                    pages[pageId] = JSON.parse(result[1]);
                }
            });

            return pages;
        } catch (error) {
            console.error('Error getting multiple pages:', error);
            return {};
        }
    }

    // Clean up session data
    async cleanupSession(sessionId) {
        try {
            const pattern = `session:*:${sessionId}*`;
            const keys = await client.keys(pattern);

            if (keys.length > 0) {
                await client.del(keys);
            }

            return { deleted: keys.length };
        } catch (error) {
            console.error('Error cleaning up session:', error);
            throw error;
        }
    }

    // Get session statistics
    async getSessionStats(sessionId) {
        try {
            const [meta, status] = await Promise.all([
                this.getSessionMeta(sessionId),
                this.getProcessingStatus(sessionId)
            ]);

            if (!meta) {
                return { found: false };
            }

            // Count available pages
            const pattern = REDIS_KEYS.SESSION_PAGE
                .replace("{SESSION_ID}", sessionId)
                .replace("{PAGE_ID}", "*");
            const pageKeys = await client.keys(pattern);

            return {
                found: true,
                session_id: sessionId,
                total_records: meta.meta.totalRecords,
                processed_records: meta.meta.processedRecords,
                available_pages: pageKeys.length,
                total_pages: meta.meta.totalPages,
                processing_status: status.status,
                created_at: meta.created_at,
                last_updated: status.last_updated,
                rezlive_session_id: meta.rezlive_session_id
            };
        } catch (error) {
            console.error('Error getting session stats:', error);
            return { found: false, error: error.message };
        }
    }

    // Store hotel session details
    async storeSessionHotelDetails(sessionId, hotelId, details) {
        try {


            const pipeline = client.multi();
            const hotel_details_key = REDIS_KEYS.DETAILS_SESSION.replace("{SESSION_ID}", sessionId).replace("{HOTEL_ID}", hotelId);
            pipeline.setEx(hotel_details_key, SESSION_EXPIRY, JSON.stringify(details))


            await pipeline.exec();

            return true
        } catch (error) {
            console.error('Error getting session stats:', error);
            return false;
        }
    }

    async getHotel(session_id, hotel_id) {
        try {
            // Add validation for required parameters
            if (!session_id || !hotel_id) {
                console.error('Missing required parameters:', { session_id, hotel_id });
                return null;
            }

            // Make sure the key name matches what you used in storage
            const indexKey = REDIS_KEYS.LISTING_SESSION.HOTEL_PAGE_INDEX
                .replace("{SESSION_ID}", session_id);

            console.log('Looking for hotel with key:', indexKey, 'hotel_id:', hotel_id);

            // Convert hotel_id to string to ensure consistent type
            const pageId = await client.hGet(indexKey, hotel_id.toString());

            console.log("pageId:", pageId, "hotel_id:", hotel_id, "session_id:", session_id);

            if (!pageId) {
                console.log('Hotel not found in index');
                //check in search session
                const hotelPricingKey = `hotel:pricing:${session_id}:${hotel_id}`;
                let pricingData = await client.get(hotelPricingKey);
                console.log("key", hotelPricingKey, pricingData);

                pricingData = JSON.parse(pricingData)

                if (!pricingData) {
                    return null;
                }


                return { ...pricingData.hotel, ...pricingData.pricing_data, pricing_status: pricingData.status }
            }

            // Use the same key pattern as in storage
            const pageKey = REDIS_KEYS.LISTING_SESSION.SESSION_PAGE
                .replace("{SESSION_ID}", session_id)
                .replace("{PAGE_ID}", pageId);

            const pageData = await client.get(pageKey);

            if (!pageData) {
                console.log('Page data not found');
                return null;
            }

            const hotels = JSON.parse(pageData);

            // Fixed variable name - use hotel_id consistently
            const hotel = hotels.find(h => h.id == hotel_id);

            return hotel || null;

        } catch (error) {
            console.error('Error in getHotel:', error);
            return null;
        }
    }

    //get session hotel details
    async getSessionHotelDetails(sessionId, hotelId) {
        try {
            const hotel_details_key = REDIS_KEYS.DETAILS_SESSION.replace("{SESSION_ID}", sessionId).replace("{HOTEL_ID}", hotelId);
            const hotel_details = await client.get(hotel_details_key);

            if (!hotel_details) {
                return null;
            }

            return JSON.parse(hotel_details);
        } catch (error) {
            console.error('Error getting processing status:', error);
            return null
        }
    }


    async storePreBookingData(sessionId, hotelId, roomId, bookingObj) {
        
        try {


            const pipeline = client.multi();
            const hotel_prebooking_key = REDIS_KEYS.PREBOOKING_SESSION.replace("{SESSION_ID}", sessionId).replace("{HOTEL_ID}", hotelId).replace("{ROOM_ID}", roomId);
            pipeline.setEx(hotel_prebooking_key, SESSION_EXPIRY, JSON.stringify(bookingObj))


            await pipeline.exec();

            return true
        } catch (error) {
            console.error('Error getting session stats:', error);
            return false;
        }
    }

    async getPreebookingSession(sessionId, hotelId, roomId) {
        try {
            const hotel_prebooking_key = REDIS_KEYS.PREBOOKING_SESSION.replace("{SESSION_ID}", sessionId).replace("{HOTEL_ID}", hotelId).replace("{ROOM_ID}", roomId);
            const hotel_details = await client.get(hotel_prebooking_key);

            if (!hotel_details) {
                return null;
            }

            return JSON.parse(hotel_details);
        } catch (error) {
            console.error('Error getting processing status:', error);
            return null
        }
    }

    async storeCancellationPolicy(hotelId, roomId, policy) {
        try {


            const pipeline = client.multi();
            const hotel_prebooking_key = REDIS_KEYS.CANCELLATION_POLICY_SESSION.replace("{HOTEL_ID}", hotelId).replace("{ROOM_ID}", roomId);
            pipeline.setEx(hotel_prebooking_key, SESSION_EXPIRY, JSON.stringify(policy))


            await pipeline.exec();

            return true
        } catch (error) {
            console.error('Error getting session stats:', error);
            return false;
        }
    }

    async getCancellationPolicy(hotelId, roomId) {
        try {
            const hotel_prebooking_key = REDIS_KEYS.CANCELLATION_POLICY_SESSION.replace("{HOTEL_ID}", hotelId).replace("{ROOM_ID}", roomId);
            const hotel_details = await client.get(hotel_prebooking_key);

            if (!hotel_details) {
                return null;
            }

            return JSON.parse(hotel_details);
        } catch (error) {
            console.error('Error getting processing status:', error);
            return null
        }
    }

    async storePaymentSession(paymentSessionId, data) {
        try {


            const pipeline = client.multi();
            const hotel_prebooking_key = REDIS_KEYS.PAYMENT_SESSION.replace("{SESSION_ID}", paymentSessionId);
            pipeline.setEx(hotel_prebooking_key, SESSION_EXPIRY, JSON.stringify(data))


            await pipeline.exec();

            return true
        } catch (error) {
            console.error('Error getting session stats:', error);
            return false;
        }
    }

    async getPaymentSession(paymentSessionId) {
        try {
            const hotel_prebooking_key = REDIS_KEYS.PAYMENT_SESSION.replace("{SESSION_ID}", paymentSessionId);
            const hotel_details = await client.get(hotel_prebooking_key);

            if (!hotel_details) {
                return null;
            }

            return JSON.parse(hotel_details);
        } catch (error) {
            console.error('Error getting processing status:', error);
            return null
        }
    }

    // Validate if session exists and is not expired
    async validateSession(sessionId) {
        try {
            const metaKey = REDIS_KEYS.LISTING_SESSION.SESSION_META.replace("{SESSION_ID}", sessionId);
            const metaData = await client.get(metaKey);

            if (!metaData) {
                return {
                    valid: false,
                    expired: true,
                    message: 'Session not found or expired'
                };
            }

            // If we can retrieve the data, the session is valid (Redis TTL handles expiration)
            return {
                valid: true,
                expired: false,
                message: 'Session is valid',
                session_data: JSON.parse(metaData)
            };

        } catch (error) {
            console.error('Error validating session:', error);
            return {
                valid: false,
                expired: false,
                message: 'Error validating session',
                error: error.message
            };
        }
    }

    // Store hotel pricing request with "fetching" status
    async storeHotelPricingRequest(sessionId, hotelId, data) {
        try {
            const pipeline = client.multi();

            // Create unique key for hotel pricing in session
            const hotelPricingKey = `hotel:pricing:${sessionId}:${hotelId}`;

            const pricingData = {
                session_id: sessionId,
                hotel_id: hotelId,
                hotel: data,
                status: 'fetching',
                created_at: new Date().toISOString(),
                last_updated: new Date().toISOString(),
                pricing_data: null
            };

            pipeline.setEx(hotelPricingKey, SESSION_EXPIRY, JSON.stringify(pricingData));

            await pipeline.exec();

            return {
                success: true,
                message: 'Hotel pricing request stored successfully',
                pricing_key: hotelPricingKey,
                status: 'fetching'
            };

        } catch (error) {
            console.error('Error storing hotel pricing request:', error);
            return {
                success: false,
                message: 'Error storing hotel pricing request',
                error: error.message
            };
        }
    }

    // Update hotel pricing with fetched data and change status to "fetched"
    async updateHotelPricing(sessionId, hotelId, pricingData) {
        try {
            const hotelPricingKey = `hotel:pricing:${sessionId}:${hotelId}`;

            // Get existing data
            const existingData = await client.get(hotelPricingKey);

            if (!existingData) {
                return {
                    success: false,
                    message: 'Hotel pricing request not found',
                    status: 'not_found'
                };
            }

            const currentPricingData = JSON.parse(existingData);

            // Update with fetched pricing data
            const updatedPricingData = {
                ...currentPricingData,
                pricing_data: pricingData,
                status: 'fetched',
                last_updated: new Date().toISOString(),
                fetched_at: new Date().toISOString()
            };

            await client.setEx(hotelPricingKey, SESSION_EXPIRY, JSON.stringify(updatedPricingData));

            return {
                success: true,
                message: 'Hotel pricing updated successfully',
                status: 'fetched',
                pricing_data: pricingData
            };

        } catch (error) {
            console.error('Error updating hotel pricing:', error);
            return {
                success: false,
                message: 'Error updating hotel pricing',
                error: error.message
            };
        }
    }

    // Optional: Get hotel pricing status and data
    async getHotelPricing(sessionId, hotelId) {
        try {
            const hotelPricingKey = `hotel:pricing:${sessionId}:${hotelId}`;
            const pricingData = await client.get(hotelPricingKey);

            if (!pricingData) {
                return {
                    found: false,
                    message: 'Hotel pricing not found',
                    status: 'not_found'
                };
            }

            const parsedData = JSON.parse(pricingData);

            return {
                found: true,
                message: 'Hotel pricing found',
                status: parsedData.status,
                data: parsedData
            };

        } catch (error) {
            console.error('Error getting hotel pricing:', error);
            return {
                found: false,
                message: 'Error getting hotel pricing',
                error: error.message
            };
        }
    }

    generateSearchPricesKey(searchParams) {
        const adultsTotal = Array.isArray(searchParams.rooms) ?
            searchParams.rooms.reduce((sum, room) => sum + (room.adults || room.adult || 0), 0) : searchParams.adults;
        const childrenTotal = Array.isArray(searchParams.rooms) ?
            searchParams.rooms.reduce((sum, room) => sum + (room.children || room.child || 0), 0) : searchParams.children;
        const roomsTotal = Array.isArray(searchParams.rooms) ? searchParams.rooms.length : searchParams.rooms;

        const keyString = `${searchParams.checkIn}_${searchParams.checkOut}_${adultsTotal}A_${childrenTotal}C_${roomsTotal}R_${searchParams.nationality}_${searchParams.city_id}`;

        // Use a hash for a shorter, URL-safe key (similar to your generateSearchKey logic)
        const crypto = require('crypto');
        return `search_prices:${crypto.createHash('md5').update(keyString).digest('hex')}`;
    }

    async storeSearchPrices(searchParams, pricedHotelsArray) {
        // pricedHotelsArray is expected to be an array of objects like:
        // [{ id: 123, price: 100, currency: 'USD', provider: 'rezlive', hsid: 'hsid123', ...other_data }, ...]
        if (!pricedHotelsArray || pricedHotelsArray.length === 0) {
            console.log('No prices to store in search hash map.');
            return true;
        }

        try {
            const searchPricesKey = this.generateSearchPricesKey(searchParams);
            const priceHashMap = {};

            pricedHotelsArray.forEach(pricedHotel => {

                console.log("Pricing hotel data",pricedHotel);
                priceHashMap[pricedHotel.id] = JSON.stringify({
                    // Basic price info for list display
                    price: pricedHotel.price,
                    currency: pricedHotel.currency,
                    currency_symbol: pricedHotel.currency_symbol,
                    provider: pricedHotel.provider,
                    timestamp: Date.now(),
                    pricing_status: pricedHotel.pricing_status || 'completed',
                    hsid: pricedHotel.hsid,
                });
            });

            const pipeline = client.multi();
            // Store the entire hash map for this search in one operation
            pipeline.hSet(searchPricesKey, priceHashMap);
            // Set an expiry for the entire hash map
            pipeline.expire(searchPricesKey, 900); // 15 minutes, adjust TTL as needed


            await pipeline.exec();
            console.log(`Stored prices for ${pricedHotelsArray.length} hotels in search hash map: ${searchPricesKey}`);
            return true;
        } catch (error) {
            console.error('Error storing search prices in hash map:', error);
            return false;
        }
    }


    async getSearchPrices(searchParams, hotelIds) {
        // hotelIds is an array of hotel IDs for which we want to check the cache.
        // --- FIX: Ensure hotelIds is a valid, non-empty array of primitives ---
        if (!Array.isArray(hotelIds) || hotelIds.length === 0) {
            console.log("[CACHE] getSearchPrices: Invalid or empty hotelIds array provided.");
            return {};
        }

        console.log("------Hotel Ids------",hotelIds);

        // Filter and convert hotelIds to strings to ensure compatibility with Redis HMGET
        // This handles cases where IDs might be numbers or need to be stringified,
        // and removes any potential undefined/null values.
        const validHotelIds = hotelIds
            .filter(id => id !== undefined && id !== null) // Remove invalid entries
            .map(id => String(id)); // Convert to string

        if (validHotelIds.length === 0) {
            console.log("[CACHE] getSearchPrices: No valid hotel IDs found after filtering.");
            return {};
        }
        // --- END FIX ---

        try {
            const searchPricesKey = this.generateSearchPricesKey(searchParams);
            console.log("[CACHE] [GET PRICES] Searching for key:", searchPricesKey);
            console.log("[CACHE] [GET PRICES] Requested Hotel IDs (converted):", validHotelIds);

            // --- FIX: Use the validated array ---
            const cachedPriceStrings = await client.hmGet(searchPricesKey, validHotelIds);
            // --- END FIX ---

            const cachedPricesMap = {};
            // --- FIX: Iterate over the validated array and the results ---
            // The Redis HMGET response array corresponds to the input field array.
            // If a field (hotelId) doesn't exist, the corresponding result is null.
            validHotelIds.forEach((hotelId, index) => {
                const priceString = cachedPriceStrings[index];
                if (priceString !== null && priceString !== undefined) { // Check for null/undefined result from Redis
                    try {
                        const priceData = JSON.parse(priceString);
                        // Check if cache is still valid (e.g., not older than 15 minutes)
                        if (Date.now() - (priceData.timestamp || 0) < 15 * 60 * 1000) {
                            cachedPricesMap[hotelId] = priceData;
                            console.log(`[CACHE] [GET PRICES] HIT: Hotel ${hotelId}`);
                        } else {
                            console.log(`[CACHE] [GET PRICES] STALE: Cached price for hotel ${hotelId} is stale.`);
                            // Optionally delete stale entry: await client.hDel(searchPricesKey, hotelId);
                        }
                    } catch (parseError) {
                        console.error(`[CACHE] [GET PRICES] PARSE ERROR: Error parsing cached price for hotel ${hotelId}:`, parseError);
                    }
                } else {
                    console.log(`[CACHE] [GET PRICES] MISS: No cached price found for hotel ${hotelId}.`);
                }
            });
            // --- END FIX ---

            console.log(`[CACHE] [GET PRICES] RESULT: Retrieved ${Object.keys(cachedPricesMap).length} cached prices from search hash map for ${validHotelIds.length} requested hotels.`);
            return cachedPricesMap;
        } catch (error) {
            console.error('[CACHE] [GET PRICES] CRITICAL ERROR: Error retrieving search prices from hash map:', error);
            // Consider returning a specific error indicator if needed by the caller
            // return { _error: true, message: error.message }; 
            return {}; // Return empty object on error
        }
    }


}

module.exports = new HotelSessionStorage();