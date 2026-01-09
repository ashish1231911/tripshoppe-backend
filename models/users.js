const { DataTypes } = require("sequelize");
const { sequelize } = require("./index");
const AdminRole = require("./admin_roles");
const Group = require("./groups");

const User = sequelize.define(
  "User",
  {
    user_id: {
      type: DataTypes.BIGINT,
      autoIncrement: true,
      primaryKey: true,
      allowNull: false,
    },
    user_fname: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    user_lname: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    user_email: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      validate: {
        isEmail: true,
      },
    },
    user_phone_no: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    user_password: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    user_role: {
      type: DataTypes.ENUM("employee", "admin"),
      allowNull: false,
      defaultValue: "employee",
    },
    user_email_verified: {
      type: DataTypes.TINYINT(1),
      defaultValue: 0,
    },
    user_email_otp: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    currency: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "INR",
    },


    user_image:{
     type:DataTypes.STRING,
      allowNull: true,
      defaultValue: "",
    },

     user_gender: {
      type: DataTypes.STRING,
      allowNull: true,
      defaultValue: "",
    },

     user_designation: {
      type: DataTypes.STRING,
      allowNull: true,
      defaultValue: "",
    },

      user_personal_email: {
      type: DataTypes.STRING,
      allowNull: true,
      validate: {
        isEmail: true,
      },
    },

      user_personal_number: {
      type: DataTypes.STRING,
      allowNull: true,
    },

    user_can_add_employee: {
      type: DataTypes.BOOLEAN,
      allowNull: true,
      defaultValue: false,
    },


    //Group Association
    user_group_id:{
      type:DataTypes.INTEGER,
      allowNull:true,
      references:{
        model:'groups',
        key:'group_id'
      },
      onUpdate:'CASCADE',
      onDelete:'SET NULL'    
    },


    // ✅ User specific policy override
user_policy: {
  type: DataTypes.JSON,
  allowNull: true,
  comment: 'User specific policy override'
},

    // Company Information
    user_company_name: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    user_company_type: {
      type: DataTypes.ENUM(
        'partner firm',
        'proprietorship',
        'llc',
        'pvt ltd',
        'other'
      ),
      allowNull: true,
    },
    user_company_website: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    user_company_phone: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    // Location Information
    user_country_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    user_city_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    user_country_name: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    user_city_name: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    // Tax Information
    user_tax_id_number: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    user_tax_certificate: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    // Legal Entity Information
    user_legal_entity_name: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    user_legal_entity_city_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    user_legal_city_name: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    user_legal_country_name: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    user_legal_address: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    user_legal_address_postcode: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    user_legal_contract_currency: {
      type: DataTypes.STRING(255),
      allowNull: true,
      defaultValue: "USD",
    },
    // Brand Information
    user_brand_name: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    user_brand_logo: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    // Consent Information
    user_consent_signed: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    user_consent_signed_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    user_consent_ip_address: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    user_consent_sign: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    // Account Status
    user_account_status: {
      type: DataTypes.ENUM('pending', 'requested', 'blocked', 'active'),
      allowNull: false,
      defaultValue: 'pending',
    },
    // Admin Verification
    user_admin_verified: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    user_admin_verified_by: {
      type: DataTypes.BIGINT,
      allowNull: true,
    },
    user_admin_verified_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    // Parent Agent
    user_parent_agent_id: {
      type: DataTypes.BIGINT,
      allowNull: true,
    },
    parent_agent_id: {
      type: DataTypes.BIGINT,
      allowNull: true,
    },
    // Login Information
    user_last_login: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    user_failed_login_attempts: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    user_locked_until: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    // Timestamps
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "users",
    timestamps: true,  
  
  createdAt: 'created_at',  
  updatedAt: 'updated_at' 
  }
);


User.belongsTo(AdminRole, {
  foreignKey: "user_role",
  targetKey: "name",
  as: "role"
});

User.belongsTo(Group,{
  foreignKey: "user_group_id",
  targetKey: "group_id",
  as: "group"
})



module.exports = User;