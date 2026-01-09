const {DataTypes} = require('sequelize');
const {sequelize} = require("./index");

const Group = sequelize.define(
    "Group",
    {
        group_id:{
           type:DataTypes.INTEGER,
           allowNull:false,
           primaryKey:true,
           autoIncrement:true
        },
        group_name:{
            type:DataTypes.STRING(255),
            allowNull:false
        },
        group_type:{
            type:DataTypes.ENUM('default', 'custom'),
            allowNull:false,
            defaultValue:'custom'
        },
        policies:{
            type:DataTypes.JSON,
            allowNull:true,
            comment: 'Store all policies as JSON'
        },
        created_by:{
            type:DataTypes.INTEGER,
            allowNull:true
        },
        created_at:{
            type:DataTypes.DATE,
            defaultValue: DataTypes.NOW,
            allowNull: false
        },
        updated_at:{
            type:DataTypes.DATE,
            defaultValue: DataTypes.NOW,
            allowNull: false
        }
    },
    {
        tableName: "groups",
        timestamps: true,
        createdAt: 'created_at',
        updatedAt: 'updated_at'
    }
);

module.exports = Group;