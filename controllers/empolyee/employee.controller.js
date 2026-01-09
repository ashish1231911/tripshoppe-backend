
const User = require("../../models/users")
const Booking = require("../../models/booking")
const bcrypt  = require("bcrypt");
const {v4:uuidv4} = require("uuid")
const {Op} = require("sequelize");
const Group = require("../../models/groups");
const { sequelize } = require("../../models");
const { generateFileName, uploadFile } = require("../../helpers/file.helper");
const Company = require("../../models/company");
const Report = require("../../models/reports");
const Support = require("../../models/support");
const WalletTransaction = require("../../models/wallet_transaction");
const Wallet = require("../../models/wallet");
const Joi = require("joi");






const getEmployeeWithBookings = async (req, res, next) => {
    try {
        const loggedInUserId = req.user.id;

        if (!loggedInUserId) {
            return res.status(400).json({
                success: false,
                message: "User ID is required",
            });
        }

        // Check if user is either admin OR employee with HR designation
        const user = await User.findOne({
            where: {
                user_id: loggedInUserId,
                [Op.or]: [
                    { user_role: "admin" },
                    { 
                        user_role: "employee",
                        user_designation: "hr"
                    }
                ]
            }
        });

        if (!user) {
            return res.status(403).json({
                success: false,
                message: "Access denied. Admin or HR privileges required.",
            });
        }

        // **BUILD DIFFERENT QUERY BASED ON ROLE**
        const isAdmin = user.user_role === "admin";
        
        let employeeQuery = {
            where: {},
            attributes: [
                "user_id",
                "user_fname",
                "user_lname",
                "user_email",
                "user_phone_no",
                "user_role",
                "user_designation",
                "user_parent_agent_id",
                "user_account_status",
                "user_city_name",
                "created_at"
            ],
            include: [
                {
                    model: Booking,
                    as: "bookings",
                    attributes: [
                        "bo_id",
                        "bo_booking_id",
                        "bo_service_booking_id",
                        "bo_quotation_id",
                        "bo_child_id",
                        "bo_type",
                        "bo_journey_type",
                        "bo_booking_date",
                        "bo_booking_time",
                        "bo_return_date",
                        "bo_return_time",
                        "bo_from",
                        "bo_destination",
                        "bo_city",
                        "bo_fare",
                        "bo_extra_info",
                        "bo_currency",
                        "bo_assigned_price",
                        "bo_assigned_currency",
                        "bo_status",
                        "bo_payment_status",
                        "bo_guest_name",
                        "bo_guest_email",
                        "bo_guest_phone",
                        "bo_passenger_count",
                        "bo_booked_by",
                        "createdAt"
                    ],
                    order: [["bo_id", "DESC"]]
                }
            ],
            order: [["user_id", "DESC"]]
        };

        if (isAdmin) {
            // **ADMIN: See ALL employees (including HR)**
            employeeQuery.where = {
                user_role: "employee"  // Get all employees regardless of parent
            };
        } else {
            // **HR: See only employees they added**
            employeeQuery.where = {
                user_parent_agent_id: loggedInUserId,
                user_role: "employee"
            };
        }

        // Fetch employees based on the query
        const employees = await User.findAll(employeeQuery);

        if (!employees || employees.length === 0) {
            return res.status(200).json({
                success: true,
                message: "No employees found under this user",
                user_id: loggedInUserId,
                user_name: `${user.user_fname} ${user.user_lname}`,
                user_role: user.user_role,
                user_designation: user.user_designation || null,
                employee_count: 0,
                total_bookings: 0,
                data: [],
            });
        }

        const formattedData = employees.map((employee) => {
            const employeeData = employee.toJSON();

            return {
                user_id: employeeData.user_id,
                employee_name: `${employeeData.user_fname} ${employeeData.user_lname}`,
                first_name: employeeData.user_fname,
                last_name: employeeData.user_lname,
                email: employeeData.user_email,
                phone: employeeData.user_phone_no,
                role: employeeData.user_role,
                designation: employeeData.user_designation,
                account_status: employeeData.user_account_status,
                user_parent_agent_id: employeeData.user_parent_agent_id,
                user_city: employeeData.user_city_name,
                e_created_at: employeeData.created_at,
                total_bookings: employeeData.bookings?.length || 0,
                bookings: employeeData.bookings?.map((booking) => ({
                    booking_id: booking.bo_id,
                    bo_booking_id: booking.bo_booking_id,
                    service_booking_id: booking.bo_service_booking_id,
                    quotation_id: booking.bo_quotation_id,
                    child_id: booking.bo_child_id,
                    booking_type: booking.bo_type,
                    journey_type: booking.bo_journey_type,
                    booking_date: booking.bo_booking_date,
                    booking_time: booking.bo_booking_time,
                    return_date: booking.bo_return_date,
                    return_time: booking.bo_return_time,
                    from: booking.bo_from,
                    destination: booking.bo_destination,
                    city_id: booking.bo_city,
                    city_name: booking.city?.ci_name || booking?.bo_extra_info?.city,
                    fare: booking.bo_fare,
                    currency: booking.bo_currency,
                    assigned_price: booking.bo_assigned_price,
                    assigned_currency: booking.bo_assigned_currency,
                    status: booking.bo_status,
                    payment_status: booking.bo_payment_status,
                    payment_status_text: booking.bo_payment_status,
                    guest_name: booking.bo_guest_name,
                    guest_email: booking.bo_guest_email,
                    guest_phone: booking.bo_guest_phone,
                    passenger_count: booking.bo_passenger_count,
                    booked_by: booking.bo_booked_by,
                    created_at: booking.createdAt,
                })) || []
            };
        });

        // Calculate total bookings across all employees
        const totalBookings = formattedData.reduce(
            (sum, emp) => sum + emp.total_bookings,
            0
        );

        return res.status(200).json({
            success: true,
            user_id: loggedInUserId,
            user_name: `${user.user_fname} ${user.user_lname}`,
            user_role: user.user_role,
            user_designation: user.user_designation || null,
            employee_count: formattedData.length,
            total_bookings: totalBookings,
            data: formattedData,
        });

    } catch (error) {
        console.error("Error in getEmployeeWithBookings:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch employees with bookings",
            error: error.message,
        });
    }
};


const getEmployees = async (req, res, next) => {
  try {
    const loggedInUserId = req.user.id;
    const loggedInUserRole = req.user.user_role; // 🔹 get role

    // 🔹 base condition
    const whereCondition = {
      user_role: "employee",
    };

    // 🔹 if NOT admin → restrict to own employees
    if (loggedInUserRole !== "admin") {
      whereCondition.user_parent_agent_id = loggedInUserId;
    }

    const employees = await User.findAll({
      where: whereCondition,
      attributes: [
        "user_id",
        "user_fname",
        "user_lname",
        "user_email",
        "user_phone_no",
        "user_personal_email",
        "user_personal_number",
        "user_gender",
        "user_designation",
        "user_image",
        "user_parent_agent_id",
        "created_at",
      ],
      order: [["created_at", "DESC"]],
    });

    return res.status(200).json({
      success: true,
      data: employees.map((emp) => ({
        id: emp.user_id,
        name: `${emp.user_fname} ${emp.user_lname}`,
        emailId: emp.user_email,
        number: emp.user_phone_no,
        personalEmail: emp.user_personal_email,
        whatsappNumber: emp.user_personal_number,
        gender: emp.user_gender,
        designation: emp.user_designation,
        avatar: emp.user_image || null,
        headId: emp.user_parent_agent_id,
      })),
    });
  } catch (error) {
    console.error("Error in getEmployees:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch employees",
    });
  }
};

const addEmployee = async (req, res, next) => {
  try {
    const loggedInUserId = req.user.id;
    const {
      first_name,
      last_name,
      gender,
      contact_number,
      whatsapp_number,
      company_email,
      personal_email,
      photo_url,
      designation,
      group_id
    } = req.body;

    // Validate required fields
    if (!first_name || !last_name) {
      return res.status(400).json({
        success: false,
        message: "Employee name or first name and last name are required",
      });
    }

    if (!contact_number) {
      return res.status(400).json({
        success: false,
        message: "Contact number is required",
      });
    }

    if (!company_email) {
      return res.status(400).json({
        success: false,
        message: "Company email is required",
      });
    }

    if (!designation || typeof designation !== "string") {
      return res.status(400).json({
        success: false,
        message: "Designation is required",
      });
    }

     // **NORMALIZE AND VALIDATE EMAIL** - trim whitespace and convert to lowercase
    const normalizedEmail = company_email.trim().toLowerCase();

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address",
      });
    }


  // **NORMALIZE DESIGNATION** - trim whitespace and convert to lowercase
    const normalizedDesignation = designation.trim().toLowerCase();



    // Check if requester exists and has permission
    const requester = await User.findOne({
      where: {
        user_id: loggedInUserId,
      },
    });

    if (!requester) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Authorization check
    const isAdmin = requester.user_role === "admin";
    const isHRWithPermission =
      requester.user_role === "employee" &&
     requester.user_designation && 
      requester.user_designation.trim().toLowerCase() === "hr";

    if (!isAdmin && !isHRWithPermission) {
      return res.status(403).json({
        success: false,
        message: "Access denied. Admin or authorized HR privileges required.",
      });
    }

    // Check if email already exists
    const existingUser = await User.findOne({
      where: {
        user_email: normalizedEmail,
      },
    });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "Email already exists",
      });
    }


// Validate group_id if provided
let groupPolicies = null;

    if (group_id) {
      const group = await Group.findOne({
        where: {
          group_id: group_id,
        },
      });

      if (!group) {
        return res.status(404).json({
          success: false,
          message: "Selected group does not exist",
        });
      }


      groupPolicies = group.policies || {}
    }

    


    const defaultPassword = "12345678";
    const hashedPassword = await bcrypt.hash(defaultPassword, 10);

    // **USE NORMALIZED DESIGNATION FOR COMPARISON**
    const canAddEmployees = normalizedDesignation === "hr";


    let employeePhotoUrl = photo_url || null;



   const file = req.file;
    if (file) {
      try {
        const uniqueFileName = generateFileName(file.originalname);

        const uploadFileResponse = await uploadFile(
          `user_photo/${loggedInUserId}/employee/${uniqueFileName}`,
          file.buffer,
          file.mimetype,
        );
    
        if (uploadFileResponse?.status === true) {
          // Extract the URL from the upload response
          employeePhotoUrl = uploadFileResponse.url || 
                            uploadFileResponse.fileUrl || 
                            uploadFileResponse.data?.url ||
                            uploadFileResponse.Location; // For AWS S3
        }
      } catch (uploadError) {
        console.error("File upload error:", uploadError);
      }
    }

    // Create new employee with user_can_add_employees set to true if designation is "hr"
    const newEmployee = await User.create({
      user_fname: first_name,
      user_lname: last_name,
      user_email: normalizedEmail,
      user_phone_no: contact_number,
      user_password: hashedPassword,
      user_role: "employee",
      user_parent_agent_id: loggedInUserId,
      user_account_status: "pending",
      user_gender: gender || null,
      user_image: employeePhotoUrl,
      user_designation: designation,
      user_personal_email: personal_email,
      user_personal_number: whatsapp_number,
      user_can_add_employee: canAddEmployees ? true : false,
      user_group_id:group_id || null,
      user_policy:groupPolicies  

    });

    return res.status(201).json({
      success: true,
      message: "Employee added successfully",
      data: {
        user_id: newEmployee.user_id,
        employee_name: `${newEmployee.user_fname} ${newEmployee.user_lname}`,
        email: newEmployee.user_email,
        phone: newEmployee.user_phone_no,
        designation: newEmployee.user_designation,
        group_id:newEmployee.user_group_id,
        policies:newEmployee.user_policy,
         photo_url: newEmployee.user_image 
     // Send this via email in production
      },
    });
  } catch (error) {
    console.error("Error in addEmployee:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to add employee",
      error: error.message,
    });
  }
};







const createGroup = async (req, res, next) => {
    try {
        const loggedInUserId = req.user.id;
       
        const {group_name, group_type, policies} = req.body;
        
        // Validate group name
        if(!group_name || group_name.trim() === ''){
            return res.status(400).json({
                success: false,
                message: "Group name is required"
            });
        }
        
        // Check if group name already exists
        const existingGroup = await Group.findOne({
            where: {
                group_name: group_name.trim()
            }
        });
        
        if(existingGroup){
            return res.status(400).json({
                success: false,
                message: "Group name already exists"
            });
        }
       
        // Validate policies if provided
        const validServices = ['hotel', 'transfer', 'insurance', 'flight', 'rental', 'esim', 'ferry'];
        
        if(policies && Object.keys(policies).length > 0){
            for(const [service, policy] of Object.entries(policies)){
                // Check if service is valid
                if(!validServices.includes(service)){
                    return res.status(400).json({
                        success: false,
                        message: `Invalid service: ${service}. Valid services are: ${validServices.join(', ')}` 
                    });
                }
                
                // Validate policy structure - MOVED INSIDE THE LOOP
                if (typeof policy.is_allowed !== 'boolean') {
                    return res.status(400).json({
                        success: false,
                        message: `Invalid is_allowed value for ${service}. Must be true or false`
                    });
                }
                
                if (typeof policy.price_limit !== 'number' || policy.price_limit < 0) {
                    return res.status(400).json({
                        success: false,
                        message: `Invalid price_limit for ${service}. Must be a positive number`
                    });
                }
            }
        }
        
        // Create the new group
        const newGroup = await Group.create({
            group_name: group_name.trim(),
            group_type: group_type || 'custom',
            policies: policies || {},
            created_by: loggedInUserId
        });
        
        return res.status(201).json({
            success: true,
            message: "Group created successfully",
            data: {
                group_id: newGroup.group_id,
                group_name: newGroup.group_name,
                group_type: newGroup.group_type,
                policies: newGroup.policies,
                created_at: newGroup.created_at
            }
        });
         
    } catch (error) {
        console.error("Error in createGroup:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to create group",
            error: error.message
        });
    }
};





const getGroupDetails = async (req, res, next) => {
  try {
    const loggedInUserId = req.user.id;

    const {group_id} = req.params;

    if(!group_id || group_id.trim() === ''){
       return res.status(400).json({
                success: false,
                message: "Group ID is required"
            });
    }

    const group = await Group.findOne({
      where:{
        group_id:group_id
      }
    })

    if (!group) {
            return res.status(404).json({
                success: false,
                message: "Group not found"
            });
        }

    if(group.created_by !== loggedInUserId){
       return res.status(403).json({
                success: false,
                message: "You don't have permission to view this group"
            });
        }

    // Count members in this group
    const memberCount = await User.count({
      where: { user_group_id: group.group_id }
    });

    // Get all members in this group
    const members = await User.findAll({
      where: { user_group_id: group.group_id },
      attributes: [
        'user_id',
        'user_fname',
        'user_lname',
        'user_email',
        'user_phone_no',
        'user_designation',
        'user_account_status',
        'user_image',
        'user_policy',
        'created_at'
      ],
      order: [['created_at', 'DESC']]
    });

    // Format member data
    const formattedMembers = members.map(member => ({
      user_id: member.user_id,
      name: `${member.user_fname} ${member.user_lname}`,
      first_name: member.user_fname,
      last_name: member.user_lname,
      email: member.user_email,
      phone: member.user_phone_no,
      designation: member.user_designation,
      status: member.user_account_status,
      photo: member.user_image,
      user_policies: member.user_policy,
      joined_at: member.created_at
    }));

    return res.status(200).json({
      success: true,
      message: "Group details retrieved successfully",
      data: {
        group_id: group.group_id,
        group_name: group.group_name,
        group_type: group.group_type,
        policies: group.policies,
        member_count: memberCount,
        members: formattedMembers,
        created_at: group.created_at
      }
    });
  } catch (error) {
    console.error("Error in getGroupDetails:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve group details",
      error: error.message
    });
  }
}



const getAllGroups = async (req, res, next) => {
  try {
    const loggedInUserId = req.user.id;
    
    // Check if user is admin or HR
    const requester = await User.findOne({
      where: {
        user_id: loggedInUserId
      }
    });

    if (!requester) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    // Check authorization
    const isAdmin = requester.user_role === 'admin';
    const isHR = requester.user_role === 'employee' && requester.user_designation === 'hr';

    if (!isAdmin && !isHR) {
      return res.status(403).json({
        success: false,
        message: "You don't have permission to view groups"
      });
    }

    // Build query based on role
    const groupQuery = {
      order: [['created_at', 'DESC']]
    };

    // If HR, only show groups they created
    if (isHR) {
      groupQuery.where = {
        created_by: loggedInUserId // Assuming you have a 'created_by' field in Group model
      };
    }

    const groups = await Group.findAll(groupQuery);

    const groupsWithDetails = await Promise.all(
      groups.map(async (group) => {
        const members = await User.findAll({
          where: { user_group_id: group.group_id },
          attributes: [
            'user_id',
            'user_fname',
            'user_lname',
            'user_email',
            'user_designation',
            'user_policy',
             'currency',
            'created_at'
          ]
        });

        return {
          group_id: group.group_id,
          group_name: group.group_name,
          group_type: group.group_type,
          group_policies: group.policies,
          member_count: members.length,
          members: members.map(member => ({
            user_id: member.user_id,
            name: `${member.user_fname} ${member.user_lname}`,
            currency:member.currency,
            email: member.user_email,
            designation: member.user_designation,
            user_policies: member.user_policy,
            joined_at: member.created_at
          })),
          created_at: group.created_at
        };
      })
    );

    return res.status(200).json({
      success: true,
      message: "Groups retrieved successfully",
      data: groupsWithDetails,
      total: groupsWithDetails.length
    });
  } catch (error) {
    console.error("Error in getAllGroups:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve groups",
      error: error.message
    });
  }
};





const updateBookingApproval = async (req, res, next) => {
  try {
    const loggedInUserId = req.user.id;
    const { booking_id } = req.body;
    
    // Find requester (admin or HR)
    const requester = await User.findOne({
      where: {
        user_id: loggedInUserId,
        [Op.or]: [
          { user_role: "admin" },
          {
            user_role: "employee",
            user_designation: "hr"
          }
        ]
      }
    });
    
    if (!requester) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }
    
    // Find the pending booking
    const booking = await Booking.findOne({
      where: {
        bo_id: booking_id,
        bo_status: 10 // Pending approval status
      }
    });
    
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Pending booking not found"
      });
    }
    
    // Get the employee who created the booking
    const employee = await User.findOne({
      where: {
        user_id: booking.bo_user_id
      }
    });
    
    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found"
      });
    }
    
    // Authorization check
    const isAdmin = requester.user_role === 'admin';
    const isHR = requester.user_role === 'employee' && requester.user_designation === 'hr';
    const isHrApprovingOwnEmployee = isHR && employee.user_parent_agent_id === loggedInUserId;

    if (!isAdmin && !isHrApprovingOwnEmployee) {
      return res.status(403).json({
        success: false,
        message: "Access denied. Admin can approve any booking. HR can only approve bookings of their own employees."
      });
    }
    
    // Get booking details
    const bookingAmount = parseFloat(booking.bo_fare);
    const bookingType = booking.bo_type; // e.g., 'transfer', 'hotel', 'flight', etc.


    console.log("bo_fare", bookingAmount)
    
    // Check if employee has user_policy
    if (!employee.user_policy) {
      return res.status(404).json({
        success: false,
        message: "User policy not found for this employee"
      });
    }
    
    // Parse the policy JSON
    let policyData = {};
    try {
      policyData = typeof employee.user_policy === 'string' 
        ? JSON.parse(employee.user_policy) 
        : employee.user_policy;
    } catch (parseError) {
      return res.status(400).json({
        success: false,
        message: "Invalid policy data format"
      });
    }
    
    // Check if the booking type exists in policy
    if (!policyData[bookingType]) {
      return res.status(400).json({
        success: false,
        message: `Booking type '${bookingType}' not found in user policy`
      });
    }
    
    // Check if booking type is allowed
    if (!policyData[bookingType].is_allowed) {
      return res.status(403).json({
        success: false,
        message: `${bookingType} bookings are not allowed for this user`
      });
    }
    
    // Get current price limit
    const currentPriceLimit = parseFloat(policyData[bookingType].price_limit);

    console.log("currentpriceLimit", currentPriceLimit);
    
    // Update the price limit to the booking amount
    const newPriceLimit = bookingAmount + 5;
    
    // Update booking status to approved (1)
    await booking.update({ bo_status: 1 });
    
    // Update the specific booking type's price_limit in policy
    policyData[bookingType].price_limit = newPriceLimit;
    
    // ✅ FIXED: Force Sequelize to detect the JSON change
    employee.user_policy = policyData;
    employee.changed('user_policy', true);
    await employee.save();
    
    return res.status(200).json({
      success: true,
      message: "Booking approved successfully and price limit updated",
      data: {
        booking_id: booking.bo_id,
        booking_type: bookingType,
        booking_amount: bookingAmount,
        previous_price_limit: currentPriceLimit,
        updated_price_limit: newPriceLimit
      }
    });
    
  } catch (error) {
    console.error('Error in updateBookingApproval:', error);
    return res.status(500).json({
      success: false,
      message: "An error occurred while approving the booking",
      error: error.message
    });
  }
};


const addCompnayDetails = async (req, res, next) => {
  try {

    const loggedInUserId = req.user.id;

    // ✅ FIXED: Added company_current_address to destructuring
    const {
      company_name,
      company_website_link,
      company_alias,
      company_display_currency,
      company_phone_number,
      company_email_id,
      company_finance_head,
      company_identification_number,
      company_current_address,  // ← ADDED THIS LINE
      company_billing_address,
      company_brand_colors 
    } = req.body;


    const requester = await User.findOne({
      where:{
        user_id:loggedInUserId
      }
    });


    if(!requester){
       return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }


      // Authorization check - only admin or HR can add company details
      const isAdmin = requester.user_role === "admin";
      
      // ✅ FIXED: Changed = to === (comparison instead of assignment)
       const isHRWithPermission = 
        requester.user_role === "employee" &&  // ← FIXED THIS LINE
        requester.user_designation && 
         requester.user_designation.trim().toLowerCase() === "hr";

       
         if(!isAdmin && !isHRWithPermission){
          return res.status(403).json({
        success: false,
        message: "Access denied. Admin or HR privileges required.",
      });
         }



            // Validate required fields
    if (!company_name || company_name.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "Company name is required",
      });
    }

    if (!company_website_link || company_website_link.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "Company website link is required",
      });
    }

    if (!company_current_address || company_current_address.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "Company current address is required",
      });
    }

    if (!company_identification_number || company_identification_number.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "Company identification number is required",
      });
    }


    // Validate email if provided
    if (company_email_id) {
      const normalizedEmail = company_email_id.trim().toLowerCase();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      
      if (!emailRegex.test(normalizedEmail)) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid company email address",
        });
      }
    }

    // Validate website link format
    const urlRegex = /^(https?:\/\/)?([\da-z\.-]+)\.([a-z\.]{2,6})([\/\w \.-]*)*\/?$/;
    if (!urlRegex.test(company_website_link)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid website link",
      });
    }


    const existingCompany = await Company.findOne({
      where: {
        company_name: company_name.trim(),
      },
    })


     if (existingCompany) {
      return res.status(400).json({
        success: false,
        message: "Company with this name already exists",
      });
    }

    // handle logo file upload
    let companyLogoUrl = null;

    const file = req.file;

    if(file){
      try {
        const uniqueFileName = generateFileName(file.originalname);
        const uploadFileResponse = await uploadFile(`company_logo/${loggedInUserId}/${uniqueFileName}`,
          file.buffer,
          file.mimetype,);


        if(uploadFileResponse?.status === true){
           companyLogoUrl = uploadFileResponse.url || 
                          uploadFileResponse.fileUrl || 
                          uploadFileResponse.data?.url ||
                          uploadFileResponse.Location;
        }  

      }  catch (uploadError) {
        console.error("Logo upload error:", uploadError);
        return res.status(500).json({
          success: false,
          message: "Failed to upload company logo",
          error: uploadError.message
        });
      }
    }


    let parsedBrandColors = null;
    if(company_brand_colors){
      try {
        parsedBrandColors = typeof company_brand_colors === "string"  
         ? JSON.parse(company_brand_colors)
         : company_brand_colors
      } catch (parseError) {
        return res.status(400).json({
          success: false,
          message: "Invalid brand colors format. Must be valid JSON",
        });
      }
    }
    


    // create new company

    const newCompany = await Company.create({
      company_name: company_name.trim(),
      company_website_link: company_website_link.trim(),
      company_alias: company_alias ? company_alias.trim() : null,
      company_display_currency: company_display_currency || 'USD',
      company_logo_url: companyLogoUrl,
      company_brand_colors: parsedBrandColors,
      company_current_address: company_current_address.trim(),
      company_phone_number: company_phone_number || null,
      company_email_id: company_email_id ? company_email_id.trim().toLowerCase() : null,
      company_finance_head: company_finance_head || null,
      company_identification_number: company_identification_number.trim(),
      company_billing_address: company_billing_address || null,
      created_by: loggedInUserId,
    });


    return res.status(201).json({
      success:true,
      message: "Company details added successfully",
      data:{
        company_id: newCompany.company_id,
        company_name: newCompany.company_name,
        company_website_link: newCompany.company_website_link,
        company_alias: newCompany.company_alias,
        company_display_currency: newCompany.company_display_currency,
        company_logo_url: newCompany.company_logo_url,
        company_brand_colors: newCompany.company_brand_colors,
        company_current_address: newCompany.company_current_address,
        company_phone_number: newCompany.company_phone_number,
        company_email_id: newCompany.company_email_id,
        company_finance_head: newCompany.company_finance_head,
        company_identification_number: newCompany.company_identification_number,
        company_billing_address: newCompany.company_billing_address,
        created_at: newCompany.created_at,
      }
    });


    
  } catch (error) {
     console.error("Error in addCompanyDetails:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to add company details",
      error: error.message,
    });
  }
}



const getBookings = async(req, res, next) => {
  try {
    const loggedInUserId = req.user.id;
    
    const user = await User.findOne({
      where: {
        user_id: loggedInUserId
      }
    });
    
    if(!user) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }
    
    const allBookings = await Booking.findAll({
      where: {
        bo_user_id: loggedInUserId
      },
      attributes: [
        "bo_id",
        "bo_booking_id",
        "bo_type",
        "bo_journey_type",
        "bo_booking_date",
        "bo_booking_time",
        "bo_return_date",
        "bo_from",
        "bo_destination",
        "bo_fare",
        "bo_currency",
        "bo_assigned_price",
        "bo_assigned_currency",
        "bo_status",
        "bo_payment_status",
        "bo_guest_name",
        "bo_passenger_count",
        "createdAt",
        "updatedAt"
      ]
    });
    
    // Return the bookings
    return res.status(200).json({
      success: true,
      message: "Bookings retrieved successfully",
      count: allBookings.length,
      data: allBookings
    });
    
  } catch (error) {
    console.error("Error fetching bookings:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve bookings",
      error: error.message
    });
  }
}



const createReport = async (req, res, next) => {
  try {
    const loggedInUserId = req.user.id;
    const { services, reportsName, reportType } = req.body;

    // Validate user exists
    const user = await User.findOne({
      where: {
        user_id: loggedInUserId
      }
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    // Build where clause for bookings
    const whereClause = {
      bo_user_id: loggedInUserId
    };

    if (services && Array.isArray(services) && services.length > 0) {
      whereClause.bo_type = {
        [Op.in]: services
      };
    }

    // Fetch bookings
    const bookings = await Booking.findAll({
      where: whereClause,
      order: [["bo_booking_date", "DESC"]],
      attributes: [
        "bo_id",
        "bo_booking_id",
        "bo_type",
        "bo_journey_type",
        "bo_booking_date",
        "bo_booking_time",
        "bo_return_date",
        "bo_from",
        "bo_destination",
        "bo_fare",
        "bo_currency",
        "bo_assigned_price",
        "bo_assigned_currency",
        "bo_status",
        "bo_payment_status",
        "bo_guest_name",
        "bo_passenger_count",
        "createdAt",
      ]
    });

    // Calculate report summary by service type
    const serviceSummary = {};
    let totalBookings = 0;
    let totalSpend = 0;

    bookings.forEach((booking) => {
      const serviceType = booking.bo_type;
      const fare = parseFloat(booking.bo_fare) || 0;

      // Initialize service summary if not exists (FIXED BUG HERE)
      if (!serviceSummary[serviceType]) {
        serviceSummary[serviceType] = {  // Changed from serviceSummary[serviceSummary]
          service: serviceType,
          total_bookings: 0,
          total_spend: 0,
          currency: booking.bo_currency || "INR",
          bookings: []
        };
      }

      // Update service summary
      serviceSummary[serviceType].total_bookings++;
      serviceSummary[serviceType].total_spend += fare;
      serviceSummary[serviceType].bookings.push({
        booking_id: booking.bo_booking_id,
        booking_date: booking.bo_booking_date,
        booking_time: booking.bo_booking_time,
        journey_type: booking.bo_journey_type,
        return_date: booking.bo_return_date,
        from: booking.bo_from,
        destination: booking.bo_destination,
        fare: fare,
        currency: booking.bo_currency,
        status: booking.bo_status,
        payment_status: booking.bo_payment_status,
        guest_name: booking.bo_guest_name,
        passenger_count: booking.bo_passenger_count,
        created_at: booking.createdAt
      });

      // Update totals
      totalBookings++;
      totalSpend += fare;
    }); // FIXED: Moved closing bracket here

    // Convert summary object to array (FIXED: Moved outside forEach)
    const summaryArray = Object.values(serviceSummary);



    //save report to database

    const savedReport = await Report.create({
    report_name:reportsName,
    report_type:reportType,
    service_filter:services,
    total_bookings:totalBookings,
    total_spend:totalSpend,
    currency:"INR",
    summary_data:{
       services_breakdown: summaryArray,
        generated_at: new Date()
    },
    status:"generated",
    created_by:loggedInUserId
    })


    // Create report response
    const reportData = {
      report_id:savedReport.report_id,
      report_name: savedReport.report_name,
      report_type: savedReport.report_type,
      user_id: loggedInUserId,
      summary: {
       total_bookings: totalBookings,
        total_spend: totalSpend,
        currency: "INR",
        services_breakdown: summaryArray
      },
      services: summaryArray
    };

    return res.status(200).json({
      success: true,
      message: "Report generated successfully",
      data: reportData
    });

  } catch (error) {
    console.error("Error creating report:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to generate report",
      error: error.message
    });
  }
};


const getReports = async (req, res) => {
  try {
    const loggedInUserId = req.user.id;
    const reports = await Report.findAll({
      where: {
        created_by: loggedInUserId
      },
      order: [["created_at", "DESC"]],
      attributes: [
        "report_id",
        "report_name",
        "report_type",
        "summary_data",
        "status",
        "created_at"
      ]
    });

    const rows = [];
    
    reports.forEach((report) => {
      const breakdown = report.summary_data?.services_breakdown || [];
      
      // Only add services that exist in the breakdown
      breakdown.forEach((item) => {
        rows.push({
          service: item.service,
          total_bookings: item.total_bookings,
          total_spend: item.total_spend,
          report_id: report.report_id,
          created_at:report.created_at,
          download: true
        });
      });
    });

    return res.status(200).json({
      success: true,
      message: "Reports fetched successfully",
      data: rows
    });
  } catch (error) {
    console.error("Error fetching reports:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch reports",
      error: error.message
    });
  }
};

const addServiceIssue = async (req, res) => {
  try {
    const loggedInUserId = req.user.id;
    const { service_type, service_issue_description } = req.body;

    // Validate required fields
    if (!service_type || !service_issue_description) {
      return res.status(400).json({
        success: false,
        message: "Service type and issue description are required"
      });
    }

    // Validate service type
    const validServiceTypes = [
      'flight',
      'hotel',
      'esim',
      'rental',
      'insurance',
      'boats',
      'transfer'
    ];

    if (!validServiceTypes.includes(service_type)) {
      return res.status(400).json({
        success: false,
        message: `Invalid service type. Must be one of: ${validServiceTypes.join(', ')}`
      });
    }

    // Validate user exists
    const user = await User.findOne({
      where: {
        user_id: loggedInUserId
      }
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    // Save to Support model
    const serviceIssue = await Support.create({
      service_type: service_type,
      service_issue_description: service_issue_description,
      created_by: loggedInUserId
    });

    return res.status(201).json({
      success: true,
      message: "Service issue submitted successfully",
      data: {
        issue_id: serviceIssue.issue_id,
        service_type: serviceIssue.service_type,
        service_issue_description: serviceIssue.service_issue_description,
        created_by: serviceIssue.created_by,
        created_at: serviceIssue.created_at
      }
    });

  } catch (error) {
    console.error("Error creating service issue:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to submit service issue",
      error: error.message
    });
  }
};


const walletTransactionData = async (req, res) => {
  try {
    const loggedInUserId = req.user.id;
    
    //Get user's wallet
    const userWallet = await Wallet.findOne({
      where: { wa_user_id: loggedInUserId }
    });

    if (!userWallet) {
      return res.status(404).json({
        success: false,
        message: "Wallet not found for this user"
      });
    }

    //  Get all transactions for this wallet
    const walletTransactions = await WalletTransaction.findAll({
      where: { wat_wa_id: userWallet.wa_id },
      order: [['createdAt', 'DESC']]
    });

    //  Get user details
    const user = await User.findOne({
      where: { user_id: loggedInUserId },
      attributes: ['user_id', 'user_fname','user_lname', 'user_email']
    });

    // Format the response
    const formattedData = walletTransactions.map(transaction => ({
      ...transaction.toJSON(),
      wallet: {
        wa_id: userWallet.wa_id,
        wa_amount_balance: userWallet.wa_amount_balance,
        wa_status: userWallet.wa_status,
        wa_currency: userWallet.wa_currency,
        user: user.toJSON()
      }
    }));

    return res.status(200).json({
      success: true,
      data: formattedData,
      total: walletTransactions.length
    });
    
  } catch (error) {
    console.error("Error fetching wallet transactions:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch wallet transactions",
      error: error.message
    });
  }
}


const getLoggedEmpoyeeDetails = async (req, res, next) => {
  try {
    const loggedInUserId = req.user.id;

    // Fetch the logged-in user's details
    const employee = await User.findOne({
      where: {
        user_id: loggedInUserId
      },
      attributes: [
        "user_id",
        "user_fname",
        "user_lname",
        "user_email",
        "user_phone_no",
        "user_personal_email",
        "user_personal_number",
        "user_gender",
        "user_designation",
        "user_image",
        "user_role",
        "user_parent_agent_id",
        "user_account_status",
        "user_city_name",
        "user_group_id",
        "user_policy",
        "currency",
        "created_at"
      ]
    });

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found"
      });
    }

    // Fetch parent/head details if exists
    let headDetails = null;
    if (employee.user_parent_agent_id) {
      const head = await User.findOne({
        where: {
          user_id: employee.user_parent_agent_id
        },
        attributes: ["user_id", "user_fname", "user_lname", "user_email", "user_designation"]
      });

      if (head) {
        headDetails = {
          head_id: head.user_id,
          head_name: `${head.user_fname} ${head.user_lname}`,
          head_email: head.user_email,
        };
      }
    }

    

    // Format the response
    return res.status(200).json({
      success: true,
      message: "Employee details retrieved successfully",
      data: {
        user_id: employee.user_id,
        employee_name: `${employee.user_fname} ${employee.user_lname}`,
        first_name: employee.user_fname,
        last_name: employee.user_lname,
        gender: employee.user_gender,
        contact_number: employee.user_phone_no,
        whatsapp_number: employee.user_personal_number,
        company_email: employee.user_email,
        personal_email: employee.user_personal_email,
        designation: employee.user_designation,
        role: employee.user_role,
        photo_url: employee.user_image,
        account_status: employee.user_account_status,
        city: employee.user_city_name,
        currency: employee.currency,
        user_policy: employee.user_policy,
        created_at: employee.created_at,
        head: headDetails,
       
      }
    });

  } catch (error) {
    console.error("Error in getLoggedEmpoyeeDetails:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch employee details",
      error: error.message
    });
  }
};



const updateLoggedEmployeeDetails = async (req, res) => {
  try {
    const loggedInUserId = req.user.id;

    // Validation schema - all fields optional
    const schema = Joi.object({
      first_name: Joi.string().optional().allow("", null),
      last_name: Joi.string().optional().allow("", null),
      gender: Joi.string().optional().allow("", null),
      contact_number: Joi.string().optional().allow("", null),
      whatsapp_number: Joi.string().optional().allow("", null),
      personal_email: Joi.string().email().optional().allow("", null),
      photo_url: Joi.string().optional().allow("", null)
    });

    const { error, value } = schema.validate(req.body);
    
    if (error) {
      return res.status(400).json({
        success: false,
        message: error.details[0].message
      });
    }

    // Check logged-in user exists
    const employee = await User.findOne({
      where: { user_id: loggedInUserId }
    });

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found"
      });
    }

    // Handle photo file upload
    let employeePhotoUrl = employee.user_image; // Keep existing photo by default

    const file = req.file;

    if (file) {
      try {
        const uniqueFileName = generateFileName(file.originalname);
        const uploadFileResponse = await uploadFile(
          `employee_photos/${loggedInUserId}/${uniqueFileName}`,
          file.buffer,
          file.mimetype
        );

        if (uploadFileResponse?.status === true) {
          employeePhotoUrl = uploadFileResponse.url || 
                            uploadFileResponse.fileUrl || 
                            uploadFileResponse.data?.url ||
                            uploadFileResponse.Location;
        }
      } catch (uploadError) {
        console.error("Photo upload error:", uploadError);
        return res.status(500).json({
          success: false,
          message: "Failed to upload employee photo",
          error: uploadError.message
        });
      }
    }

    // Prepare update object - only include fields that have values
    const updateData = {};

    if (value.first_name && value.first_name.trim() !== "") {
      updateData.user_fname = value.first_name.trim();
    }

    if (value.last_name && value.last_name.trim() !== "") {
      updateData.user_lname = value.last_name.trim();
    }

    if (value.gender && value.gender.trim() !== "") {
      updateData.user_gender = value.gender.trim();
    }

    if (value.contact_number && value.contact_number.trim() !== "") {
      updateData.user_phone_no = value.contact_number.trim();
    }

    if (value.whatsapp_number && value.whatsapp_number.trim() !== "") {
      updateData.user_personal_number = value.whatsapp_number.trim();
    }

    if (value.personal_email && value.personal_email.trim() !== "") {
      // Validate email format
      const normalizedEmail = value.personal_email.trim().toLowerCase();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      
      if (!emailRegex.test(normalizedEmail)) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid personal email address"
        });
      }
      updateData.user_personal_email = normalizedEmail;
    }

    // Update photo if uploaded
    if (file && employeePhotoUrl) {
      updateData.user_image = employeePhotoUrl;
    }

    // Check if there's anything to update
    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields to update"
      });
    }

    // Update employee with only the fields that have values
    await employee.update(updateData);

    return res.status(200).json({
      success: true,
      message: "Employee details updated successfully",
      data: {
        user_id: employee.user_id,
        first_name: employee.user_fname,
        last_name: employee.user_lname,
        gender: employee.user_gender,
        contact_number: employee.user_phone_no,
        whatsapp_number: employee.user_personal_number,
        personal_email: employee.user_personal_email,
        photo_url: employee.user_image,
        updated_at: employee.updated_at
      }
    });

  } catch (error) {
    console.error("Error in updateLoggedEmployeeDetails:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update employee details",
      error: error.message
    });
  }
};



const updatePassword = async (req, res, next) => {
  try {
    const schema = Joi.object({
      old_password: Joi.string().required(),
      new_password: Joi.string().required(),
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });
    if (error) {
      const errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: errors[0], // Return first error for simplicity
      });
    }

    const user = await User.findOne({
      where: {
        user_id: req.user.id,
      },
    });

    if (!user) {
      return res.status(404).json({
        status: false,
        message: "User not found",
      });
    }

    const match = await bcrypt.compare(value.old_password, user.user_password);

    if (!match) {
      return res.status(200).json({
        status: false,
        message: "Invalid credentials", // 🔐 Security: don't reveal which part failed
      });
    }

    // Hash new password
    const salt = await bcrypt.hash(value.new_password, 10);
    user.user_password = salt;
    await user.save();

    return res.status(200).json({
      status: true,
      message: "Password updated successfully!",
    });

  } catch (error) {
    console.error("Update Password Error:", error); // 👈 Log server-side error
    next(error);
  }
};

module.exports = {
    getEmployeeWithBookings,
    addEmployee,
     getEmployees,
     createGroup,
     getAllGroups,
     getGroupDetails,
     updateBookingApproval,
     addCompnayDetails,
     createReport,
     getBookings,
     getReports,
     addServiceIssue,
     walletTransactionData,
     getLoggedEmpoyeeDetails,
     updateLoggedEmployeeDetails,
     updatePassword
}

