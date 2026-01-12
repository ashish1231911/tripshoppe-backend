const Hotel = require("../../models/hotel");

const Joi = require("joi");
const hotelService = require("../../services/hotel/hotel.service");
const {
  convertCurrency,
  getCurrencySymbol,
} = require("../../helpers/currency.helper");
const City = require("../../models/city");
const { v4: uuidv4 } = require("uuid");
const { client } = require("../../helpers/redis.helper");
const Booking = require("../../models/booking");
const HotelBooking = require("../../models/hotelBooking");
const HotelCity = require("../../models/hotelCities");
const { Op } = require("sequelize");
const moment = require("moment");
// const Wallet = require("../../models/wallet");
// const PaymentService = require("../../services/payments/payment.service");
// const WalletTransaction = require("../../models/wallet_transaction");

const { sequelize } = require("../../models/index");
const storageService = require("../../services/hotel/storage.service");
const tripjackProvider = require("../../services/hotel/providers/tripjack.provider");
const hotelNotificationService = require("../../services/hotel/hotel.notification.service");
const { termsAndConditions } = require("../../config/hotel.config");
const Users = require("../../models/users");
const {
  encryptString,
  decryptString,
} = require("../../helpers/encoder.helper");
const hotelv2Service = require("../../services/hotel/hotelv2.service");
const PaymentService = require("../../services/payments/payment.service");
const User = require("../../models/users");
const Wallet = require("../../models/wallet");
const WalletTransaction = require("../../models/wallet_transaction");
const commissionService = require("../../services/agentCommission/commission.service");

const destinationSearch = async (req, res, next) => {
  try {
    const { q: query } = req.query;

    if (!query?.trim()) {
      // Return 5 trending cities when no query provided
      const trendingCities = await HotelCity.findAll({
        attributes: ["id", "name"],
        raw: true,
        limit: 5,
        order: [["name", "ASC"]], // You can change this to your trending logic
      });

      const formattedCities = trendingCities.map((city) => ({
        type: "city",
        ...city,
      }));

      return res.status(200).json({
        status: true,
        message: "Trending destinations fetched",
        data: formattedCities,
      });
    }

    // Search both hotels and cities concurrently
    const searchQuery = query.trim();

    const [hotels, cities] = await Promise.all([
      //hotelService.searchHotelsByName(searchQuery),
      Hotel.findAll({
        attributes: ["id", "name"],
        where: {
          [Op.and]: [
            sequelize.where(
              sequelize.fn("LOWER", sequelize.col("name")),
              "LIKE",
              `%${searchQuery.toLowerCase()}%`
            ),
          ],
        },
        raw: true,
        limit: 3, // Limit cities to make room for hotels
        order: [
          // Prioritize exact matches first, then starts with, then contains
          [
            sequelize.literal(`
                CASE 
                  WHEN LOWER(name) = LOWER('${searchQuery.replace(
              /'/g,
              "''"
            )}') THEN 1
                  WHEN LOWER(name) LIKE LOWER('${searchQuery.replace(
              /'/g,
              "''"
            )}%') THEN 2
                  ELSE 3
                END
              `),
            "ASC",
          ],
          ["name", "ASC"],
        ],
      }),
      HotelCity.findAll({
        attributes: ["id", "name"],
        where: {
          [Op.and]: [
            sequelize.where(
              sequelize.fn("LOWER", sequelize.col("name")),
              "LIKE",
              `%${searchQuery.toLowerCase()}%`
            ),
          ],
        },
        raw: true,
        limit: 3, // Limit cities to make room for hotels
        order: [
          // Prioritize exact matches first, then starts with, then contains
          [
            sequelize.literal(`
                CASE 
                  WHEN LOWER(name) = LOWER('${searchQuery.replace(
              /'/g,
              "''"
            )}') THEN 1
                  WHEN LOWER(name) LIKE LOWER('${searchQuery.replace(
              /'/g,
              "''"
            )}%') THEN 2
                  ELSE 3
                END
              `),
            "ASC",
          ],
          ["name", "ASC"],
        ],
      }),
    ]);

    // Format and combine results
    const formattedCities = cities.map((city) => ({
      type: "city",
      ...city,
    }));

    const formattedHotels = (hotels || []).slice(0, 2).map((hotel) => ({
      type: "hotel",
      id: hotel.id,
      name: hotel.name,
      // Add other hotel properties as needed
      city: hotel.city,
      address: hotel.address,
    }));

    // Combine results with cities first, then hotels
    const combinedResults = [...formattedCities, ...formattedHotels].slice(
      0,
      5
    );

    return res.status(200).json({
      status: true,
      message: "Search results fetched",
      data: combinedResults,
    });
  } catch (error) {
    console.error("Destination search error:", error);

    return res.status(500).json({
      status: false,
      message: "Internal server error",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

const sessionHotelSearch = async (req, res, next) => {
  try {
    // Validate request body
    const schema = Joi.object({
      city_id: Joi.number().required(),
      query: Joi.string().required().allow("", null),
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });
    if (error) {
      const errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: errors,
      });
    }



    let query = value.query.trim();

    let hotels = await hotelService.searchSessionHotelsByName(query, value.city_id);
    console.log("hotels", hotels);

    const formattedHotels = (hotels || []).map((hotel) => ({
      id: hotel.id,
      name: hotel.name,
      city: hotel.city_id,
      address: hotel.address,
    }));

    return res.status(200).json({
      status: true,
      message: "Search results fetched",
      data: formattedHotels,
    });
  } catch (e) {
    next(e);
  }
};

const hotelListing = async (req, res, next) => {
  try {
    // Simplified validation schema (removed session_id requirement)
    const schema = Joi.object({
      checkIn: Joi.date().iso(),
      checkOut: Joi.date().iso().min(Joi.ref("checkIn")),
      destination: Joi.object({
        type: Joi.string().required(),
        id: Joi.number().required(),
      }),
      rooms: Joi.array(),
      ratings: Joi.array()
        .items(Joi.string().valid("1", "2", "3", "4", "5"))
        .optional(),
      guest_nationality: Joi.string().required(),
      enable_sse: Joi.boolean().optional().default(false) 
    })

    const { error, value } = schema.validate(req.body, { abortEarly: false });
    if (error) {
      const errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: errors,
      });
    }

    // Start new search process
    let response = await hotelv2Service.startNewSearch(value, req, res);

    
 

    // If the service handled the response (e.g., for SSE stream initiation later), don't send again
    if (response && !res.headersSent) {
       // Add SSE stream URL to the response if requested
        if (value.enable_sse && response.data?.search_params) {
            // Generate a unique key for this search to identify the SSE stream
            const searchKey = hotelv2Service.generateSearchKey(response.data.search_params);
            response.data.sse_stream_url = `/api/hotels/price-updates/stream/${searchKey}`;
        }
        return res.status(200).json(response);
    }

   
  } catch (err) {
    console.error("Error fetching hotel list:", err);
    return next(err);
  }
};

// New SSE Stream Endpoint Controller
const streamPriceUpdates = async (req, res) => {
  const { search_key } = req.params; // Unique identifier for search

  console.log(`SSE Connection Request for search key: ${search_key}`);

  // Validate search_key format (basic check)
  if (!search_key || search_key.length > 500) { // Adjust length limit as needed
       // Consider returning HTML for direct browser access or specific error format for clients
      return res.status(400).json({ status: false, message: 'Invalid search key format.' });
      // Or for SSE-specific error (though client might not see it until trying to parse):
      // res.status(400).send('Invalid search key format.');
      // return;
  }

  // Set SSE headers
  res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      // Important for reverse proxies like Nginx
      'X-Accel-Buffering': 'no' 
  });

  // Send initial connection confirmation
  res.write(`data: ${JSON.stringify({ type: 'CONNECTED', message: 'Connected to price updates stream', timestamp: Date.now() })}\n\n`);

  // Register this client connection with the service
  const clientId = `${search_key}_${req.user?.id || 'anon'}_${Date.now()}`; // Include user ID if available
  hotelv2Service.addSSEClient(clientId, search_key, res);

  console.log(`SSE Client Connected: ${clientId}`);

  // Optional: Send a keep-alive comment periodically
  const keepAliveInterval = setInterval(() => {
      if (!res.writableEnded) {
          res.write(': keep-alive\n\n');
      }
  }, 25000); // Every 25 seconds, under 30s browser timeout default

  // Handle client disconnect
  req.on('close', () => {
      console.log(`SSE Client Disconnected: ${clientId}`);
      clearInterval(keepAliveInterval);
      hotelv2Service.removeSSEClient(clientId, search_key);
  });

  // Handle potential errors on the response stream
  req.on('error', (err) => {
      console.error(`SSE Request Error for client ${clientId}:`, err);
      clearInterval(keepAliveInterval);
      hotelv2Service.removeSSEClient(clientId, search_key);
  });


    // Note: We don't explicitly end the response here for SSE.
    // It stays open until the client disconnects or server closes it.
};

const getPaginatedHotels = async (req, res, next) => {
  try {
      console.log("Received paginated hotel request:", req.body);

      // 1. Validate request body
      const schema = Joi.object({
          // search_session_id is crucial to retrieve the cached context
          search_session_id: Joi.string().required(), 
          page: Joi.number().integer().min(1).required(),
          // search_params might be sent by frontend, but we'll rely on the cached context
          // search_params: Joi.object().optional() 
      });

      const { error, value } = schema.validate(req.body, { abortEarly: false });
      if (error) {
          const errors = error.details.map((el) => el.message);
          console.log("Pagination request validation error:", errors);
          return res.status(422).json({
              status: false,
              message: "Validation error for pagination request",
              data: errors,
          });
      }

      const { search_session_id, page } = value;

      // 2. Delegate to the service layer
      // Pass the user object for currency and potential SSE notification targeting
      const result = await hotelv2Service.fetchAndPriceHotelPage(search_session_id, page, req.user); 

      // 3. Send the response returned by the service
      // The service handles success and error cases
      return res.status(result.status ? 200 : 500).json(result);

  } catch (err) {
      console.error("Unexpected error in getPaginatedHotels controller:", err);
      // Return a generic error response
      return res.status(500).json({
          status: false,
          message: "An internal server error occurred while fetching the hotel page.",
          data: null
      });
  }
};

const hotelDetails = async (req, res, next) => {
  try {
    const schema = Joi.object({
      session_id: Joi.string().required(),
      hotel_id: Joi.number().integer().positive().required(),
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      const errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: errors,
      });
    }

    // Check if available in redis
    let hotel_details_session = await storageService.getSessionHotelDetails(
      value.session_id,
      value.hotel_id
    );
    let requestData = await storageService.getSessionRequest(value.session_id);

    // If cached data exists, recalculate commission from original price
    if (hotel_details_session) {
      const agentCurrencySymbol = await getCurrencySymbol(req.user.currency);
      
      // OPTIMIZATION 1: Process all rooms in parallel
      await Promise.all(
        (hotel_details_session.rooms || []).map(async (room) => {
          if (!room.mealPlans?.length) return;

          // Process all meal plans in parallel
          await Promise.all(
            room.mealPlans.map(async (plan) => {
              if (!plan.originalPrice) {
                console.log("No original price stored for this room", room);
                return;
              }

              // Calculate commission
              let response_data = await commissionService.calculateCommission(
                req.user.id,
                "hotel",
                plan.originalPrice
              );

              let finalAmount = response_data.finalAmount;

              plan.providerPrice = finalAmount;
              plan.sumPrice = finalAmount;
              plan.currency = req.user.currency;
              plan.currency_symbol = agentCurrencySymbol;

              // Recalculate cancellation policy amounts with commission
              if (plan.cancellation_policy?.timeline?.length) {
                const convertedTimeline = await Promise.all(
                  plan.cancellation_policy.timeline.map(async (item) => {
                    if (!item.originalAmount) return item;

                    let commissionResult = await commissionService.calculateCommission(
                      req.user.id,
                      "hotel",
                      item.originalAmount
                    );
                    
                    return {
                      ...item,
                      currency: req.user.currency,
                      currency_symbol: agentCurrencySymbol,
                      amount: commissionResult.finalAmount,
                    };
                  })
                );
                plan.cancellation_policy.timeline = convertedTimeline;
              }
            })
          );
        })
      );

      return res.status(200).json({
        status: true,
        message: "Details fetched successfully!",
        data: {
          requestData: requestData,
          hotel: hotel_details_session,
          rooms: hotel_details_session.rooms ?? [],
          filters: hotel_details_session.filters ?? [],
        },
      });
    }

    // Get pricing from global search to identify provider and hsid
    const cachedPricesMap = await storageService.getSearchPrices(
      requestData._searchContext.searchParams,
      [value.hotel_id]
    );

    if (Object.keys(cachedPricesMap).length == 0) {
      return res.status(200).json({
        status: true,
        message: "Hotel Detail Fetch Failed!",
      });
    }

    const session_hotel = cachedPricesMap[value.hotel_id];

    // Get hotel from db
    let hotel = await Hotel.findOne({
      where: { id: value.hotel_id },
      raw: true,
    });

    if (!hotel) {
      return res.status(200).json({
        status: false,
        message: "Invalid Hotel Id",
      });
    }

    let hotel_data = hotel;
    hotel_data.facilities = hotel.facilities.map((el) => el.name);
    hotel_data.description =
      typeof hotel.description == "string"
        ? JSON.parse(hotel.description)
        : hotel.description;
    let room_options = [];
    let filters = [];

    if (session_hotel.provider == "rezlive") {
      let rezliveHotelIds = [];

      const operator_ids = session_hotel.provider_ids;
      if (operator_ids && operator_ids.rezlive) {
        rezliveHotelIds.push(operator_ids.rezlive);
      }

      let hotelDetails = await hotelService.getRooms("rezlive", null, {
        checkIn: requestData.checkIn,
        checkOut: requestData.checkOut,
        hotelIds: rezliveHotelIds,
        rooms: requestData.rooms,
        countryCode: requestData.country_code,
        cityCode: requestData.destination.id,
        guestNationality: requestData.guest_nationality,
      });

      room_options = hotelDetails.options;
      filters = hotelDetails.filters;
      hotel_data.hsid = hotelDetails.session_id;
      hotel_data.provider_hid = hotelDetails.id;
    } else if (session_hotel.provider == "tripjack") {
      let hotelDetails = await hotelService.getRooms(
        "tripjack",
        session_hotel.hsid
      );
      if (!hotelDetails) {
        return res.status(200).json({
          status: false,
          message: "Unable to fetch rooms",
        });
      }
      room_options = hotelDetails.options;
      filters = hotelDetails.filters;
      hotel_data.provider_hid = hotelDetails.id;
      hotel_data.provider = "tripjack";
    } else {
      return res.status(200).json({
        status: false,
        message: "Invalid Session Provider",
      });
    }

    const agentCurrencySymbol = await getCurrencySymbol(req.user.currency);

    // OPTIMIZATION 2: Batch all currency conversions
    const conversionRequests = [];
    const conversionMap = new Map(); // Cache conversion results
    
    // Collect all unique currency conversion pairs needed
    room_options.forEach(room => {
      room.mealPlans?.forEach(plan => {
        if (plan.price && plan.currency) {
          const key = `${plan.currency}_${req.user.currency}_${plan.price}`;
          if (!conversionMap.has(key)) {
            conversionRequests.push({
              key,
              from: plan.currency,
              to: req.user.currency,
              amount: plan.price
            });
          }
        }
        
        // Collect cancellation policy conversions
        plan.cancellation_policy?.timeline?.forEach(item => {
          if (item.amount && item.currency) {
            const key = `${item.currency}_${req.user.currency}_${item.amount}`;
            if (!conversionMap.has(key)) {
              conversionRequests.push({
                key,
                from: item.currency,
                to: req.user.currency,
                amount: item.amount
              });
            }
          }
        });
      });
    });

    // OPTIMIZATION 3: Execute all conversions in parallel
    if (conversionRequests.length > 0) {
      const conversionResults = await Promise.all(
        conversionRequests.map(req => 
          convertCurrency(req.from, req.to, req.amount)
            .then(result => ({ key: req.key, result }))
        )
      );
      
      // Build conversion cache
      conversionResults.forEach(({ key, result }) => {
        conversionMap.set(key, result);
      });
    }

    // OPTIMIZATION 4: Batch commission calculations
    const commissionRequests = [];
    const commissionMap = new Map();
    
    // Collect all unique commission calculation amounts
    conversionMap.forEach((convertedAmount, key) => {
      const commKey = `${req.user.id}_hotel_${convertedAmount}`;
      if (!commissionMap.has(commKey)) {
        commissionRequests.push({
          key: commKey,
          userId: req.user.id,
          type: "hotel",
          amount: convertedAmount
        });
      }
    });

    // Execute all commission calculations in parallel
    if (commissionRequests.length > 0) {
      const commissionResults = await Promise.all(
        commissionRequests.map(req =>
          commissionService.calculateCommission(req.userId, req.type, req.amount)
            .then(result => ({ key: req.key, result }))
        )
      );
      
      // Build commission cache
      commissionResults.forEach(({ key, result }) => {
        commissionMap.set(key, result);
      });
    }

    // OPTIMIZATION 5: Apply cached results to all rooms in parallel
    await Promise.all(
      room_options.map(async (room) => {
        if (!room.mealPlans?.length) return;

        await Promise.all(
          room.mealPlans.map(async (plan) => {
            if (!plan.price) {
              console.log("No price for this room", room);
              return;
            }

            // Get converted amount from cache
            const convKey = `${plan.currency}_${req.user.currency}_${plan.price}`;
            const agentCurrencyAmount = conversionMap.get(convKey);

            if (!agentCurrencyAmount) {
              console.error("Conversion not found in cache:", convKey);
              return;
            }

            // Store original price
            plan.originalPrice = agentCurrencyAmount;

            // Get commission from cache
            const commKey = `${req.user.id}_hotel_${agentCurrencyAmount}`;
            const response_data = commissionMap.get(commKey);

            if (!response_data) {
              console.error("Commission not found in cache:", commKey);
              return;
            }

            let finalAmount = response_data.finalAmount;

            plan.providerPrice = finalAmount;
            plan.sumPrice = finalAmount;
            plan.currency = req.user.currency;
            plan.currency_symbol = agentCurrencySymbol;

            // Process cancellation policy using cached values
            if (plan.cancellation_policy?.timeline?.length) {
              plan.cancellation_policy.timeline = plan.cancellation_policy.timeline.map(item => {
                const itemConvKey = `${item.currency}_${req.user.currency}_${item.amount}`;
                const convertedAmount = conversionMap.get(itemConvKey);
                
                if (!convertedAmount) return item;

                const itemCommKey = `${req.user.id}_hotel_${convertedAmount}`;
                const commissionResult = commissionMap.get(itemCommKey);
                
                if (!commissionResult) return item;

                return {
                  ...item,
                  currency: req.user.currency,
                  currency_symbol: agentCurrencySymbol,
                  amount: commissionResult.finalAmount,
                  originalAmount: convertedAmount,
                };
              });
            }
          })
        );
      })
    );

    // Store hotel details in session
    await storageService.storeSessionHotelDetails(
      value.session_id,
      value.hotel_id,
      { ...hotel_data, rooms: room_options, filters: filters }
    );

    return res.status(200).json({
      status: true,
      message: "Details fetched successfully!",
      data: {
        requestData: requestData,
        hotel: hotel_data,
        rooms: room_options ?? [],
        filters: filters ?? [],
      },
    });
  } catch (err) {
    console.error("Error fetching hotel details:", err);
    next(err);
  }
};

const rooms = async (req, res, next) => {
  try {
    const schema = Joi.object({
      session_id: Joi.string().required(),
      hotel_id: Joi.number().integer().positive().required(),
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      const errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: errors,
      });
    }

    // Check if available in redis
    let hotel_details_session = await storageService.getSessionHotelDetails(
      value.session_id,
      value.hotel_id
    );
    let requestData = await storageService.getSessionRequest(value.session_id);

    // If cached data exists, recalculate commission from original price
    if (hotel_details_session) {
      if(hotel_details_session.user_id == req.user.id) {
        const agentCurrencySymbol = await getCurrencySymbol(req.user.currency);
        
        // Process all rooms in parallel
        await Promise.all(
          (hotel_details_session.rooms || []).map(async (room) => {
            if (!room.mealPlans?.length) return;

            // Process all meal plans in parallel
            await Promise.all(
              room.mealPlans.map(async (plan) => {
                if (!plan.originalPrice) {
                  console.log("No original price stored for this room", room);
                  return;
                }

                // Calculate commission
                let response_data = await commissionService.calculateCommission(
                  req.user.id,
                  "hotel",
                  plan.originalPrice
                );

                let finalAmount = response_data.finalAmount;

                plan.providerPrice = finalAmount;
                plan.sumPrice = finalAmount;
                plan.currency = req.user.currency;
                plan.currency_symbol = agentCurrencySymbol;

                // Recalculate cancellation policy amounts with commission
                if (plan.cancellation_policy?.timeline?.length) {
                  const convertedTimeline = await Promise.all(
                    plan.cancellation_policy.timeline.map(async (item) => {
                      if (!item.originalAmount) return item;

                      let commissionResult = await commissionService.calculateCommission(
                        req.user.id,
                        "hotel",
                        item.originalAmount
                      );
                      
                      return {
                        ...item,
                        currency: req.user.currency,
                        currency_symbol: agentCurrencySymbol,
                        amount: commissionResult.finalAmount,
                      };
                    })
                  );
                  plan.cancellation_policy.timeline = convertedTimeline;
                }
              })
            );
          })
        );
        
        return res.status(200).json({
          status: true,
          message: "Details fetched successfully!",
          data: {
            rooms: hotel_details_session.rooms ?? [],
            filters: hotel_details_session.filters ?? [],
          },
        });
      }
    }

    //get pricing from gloabl search to identify provider and hsid
    const cachedPricesMap = await storageService.getSearchPrices(requestData._searchContext.searchParams, [value.hotel_id]);

    if (Object.keys(cachedPricesMap).length == 0) {
      return res.status(200).json({
        status: false,
        message: "Hotel Detail Fetch Failed!"
      })
    }

    console.log("session hoetel", cachedPricesMap);

    const session_hotel = cachedPricesMap[value.hotel_id];


    let hotel_data = await Hotel.findOne({
      where: {
        id: value.hotel_id,
      },
      raw: true,
    });

    if (!hotel_data) {
      return res.status(200).json({
        status: false,
        message: "Invalid Hotel Id",
      });
    }


    let room_options = [];
    let filters = [];

    if (session_hotel.provider == "rezlive") {
      let rezliveHotelIds = [];
      console.log("ids", session_hotel, requestData);

      rezliveHotelIds.push(session_hotel.hsid);

      // Fixed: Use requestData instead of cachedData
      let hotelDetails = await hotelService.getRooms("rezlive", null, {
        checkIn: requestData.checkIn,
        checkOut: requestData.checkOut,
        hotelIds: rezliveHotelIds,
        rooms: requestData.rooms,
        countryCode: requestData.country_code,
        cityCode: requestData._searchContext.searchCity.provider_city_id,
        guestNationality: requestData.guest_nationality,
      });

      console.log("hotel Details", hotelDetails);

      room_options = hotelDetails.options;
      filters = hotelDetails.filters;

      // Fixed: Update session_hotel instead of cachedData
      hotel_data.hsid = hotelDetails.session_id;
      hotel_data.provider_hid = hotelDetails.id;
      hotel_data.provider = "rezlive";
    } else if (session_hotel.provider == "tripjack") {
      let hotelDetails = await hotelService.getRooms(
        "tripjack",
        session_hotel.hsid
      );
      if (!hotelDetails) {
        return res.status(200).json({
          status: false,
          message: "Unable to fetch rooms",
        });
      }
      console.log("---------hotel details-=-----------", hotelDetails);
      room_options = hotelDetails.options;
      filters = hotelDetails.filters;
      hotel_data.provider_hid = hotelDetails.id;
      hotel_data.provider = "tripjack";
    } else {
      return res.status(200).json({
        status: false,
        message: "Invalid Session Provider",
      });
    }

    const agentCurrencySymbol = await getCurrencySymbol(req.user.currency);

    // OPTIMIZATION: Batch all currency conversions
    const conversionRequests = [];
    const conversionMap = new Map(); // Cache conversion results
    
    // Collect all unique currency conversion pairs needed
    room_options.forEach(room => {
      room.mealPlans?.forEach(plan => {
        if (plan.price && plan.currency) {
          const key = `${plan.currency}_${req.user.currency}_${plan.price}`;
          if (!conversionMap.has(key)) {
            conversionRequests.push({
              key,
              from: plan.currency,
              to: req.user.currency,
              amount: plan.price
            });
          }
        }
        
        // Collect cancellation policy conversions
        plan.cancellation_policy?.timeline?.forEach(item => {
          if (item.amount && item.currency) {
            const key = `${item.currency}_${req.user.currency}_${item.amount}`;
            if (!conversionMap.has(key)) {
              conversionRequests.push({
                key,
                from: item.currency,
                to: req.user.currency,
                amount: item.amount
              });
            }
          }
        });
      });
    });

    // Execute all conversions in parallel
    if (conversionRequests.length > 0) {
      const conversionResults = await Promise.all(
        conversionRequests.map(req => 
          convertCurrency(req.from, req.to, req.amount)
            .then(result => ({ key: req.key, result }))
        )
      );
      
      // Build conversion cache
      conversionResults.forEach(({ key, result }) => {
        conversionMap.set(key, result);
      });
    }

    // OPTIMIZATION: Batch commission calculations
    const commissionRequests = [];
    const commissionMap = new Map();
    
    // Collect all unique commission calculation amounts
    conversionMap.forEach((convertedAmount, key) => {
      const commKey = `${req.user.id}_hotel_${convertedAmount}`;
      if (!commissionMap.has(commKey)) {
        commissionRequests.push({
          key: commKey,
          userId: req.user.id,
          type: "hotel",
          amount: convertedAmount
        });
      }
    });

    // Execute all commission calculations in parallel
    if (commissionRequests.length > 0) {
      const commissionResults = await Promise.all(
        commissionRequests.map(req =>
          commissionService.calculateCommission(req.userId, req.type, req.amount)
            .then(result => ({ key: req.key, result }))
        )
      );
      
      // Build commission cache
      commissionResults.forEach(({ key, result }) => {
        commissionMap.set(key, result);
      });
    }

    // Apply cached results to all rooms in parallel
    await Promise.all(
      room_options.map(async (room) => {
        if (!room.mealPlans?.length) return;

        await Promise.all(
          room.mealPlans.map(async (plan) => {
            if (!plan.price) {
              console.log("No price for this room", room);
              return;
            }

            // Get converted amount from cache
            const convKey = `${plan.currency}_${req.user.currency}_${plan.price}`;
            const agentCurrencyAmount = conversionMap.get(convKey);

            if (!agentCurrencyAmount) {
              console.error("Conversion not found in cache:", convKey);
              return;
            }

            // Store original price
            plan.originalPrice = agentCurrencyAmount;

            // Get commission from cache
            const commKey = `${req.user.id}_hotel_${agentCurrencyAmount}`;
            const response_data = commissionMap.get(commKey);

            if (!response_data) {
              console.error("Commission not found in cache:", commKey);
              return;
            }

            let finalAmount = response_data.finalAmount;

            plan.providerPrice = finalAmount;
            plan.sumPrice = finalAmount;
            plan.currency = req.user.currency;
            plan.currency_symbol = agentCurrencySymbol;

            // Process cancellation policy using cached values
            if (plan.cancellation_policy?.timeline?.length) {
              plan.cancellation_policy.timeline = plan.cancellation_policy.timeline.map(item => {
                const itemConvKey = `${item.currency}_${req.user.currency}_${item.amount}`;
                const convertedAmount = conversionMap.get(itemConvKey);
                
                if (!convertedAmount) return item;

                const itemCommKey = `${req.user.id}_hotel_${convertedAmount}`;
                const commissionResult = commissionMap.get(itemCommKey);
                
                if (!commissionResult) return item;

                return {
                  ...item,
                  currency: req.user.currency,
                  currency_symbol: agentCurrencySymbol,
                  amount: commissionResult.finalAmount,
                  originalAmount: convertedAmount,
                };
              });
            }
          })
        );
      })
    );

    // Store hotel details in session
    let stored = await storageService.storeSessionHotelDetails(
      value.session_id,
      value.hotel_id,
      { ...hotel_data, rooms: room_options, filters: filters, user_id : req.user.id }
    );

    return res.status(200).json({
      status: true,
      message: "Details fetched successfully!",
      data: {
        rooms: room_options ?? [],
        filters: filters ?? [],
      },
    });
  } catch (err) {
    console.error("Error fetching hotel details:", err);
    next(err);
  }
};

const getCancellationPolicy = async (req, res, next) => {
  try {
    // Input validation schema
    const schema = Joi.object({
      session_id: Joi.string().trim().required(),
      hotel_id: Joi.number().integer().positive().required(),
      room_id: Joi.string().trim().required(),
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });
    if (error) {
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: error.details.map((el) => el.message),
      });
    }

    // Fetch and validate session
    let hotel_details_session = await storageService.getSessionHotelDetails(
      value.session_id,
      value.hotel_id
    );
    if (!hotel_details_session) {
      return res.status(400).json({
        status: false,
        message: "Invalid session",
      });
    }

    let cancellationPolicy;
    //call provider cancellation policy
    try {
      cancellationPolicy = await hotelService.getCancellationPolicy({
        hotelId: hotel_details_session.provider_hid,
        optionId: value.room_id,
      });
    } catch (err) {
      console.error("Error in getCancellationPolicy function:", err);
    }

    // Process currency conversion AND commission for rules if they exist
    if (
      cancellationPolicy?.timeline &&
      Array.isArray(cancellationPolicy.timeline)
    ) {
      const userCurrency = req.user?.currency;

      if (userCurrency) {
        const agentCurrencySymbol = await getCurrencySymbol(userCurrency);
        
        // Use Promise.all for concurrent processing
        const processedTimeline = await Promise.all(
          cancellationPolicy.timeline.map(async (rule) => {
            if (!rule.amount) {
              return rule;
            }

            try {
              // Step 1: Convert currency
              const convertedAmount = await convertCurrency(
                rule.currency,
                userCurrency,
                rule.amount
              );

              // Step 2: Apply commission (like in hotelDetails)
              const commissionResult = await commissionService.calculateCommission(
                req.user.id,
                "hotel",
                convertedAmount
              );

              return {
                ...rule,
                amount: commissionResult.finalAmount, // Final amount with commission
                originalAmount: convertedAmount, // Store base amount for recalculation
                currency: userCurrency,
                currency_symbol: agentCurrencySymbol,
              };
            } catch (error) {
              console.error(
                "Processing failed for rule:",
                rule,
                error
              );
              // Return original rule if processing fails
              return rule;
            }
          })
        );

        cancellationPolicy.timeline = processedTimeline;
      }
    }

    console.log("Cancellation policy processed successfully");
    //store cancellation policy in redis session
    storageService.storeCancellationPolicy(
      hotel_details_session.id,
      value.room_id
    );

    return res.status(200).json({
      status: true,
      data: cancellationPolicy,
    });
  } catch (err) {
    console.error("Error in getCancellationPolicy function:", err);

    // Return appropriate error response based on error type
    if (err.name === "ValidationError") {
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: [err.message],
      });
    }

    // Don't expose internal errors to client
    return res.status(500).json({
      status: false,
      message: "An internal error occurred. Please try again.",
    });
  }
};




const preBooking = async (req, res, next) => {
  try {
    // Input validation schema
    const schema = Joi.object({
      session_id: Joi.string().trim().required(),
      hotel_id: Joi.number().integer().positive().required(),
      room_id: Joi.string().trim().required(),
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });
    if (error) {
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: error.details.map((el) => el.message),
      });
    }

    // Get request data from Redis using storage service
    const requestData = await storageService.getSessionRequest(
      value.session_id
    );
    if (!requestData) {
      return res.status(400).json({
        status: false,
        message: "Invalid session or session expired",
      });
    }

    // Get hotel details from Redis using storage service
    const hotelDetails = await storageService.getSessionHotelDetails(
      value.session_id,
      value.hotel_id
    );
    if (!hotelDetails) {
      return res.status(400).json({
        status: false,
        message: "Hotel details not found in session",
      });
    }

    // Get rooms from hotel details
    const roomsForHotel = hotelDetails.rooms;
    if (!roomsForHotel || !Array.isArray(roomsForHotel)) {
      return res.status(400).json({
        status: false,
        message: "No rooms found for this hotel in session",
      });
    }

    // Optimized room search using find instead of nested maps
    let selectedRoom = null;
    let provider_hotel_id = null;

    outerLoop: for (const room of roomsForHotel) {
      if (!room.mealPlans || !Array.isArray(room.mealPlans)) continue;

      for (const option of room.mealPlans) {
        if (option.option_id === value.room_id) {
          selectedRoom = {
            ...option,
            rooms: room.rooms,
          };
          provider_hotel_id = room.id;
          break outerLoop;
        }
      }
    }

    if (!selectedRoom) {
      return res.status(404).json({
        status: false,
        message: "Room not found in session",
      });
    }

    // Validate request data structure
    if (
      !requestData.checkIn ||
      !requestData.checkOut ||
      !requestData.destination?.id
    ) {
      return res.status(400).json({
        status: false,
        message: "Invalid request data in session",
      });
    }

    // Pre-booking API call with error handling
    let preBookingResponse;
    try {
      if (hotelDetails.provider === "tripjack") {
        preBookingResponse = await hotelService.preBooking("tripjack", {
          hotelId: hotelDetails.provider_hid,
          option_id: selectedRoom.option_id,
        });
      } else if (hotelDetails.provider === "rezlive") {
        preBookingResponse = await hotelService.preBooking("rezlive", {
          searchSessionId: hotelDetails.hsid,
          arrivalDate: requestData.checkIn,
          departureDate: requestData.checkOut,
          guestNationality: requestData.guest_nationality,
          countryCode: requestData.country_code,
          city: requestData.destination.id,
          hotelId: hotelDetails.provider_hid,
          room: selectedRoom,
        });
      } else {
        return res.status(400).json({
          status: false,
          message: "Invalid provider in session",
        });
      }
    } catch (apiError) {
      console.error("Pre-booking API error:", apiError);
      return res.status(500).json({
        status: false,
        message: "Failed to create pre-booking. Please try again.",
      });
    }

    if (!preBookingResponse) {
      return res.status(200).json({
        status: false,
        message: "Unable to create Prebooking",
      });
    }

    // Validate unified response format for all providers
    if (!preBookingResponse.before_price || !preBookingResponse.after_price) {
      return res.status(502).json({
        status: false,
        message:
          "Invalid response from booking service - missing price information",
      });
    }

    // Extract price information from unified response format
    const beforePrice = parseFloat(preBookingResponse.before_price) || 0;
    const afterPrice = parseFloat(preBookingResponse.after_price) || 0;
    const providerDifference = parseFloat(preBookingResponse.difference) || 0;
    const sourceCurrency = preBookingResponse.currency || "AED";

    let convertedBeforePrice = 0;
    let convertedAfterPrice = 0;
    let finalBeforePriceWithCommission = 0;
    let finalAfterPriceWithCommission = 0;
    let changedPrice = 0;
    let changedType = "none";

    try {
      // Convert provider prices to agent currency
      convertedBeforePrice = await convertCurrency(
        sourceCurrency,
        req.user?.currency || sourceCurrency,
        beforePrice
      );
      
      convertedAfterPrice = await convertCurrency(
        sourceCurrency,
        req.user?.currency || sourceCurrency,
        afterPrice
      );

      // Calculate commission on BOTH before and after prices
      const beforeCommissionResult = await commissionService.calculateCommission(
        req.user.id,
        "hotel",
        convertedBeforePrice
      );
      finalBeforePriceWithCommission = beforeCommissionResult.finalAmount;

      const afterCommissionResult = await commissionService.calculateCommission(
        req.user.id,
        "hotel",
        convertedAfterPrice
      );
      finalAfterPriceWithCommission = afterCommissionResult.finalAmount;

      // Now calculate the REAL difference (comparing apples to apples - both with commission)
      const actualDifference = finalAfterPriceWithCommission - finalBeforePriceWithCommission;

      if (actualDifference > 0) {
        changedType = "INCREASE";
        changedPrice = actualDifference;
      } else if (actualDifference < 0) {
        changedType = "DECREASE";
        changedPrice = Math.abs(actualDifference);
      } else {
        changedType = "none";
        changedPrice = 0;
      }

    } catch (error) {
      console.error("Price calculation error:", error);
      // Fallback to provider prices if calculation fails
      finalBeforePriceWithCommission = beforePrice;
      finalAfterPriceWithCommission = afterPrice;
      changedPrice = Math.abs(providerDifference);
    }

    // Get currency symbol
    const currencySymbol = await getCurrencySymbol(
      req.user?.currency || sourceCurrency
    );

    // Update selectedRoom with recalculated commission price
    selectedRoom.providerPrice = finalAfterPriceWithCommission;
    selectedRoom.sumPrice = finalAfterPriceWithCommission;
    selectedRoom.currency = req.user?.currency || sourceCurrency;
    selectedRoom.currency_symbol = currencySymbol;

    // Build booking object
    const bookingObj = {
      requestData: requestData,
      converted_price: finalAfterPriceWithCommission,
      converted_currency: currencySymbol,
      converted_difference: changedPrice,
      changed_type: changedType,
      hotelName: hotelDetails.name,
      hotel_details: hotelDetails,
      room: selectedRoom,
      original_price: afterPrice, // Provider's original price
      before_price: finalBeforePriceWithCommission, // With commission
      after_price: finalAfterPriceWithCommission, // With commission
      provider: hotelDetails.provider,
      hsid: hotelDetails.hsid,
      provider_hid: hotelDetails.provider_hid,
      pre_booking_id: preBookingResponse.pre_booking_id,
      conditions: {
        checkin_details: preBookingResponse?.checkin_details || null,
        inst: preBookingResponse?.inst || null,
      },
      policy: preBookingResponse?.policy || [],
      soldout: preBookingResponse?.soldout || false,
    };

    // Store pre-booking data using storage service
    try {
      await storageService.storePreBookingData(
        value.session_id,
        value.hotel_id,
        value.room_id,
        bookingObj
      );
      //cache cancellation policy
      await storageService.storeCancellationPolicy(
        value.hotel_id,
        value.room_id,
        selectedRoom.cancellation_policy
      );
    } catch (cacheError) {
      console.error("Cache error:", cacheError);
      // Continue execution even if caching fails
    }

    return res.status(200).json({
      status: true,
      message: "Details fetched successfully!",
      data: {
        room: selectedRoom,
        request_data: {
          check_in: requestData.checkIn,
          check_out: requestData.checkOut,
        },
        hotel_details: hotelDetails,
        price: finalAfterPriceWithCommission,
        currency: currencySymbol,
        changed_type: changedType,
        difference: changedPrice,
        provider: hotelDetails.provider,
        conditions: bookingObj.conditions,
        policy: bookingObj.policy,
        soldout: bookingObj.soldout,
      },
    });
  } catch (err) {
    console.error("Error in preBooking function:", err);

    // Return appropriate error response based on error type
    if (err.name === "ValidationError") {
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: [err.message],
      });
    }

    // Don't expose internal errors to client
    return res.status(500).json({
      status: false,
      message: "An internal error occurred. Please try again.",
    });
  }
};

// Guest distribution function
const distributeGuestsToRooms = (guests, roomRequirements) => {
  const adults = guests.filter((guest) => guest.type === "adult");
  const children = guests.filter((guest) => guest.type === "child");

  let adultIndex = 0;
  let childIndex = 0;
  const roomsWithGuests = [];

  for (const room of roomRequirements) {
    const roomGuests = [];

    // Add adults
    for (let i = 0; i < room.adults && adultIndex < adults.length; i++) {
      const adult = adults[adultIndex];
      roomGuests.push({
        ti: adult.salutation,
        pt: "ADULT",
        fN: adult.firstName,
        lN: adult.lastName,
        pan: adult.pancard || "",
        pNum: adult.passport || "",
      });
      adultIndex++;
    }

    // Add children
    for (let i = 0; i < room.children && childIndex < children.length; i++) {
      const child = children[childIndex];
      const childSalutation = child.age <= 12 ? "Master" : "Miss";
      roomGuests.push({
        ti: childSalutation,
        pt: "CHILD",
        fN: child.firstName,
        lN: child.lastName,
        pan: child.pancard || "",
      });
      childIndex++;
    }

    roomsWithGuests.push({
      travellerInfo: roomGuests,
    });
  }

  return roomsWithGuests;
};

const holdBooking = async (req, res, next) => {
  const t = await sequelize.transaction();

  try {
    // Validation schema
    const guestSchema = Joi.object({
      type: Joi.string().valid("adult", "child").required(),
      firstName: Joi.string().min(2).required(),
      lastName: Joi.string().min(2).required(),
      salutation: Joi.when("type", {
        is: "adult",
        then: Joi.string().valid("Mr", "Mrs").required(),
        otherwise: Joi.forbidden(),
      }),
      age: Joi.when("type", {
        is: "child",
        then: Joi.number().min(1).max(17).required(),
        otherwise: Joi.forbidden(),
      }),
      pancard: Joi.string().optional().allow("", null),
      passport: Joi.string().optional().allow("", null),
    });

    const schema = Joi.object({
      guests: Joi.array().items(guestSchema).min(1).required(),
      agent_reference_id: Joi.string().allow("").optional(),
      session_id: Joi.string().required(),
      hotel_id: Joi.number().integer().positive().required(),
      room_id: Joi.string().required(),
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });
    if (error) {
      await t.rollback();
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: error.details.map((el) => el.message),
      });
    }

    // Get prebooking session
    const prebooking_session = await storageService.getPreebookingSession(
      value.session_id,
      value.hotel_id,
      value.room_id
    );
    if (!prebooking_session) {
      await t.rollback();
      return res.status(200).json({
        status: false,
        message: "Unable to process booking",
      });
    }

    const prebooked_rooms = prebooking_session.room.rooms;

    // Validate guest counts
    const totalAdultsRequired = prebooked_rooms.reduce(
      (sum, room) => sum + room.adults,
      0
    );
    const totalChildrenRequired = prebooked_rooms.reduce(
      (sum, room) => sum + room.children,
      0
    );
    const providedAdults = value.guests.filter(
      (guest) => guest.type === "adult"
    ).length;
    const providedChildren = value.guests.filter(
      (guest) => guest.type === "child"
    ).length;

    if (
      providedAdults !== totalAdultsRequired ||
      providedChildren !== totalChildrenRequired
    ) {
      await t.rollback();
      return res.status(422).json({
        status: false,
        message: "Guest count does not match room requirements",
        data: {
          required: {
            adults: totalAdultsRequired,
            children: totalChildrenRequired,
          },
          provided: { adults: providedAdults, children: providedChildren },
        },
      });
    }

    // Distribute guests to rooms
    const guestsForRooms = distributeGuestsToRooms(
      value.guests,
      prebooked_rooms
    );

    // Create booking with provider
    const hold_booking_res = await tripjackProvider.createBooking(
      prebooking_session.pre_booking_id,
      guestsForRooms,
      null,
      true
    );

    if (!hold_booking_res) {
      await t.rollback();
      return res.status(500).json({
        status: false,
        message: "Failed to create booking with provider",
      });
    }

    // Generate booking ID
    const lastBooking = await Booking.findOne({
      attributes: ["bo_id"],
      order: [["bo_id", "DESC"]],
      transaction: t,
    });

    const nextBookingId = lastBooking ? lastBooking.bo_id + 1 : 1;
    const bookingId = `OPE-${req.user.id}-${nextBookingId}`;

    // Format dates
    const formatDate = (dateValue) => {
      const date = moment(dateValue, "DD/MM/YYYY");
      if (!date.isValid()) {
        throw new Error(`Invalid date: ${dateValue}`);
      }
      return date.format("YYYY-MM-DD");
    };

    console.log("-----------Request Data", prebooking_session.requestData);
    const checkInDate = formatDate(prebooking_session.requestData.checkIn);
    const checkOutDate = formatDate(prebooking_session.requestData.checkOut);
    console.log("Formated Dates-----------", checkInDate, checkOutDate);

    if (moment(checkInDate).isAfter(moment(checkOutDate))) {
      await t.rollback();
      return res.status(400).json({
        status: false,
        message: "Check-in date cannot be after check-out date",
      });
    }

    //get cancellation policy
    let cancellation_policy = await storageService.getCancellationPolicy(
      prebooking_session.hotel_details.id,
      prebooking_session.room.option_id
    );
    // Create booking
    const booking = await Booking.create(
      {
        bo_ag_id: req.user.id,
        bo_booking_id: bookingId,
        bo_quotation_id: 0,
        bo_child_id: 0,
        bo_from: "Hotel Booking",
        bo_destination: prebooking_session.hotel_details.name,
        bo_booked_by: "agent",
        bo_fare: prebooking_session.converted_price,
        bo_type: "hotel",
        bo_journey_type: "hotel",
        bo_booking_date: checkInDate,
        bo_booking_time: checkInDate,
        bo_currency: req.user.currency,
        bo_full_amount: prebooking_session.converted_price,
        bo_discount_amount: 0,
        bo_coupon_code: "",
        bo_commission_amt: 0,
        bo_payment_status: 0,
        bo_partner_ref_id: value.agent_reference_id,
      },
      { transaction: t }
    );

    // Create hotel booking
    const hotelBooking = await HotelBooking.create(
      {
        bo_id: booking.bo_id,
        hb_hotel_id: prebooking_session.hotel_details.id,
        hb_hotel_name: prebooking_session.hotel_details.name,
        hb_check_in_date: checkInDate,
        hb_check_out_date: checkOutDate,
        hb_room_count: prebooked_rooms.length,
        hb_guest_names: value.guests,
        hb_room_details: prebooking_session.room,
        hb_status: "Hold",
        hb_supplier_status: "Hold",
        hb_cancel_policy: cancellation_policy,
        hb_hotel_details: prebooking_session.hotel_details || {},
        hb_policy: prebooking_session?.policy ?? [],
        hb_free_cancellation_available:
          prebooking_session.room.free_cancellation,
        hb_free_cancellation_till:
          prebooking_session.room.free_cancellation_till,
        hb_hold_available_till: prebooking_session.room.ddt,
        hb_check_in_time:
          prebooking_session?.conditions?.checkin_details?.checkin
            ?.checkin_start ?? null,
        hb_check_out_time:
          prebooking_session?.conditions?.checkin_details?.checkout
            ?.checkout_start ?? null,
      },
      { transaction: t }
    );

    // Commit transaction
    await t.commit();

    const bookingData = {
      bo_booking_id: booking.bo_booking_id,
      guest_name: value.guests[0].firstName + " " + value.guests[0].lastName,
      guest_count: value.guests.length - 1,
      bo_destination: booking.bo_destination,
      address: prebooking_session?.hotel_details?.address ?? "N/A",
      check_in_date: checkInDate,
      check_in_time: hotelBooking.hb_check_in_time,
      check_out_date: checkOutDate,
      check_out_time: hotelBooking.hb_check_out_time,
      room_count: hotelBooking.hb_room_count,
      room_type: hotelBooking.hb_room_details.rooms[0].room_name,
      boardBasis: hotelBooking.hb_room_details.plan,
      agentRefId: booking.bo_partner_ref_id,
      free_cancellation: hotelBooking.hb_free_cancellation_available ?? false,
      cancel_policy: cancellation_policy?.timeline ?? [],
      policy: prebooking_session?.policy ?? [],
      termsAndConditions: termsAndConditions,
    };

    //send email
    hotelNotificationService.sendBookingCreated({
      bookingType: "HOLD",
      data: bookingData,
      email: req.user.email,
    });

    return res.status(200).json({
      status: true,
      message: "Booking held successfully",
      data: {
        booking_id: booking.bo_id,
        guests_distribution: guestsForRooms,
      },
    });
  } catch (error) {
    console.error("Error in holdBooking:", error);

    // Rollback transaction
    try {
      await t.rollback();
    } catch (rollbackError) {
      console.error("Transaction rollback failed:", rollbackError);
    }

    return next(error);
  }
};

const createPayment = async (req, res, next) => {
  try {
    const guestSchema = Joi.object({
      type: Joi.string().valid("adult", "child").required(),
      firstName: Joi.string().min(2).required(),
      lastName: Joi.string().min(2).required(),
      salutation: Joi.when("type", {
        is: "adult",
        then: Joi.string().valid("Mr", "Mrs").required(),
        otherwise: Joi.forbidden(),
      }),
      age: Joi.when("type", {
        is: "child",
        then: Joi.number().min(1).max(17).required(),
        otherwise: Joi.forbidden(),
      }),
      pancard: Joi.string().optional().allow("", null),
      passport: Joi.string().optional().allow("", null),
    });

    const schema = Joi.object({
      guests: Joi.array().items(guestSchema).min(1).required(),
      // head_guest_phone: Joi.string().min(10).required(),
      // head_guest_email: Joi.string().email().required(),
      agent_reference_id: Joi.string().allow("").optional(),
      session_id: Joi.string().required(),
      hotel_id: Joi.number().integer().positive().required(),
      room_id: Joi.string().required(),
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      const errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: errors,
      });
    }

    //get pre-booking-session
    let preBookingObj = await storageService.getPreebookingSession(
      value.session_id,
      value.hotel_id,
      value.room_id
    );

    if (!preBookingObj) {
      return res.status(200).json({
        status: false,
        message: "Invalid session",
      });
    }
    console.log("total cost",preBookingObj.converted_price);
    let totalCost = preBookingObj.converted_price;

    //create a razorpay payment session
    const activeGateways = ["wallet", "razorpay"];

    var wallet_data = {
      amount:0,
      currency:"USD",
      remaining_amount:0
    }
  

    if(activeGateways.includes("wallet")){
      const wallet_details = await Wallet.findOne({
        where:{
          wa_user_id : req.user.id
        }
      });

      if(wallet_details){
        wallet_data.amount = wallet_details.wa_amount_balance;
        wallet_data.currency = req.user.currency;
        wallet_data.remaining_amount = wallet_details.wa_amount_balance -totalCost;
      }
    }

    var payment_details = {};

    let payment_session_id = uuidv4();


    if (activeGateways.includes("razorpay")) {
      console.log("cost",totalCost)
      try {
        const productInfo = {
          booking_type: "hotel",
          hotel_id: value.hotel_id,
          room_id: value.room_id,
          session_id: value.session_id,
          guest_count: value.guests.length,
          payment_session_id: payment_session_id
        }

        var paymentResult = await PaymentService.processPayment(
          "razorpay",
          payment_session_id,
          Number(totalCost),
        req.user.currency,
         productInfo,
        {},
        null,
        null,
        "hotel"

            
        );

           console.log("Payment result:", paymentResult);

           payment_details = {
            razorpay:{
                order_id: paymentResult.id, // Razorpay order ID
            amount: paymentResult.amount, // Amount in paise (includes fees)
            amount_due: paymentResult.amount_due, // Amount due in paise
            currency: paymentResult.currency,
            receipt: paymentResult.receipt,
            status: paymentResult.status,
            // Fee information
            original_amount: paymentResult.fee_info.original_amount,
            fee_amount: paymentResult.fee_info.fee_amount,
            total_amount_charged: paymentResult.fee_info.total_amount_charged,
            fee_description: paymentResult.fee_info.fee_description,
            
            }
           }
        
      }  catch (paymentError) {
        console.error("Error creating Razorpay payment:", paymentError);
        return res.status(500).json({
          status: false,
          message: "Failed to create payment session",
          error: paymentError.message,
        });
      }
      // var paymentIntent = await PaymentService.processPayment(
      //   "razorpay",
      //   payment_session_id,
      //   Number(totalCost),
      //   req.user.currency,
      //   "",{},null,null,"hotel"
      // );

      // payment_details = {
      //   razorpay: {
      //     paymentIntent: paymentIntent.id,
      //     amount: totalCost,
      //     currency: req.user.currency,
      //     client_secret: paymentIntent.client_secret,
      //   },
      // };
    }

    let payment_session_obj = {
      ...preBookingObj,
      ...value,
      payment_details,
      wallet_data,
      activeGateways,
       payment_session_id: payment_session_id,
      created_at: new Date().toISOString(),
    };

    await storageService.storePaymentSession(
      payment_session_id,
      payment_session_obj
    );

    return res.status(200).json({
      status: true,
      message: "Booking payment session created successfully!",
      data: {
        payment_session_id: payment_session_id,
         payment_details: payment_details,
        total_cost: totalCost,
        currency: req.user.currency,
      },
    });
  } catch (err) {
    console.error("Error fetching hotel list:", err);
    next(err);
  }
};


const getPaymentSession = async (req, res, next) => {
  try {
    const schema = Joi.object({
      payment_session_id: Joi.string().required(),
      type: Joi.string().required(),
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      const errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: errors,
      });
    }

    if (value.type == "flow") {
      //check if session is valid or not
      let paymentSession = await storageService.getPaymentSession(
        value.payment_session_id
      );

      if (!paymentSession) {
        return res.status(200).json({
          status: false,
          message: "Invalid session",
        });
      }

      return res.status(200).json({
        status: true,
        message: "payment session fetched",
        data: paymentSession,
      });
    } else {
      //direct flow api
      let booking_id = await decryptString(value.payment_session_id);

      let booking = await Booking.findOne({
        where: {
          bo_id: booking_id,
        },
        include: [
          {
            where: {
              hb_status: "Hold",
            },
            model: HotelBooking,
            as: "hotelBooking",
            required: true,
          },
        ],
      });

      console.log("----booking---", booking, booking_id);

      if (!booking) {
        return res.status(200).json({
          status: false,
          message: "No booking found!",
        });
      }

      let totalCost = booking.bo_fare;

      //create a stripe payment session
      const activeGateways = ["wallet", "razorpay"];

      var wallet_data = {
        amount: 0,
        currency: "USD",
        remaining_amount: 0
      }

      if(activeGateways.includes("wallet")){
        var wallet_details = await Wallet.findOne({
          where:{
            wa_user_id:req.user.id
          }
        });

        if(wallet_details){
          wallet_data.amount = wallet_details.wa_amount_balance;
          wallet_data.currency = booking.bo_currency;
          wallet_data.remaining_amount =
            wallet_details.wa_amount_balance - totalCost;
        }
      }
      

      var payment_details = {};

      let payment_session_id = uuidv4();

      if (activeGateways.includes("razorpay")) {

        try {
             const productInfo = {
            booking_type: "hotel",
            booking_id: booking.bo_id,
            hotel_booking_id: booking.hotelBooking.hb_id,
            hotel_name: booking.hotelBooking.hb_hotel_name,
            payment_session_id: payment_session_id
          };

           var paymentResult = await PaymentService.processPayment(
            "razorpay",
            payment_session_id,
            totalCost,
            booking.bo_currency,
            productInfo,
            {}, // customer details
            null, // success url
            null, // failure url
            "hotel" // service type
          );
          

           payment_details = {
            razorpay: {
              order_id: paymentResult.id, // Razorpay order ID
              amount: paymentResult.amount, // Amount in paise (includes fees)
              amount_due: paymentResult.amount_due,
              currency: paymentResult.currency,
              receipt: paymentResult.receipt,
              status: paymentResult.status,
              // Fee information
              original_amount: paymentResult.fee_info.original_amount,
              fee_amount: paymentResult.fee_info.fee_amount,
              total_amount_charged: paymentResult.fee_info.total_amount_charged,
              fee_description: paymentResult.fee_info.fee_description,
             
            },
          };
        } catch (paymentError) {
          console.error("Error creating Razorpay payment for direct booking:", paymentError);
          return res.status(500).json({
            status: false,
            message: "Failed to create payment session",
            error: paymentError.message,
          });
        }
        // var paymentIntent = await PaymentService.processPayment(
        //   "razorpay",
        //   payment_session_id,
        //   totalCost,
        //   booking.bo_currency
        // );

        // payment_details = {
        //   razorpay: {
        //     paymentIntent: paymentIntent.id,
        //     amount: totalCost,
        //     currency: booking.bo_currency,
        //     client_secret: paymentIntent.client_secret,
        //   },
        // };
      }
      let currencySymbol = getCurrencySymbol(booking.bo_currency);

      let payment_session_obj = {
        booking_id: booking.bo_id,
        requestData: {
          checkIn: booking.hotelBooking.hb_check_in_date,
          checkOut: booking.hotelBooking.hb_check_out_date,
        },
        converted_currency: currencySymbol,
        converted_price: booking.bo_fare,
        hotelName: booking.hotelBooking.hb_hotel_name,
        hotel_details: booking.hotelBooking.hb_hotel_details,
        room: booking.hotelBooking.hb_room_details,
        guests: booking.hotelBooking.hb_guest_names,
        payment_details,
        wallet_data,
        activeGateways,
      };

      await storageService.storePaymentSession(
        value.payment_session_id,
        payment_session_obj
      );

      console.log(payment_session_obj)

      return res.status(200).json({
        status: true,
        message: "payment session fetched",
        data: payment_session_obj,
      });
    }
  } catch (err) {
    console.error("Error fetching hotel list:", err);
    next(err);
  }
};

const makePayment = async (req, res, next) => {
  // Start database transaction for rollback capability
  const t = await sequelize.transaction();

  try {
    // Input validation
    const schema = Joi.object({
      payment_session_id: Joi.string().required(),
      payment_method: Joi.string().valid("wallet", "razorpay").required(),
      // Add Razorpay verification fields
      razorpay_order_id: Joi.string().when('payment_method', {
        is: 'razorpay',
        then: Joi.required(),
        otherwise: Joi.forbidden()
      }),
      razorpay_payment_id: Joi.string().when('payment_method', {
        is: 'razorpay',
        then: Joi.required(),
        otherwise: Joi.forbidden()
      }),
      razorpay_signature: Joi.string().when('payment_method', {
        is: 'razorpay',
        then: Joi.required(),
        otherwise: Joi.forbidden()
      }),
    });


  

    const { error, value } = schema.validate(req.body, { abortEarly: false });


      console.log(value.razorpay_order_id, value.razorpay_payment_id, value.razorpay_signature)

    if (error) {
      const errors = error.details.map((el) => el.message);
      await t.rollback();
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: errors,
      });
    }

    // Check if session is valid
    let cachedData = await storageService.getPaymentSession(
      value.payment_session_id
    );

    if (!cachedData) {
      await t.rollback();
      return res.status(400).json({
        status: false,
        message: "Invalid or expired payment session",
      });
    }

    // Validate required session data
    if (!cachedData.converted_price || !cachedData.hotelName) {
      await t.rollback();
      return res.status(400).json({
        status: false,
        message: "Invalid session data - missing required fields",
      });
    }

    const totalCost = parseFloat(cachedData.converted_price);

    if (isNaN(totalCost) || totalCost <= 0) {
      await t.rollback();
      return res.status(400).json({
        status: false,
        message: "Invalid payment amount",
      });
    }

    // Process payment based on method
    let paymentProcessed = false;
    let walletTransaction = null;
    let walletData = null;
    let originalWalletBalance = null;

    if(value.payment_method === "wallet"){
      walletData = await Wallet.findOne({
        where:{
          wa_user_id: req.user.id
        },
          transaction: t,
      })

      if(!walletData){
        await t.rollback();
        return res.status(400).json({
          status: false,
          message: "Wallet not found",
        });
      }
 // Store original balance for potential rollback
      originalWalletBalance = parseFloat(walletData.wa_amount_balance);

 // Check if sufficient balance exists
 if(originalWalletBalance < totalCost){
   await t.rollback();
        return res.status(400).json({
          status: false,
          message: "Insufficient balance in wallet",
        });
 }

 console.log("Wallet balance", originalWalletBalance, totalCost);
 let leftBalance =  parseFloat((originalWalletBalance- totalCost).toFixed(2));

   console.log("Left balance", leftBalance);
      console.log("Setting Balance", leftBalance);

      const [updateCount] = await Wallet.update(
        { wa_amount_balance: leftBalance },
        {
          where:{wa_id: walletData.wa_id},
          transaction: t,
        }
      );

      if(updateCount === 0){
        await t.rollback();
        return res.status(500).json({
          status: false,
          message: "Failed to update wallet balance",
        });
      }

     // Create wallet transaction within the same transaction
      walletTransaction = await WalletTransaction.create(
        {
          wat_wa_id: walletData.wa_id,
          wat_amount: totalCost,
          wat_type: "debit",
          wat_ref_id: "", // Will be updated with booking ID later
          wat_currency: req.user.currency,
          wat_narration: `Hotel Booking created`,
          wat_additional_data:{
            booking_type:'hotel',
            description: "Booking created debit transaction",
            created_at: new Date(),
            user_id:req.user.id
          } 
        },
        { transaction: t }
      );

      paymentProcessed = true;
    }


   else if (value.payment_method === "razorpay") {
      // Verify payment from Razorpay
      if (!cachedData.payment_details?.razorpay?.order_id) {
        await t.rollback();
        return res.status(400).json({
          status: false,
          message: "Missing Razorpay order ID in session",
        });
      }

      const sessionOrderId = cachedData.payment_details.razorpay.order_id;

      // Validate that the order_id matches
      if (sessionOrderId !== value.razorpay_order_id) {
        await t.rollback();
        return res.status(400).json({
          status: false,
          message: "Order ID mismatch - payment verification failed",
        });
      }

      try {
        // Verify payment signature
        const verificationData = {
          orderId: value.razorpay_order_id,
          paymentId: value.razorpay_payment_id,
          signature: value.razorpay_signature
        };

        const paymentVerified = await PaymentService.verifyPayment(
          "razorpay",
          verificationData
        );

        if (!paymentVerified) {
          await t.rollback();
          return res.status(400).json({
            status: false,
            message: "Payment signature verification failed",
          });
        }

        // Additional verification: Check payment status with Razorpay
        // const paymentSession = await PaymentService.refetchPaymentSession(
        //   "razorpay",
        //   value.razorpay_payment_id
        // );

        // if (!paymentSession.status || paymentSession.payment.status !== 'captured') {
        //   await t.rollback();
        //   return res.status(400).json({
        //     status: false,
        //     message: "Payment was not successful",
        //     payment_status: paymentSession.payment?.status || 'unknown'
        //   });
        // }

        paymentProcessed = true;
       

      } catch (verificationError) {
        console.error("Razorpay payment verification error:", verificationError);
        await t.rollback();
        return res.status(500).json({
          status: false,
          message: "Payment verification failed",
          error: verificationError.message
        });
      }
    }

    if (!paymentProcessed) {
      await t.rollback();
      return res.status(400).json({
        status: false,
        message: "Payment processing failed",
      });
    }

    let bookingType = "ON_REQUEST";

    //check payment type
    if (cachedData.booking_id) {
      //update booking status to confirm
      let booking = await Booking.findOne({
        where: {
          bo_id: cachedData.booking_id,
        },
        include: [
          {
            model: HotelBooking,
            as: "hotelBooking",
            required: true,
          },
        ],
        transaction: t // Add transaction to the query
      });

      if (!booking) {
        await t.rollback();
        return res.status(400).json({
          status: false,
          message: "Booking not found",
        });
      }

      // Store payment details in booking
      const paymentInfo = {
        gateway: "razorpay",
        order_id: value.razorpay_order_id,
        payment_id: value.razorpay_payment_id,
        signature: value.razorpay_signature,
        amount_paid: totalCost,
        currency: booking.bo_currency,
        payment_date: new Date().toISOString()
      };

      await Booking.update(
        {
          bo_payment_status: 1,
          bo_payment_info: paymentInfo // Store payment details
        },
        {
          where: {
            bo_id: cachedData.booking_id,
          },
          transaction: t
        }
      );

      await HotelBooking.update(
        {
          hb_status: "Confirmed",
        },
        {
          where: {
            bo_id: cachedData.booking_id,
          },
          transaction: t
        }
      );

       //bookingType = "CONFIRMED";

      // Commit transaction for existing booking update
      await t.commit();

      const bookingData = {
        bo_booking_id: booking.bo_booking_id,
        guest_name: cachedData.guests[0].firstName + " " + cachedData.guests[0].lastName,
        guest_count: cachedData.guests.length - 1,
        bo_destination: booking.bo_destination,
        address: booking.hotelBooking?.hb_hotel_details?.address,
        check_in_date: booking.hotelBooking.hb_check_in_date,
        check_in_time: booking.hotelBooking.hb_check_in_time,
        check_out_date: booking.hotelBooking.hb_check_out_date,
        check_out_time: booking.hotelBooking.hb_check_out_time,
        room_count: booking.hotelBooking.hb_room_count,
        room_type: booking.hotelBooking.hb_room_details.rooms[0].room_name,
        boardBasis: booking.hotelBooking.hb_room_details.plan,
        agentRefId: booking.bo_partner_ref_id,
        free_cancellation:
          booking.hotelBooking.hb_free_cancellation_available ?? false,
        cancel_policy: booking.hotelBooking.hb_cancel_policy?.timeline ?? [],
        policy: booking?.hotelBooking.hb_policy ?? [],
        termsAndConditions: termsAndConditions,
        payment_info: paymentInfo // Include payment info in response
      };

      console.log("booking", bookingData);


        hotelNotificationService.sendBookingCreated({
        bookingType: "CONFIRMED",
        data: bookingData,
        email: req.user.email,
      });


      return res.status(200).json({
        status: true,
        message: "Booking confirmed and payment processed successfully",
        data: {
          booking_id: booking.bo_id,
          hotel_booking_id: booking.hotelBooking.hb_id,
          payment_details: paymentInfo
        },
      });
    } else {
      // Create new booking in system within transaction
      const lastBooking = await Booking.findOne({
        attributes: ["bo_id"],
        order: [["bo_id", "DESC"]],
        transaction: t
      });

      const nextBookingId = lastBooking ? lastBooking.bo_id + 1 : 1;
      const bookingId = `OPE-${req.user.id}-${nextBookingId}`;

      // Validate and format dates
      const validateAndFormatDate = (dateValue, fieldName) => {
        if (!dateValue) {
          throw new Error(`Missing ${fieldName}`);
        }

        // Handle different date formats
        let momentDate;
        if (typeof dateValue === "string") {
          // Try parsing common date formats
          momentDate = moment(
            dateValue,
            [
              "YYYY-MM-DD",
              "DD/MM/YYYY",
              "MM/DD/YYYY",
              "YYYY-MM-DD HH:mm:ss",
              moment.ISO_8601,
            ],
            true
          );
        } else {
          momentDate = moment(dateValue);
        }

        if (!momentDate.isValid()) {
          throw new Error(`Invalid ${fieldName}: ${dateValue}`);
        }

        return momentDate.format("YYYY-MM-DD");
      };

      let checkInDate, checkOutDate;

      try {
        checkInDate = validateAndFormatDate(
          cachedData.requestData.checkIn,
          "arrival date"
        );
        checkOutDate = validateAndFormatDate(
          cachedData.requestData.checkOut,
          "departure date"
        );
      } catch (dateError) {
        console.error("Date validation error:", dateError);
        await t.rollback();
        return res.status(400).json({
          status: false,
          message: dateError.message,
        });
      }

      // Validate date logic
      if (moment(checkInDate).isAfter(moment(checkOutDate))) {
        await t.rollback();
        return res.status(400).json({
          status: false,
          message: "Check-in date cannot be after check-out date",
        });
      }

      // Generate proper booking date and time
      const bookingDate = moment().format("YYYY-MM-DD");
      const bookingTime = moment().format("YYYY-MM-DD HH:mm:ss");

      // Store payment details
        const paymentInfo = value.payment_method === "wallet" ? {
        gateway: "wallet",
        wallet_transaction_id:walletTransaction.id,
        amount_paid: totalCost,
        currency: req.user.currency,
        payment_date: new Date().toISOString()
      } : {
        gateway: "razorpay",
        order_id: value.razorpay_order_id,
        payment_id: value.razorpay_payment_id,
        signature: value.razorpay_signature,
        amount_paid: totalCost,
        currency: req.user.currency,
        payment_date: new Date().toISOString()
      };


      const paymentType = value.payment_method === "razorpay" ? "online" : value.payment_method;

      const booking = await Booking.create(
        {
          bo_user_id: req.user.id,
          bo_booking_id: bookingId,
          bo_quotation_id: 0,
          bo_child_id: 0,
          bo_from: "Hotel Booking",
          bo_destination: cachedData.hotelName,
          bo_booked_by: "agent",
          bo_fare: totalCost,
          bo_type: "hotel",
          bo_journey_type: "hotel",
          bo_booking_date: bookingDate,
          bo_booking_time: bookingTime,
          bo_currency: req.user.currency,
          bo_full_amount: totalCost,
          bo_commission_amt: 0,
          bo_payment_type: paymentType,
          bo_payment_status: 1,
          bo_partner_ref_id: cachedData?.agent_reference_id || "",
          bo_payment_details: paymentInfo // Store payment details
        },
        { transaction: t }
      );

      const roomDetail = cachedData.room;

      let cancellation_policy = await storageService.getCancellationPolicy(
        cachedData.hotel_id,
        roomDetail.option_id
      );

      // Create hotel booking within transaction
      const normalizeTime = (timeValue) => {
        if (!timeValue) return null;

        const m = moment(timeValue, ["h:mm A", "HH:mm", "HH:mm:ss"], true);
        if (!m.isValid()) return null;

        return m.format("HH:mm:ss"); // DB expects 24h format
      };

      const hotelBooking = await HotelBooking.create(
        {
          bo_id: booking.bo_id,
          hb_hotel_id: cachedData.hotel_id,
          hb_hotel_name: cachedData.hotelName,
          hb_check_in_date: checkInDate,
          hb_check_out_date: checkOutDate,
          hb_room_count: roomDetail.rooms.length,
          hb_guest_names: cachedData.guests || [],
          hb_room_details: roomDetail,
          hb_status: "On request",
          hb_cancel_policy: cancellation_policy,
          hb_hotel_details: cachedData?.hotel_details || {},
          hb_free_cancellation_available: roomDetail.free_cancellation,
          hb_free_cancellation_till: roomDetail.free_cancellation_till,
          hb_hold_available_till: roomDetail.ddt,
          hb_policy: cachedData?.policy ?? [],
          hb_check_in_time: normalizeTime(
            cachedData?.conditions?.checkin_details?.checkin?.checkin_start
          ),
          hb_check_out_time: normalizeTime(
            cachedData?.conditions?.checkin_details?.checkout?.checkout_start
          ),
        },
        { transaction: t }
      );

      let provider_booking_res = null;
      console.log("--------provider--------", cachedData.provider);

      // Handle provider booking logic
      if (roomDetail.hoursBeforeDdt > 24) {
        try {
          if (cachedData.provider == "rezlive") {
            console.log("sending request to provider");
            provider_booking_res = await hotelService.createBooking(
              "rezlive",
              cachedData.pre_booking_id,
              cachedData.hsid,
              booking.bo_booking_id,
              cachedData.requestData.checkIn,
              cachedData.requestData.checkOut,
              cachedData.requestData.guest_nationality,
              cachedData.requestData.country_code,
              cachedData.requestData.destination.id,
              cachedData.provider_hid,
              cachedData.hotelName,
              cachedData.hotel_details.address,
              cachedData.room,
              cachedData.guests
            );

            if (provider_booking_res) {
              // Update booking with Rezlive details within transaction
              await Booking.update(
                {
                  bo_assigned_price: provider_booking_res.booking_price,
                  bo_assigned_currency: provider_booking_res.booking_currency,
                  bo_extra_info: provider_booking_res,
                },
                {
                  where: { bo_id: booking.bo_id },
                  transaction: t,
                }
              );

              // Update hotel booking with provider details within transaction
              await HotelBooking.update(
                {
                  hb_provider_booking_details: provider_booking_res,
                },
                {
                  where: { hb_id: hotelBooking.hb_id },
                  transaction: t,
                }
              );
            } else {
              console.warn("Rezlive booking creation returned null/undefined");
            }

            console.log("provider booking res", provider_booking_res);
          } else if (cachedData.provider == "tripjack") {
            console.log("sending request to tripjack provider");

            const prebooked_rooms = roomDetail.rooms;

            // Validate guest counts
            const totalAdultsRequired = prebooked_rooms.reduce(
              (sum, room) => sum + room.adults,
              0
            );
            const totalChildrenRequired = prebooked_rooms.reduce(
              (sum, room) => sum + room.children,
              0
            );
            const providedAdults = cachedData.guests.filter(
              (guest) => guest.type === "adult"
            ).length;
            const providedChildren = cachedData.guests.filter(
              (guest) => guest.type === "child"
            ).length;

            if (
              providedAdults !== totalAdultsRequired ||
              providedChildren !== totalChildrenRequired
            ) {
              await t.rollback();
              return res.status(422).json({
                status: false,
                message: "Guest count does not match room requirements",
                data: {
                  required: {
                    adults: totalAdultsRequired,
                    children: totalChildrenRequired,
                  },
                  provided: {
                    adults: providedAdults,
                    children: providedChildren,
                  },
                },
              });
            }

            const guestsForRooms = distributeGuestsToRooms(
              cachedData.guests,
              prebooked_rooms
            );

            provider_booking_res = await tripjackProvider.createBooking(
              cachedData.pre_booking_id,
              guestsForRooms,
              null,
              true
            );

            if (provider_booking_res) {
              // Update booking with Tripjack details within transaction
              await Booking.update(
                {
                  bo_extra_info: provider_booking_res,
                },
                {
                  where: { bo_id: booking.bo_id },
                  transaction: t,
                }
              );

              // Update hotel booking with provider details within transaction
              // await HotelBooking.update(
              //   {
              //     hb_provider_booking_details: provider_booking_res,
              //     hb_status: "Confirmed",
              //     hb_supplier_status: "Hold",
              //   },
              //   {
              //     where: { hb_id: hotelBooking.hb_id },
              //     transaction: t,
              //   }
              // );

              // bookingType = "CONFIRMED";
            } else {
              console.warn("Tripjack booking creation returned null/undefined");
            }

            console.log("tripjack provider booking res", provider_booking_res);
          }
        } catch (providerError) {
          console.error("Provider booking error:", providerError);
          // If provider booking fails, rollback everything including payment
          await t.rollback();
          return res.status(500).json({
            status: false,
            message:
              "Booking failed at provider level. Payment has been reversed.",
          });
        }
      }

      // If everything is successful, commit the transaction
      await t.commit();

      const bookingData = {
        bo_booking_id: booking.bo_booking_id,
        guest_name:
          cachedData.guests[0].firstName + " " + cachedData.guests[0].lastName,
        guest_count: cachedData.guests.length - 1,
        bo_destination: booking.bo_destination,
        address: cachedData?.hotel_details?.address ?? "N/A",
        check_in_date: checkInDate,
        check_in_time: hotelBooking.hb_check_in_time,
        check_out_date: checkOutDate,
        check_out_time: hotelBooking.hb_check_out_time,
        room_count: hotelBooking.hb_room_count,
        room_type: hotelBooking.hb_room_details.rooms[0].room_name,
        boardBasis: hotelBooking.hb_room_details.plan,
        agentRefId: booking.bo_partner_ref_id,
        free_cancellation: hotelBooking.hb_free_cancellation_available ?? false,
        cancel_policy: cancellation_policy?.timeline ?? [],
        policy: cachedData?.policy ?? [],
        termsAndConditions: termsAndConditions,
        payment_info: paymentInfo // Include payment info in response
      };

       //send email
      hotelNotificationService.sendBookingCreated({
        bookingType: bookingType,
        data: bookingData,
        email: req.user.email,
      });

      return res.status(200).json({
        status: true,
        message: "Booking created successfully",
        data: {
          booking_id: booking.bo_id,
          hotel_booking_id: hotelBooking.hb_id,
          provider_booking_response: provider_booking_res,
          payment_details: paymentInfo
        },
      });
    }
  } catch (err) {
    console.error("Error in makePayment:", err);

    // Rollback transaction on any error
    try {
      await t.rollback();
    } catch (rollbackError) {
      console.error("Error rolling back transaction:", rollbackError);
    }

    // Return appropriate error message
    let errorMessage = "An error occurred while processing your payment";
    let statusCode = 500;

    // Handle specific error types
    if (err.message && err.message.includes("date")) {
      errorMessage = err.message;
      statusCode = 400;
    } else if (err.name === "SequelizeValidationError") {
      errorMessage = "Validation error in booking data";
      statusCode = 400;
    } else if (err.name === "SequelizeUniqueConstraintError") {
      errorMessage = "Duplicate booking detected";
      statusCode = 409;
    }

    return res.status(statusCode).json({
      status: false,
      message: errorMessage,
    });
  }
};

const updateHotelBooking = async (req, res, next) => {
  try {
    const booking_id = req.params.booking_id;

    const schema = Joi.object({
      hb_check_in_date: Joi.string().isoDate().optional(),
      hb_check_out_date: Joi.string().isoDate().optional(),
      hb_room_count: Joi.number().integer().optional(),
      hb_guest_names: Joi.array()
        .items(
          Joi.object({
            type: Joi.string().valid("adult", "child").required(),
            firstName: Joi.string().min(2).required(),
            lastName: Joi.string().min(2).required(),
            salutation: Joi.when("type", {
              is: "adult",
              then: Joi.string().valid("Mr", "Mrs").required(),
              otherwise: Joi.forbidden(),
            }),
            age: Joi.when("type", {
              is: "child",
              then: Joi.number().min(1).max(17).required(),
              otherwise: Joi.forbidden(),
            }),
          })
        )
        .optional(),
      hb_room_details: Joi.object().optional(),
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      const errors = error.details.map((err) => err.message);
      return res
        .status(422)
        .json({ status: false, message: "Validation failed", data: errors });
    }

    const booking = await Booking.findOne({
      where: { bo_id: booking_id, bo_type: "hotel" },
      include: [{ model: HotelBooking, as: "hotelBooking" }],
    });

    if (!booking || !booking.hotelBooking) {
      return res
        .status(404)
        .json({ status: false, message: "Hotel booking not found" });
    }

    // Perform partial update (only update provided fields)
    await booking.hotelBooking.update(value);

    // Get updated booking
    const updated = await Booking.findOne({
      where: { bo_id: booking_id },
      include: [{ model: HotelBooking, as: "hotelBooking" }],
    });

    return res.status(200).json({
      status: true,
      message: "Hotel booking updated successfully",
      data: updated,
    });
  } catch (err) {
    console.error("Error updating hotel booking:", err);
    next(err);
  }
};

const gethotelBooking = async (req, res, next) => {
  try {
    const schema = Joi.object({
      booking_id: Joi.string().required(),
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      const errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: errors,
      });
    }

    let booking = await Booking.findOne({
      where: {
        bo_id: value.booking_id,
        bo_type: "hotel",
      },
      include: [
        {
          model: HotelBooking,
          as: "hotelBooking",
        },
        {
          attributes: [
            ["user_email","email"],
            ["user_company_name","company_name"],
            ["user_company_phone","company_phone"],
            ["user_legal_city_name","city"],
            ["user_legal_address","address"],
            ["user_legal_address_postcode","postcode"]
          ],
          model: User,
          as: "users",
        },
      ],
    });

    if (booking) {
      booking.setDataValue("terms_condition", termsAndConditions);

      if (booking.hotelBooking.hb_status == "Hold") {
        //create payment link
        let link = await encryptString(booking.bo_id.toString());
        booking.setDataValue("payment_link_token", link);
      }

      return res.status(200).json({
        status: true,
        message: "Booking Found",
        data: booking,
      });
    } else {
      return res.status(200).json({
        status: false,
        message: "Booking not found!",
      });
    }
  } catch (err) {
    console.error("Error fetching hotel list:", err);
    next(err);
  }
};

const gethotelBookingCancellationPolicy = async (req, res, next) => {
  try {
    const schema = Joi.object({
      booking_id: Joi.string().required(),
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      const errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: errors,
      });
    }

    let booking = await Booking.findOne({
      where: {
        bo_id: value.booking_id,
      },
      include: [
        {
          model: HotelBooking,
          as: "hotelBooking",
          require: true,
        },
      ],
    });

    if (booking) {
      //check if its rezlive booking
      if (booking.hotelBooking.hb_provider == "rezlive") {
        let provider_booking_details = booking.hb_provider_booking_details;
        //{"BookingId": "849451", "BookingCode": "REZ68494513", "BookingPrice": "131.04173538225", "BookingStatus": "Confirmed", "BookingCurrency": "AED"}
        if (
          provider_booking_details.BookingId &&
          provider_booking_details.BookingCode
        ) {
          let cancellationPolicy;
          //call provider cancellation policy
          try {
            cancellationPolicy =
              await rezliveProvider.getBookingCancellationPolicy(
                provider_booking_details.BookingId,
                provider_booking_details.BookingCode
              );
            console.log("policy", cancellationPolicy);
          } catch (err) {
            console.error("Error in getCancellationPolicy function:", err);
          }

          // Process currency conversion for rules if they exist
          if (
            cancellationPolicy?.rules &&
            Array.isArray(cancellationPolicy.rules)
          ) {
            const userCurrency = req.user?.currency;

            if (userCurrency) {
              // Use Promise.all for concurrent currency conversions
              const currencyPromises = cancellationPolicy.rules.map(
                async (rule) => {
                  if (rule.currency !== userCurrency && rule.chargeAmount) {
                    try {
                      if (rule.chargeType == "Amount") {
                        const [convertedAmount, currencySymbol] =
                          await Promise.all([
                            convertCurrency(
                              rule.currency,
                              userCurrency,
                              rule.chargeAmount
                            ),
                            getCurrencySymbol(userCurrency),
                          ]);

                        return {
                          ...rule,
                          chargeAmount: convertedAmount,
                          currency: userCurrency,
                          currency_symbol: currencySymbol,
                        };
                      } else {
                        return {
                          ...rule,
                          currency: userCurrency,
                        };
                      }
                    } catch (conversionError) {
                      console.error(
                        "Currency conversion failed for rule:",
                        rule,
                        conversionError
                      );
                      // Return original rule if conversion fails
                      return rule;
                    }
                  }
                  return rule;
                }
              );

              // Wait for all currency conversions to complete
              cancellationPolicy.rules = await Promise.all(currencyPromises);
            }
          }

          console.log("Cancellation policy processed successfully");
          console.log("policy1", cancellationPolicy);

          return res.status(200).json({
            status: true,
            data: cancellationPolicy,
          });
        } else {
          return res.status(200).json({
            status: false,
            message: "Cancellation Policy Not Found",
          });
        }
      } else if (booking.hotelBooking.hb_provider == "tripjack") {
        let refund_amt = 0;
        let deduction_amt = 0;

        if (booking.hotelBooking.hb_status == "On request") {
          let booking_currency = getCurrencySymbol(booking.bo_currency);
          let booking_amt = booking.bo_fare;
          deduction_amt = 0;
          refund_amt = `${booking_currency}${booking_amt}`;
        } else {
        }

        return res.status(200).json({
          status: true,
          message: "Booking Detailss",
          data: {
            refund_amt,
            deduction_amt,
          },
        });
      } else {
        return res.status(200).json({
          status: false,
          message: "No policy found",
        });
      }
    } else {
      return res.status(200).json({
        status: false,
        message: "Booking not found!",
      });
    }
  } catch (err) {
    console.error("Error fetching hotel list:", err);
    next(err);
  }
};

const cancelBooking = async (req, res, next) => {
  try {
    const schema = Joi.object({
      booking_id: Joi.string().required(),
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      const errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: errors,
      });
    }

    // Find the booking
    const booking = await Booking.findOne({
      where: {
        bo_user_id: req.user.id,
        bo_id: value.booking_id,
        bo_type: "hotel",
      },
      include: [
        {
          model: HotelBooking,
          as: "hotelBooking",
        },
      ],
    });

    if (!booking) {
      return res.status(404).json({
        status: false,
        message: "Booking not found!",
      });
    }

    // Update booking status
    booking.bo_status = 3;
    await booking.save();

    // Update HotelBooking status separately
    if (booking.hotelBooking) {
      await HotelBooking.update(
        { hb_status: "Cancelled" },
        { where: { bo_id: booking.bo_id } }
      );
    }

    const bookingData = {
      bo_booking_id: booking.bo_booking_id,
      hb_hotel_voucher_number: booking.hotelBooking.hb_hotel_voucher_number,
      guest_name:
        booking.hotelBooking.hb_guest_names[0].firstName +
        " " +
        booking.hotelBooking.hb_guest_names[0].lastName,
      guest_count: booking.hotelBooking.hb_guest_names.length - 1,
      bo_destination: booking.bo_destination,
      address: booking.hotelBooking?.hb_hotel_details?.address ?? "N/A",
      check_in_date: booking.hotelBooking?.hb_check_in_date,
      check_in_time: booking.hotelBooking.hb_check_in_time,
      check_out_date: booking.hotelBooking?.hb_check_out_date,
      check_out_time: booking.hotelBooking.hb_check_out_time,
      room_count: booking.hotelBooking.hb_room_count,
      room_type: booking.hotelBooking.hb_room_details.rooms[0].room_name,
      boardBasis: booking.hotelBooking.hb_room_details.plan,
      agentRefId: booking.bo_partner_ref_id,
    };

    //send email
    hotelNotificationService.sendBookingCancelled(bookingData, req.user.email);

    //Need to send cancellation email to agent
    return res.status(200).json({
      status: true,
      message: "Booking Cancelled!",
    });
  } catch (err) {
    console.error("Error cancelling booking:", err);
    next(err);
  }
};

const cancelBookingDeduction = async (req, res, next) => {
  try {
    const schema = Joi.object({
      booking_id: Joi.string().required(),
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: error.details.map((el) => el.message),
      });
    }

    // ✅ Fetch booking
    const booking = await Booking.findOne({
      where: { bo_booking_id: value.booking_id },
      include: [
        {
          model: HotelBooking,
          as: "hotelBooking",
          required: true,
        },
      ],
    });

    if (!booking) {
      return res.status(404).json({
        status: false,
        message: "Booking not found",
      });
    }

    const cancelPolicyRaw = booking.hotelBooking.hb_cancel_policy;

    const cancelPolicy =
      typeof cancelPolicyRaw === "string"
        ? JSON.parse(cancelPolicyRaw)
        : cancelPolicyRaw;

    const bookingAmount = parseFloat(booking.bo_fare);
    console.log("---boooking amount--", bookingAmount);
    console.log("c", cancelPolicy);
    const currency = booking.bo_currency || "USD";
    const currency_symbol = getCurrencySymbol(booking.bo_currency);

    let totalDeduction = 0;
    const deductions = [];

    // Updated deduction calculation block
    if (cancelPolicy) {
      const policy =
        typeof cancelPolicy === "string"
          ? JSON.parse(cancelPolicy)
          : cancelPolicy;
      const now = new Date();

      console.log("now", now);

      const applicableRule = policy.timeline.find((rule) => {
        const from = new Date(rule.from);
        const to = new Date(rule.to);
        return now >= from && now <= to;
      });

      if (applicableRule) {
        const ruleAmount = parseFloat(applicableRule.amount);
        totalDeduction += ruleAmount;
        deductions.push({
          amount: `${applicableRule.currency_symbol}${ruleAmount.toFixed(2)}`,
          message: "Cancellation charge from hotel",
        });
      }
    }

    // Add fixed cancellation fee (currently zero)
    const cancellationFee = 0;
    totalDeduction += cancellationFee;
    deductions.push({
      amount: `${currency_symbol || "$"}${cancellationFee.toFixed(2)}`,
      message: "Cancellation charges",
    });

    const refundAmount = bookingAmount - totalDeduction;

    return res.status(200).json({
      status: true,
      message: "Booking cancelled and refund initiated",
      data: {
        deductions: deductions,
        cancellation_fee: cancellationFee,
        total_refund: refundAmount.toFixed(2),
        currency: currency_symbol,
      },
    });
  } catch (error) {
    next(error);
  }
};


const getHotelFromSession = async (req, res, next) => {
  try {
    // Validate request body
    const schema = Joi.object({
      session_id: Joi.string().required(),
      hotel_id: Joi.number().required(),
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      const errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: errors,
      });
    }

    let response = await hotelv2Service.fetchHotelWithPrice(value.session_id,value.hotel_id,req.user);

    return res.status(200).json(response);
  } catch (e) {
    next(e);
  }
};

const getSessionHotelPricing = async (req, res, next) => {
  try {
    // Validate request body
    const schema = Joi.object({
      session_id: Joi.string().required(),
      hotel_id: Joi.number().required(),
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      const errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: errors,
      });
    }

    let response = await hotelv2Service.fetchHotelWithPrice(value.session_id,value.hotel_id,req.user);

    return res.status(200).json(response);
  } catch (e) {
    next(e);
  }
};

const getFeaturedTrendingPopular = async (req, res, next) => {
  try {
    const { type } = req.body;
    const allowedTypes = ["featured", "trending", "popular"];

    const cityId = [82, 188, 764, 514, 44894];

    // Input validation
    if (!allowedTypes.includes(type)) {
      return res.status(400).json({
        status: false,
        message: "Invalid type. Must be one of: featured, trending, popular",
      });
    }

    const redisKey = `hotels:${type}`;

    // Check Redis cache first
    try {
      const cachedData = await client.get(redisKey);
      if (cachedData) {
        cachedData = JSON.parse(cachedData);
        const processedHotels = await Promise.all(
          cachedData.map(async (hotelData) => {
    
            hotelData.price = await convertCurrency(hotelData.currency,req.user.currency,hotelData.price);
            hotelData.currency_symbol = await getCurrencySymbol(req.user.currency);
            hotelData.currency = req.user.currency;
            return hotelData;
          })
        );
        return res.status(200).json({
          status: true,
          message: `${type.charAt(0).toUpperCase() + type.slice(1)} Hotels`,
          data: processedHotels,
        });
      }
    } catch (cacheError) {
      console.error("Redis cache error:", cacheError);
      // Continue with DB query if cache fails
    }

    // Database query
    const hotels = await Hotel.findAll({
      where: {
        [type]: true,
        city_id: {
          [Op.in]: cityId,
        },
      },
      attributes: [
        "id",
        "name",
        "rating",
        "address",
        "address_obj",
        "images",
        "review_rating",
        "review_count",
        "city_id",
        "created_at",
        "updated_at",
        "last_fetched_price",
        "featured",
        "trending",
        "popular",
      ],
      raw:true,

      limit: 30,
    });

    // Process hotels data in parallel for better performance
    const processedHotels = await Promise.all(
      hotels.map(async (hotelData) => {

        // Process currency conversion
        if (hotelData.last_fetched_price) {
          let priceData = hotelData.last_fetched_price;
          if(Array.isArray(priceData)){
            let tj_price = priceData[0];
            console.log("Tj Price",tj_price);
            hotelData.price = await convertCurrency(tj_price.currency,req.user.currency,tj_price.price);
            hotelData.currency_symbol = await getCurrencySymbol(req.user.currency);
            hotelData.currency = req.user.currency;
          }
        }else{
          hotelData.price = 0;
          hotelData.currency_symbol = await getCurrencySymbol(req.user.currency);
          hotelData.currency = req.user.currency;
        }

        // Process and limit images to 5
        if (hotelData.images) {
          try {
            const images =
              typeof hotelData.images === "string"
                ? JSON.parse(hotelData.images)
                : hotelData.images;

            if (Array.isArray(images)) {
              hotelData.images = images.slice(0, 5);
            } else {
              console.warn("Images data is not an array:", images);
              hotelData.images = [];
            }
          } catch (error) {
            console.error("Error parsing images JSON:", error);
            hotelData.images = [];
          }
        } else {
          hotelData.images = [];
        }

        console.log("Hotel Data",hotelData);

        return hotelData;
      })
    );
    

    // Cache the processed data
    try {
      await client.set(redisKey, JSON.stringify(processedHotels), {
        EX: 3600, // 1 hour cache
      });
    } catch (cacheError) {
      console.error("Failed to cache data:", cacheError);
      // Don't fail the request if caching fails
    }

    return res.status(200).json({
      status: true,
      message: `${type.charAt(0).toUpperCase() + type.slice(1)} Hotels`,
      data: processedHotels,
    });
  } catch (error) {
    console.error(
      `Error fetching ${req.query.type || "unknown"} hotels:`,
      error
    );
    next(error);
  }
};
module.exports = {
  destinationSearch,
  hotelListing,
  hotelDetails,
  preBooking,
  createPayment,
  getPaymentSession,
  makePayment,
  gethotelBooking,
  cancelBooking,
  cancelBookingDeduction,
  getCancellationPolicy,
  updateHotelBooking,
  gethotelBookingCancellationPolicy,
  holdBooking,
  sessionHotelSearch,
  getHotelFromSession,
  getSessionHotelPricing,
  getFeaturedTrendingPopular,
  streamPriceUpdates,
  getPaginatedHotels,
  rooms
};
