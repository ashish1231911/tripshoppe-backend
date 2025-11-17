const Wallet = require("../../models/wallet");
const WalletTransaction = require("../../models/wallet_transaction");
const { sequelize } = require("../../models");
class WalletService {
  /**
   * Get wallet details by agent ID
   * @param {number} agentId - Agent ID
   * @returns {Promise<Object>}
   */
  static async getWalletByAgent(agentId) {
    const wallet = await Wallet.findOne({
      where: { wa_user_id: agentId },
      include: [
        {
          model: WalletTransaction,
          as: "transactions",
          order: [["createdAt", "DESC"]],
        },
      ],
    });

    if (!wallet) {
      throw new Error("Wallet not found for the given agent ID");
    }
    return wallet;
  }

  /**
   * Credit wallet balance by Agent ID
   * @param {number} agentId - Agent ID
   * @param {string|number} amount - Amount to credit
   * @param {string} refId - Reference ID for the transaction
   * @param {string} narration - Narration for the transaction
   * @param {string} currency - Currency of the transaction
   * @returns {Promise<Object>}
   */
  static async creditWallet(
    agentId,
    amount,
    refId,
    narration,
    currency = "INR",
  ) {
    const numericAmount = parseFloat(amount);

    if (isNaN(numericAmount) || numericAmount <= 0) {
      throw new Error("Invalid amount. It must be a positive number.");
    }

    const transaction = await sequelize.transaction();

    try {
      // Find wallet by Agent ID
      const wallet = await Wallet.findOne({
        where: { wa_user_id: agentId },
        transaction,
      });
      if (!wallet) {
        throw new Error("Wallet not found for the given agent ID");
      }

      // Update wallet balance
      const newBalance = parseFloat(wallet.wa_amount_balance) + numericAmount;
      await wallet.update({ wa_amount_balance: newBalance }, { transaction });

      // Create transaction record
      await WalletTransaction.create(
        {
          wat_wa_id: wallet.wa_id,
          wat_amount: numericAmount,
          wat_type: "credit",
          wat_ref_id: refId,
          wat_narration: narration,
          wat_currency: currency,
        },
        { transaction },
      );

      await transaction.commit();

      return { success: true, newBalance };
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  /**
   * Debit wallet balance by Agent ID
   * @param {number} agentId - Agent ID
   * @param {string|number} amount - Amount to debit
   * @param {string} refId - Reference ID for the transaction
   * @param {string} narration - Narration for the transaction
   * @param {string} currency - Currency of the transaction
   * @returns {Promise<Object>}
   */
  static async debitWallet(
    agentId,
    amount,
    refId,
    narration,
    currency = "INR",
  ) {
    const numericAmount = parseFloat(amount);

    if (isNaN(numericAmount) || numericAmount <= 0) {
      throw new Error("Invalid amount. It must be a positive number.");
    }

    const transaction = await sequelize.transaction();

    try {
      // Find wallet by Agent ID
      const wallet = await Wallet.findOne({
        where: { wa_user_id: agentId },
        transaction,
      });
      if (!wallet) {
        throw new Error("Wallet not found for the given agent ID");
      }

      // Check if balance is sufficient
      const currentBalance = parseFloat(wallet.wa_amount_balance);
      if (currentBalance < numericAmount) {
        throw new Error("Insufficient wallet balance");
      }

      // Update wallet balance
      const newBalance = currentBalance - numericAmount;
      await wallet.update({ wa_amount_balance: newBalance }, { transaction });

      // Create transaction record
      await WalletTransaction.create(
        {
          wat_wa_id: wallet.wa_id,
          wat_amount: numericAmount,
          wat_type: "debit",
          wat_ref_id: refId,
          wat_narration: narration,
          wat_currency: currency,
        },
        { transaction },
      );

      await transaction.commit();

      return { success: true, newBalance };
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  /**
   * Get wallet transactions by Agent ID
   * @param {number} agentId - Agent ID
   * @param {Object} pagination - Pagination options (e.g., limit, offset)
   * @returns {Promise<Array>}
   */
  static async getWalletTransactions(agentId, { limit = 10, offset = 0 } = {}) {
    const wallet = await Wallet.findOne({ where: { wa_user_id: agentId } });

    if (!wallet) {
      throw new Error("Wallet not found for the given agent ID");
    }

    const transactions = await WalletTransaction.findAll({
      where: { wat_wa_id: wallet.wa_id },
      order: [["createdAt", "DESC"]],
      limit,
      offset,
    });

    return transactions;
  }

  /**
   * Update wallet pin by Agent ID
   * @param {number} agentId - Agent ID
   * @param {string} newPin - New PIN to set
   * @returns {Promise<Object>}
   */
  static async updateWalletPin(agentId, newPin) {
    const wallet = await Wallet.findOne({ where: { wa_user_id: agentId } });

    if (!wallet) {
      throw new Error("Wallet not found for the given agent ID");
    }

    await wallet.update({ wa_pin: newPin });

    return { success: true, message: "Wallet PIN updated successfully" };
  }

  /**
   * Get wallet balance by Agent ID
   * @param {number} agentId - Agent ID
   * @returns {Promise<number>}
   */
  static async getWalletBalance(agentId) {
    const wallet = await Wallet.findOne({ where: { wa_user_id: agentId } });

    if (!wallet) {
      throw new Error("Wallet not found for the given agent ID");
    }

    return parseFloat(wallet.wa_amount_balance);
  }
}

module.exports = WalletService;
