const Wallet = require("../../models/wallet");
const WalletTransaction= require("../../models/wallet_transaction");
const {sequelize} = require("../../models/index");
const {convertCurrency} = require("../../helpers/currency.helper");


class WalletService {
    /**
   * Get wallet details by agent ID
   * @param {number} userId - Agent ID
   * @returns {Promise<Object>}
   */

    static async getWalletByAgent(userId){
        const wallet = await Wallet.findOne({
            where:{
                wa_user_id: userId
            },
            include:[
                {
                    model:WalletTransaction,
                    as: "transactions",
                    order:[["createdAt","DESC"]],
                }
            ]
        });
       if (!wallet) {
      throw new Error("Wallet not found for the given agent ID");
    }
    return wallet;
    }

     /**
   * Credit wallet balance by Agent ID
   * @param {number} userId - Agent ID
   * @param {string|number} amount - Amount to credit
   * @param {string} refId - Reference ID for the transaction
   * @param {string} narration - Narration for the transaction
   * @param {string} currency - Currency of the transaction
   * @returns {Promise<Object>}
   */


     static async creditWallet(
        userId,
        amount,
        refId,
        narration,
        currency="INR"
     ){
      const numericAmount = parseFloat(amount);

       if (isNaN(numericAmount) || numericAmount <= 0) {
      throw new Error("Invalid amount. It must be a positive number.");
    }

    const transaction = await sequelize.transaction();


    try {
        
        const wallet = await Wallet.findOne({
            where:{wa_user_id: userId},
            transaction
        });

        if(!wallet){
            throw new Error("Wallet not found for the given agent ID")
        };


        const newBalance = parseFloat(wallet.wa_amount_balance) + numericAmount;
    await wallet.update({ wa_amount_balance: newBalance }, { transaction });


    await WalletTransaction.create({
        wat_wa_id: Wallet.wa_id,
        wat_amount:numericAmount,
        wat_type:"credit",
        wat_ref_id:refId,
        wat_narration:narration,
        wat_currency:currency
    },{
        transaction
    })

    await transaction.commit();

    return {success: true, newBalance};

    } catch (error) {
        await transaction.rollback();
        throw error;
    }
     }

      /**
   * Debit wallet balance by Agent ID
   * @param {number} userId - Agent ID
   * @param {string|number} amount - Amount to debit
   * @param {string} refId - Reference ID for the transaction
   * @param {string} narration - Narration for the transaction
   * @param {string} currency - Currency of the transaction
   * @returns {Promise<Object>}
   */

       static async debitWallet(
    userId,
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
        where: { wa_user_id: userId },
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
   * @param {number} userId - Agent ID
   * @param {Object} pagination - Pagination options (e.g., limit, offset)
   * @returns {Promise<Array>}
   */

  static async getWalletTransactions(userId, { limit = 10, offset = 0 } = {}) {
    const wallet = await Wallet.findOne({ where: { wa_user_id: userId } });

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
   * @param {number} userId - Agent ID
   * @param {string} newPin - New PIN to set
   * @returns {Promise<Object>}
   */

   static async updateWalletPin(userId, newPin){
    const wallet = await Wallet.findOne({where:{
        wa_user_id: userId
    }});


    if(!wallet){
        throw new Error("Wallet not found for the given agent ID"); 
    }

    await wallet.update({wa_pin:newPin});

     return { success: true, message: "Wallet PIN updated successfully" };

   }


    /**
   * Get wallet balance by Agent ID
   * @param {number} userId - Agent ID
   * @returns {Promise<number>}
   */


    static async getWalletBalance(userId){
        const wallet= await Wallet.findOne({
            where:{
                wa_user_id: userId
            }
        });

        if(!wallet){

            throw new Error("Wallet not found for the given agent ID");
        }

        return parseFloat(wallet.wa_amount_balance);

    }

    static async createWalletService(userId, currency="USD"){
         console.log("Creating wallet for agent:", userId, "with currency:", currency);

         const existingWallet = await Wallet.findOne({
            where:{
                wa_user_id:userId
            }
         });

         if(existingWallet){
            if(!existingWallet.wat_currency){
                 await existingWallet.update({ wa_currency: currency });

                 return{
                    success:true,
                   message: "Wallet currency was missing and has been set.",
                   wallet:existingWallet
                 }
            }
            else{
                if(existingWallet.wa_currency != currency){
                   let newBalance = await convertCurrency(existingWallet.wa_currency,currency,existingWallet.wa_amount_balance);
                   existingWallet.wa_amount_balance= newBalance;
                   await existingWallet.save();
                }
            }

           return { success: false, message: "Wallet already exists for this agent" };
         }

         const newWallet = await Wallet.create({
            wa_user_id:userId,
            wa_currency:currency,
            wa_amount_balance:0,
            wa_status:1
         });


         return {
             success: true,
      message: "Wallet created successfully",
      wallet: newWallet,
         }

    }

}


module.exports = WalletService;