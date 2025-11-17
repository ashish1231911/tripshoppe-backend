const { Op } = require("sequelize");
const AgentRewardWallet = require("../../models/agentRewardWallet");
const AgentRewardWalletTransactions = require("../../models/AgentRewardWalletTransactions");

const { convertCurrency } = require("../../helpers/currency.helper");
const User = require("../../models/users");

class AgentRewardService {
  /**
   * Credits points to the agent's reward wallet.
   * @param {number} userId - ID of the agent.
   * @param {number} points - Points to be credited.
   * @param {string} narration - Description of the transaction.
   */
  async creditPoints(userId, points, narration) {
    const wallet = await AgentRewardWallet.findOne({
      where: { user_id: userId },
    });

    if (!wallet) {
      throw new Error("Agent reward wallet not found.");
    }

    // Update wallet points
    wallet.amigo_points += points;
    await wallet.save();

    // Log the transaction
    await AgentRewardWalletTransactions.create({
      reward_wallet_id: wallet.id,
      points,
      type: "credit",
      narration,
    });

    return wallet.amigo_points;
  }

  /**
   * Debits points from the agent's reward wallet.
   * @param {number} userId - ID of the agent.
   * @param {number} points - Points to be debited.
   * @param {string} narration - Description of the transaction.
   */
  async debitPoints(userId, points, narration) {
    const wallet = await AgentRewardWallet.findOne({
      where: { user_id: userId },
    });

    if (!wallet) {
      throw new Error("Agent reward wallet not found.");
    }

    if (wallet.amigo_points < points) {
      throw new Error("Insufficient reward points.");
    }

    // Update wallet points
    wallet.amigo_points -= points;
    await wallet.save();

    // Log the transaction
    await AgentRewardWalletTransactions.create({
      reward_wallet_id: wallet.id,
      points,
      type: "debit",
      narration,
    });

    return wallet.amigo_points;
  }

  /**
   * Gets the current balance of the agent's reward wallet.
   * @param {number} userId - ID of the agent.
   * @returns {number} - Current points balance.
   */
  async getBalance(userId) {
    const wallet = await AgentRewardWallet.findOne({
      where: { user_id: userId },
    });

    if (!wallet) {
      //create reward wallet
      var agent = await User.findOne({
        where: {
          user_id: userId,
        },
      });
      if (agent) {
        await AgentRewardWallet.create({
          user_id: userId,
          amigo_points: 0,
        });

        return 0;
      }
      throw new Error("Agent reward wallet not found.");
    }

    return wallet.amigo_points;
  }

  /**
   * Fetches the transaction history of an agent's reward wallet.
   * @param {number} userId - ID of the agent.
   * @param {number} [limit=10] - Number of transactions to fetch.
   * @returns {Array} - List of transactions.
   */
  async getTransactionHistory(userId, page = 1, limit = 10) {
    const wallet = await AgentRewardWallet.findOne({
      where: { user_id: userId },
    });

    if (!wallet) {
      throw new Error("Agent reward wallet not found.");
    }

    return AgentRewardWalletTransactions.findAll({
      where: { reward_wallet_id: wallet.id },
      order: [["createdAt", "DESC"]],
      limit: limit,
      offset: (page - 1) * limit,
    });
  }

  /**
   * Fetches last transaction history of an agent's reward wallet.
   * @param {number} userId - ID of the agent.
   */
  async getLastTransactionHistory(userId) {
    const wallet = await AgentRewardWallet.findOne({
      where: { user_id: userId },
    });

    if (!wallet) {
      throw new Error("Agent reward wallet not found.");
    }

    var reward = await AgentRewardWalletTransactions.findOne({
      where: { reward_wallet_id: wallet.id },
      order: [["createdAt", "DESC"]],
    });

    if (reward) {
      return {
        amount: reward.points,
        type: reward.type,
      };
    } else {
      return null;
    }
  }

  /**
   * Fetches last transaction history of an agent's reward wallet.
   * @param {number} userId - ID of the agent.
   */
  async pointsWillEarn(amount, currency) {
    var euro_amt = await convertCurrency(currency, "EUR", amount);
    var reward_points = Math.ceil(euro_amt); // Each 1 euro equals 1 reward point, rounded up to the nearest whole number
    return reward_points;
  }
}

module.exports = new AgentRewardService();
