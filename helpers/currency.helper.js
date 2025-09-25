const currencyList = [
  { code: "USD", symbol: "$" },
  { code: "INR", symbol: "₹" },
  { code: "EUR", symbol: "€" },
  { code: "AED", symbol: "AED" },
  { code: "SAR", symbol: "SAR" },
  { code: "GBP", symbol: "£" },
  { code: "JPY", symbol: "¥" },
  { code: "CAD", symbol: "$" },
  { code: "AUD", symbol: "$" },
  { code: "CHF", symbol: "CHF" },
  { code: "CNY", symbol: "¥" },
  { code: "SEK", symbol: "kr" },
  { code: "NZD", symbol: "$" },
  { code: "MXN", symbol: "$" },
  { code: "SGD", symbol: "$" },
  { code: "HKD", symbol: "$" },
  { code: "NOK", symbol: "kr" },
  { code: "KRW", symbol: "₩" },
  { code: "TRY", symbol: "₺" },
  { code: "RUB", symbol: "₽" },
  { code: "BRL", symbol: "R$" },
  { code: "ZAR", symbol: "R" },
];

const convertCurrency = async (from, to, amount, roundeOff = 2) => {
  try {
    console.log("get", from, to);
    if (typeof from !== "string" || typeof to !== "string") {
      throw new Error("Currency codes must be strings");
    }
    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount)) {
      throw new Error("Amount must be a valid number");
    }

    const fromRate = await getExchangeRate(from);
    const toRate = await getExchangeRate(to);

    if (!fromRate || !toRate) {
      throw new Error("Unable to retrieve exchange rates");
    }
    // Round exchange rates to 4 decimal places
    const roundedFromRate = parseFloat(fromRate).toFixed(4);
    const roundedToRate = parseFloat(toRate).toFixed(4);
    const convertedAmount = parsedAmount * (roundedToRate / roundedFromRate);
    return convertedAmount.toFixed(roundeOff);
  } catch (error) {
    throw error;
  }
};

function getCurrencySymbol(currencyCode) {
  try {
    // const symbol = await Currency.getSymbol(currency);
    // return symbol;
    const currency = currencyList.find((c) => c.code === currencyCode);
    return currency ? currency.symbol : currencyCode;
  } catch (error) {
    console.error("Error getting currency symbol:", error);
    return "$";
  }
}

const numberToWords = require("number-to-words");
const { getExchangeRate } = require("./redis.helper");

function convertNumberToWords(num, currency, subunit) {
  const parts = num.toString().split(".");
  const integerPart = parseInt(parts[0], 10);
  const decimalPart = parts[1] ? parseInt(parts[1], 10) : 0;

  const integerWords = numberToWords.toWords(integerPart).toUpperCase();
  const decimalWords =
    decimalPart > 0 ? numberToWords.toWords(decimalPart).toUpperCase() : "";

  const formattedIntegerWords = integerWords
    .replace(/-/g, " ")
    .replace(/ AND /g, " ");

  const formattedDecimalWords = decimalWords
    .replace(/-/g, " ")
    .replace(/ AND /g, " ");

  if (decimalPart > 0) {
    return `${formattedIntegerWords} ${currency.toUpperCase()} AND ${formattedDecimalWords} ${subunit.toUpperCase()} ONLY`;
  } else {
    return `${formattedIntegerWords} ${currency.toUpperCase()} ONLY`;
  }
}

function calculateTaxAmount(amount, taxPercentage) {
  const taxAmount = (amount * taxPercentage) / 100;
  return parseFloat(taxAmount).toFixed(2);
}

/**
 * Converts a decimal amount to cents (e.g., $10.99 to 1099 cents)
 * @param {number|string} amount - The amount to convert (can be number or string)
 * @returns {number} Amount in cents
 * @throws {Error} If input is invalid
 */
function convertAmountToCents(amount) {
  // Input validation
  if (amount === null || amount === undefined) {
    throw new Error('Amount cannot be null or undefined');
  }

  // Convert string to number if needed
  const numericAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
  
  if (isNaN(numericAmount)) {
    throw new Error('Invalid amount: must be a valid number');
  }

  // Handle negative amounts
  if (numericAmount < 0) {
    throw new Error('Amount cannot be negative');
  }

  // Handle infinity
  if (!Number.isFinite(numericAmount)) {
    throw new Error('Amount must be a finite number');
  }

  // Convert to cents with proper rounding
  // Using Math.round to handle floating point precision issues
  // Multiplying by 100 and rounding to nearest integer
  return Math.round(numericAmount * 100);
}

/**
 * Converts cents to a decimal amount (e.g., 1099 cents to $10.99)
 * @param {number|string} amount - The amount in cents to convert (can be number or string)
 * @returns {number} Amount in decimal format
 * @throws {Error} If input is invalid
 */
function convertCentsToAmount(amount) {
  // Input validation
  if (amount === null || amount === undefined) {
    throw new Error('Amount cannot be null or undefined');
  }

  // Convert string to number if needed
  const numericAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
  
  if (isNaN(numericAmount)) {
    throw new Error('Invalid amount: must be a valid number');
  }

  // Handle negative amounts
  if (numericAmount < 0) {
    throw new Error('Amount cannot be negative');
  }

  // Handle infinity
  if (!Number.isFinite(numericAmount)) {
    throw new Error('Amount must be a finite number');
  }

  // Convert to decimal amount
  // Dividing by 100 to get decimal representation
  // Using toFixed(2) to ensure 2 decimal places and avoid floating point issues
  return parseFloat((numericAmount / 100).toFixed(2));
}

/**
 * Calculates the final amount after adding commission
 * @param {number} amount - Amount in cents (e.g., 1000 for $10.00)
 * @param {string} commissionType - Type of commission ('percentage' or 'direct')
 * @param {number} commissionValue - Commission value (percentage or direct amount in cents)
 * @returns {number} Final amount in cents
 * @throws {Error} If inputs are invalid
 */
function addCommission(amount, commissionType, commissionValue) {
  // Input validation
  if (typeof amount !== 'number' || amount < 0) {
    throw new Error('Amount must be a non-negative number in cents');
  }
  if (!['percentage', 'direct'].includes(commissionType)) {
    throw new Error('Commission type must be either "percentage" or "direct"');
  }
  if (typeof commissionValue !== 'number' || commissionValue < 0) {
    throw new Error('Commission value must be a non-negative number');
  }

  // Calculate commission based on type
  let commission;
  if (commissionType === 'percentage') {
    //percentage value is also in cents
    commissionValue = commissionValue / 100;
    // For percentage, commissionValue is the percentage (e.g., 10 for 10%)
    commission = Math.round((amount * commissionValue) / 100);
  } else {
    // For fixed amount, commissionValue is already in cents
    commission = commissionValue;
  }


  // Return final amount in cents
  return amount + commission;
}

module.exports = {
  getCurrencySymbol,
  convertCurrency,
  convertNumberToWords,
  calculateTaxAmount,
  convertAmountToCents,
  convertCentsToAmount,
  addCommission,
};
