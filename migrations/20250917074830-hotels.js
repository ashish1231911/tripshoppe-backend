'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    
    await queryInterface.createTable('hotels',{
      id:{
        type:Sequelize.BIGINT,
        primaryKey: true,
        autoIncrement:true,
        allowNull:false
      },
      name:{
        type: Sequelize.STRING,
        allowNull:false
      },
      description:{
        type:Sequelize.JSON,
        allowNull:true,
      },
      rating:{
        type:Sequelize.INTEGER,
        allowNull:true
      },
      geolocation:{
        type:Sequelize.JSON,
        allowNull:true
      },
      address:{
        type:Sequelize.TEXT,
        allowNull:true
      },
      address_obj:{
        type:Sequelize.JSON,
        allowNull:true,
      },
      thumb_img:{
        type:Sequelize.TEXT,
        allowNull:true
      },
      images:{
        type:Sequelize.JSON,
        allowNull:true,
      },
      facilities:{
        type:Sequelize.JSON,
        allowNull:true,
      },
      property_type:{
        type:Sequelize.STRING,
        allowNull:true
      },
      contact:{
        type:Sequelize.JSON,
        allowNull:true
      },
      provider_ids:{
        type:Sequelize.JSON,
        allowNull:true
      },
      review_rating:{
        type:Sequelize.DOUBLE,
        allowNull:true
      },
      review_count:{
        type:Sequelize.INTEGER,
        allowNull:true
      },
      city_id:{
        type:Sequelize.BIGINT,
        allowNull:true
      },
      is_deleted:{
        type:Sequelize.TINYINT,
        allowNull:true,
        defaultValue:0,
      },
      last_fetched_price:{
        type:Sequelize.JSON,
        allowNull:true,
        comment: 'Stores last fetched price for 1 night including price, currency, and provider',
      },
      last_price_updated_at:{
        type:Sequelize.DATE,
        allowNull:true,
        comment: 'Timestamp of when the last fetched price was updated'
      },
      featured:{
        type:Sequelize.TINYINT,
        allowNull:true,
        defaultValue:0
      },
      trending:{
        type:Sequelize.TINYINT,
        allowNull:true,
        defaultValue:0,
      },
      popular:{
        type:Sequelize.TINYINT,
        allowNull:true,
        defaultValue:0,
      },
      tags:{
        type:Sequelize.JSON,
        allowNull:true,
      },
      tripjack_id:{
        type:Sequelize.STRING(50),
        allowNull:true
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
      },
    })
  },

  async down (queryInterface, Sequelize) {
    /**
     * Add reverting commands here.
     *
     * Example:
     * await queryInterface.dropTable('users');
     */
    await queryInterface.dropTable('hotels')
  }
};
