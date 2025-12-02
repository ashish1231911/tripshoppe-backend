const Joi = require("joi");
const AdminRole = require("../../models/admin_roles");
const Users = require("../../models/users");
const { Op } = require("sequelize");
const AdminRolePermission = require("../../models/admin_role_permissions");
const AdminPermission = require("../../models/admin_permissions");
const bcrypt = require("bcrypt");

const RolesList = async (req, res, next) => {
    try{
        var list = await AdminRole.findAll({
            attributes:[
                ["id","id"],
                ["name","name"]
            ]
        });

        return res.status(200).json({
            status:true,
            message:"role list fetched",
            data:list
        })
    }
    catch(e){
        next(e)
    }
}

const register = async (req, res) => {
  try {
    const schema = Joi.object({
      first_name: Joi.string().trim().required(),
      last_name: Joi.string().trim().required(),
      email: Joi.string().email().lowercase().required(),
      password: Joi.string().min(8).required(),
      phone_no: Joi.string().pattern(/^[0-9]{10,15}$/).required(),
      role: Joi.number().required(), // ✅ Changed to number (role ID from frontend)
    });
    
    const { error, value } = schema.validate(req.body, { abortEarly: false });
    
    if (error) {
      var errors = [];
      errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "Validation error",
        data: errors,
      });
    }
    
    // ✅ Fetch the role from AdminRole table to get the role name
    const role = await AdminRole.findOne({
      where: {
        id: value.role
      },
      attributes: ["name"],
    });
    
    if (!role) {
      return res.status(422).json({
        status: false,
        message: "Invalid role selected",
      });
    }
    
    // ✅ Validate role name is allowed
    if (!['employee', 'admin'].includes(role.name)) {
      return res.status(422).json({
        status: false,
        message: "Invalid role type",
      });
    }
    
    // Check if user exists
    var user = await Users.findOne({
      where: {
        user_email: value.email,
      },
    });
    
    if (user) {
      return res.status(409).json({
        status: false,
        message: "Email already exists!",
      });
    }

    
    
    const hashedPassword = await bcrypt.hash(value.password, 10);
    
    // ✅ Create user with role name (not role ID)
    const newUser = await Users.create({
      user_fname: value.first_name,
      user_lname: value.last_name,
      user_email: value.email,
      user_password: hashedPassword,
      user_phone_no: value.phone_no,
      user_role: role.name, // ✅ Use role.name ("employee" or "admin")
    });
    
    res.status(201).json({ 
      status: true, 
      message: "User registered successfully",
      data: {
        user_id: newUser.user_id,
        email: newUser.user_email,
        role: newUser.user_role,
      }
    });
    
  } catch (error) {
    console.error("Registration error:", error);
    res.status(500).json({ 
      status: false,
      message: "Registration failed",
      error: error.message 
    });
  }
};
const adminUserList = async(req, res, next) => {
    try {
        const schema = Joi.object({
            page: Joi.number().required(),
            limit: Joi.number().required(),
            search: Joi.string().allow("", null),
        });
        
        const { error, value } = schema.validate(req.body, { abortEarly: false });
        if (error) {
            const errors = error.details.map((el) => el.message);
            return res.status(422).json({
                status: false,
                message: "validation error",
                data: errors,
            });
        }
        
        // Add user_role filter for admin users
        const whereClause = {
            user_role: "admin"  // Filter for admin users only
        };
        
        if (value.search) {
            whereClause.user_fname = {
                [Op.like]: `%${value.search}%`,
            };
        }
        
        const { count, rows } = await Users.findAndCountAll({
            where: whereClause,
            attributes: [
                "user_id",
                "user_fname",
                "user_lname",
                "user_email",
                "user_role",
            ],
            include: [
                {
                    model: AdminRole,
                    as: "role",  // Changed from "userRole" to "role" to match the model definition
                    attributes: ["name", "createdAt"],
                },
            ],
            limit: value.limit,
            offset: value.limit * (value.page - 1),
        });
        
        return res.status(200).json({
            status: true,
            message: "Admin users fetched successfully!",
            data: {
                list: rows,
                total: count,
            },
        });
    } catch (error) {
        next(error);
    }
}

const getUser = async (req, res, next) =>{
    try {
      const userId = req.params.id;
      
      var user = await Users.findOne({
        where:{
            user_id:userId
        },
        attributes: [
        ["user_id", "id"],
        ["user_fname", "first_name"],
        ["user_lname", "last_name"],
        ["user_email", "email"],
        ["user_role", "role"],
      ],
      })
      
    return res.status(200).json({
      status: true,
      message: "Users fetched successfully!",
      data: user,
    });
    } catch (error) {
        next(error)
    }
}

const updateUser = async (req, res) => {
  try {
    const schema = Joi.object({
      id: Joi.string().required(),
      first_name: Joi.string().required(),
      last_name: Joi.string().required(),
      email: Joi.string().required(),
      role: Joi.string().required(),
    });

    const { error, value } = schema.validate(req.body, { abortEarly: false });
    if (error) {
      var errors = [];
      errors = error.details.map((el) => el.message);
      return res.status(422).json({
        status: false,
        message: "validation error",
        data: errors,
      });
    }

    await Users.update(
      {
        user_fname: value.first_name,
        user_lname: value.last_name,
        user_email: value.email,
        user_role: value.role,
      },
      {
        where: {
          user_id: value.id,
        },
      },
    );

    res
      .status(200)
      .json({ status: true, message: "Users updated successfully" });
  } catch (error) {
    console.error(error); // Log the error for debugging
    res.status(500).json({ error: "Registration failed" });
  }
};

const permissionsList = async (req, res) => {
  try {
    const permissions = await AdminRolePermission.findAll({
      where: { role_id: req.user.user_role },
      include: [
        {
          model: AdminPermission,
          as: "permission",
          attributes: ["name"],
        },
      ],
      attributes: [],
    });

    // Extract permission names
    var permissionsArr = permissions.map(
      (permission) => permission.permission.name,
    );

    return res.status(200).json({
      status: true,
      message: "Users updated successfully",
      data: permissionsArr,
    });
  } catch (error) {
    console.error(error); // Log the error for debugging
    res.status(500).json({ error: "Registration failed" });
  }
};


module.exports = {
  RolesList,
  register,
  adminUserList,
  getUser,
  updateUser,
  permissionsList,
};

