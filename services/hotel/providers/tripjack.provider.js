const axios = require('axios');
const moment = require('moment');

class TripjackProvider {
    constructor() {
        this.baseUrl = process.env.TRIPJACK_BASE_URL;
        this.apiKey = process.env.TRIPJACK_API_KEY;
        this.deliveryInfo = {
            emails: ["ronakonline1@gmail.com"],
            contacts: ["9265074781"],
            code: ["+91"]
        }
    }

    async searchPricing(checkIn, checkOut, hotelIds, rooms, guestNationality) {
        try {

            //format dates
            let formattedCheckIn = moment(checkIn, "DD/MM/YYYY").format("YYYY-MM-DD");
            let formattedCheckoutDate = moment(checkOut, "DD/MM/YYYY").format("YYYY-MM-DD");
            const requestBody = {
                searchQuery: {
                    checkinDate: formattedCheckIn,
                    checkoutDate: formattedCheckoutDate,
                    roomInfo: rooms.map(room => ({
                        numberOfAdults: room.adults || 1,
                        numberOfChild: room.children || 0,
                        childAge: room.childAges || []
                    })),
                    searchCriteria: {
                        nationality: guestNationality,
                        currency: "INR"
                    },
                    searchPreferences: {
                        hids: hotelIds,
                        fsc: true
                    }
                },
                sync: true
            };

            console.log("request body", JSON.stringify(requestBody), `${this.baseUrl}/hotel-searchquery-list`, this.apiKey);

            // const response = await axios.post(`${this.baseUrl}/hotel-searchquery-list`, requestBody, {
            //     headers: {
            //         'Content-Type': 'application/json',
            //         'apikey': this.apiKey
            //     }
            // });

            const response = await axios.post("https://staging.leamigo.com/proxy",{
                path:`${this.baseUrl}/hotel-searchquery-list`,
                data:requestBody
            })

            console.log("res", response.data);

            if (response.data && response.data.status.success == true) {
                let hpricings = response.data.searchResult.his;
                let pricings = [];

                for (const el of hpricings) {
                    let obj = {
                        hotelId: el.uid,
                        hsid: el.id
                    };

                    if (el.ops && el.ops.length > 0) {
                        obj.price = el.ops[0].tp;
                        pricings.push(obj);
                    }
                }

                console.log("filtered pricing", pricings);

                return pricings;
            } else {
                return [];
            }

        } catch (error) {
            console.log(error.response.data);
            if (error.response?.data) {
                const apiError = error.response.data;
                const errorMessages = apiError.errors?.map(err => err.message || err).join(', ') ||
                    `${error.response.status} - ${JSON.stringify(apiError)}`;
                throw new Error(`Tripjack API Error: ${errorMessages}`);
            }
            throw new Error(`Failed to fetch hotel details: ${error.message}`);
            return [];

        }
    }

    normalizePlanString (str) {
        if (!str || typeof str !== 'string') {
            return '';
        }

        return str
            .replace(/\s+/g, '') // Remove all spaces
            .replace(/[_-]/g, '') // Remove underscores and hyphens
            .toLowerCase() // Convert to lowercase
            .replace(/^./, char => char.toUpperCase()); // Capitalize first letter only
    }

    async getHotelDetails(hotelSearchId) {
        try {
            // const response = await axios.post(`${this.baseUrl}/hotelDetail-search`,
            //     { id: hotelSearchId },
            //     {
            //         headers: {
            //             'Content-Type': 'application/json',
            //             'apikey': this.apiKey
            //         }
            //     }
            // );

            const response = await axios.post("https://staging.leamigo.com/proxy",{
                path:`${this.baseUrl}/hotelDetail-search`,
                data:{id:hotelSearchId}
            })

            console.log("tripjack response", JSON.stringify(response.data));
            if (!response.data?.hotel) return null;

            const hotelData = response.data.hotel;
            const hotelDetails = {
                id: hotelData.id,
                name: hotelData.name,
                propertyType: hotelData.pt,
                images: hotelData.img?.filter(el => el.sz == "Standard").map(el => el.url) || [],
                options: [],
                filters: []
            };

            // Sets to track unique filters
            const planFilters = new Set();
            const roomFilters = new Set();

            // Extract options
            if (hotelData.ops?.length > 0) {
                hotelDetails.options = hotelData.ops.map(option => {
                    // Helper function to get meal plan includes
                    const getMealPlanIncludes = (mealPlan, freeCancellation) => {
                        const includes = [];

                        // Normalize meal plan text - remove spaces, hyphens, underscores and convert to lowercase
                        const normalizedMealPlan = mealPlan?.toLowerCase()
                            .replace(/[\s\-_]+/g, '') || '';

                        

                        // Add meal plan object based on type
                        if (normalizedMealPlan.includes('fullboard')) {
                            includes.push({ type: "meal", value: "Breakfast lunch dinner included", sign: true });
                        } else if (normalizedMealPlan.includes('halfboard')) {
                            includes.push({ type: "meal", value: "Breakfast lunch/dinner included", sign: true });
                        } else if (normalizedMealPlan.includes('breakfast')) {
                            includes.push({ type: "meal", value: "Breakfast included", sign: true });
                        } else if (normalizedMealPlan.includes('roomonly')) {
                            includes.push({ type: "meal", value: "Meals not included", sign: false });
                        }

                        // Add cancellation policy object
                        if (freeCancellation) {
                            const cancellationDate = option.cnp?.pd?.[0]?.tdt;

                            if (cancellationDate) {
                                // Format the date properly
                                const formattedDate = new Date(cancellationDate).toLocaleDateString('en-US', {
                                    year: 'numeric',
                                    month: 'short',
                                    day: 'numeric'
                                });
                                includes.push({ type: "cancellation", value: `Free cancellation till ${formattedDate}`, sign: true });
                            } else {
                                includes.push({ type: "cancellation", value: "Free cancellation", sign: true });
                            }
                        } else {
                            includes.push({ type: "cancellation", value: "Not Refundable", sign: false });
                        }

                        return includes;
                    };

                    const formatCancellationPolicy = (policy) => {
                        //console.log("policy details",policy);
                        if (!policy) {
                            return null
                        }
                        let policy_arr = {
                            free_cancellation: policy.ifra,
                            description: policy?.scnp,
                            timeline: []
                        };
                        policy_arr.timeline = policy.pd.map(el => {
                            return {
                                from: el.fdt,
                                to: el.tdt,
                                amount: el.am,
                                currency: "INR",
                                type: "amount"
                            }
                        });

                        console.log("policy arr", policy_arr);
                        return policy_arr
                    }
                    // Calculate new ddt (1 day earlier) and hours before it
                    let newDdt = null;
                    let hoursBeforeDdt = null;

                    if (option?.ddt) {
                        const date = new Date(option.ddt);
                        date.setDate(date.getDate() - 1);
                        newDdt = date.toISOString().slice(0, 16); // Keep as string format like "2025-08-01T12:00"

                        // Calculate hours between now and the new ddt
                        const now = new Date();
                        const timeDifference = date - now;
                        hoursBeforeDdt = Math.floor(timeDifference / (1000 * 60 * 60));
                    }

                    return {
                        option_id: option.id,
                        price: option.tp,
                        data_mandatory: {
                            passport_required: option.ipm,
                            pan_required: option.ipr
                        },
                        rooms: option.ris?.filter(room => {
                            return room.srn && room.srn.trim() &&
                                room.mb && room.mb.toLowerCase() !== 'none';
                        }).map(room => {
                            const roomKey = this.normalizeToKey(room.srn);
                            const planKey = this.normalizeToKey(this.normalizePlanString(room.mb));
                            // Add to filter sets
                            roomFilters.add(JSON.stringify({ key: roomKey, value: room.srn }));
                            planFilters.add(JSON.stringify({ key: planKey, value: this.normalizePlanString(room.mb) }));
                            return {
                                room_id: room.id,
                                room_name: room.srn,
                                room_key: roomKey,
                                adults: room.adt,
                                children: room.chd,
                                mealPlan: room.mb,
                                mealPlan_includes: getMealPlanIncludes(room.mb, option.cnp?.ifra),
                                price: room.tp,
                                room_images: room.imgs,
                                additional_details: {
                                    view: room.radi?.vi,
                                    beds: room.radi?.bds,
                                    area: room.radi?.ar,
                                    facilities: room.rexb?.BENEFIT?.[0]?.values || []
                                },
                            };
                        }) || [],
                        free_cancellation: option.cnp?.ifra,
                        cancellation_policy: formatCancellationPolicy(option?.cnp ?? null),
                        ddt: newDdt, // This will be 1 day earlier than original
                        hoursBeforeDdt: hoursBeforeDdt // Hours between now and the new ddt
                    };
                }).filter(option => option.rooms.length > 0); // Remove options with no valid rooms

                // Group options by room characteristics
                hotelDetails.options = this.groupOptionsByRoom(hotelDetails.options);

                // Generate filters from Sets
                hotelDetails.filters = [
                    {
                        type: "plan",
                        options: Array.from(planFilters).map(filter => JSON.parse(filter))
                    },
                    {
                        type: "room",
                        options: Array.from(roomFilters).map(filter => JSON.parse(filter))
                    }
                ];

                hotelDetails.filters[0].options.push({
                    key: "free_cancellation",
                    value: "free cancellation"
                })
            }

            return hotelDetails;
        } catch (error) {
            console.log("error in scrap", error);
            if (error.response?.data) {
                const apiError = error.response.data;
                const errorMessages = apiError.errors?.map(err => err.message || err).join(', ') ||
                    `${error.response.status} - ${JSON.stringify(apiError)}`;
                throw new Error(`Tripjack API Error: ${errorMessages}`);
            }
            throw new Error(`Failed to fetch hotel details: ${error.message}`);
        }
    }

    // Single normalize function for both room names and plan names
    normalizeToKey(name) {
        console.log("Name",name);
        return name?.toLowerCase()
            .replace(/[^a-z0-9]/g, '_')
            .replace(/_+/g, '_')
            .replace(/^_|_$/g, '') || 'unknown';
    }

    groupOptionsByRoom(options) {
        const groups = {};

        options.forEach(option => {
            // Create room signature based on room characteristics (excluding meal plan and price)
            const roomSignature = option.rooms.map(room =>
                JSON.stringify({
                    room_name: room.room_name,
                    adults: room.adults,
                    children: room.children,
                    view: room.additional_details?.view || [],
                    beds: room.additional_details?.beds || []
                })
            ).sort().join('|');

            if (!groups[roomSignature]) {
                groups[roomSignature] = {
                    rooms: option.rooms.map(room => ({
                        room_name: room.room_name,
                        room_key: room.room_key,
                        adults: room.adults,
                        children: room.children,
                        room_images: room.room_images,
                        additional_details: room.additional_details
                    })),
                    total_adults: option.rooms.reduce((sum, room) => sum + parseInt(room.adults, 10), 0),
                    total_children: option.rooms.reduce((sum, room) => sum + parseInt(room.children, 10), 0),
                    mealPlans: []
                };
            }

            // Add meal plan option for this room configuration
            groups[roomSignature].mealPlans.push({
                option_id: option.option_id,
                plan: option.rooms[0].mealPlan, // Assuming all rooms in option have same meal plan
                plan_key: this.normalizeToKey(this.normalizePlanString(option.rooms[0].mealPlan)),
                price: option.price,
                currency: "INR",
                data_mandatory: option.data_mandatory,
                free_cancellation: option.free_cancellation,
                free_cancellation_till: option.free_cancellation ? option.cancellation_policy.timeline[0]?.to : null,
                cancellation_policy: option.cancellation_policy,
                mealPlan_includes: option.rooms[0].mealPlan_includes,
                ddt: option.ddt,
                hoursBeforeDdt: option.hoursBeforeDdt
            });
        });

        // Convert to array and sort meal plans by price
        return Object.values(groups).map(group => ({
            ...group,
            mealPlans: group.mealPlans.sort((a, b) => a.price - b.price)
        }));
    }

    async getCancellationPolicy(hotelId, optionId) {
        try {
            const requestBody = {
                id: hotelId,
                optionId: optionId
            };


            console.log("request body", requestBody);

            // const response = await axios.post(`${this.baseUrl}/hotel-cancellation-policy`, requestBody, {
            //     headers: {
            //         'Content-Type': 'application/json',
            //         'apikey': this.apiKey
            //     }
            // });

            const response = await axios.post("https://staging.leamigo.com/proxy",{
                path:`${this.baseUrl}/hotel-cancellation-policy`,
                data:requestBody
            })

            let policy = null;
            if (response.data?.status?.success) {
                policy = {
                    free_cancellation: response.data?.cancellationPolicy?.ifra,
                    timeline: []
                }

                for (let po of response.data?.cancellationPolicy?.pd) {
                    policy.timeline.push({
                        from: po.fdt,
                        to: po.tdt,
                        amount: po.am,
                        currency: "INR"
                    })
                }
            }
            return policy;

        } catch (error) {
            console.log("error", error);
            throw new Error("tripjack service error");
            return [];

        }
    }

    async preBooking(hotelSearchId, option_id) {
        try {
            console.log("pauyload", hotelSearchId, option_id);
               
            // const requestBody = {
            //     hotelId:hotelSearchId,
            //     option_id:option_id
            // }

            // console.log("request body", requestBody);
                
            // const response = await axios.post(`${this.baseUrl}/hotel-review`,
            //     {
            //         hotelId: hotelSearchId,
            //         optionId: option_id
            //     },
            //     {
            //         headers: {
            //             'Content-Type': 'application/json',
            //             'apikey': this.apiKey
            //         }
            //     }
            // );

             const response = await axios.post("https://staging.leamigo.com/proxy",{
                path:`${this.baseUrl}/hotel-review`,
              data: {
                 hotelId: hotelSearchId,
                optionId: option_id
            }
            })
            

            if (!response.data) return null;

            const preBookingDetails = response.data;

            console.log("prebooking res", JSON.stringify(preBookingDetails));

            if (preBookingDetails.hInfo) {
                let formated_response = {
                    pre_booking_id: preBookingDetails.bookingId,
                    before_price: preBookingDetails.hInfo.ops[0].tp,
                    after_price: preBookingDetails.hInfo.ops[0].tp,
                    difference: 0,
                    checkin_details: {
                        checkin: {
                            checkin_start: preBookingDetails.hInfo?.checkInTime?.beginTime || null,
                            checkin_end: preBookingDetails.hInfo?.checkInTime?.endTime || null,
                        },
                        checkout: {
                            checkout_start: preBookingDetails.hInfo?.checkOutTime?.beginTime || null,
                            checkout_end: preBookingDetails.hInfo?.checkOutTime?.endTime || null,
                        }
                    },
                    currency: "INR",
                    inst: preBookingDetails.hInfo?.ops ? preBookingDetails.hInfo.ops[0].inst : null,
                    policy: preBookingDetails.hInfo?.inst || [],
                    soldout: false,
                    isBA: preBookingDetails?.conditions?.isBA ?? false
                }
                if (preBookingDetails.alerts) {
                    let sold_out = preBookingDetails.alerts.find(el => el.type == "SOLDOUT")
                    if (sold_out) {
                        formated_response.soldout = true;
                    }

                }
                if (preBookingDetails.errors) {
                    formated_response.soldout = true;
                }
                return formated_response;

            } else {
                return null;
            }

        } catch (error) {
            console.log(error.response.data);
            if (error.response?.data) {
                const apiError = error.response.data;
                const errorMessages = apiError.errors?.map(err => err.message || err).join(', ') ||
                    `${error.response.status} - ${JSON.stringify(apiError)}`;
                throw new Error(`Tripjack API Error: ${errorMessages}`);
            }
            throw new Error(`Failed to fetch hotel details: ${error.message}`);
        }
    }

    async createBooking(bookingId, roomTravellerInfo, paymentInfos, holdBooking = false) {
        try {

            // let resObj = {
            //     provider: "tripjack",
            //     booking_id: "TJHOLDBOOKING123",
            //     confirmation_number: "12345",
            //     status: "confirmed",
            //     //total_amount: paymentInfos[0]?.amount || null
            // }
            // return resObj;

            let request_payload = {
                bookingId: bookingId,
                roomTravellerInfo: roomTravellerInfo,
                deliveryInfo: this.deliveryInfo,
                type: "HOTEL",

            }

            if (holdBooking == false) {
                request_payload.paymentInfos = paymentInfos
            }

            console.log("---------Route------", `${this.baseUrl}/hotel/book`)

            // const response = await axios.post(`https://api.tripjack.com/oms/v1/hotel/book`,
            //     request_payload,
            //     {
            //         headers: {
            //             'Content-Type': 'application/json',
            //             'apikey': this.apiKey
            //         }
            //     }
            // );

             const response = await axios.post("https://staging.leamigo.com/proxy",{
                path:`${this.baseUrl}/hotel/book`,
                data: request_payload
            })

            console.log("Response data", JSON.stringify(response.data));
            if (!response.data) return null;

            const bookingDetails = response.data;

            if (bookingDetails.status?.success) {
                let resObj = {
                    provider: "tripjack",
                    booking_id: bookingDetails.bookingId,
                    confirmation_number: bookingDetails.confirmationNumber || bookingDetails.bookingId,
                    status: bookingDetails.status.success ? "confirmed" : "failed",
                    //total_amount: paymentInfos[0]?.amount || null
                }
                return resObj;
            } else {
                return null;
            }
        } catch (error) {
            if (error.response?.data) {
                const apiError = error.response.data;
                const errorMessages = apiError.errors?.map(err => err.message || err).join(', ') ||
                    `${error.response.status} - ${JSON.stringify(apiError)}`;
                throw new Error(`Tripjack API Error: ${errorMessages}`);
            }
            throw new Error(`Failed to create hotel booking: ${error.message}`);
        }
    }

    async getHotels(next = null) {
        try {
            const requestBody = {
            };

            if (next) {
                requestBody.next = next;
            }

            console.log("request body", requestBody);

            // const response = await axios.post(`${this.baseUrl}/fetch-static-hotels`, requestBody, {
            //     headers: {
            //         'Content-Type': 'application/json',
            //         'apikey': this.apiKey
            //     }
            // });
               const response = await axios.post("https://staging.leamigo.com/proxy",{
                path:`${this.baseUrl}/fetch-static-hotels`,
                data: requestBody
            })
            return response.data

        } catch (error) {
            console.log("error", error);
            throw new Error("tripjack service error");
            return [];

        }
    }

    async getBookingDetails(booking_id) {
        try {
            const requestBody = {
                bookingId: booking_id
            };


            console.log("request body", requestBody);

            // const response = await axios.post(`${this.baseUrl}/booking-details`, requestBody, {
            //     headers: {
            //         'Content-Type': 'application/json',
            //         'apikey': this.apiKey
            //     }
            // });

             const response = await axios.post("https://staging.leamigo.com/proxy",{
                path:`${this.baseUrl}/booking-details`,
                data: requestBody
            })

            let policy = null;
            if (response.data?.status?.success) {
                policy = {
                    free_cancellation: response.data?.itemInfos?.HOTEL?.hInfo?.ops[0]?.cnp.ifra,
                    timeline: []
                }

                for (let po of response.data?.itemInfos?.HOTEL?.hInfo?.ops[0]?.cnp?.pd) {
                    policy.timeline.push({
                        from: po.fdt,
                        to: po.tdt,
                        amount: po.am,
                        currency: "INR"
                    })
                }
            }
            return policy;

        } catch (error) {
            console.log("error", error);
            throw new Error("tripjack service error");
            return [];

        }
    }

}

module.exports = new TripjackProvider()