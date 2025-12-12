const { DataTypes } = require("sequelize");
const { sequelize } = require("./index");
// const {
//   getCurrencySymbol,
//   getExchangeRate,
// } = require("../helpers/redis.helper");

const Currency = sequelize.define(
  "Currency",
  {
    cur_id: {
      type: DataTypes.BIGINT,
      autoIncrement: true,
      primaryKey: true,
      allowNull: false,
    },
    cur_name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    cur_code: {
      type: DataTypes.STRING(10),
      allowNull: false,
    },
    cur_symbol: {
      type: DataTypes.STRING(10),
      allowNull: false,
    },
    cur_exchange_rate: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
    },
    cur_global: {
      type: DataTypes.TINYINT(1),
      defaultValue: 0,
      allowNull: false,
      comment: "0 = not global, 1 = global",
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    tableName: "currencies1",
    timestamps: true,
  },
);

// Method to convert currency from one to another
// Currency.convert = async function (fromCurrency, toCurrency, amount) {
//   try {
//     if (typeof fromCurrency !== "string" || typeof toCurrency !== "string") {
//       throw new Error("Currency codes must be strings");
//     }
//     if (typeof amount !== "number" || isNaN(amount)) {
//       throw new Error("Amount must be a valid number");
//     }
//     const fromRate = await getExchangeRate(fromCurrency);
//     const toRate = await getExchangeRate(toCurrency);
//     if (!fromRate || !toRate) {
//       throw new Error("Unable to retrieve exchange rates");
//     }
//     // Round exchange rates to 4 decimal places
//     const roundedFromRate = parseFloat(fromRate).toFixed(4);
//     const roundedToRate = parseFloat(toRate).toFixed(4);
//     const convertedAmount = amount * (roundedToRate / roundedFromRate);
//     return convertedAmount;
//   } catch (error) {
//     throw error;
//   }
// };

// // Method to get symbol from currency code
// Currency.getSymbol = async function (currencyCode) {
//   try {
//     const symbol = await getCurrencySymbol(currencyCode);
//     if (!symbol) {
//       throw new Error("Unable to retrieve symbol");
//     }
//     return symbol;
//   } catch (error) {
//     throw error;
//   }
// };

module.exports = Currency;