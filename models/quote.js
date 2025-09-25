const { DataTypes } = require("sequelize");
const {sequelize} = require("./index");

const Quote = sequelize.define(
  "Quote",
  {
    qu_id: {
      type: DataTypes.BIGINT,
      autoIncrement: true,
      primaryKey: true,
      allowNull: false,
    },
    qu_quotation_id: {
        type: DataTypes.UUIDV1,
        allowNull: false,
        defaultValue: DataTypes.UUIDV1,
    },
    qu_user_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    qu_request_body: {
      type: DataTypes.JSON,
      default:''
    },
    qu_booking_type: {
      type: DataTypes.ENUM,
      allowNull: false,
      values: ["transfer", "rental"],
    },
    qu_journey_type: {
      type: DataTypes.ENUM,
      values: ["oneway", "return"],
      allowNull: false,
    },
    qu_quote_data: {
      type: DataTypes.JSON,
      allowNull: false,
      default: 1,
    },
    qu_status: {
      type: DataTypes.TINYINT,
      allowNull: false,
      default: 0,
    },
    createdAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    updatedAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      allowNull: false,
    },
  },
  {
    tableName: "quotes",
    timestamps: false,
  }
);


module.exports = Quote;