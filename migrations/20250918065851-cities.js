'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.createTable('cities', {
      ci_id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.BIGINT
      },
      ci_con_id: {
        type: Sequelize.BIGINT,
        allowNull: false
      },
      ci_name: {
        type: Sequelize.STRING(255),
        allowNull: false
      },
      ci_lat: {
        type: Sequelize.STRING(255),
        allowNull: false
      },
      ci_lng: {
        type: Sequelize.STRING(255),
        allowNull: false
      },
      ci_pretty_name: {
        type: Sequelize.STRING(255),
        allowNull: false
      },
      ci_polygon: {
        type: Sequelize.GEOMETRY('POLYGON'),
        allowNull: true
      },
      ci_azure_polygon_id: {
        type: Sequelize.STRING(255),
        allowNull: true,
        defaultValue: '[]'
      },
      ci_status: {
        type: Sequelize.TINYINT,
        allowNull: false,
        defaultValue: 1,
        comment: '0 deactive , 1 active'
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      },
      ci_img: {
        type: Sequelize.STRING(255),
        allowNull: true
      },
      ci_alt: {
        type: Sequelize.STRING(255),
        allowNull: true
      },
      ci_title: {
        type: Sequelize.STRING(255),
        allowNull: true
      },
      ci_show_experience: {
        type: Sequelize.TINYINT(1),
        allowNull: true,
        comment: 'to show city in experience'
      },
      ci_top_rated: {
        type: Sequelize.TINYINT(1),
        allowNull: true
      },
      ci_featured: {
        type: Sequelize.TINYINT(1),
        allowNull: true
      },
      ci_tranding: {
        type: Sequelize.TINYINT(1),
        allowNull: true
      },
      burger_image: {
        type: Sequelize.STRING(255),
        allowNull: true
      },
      burger_alt: {
        type: Sequelize.STRING(255),
        allowNull: true
      },
      burger_title: {
        type: Sequelize.STRING(255),
        allowNull: true
      },
      currency: {
        type: Sequelize.STRING(255),
        allowNull: false,
        defaultValue: 'USD'
      },
      language: {
        type: Sequelize.STRING(255),
        allowNull: true
      },
      best_time_to_visit: {
        type: Sequelize.STRING(255),
        allowNull: true
      },
      description: {
        type: Sequelize.TEXT,
        allowNull: true
      },
      ci_page_data: {
        type: Sequelize.JSON,
        allowNull: true
      },
      ci_slug: {
        type: Sequelize.STRING(255),
        allowNull: true
      },
      additional_transfer_data: {
        type: Sequelize.JSON,
        allowNull: true
      },
      timezoneOffset: {
        type: Sequelize.INTEGER,
        allowNull: true
      }
    });
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.dropTable('cities');
  }
};