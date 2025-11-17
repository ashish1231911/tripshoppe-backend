'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    /**
     * Add altering commands here.
     *
     * Example:
     * await queryInterface.createTable('users', { id: Sequelize.INTEGER });
     */

    await queryInterface.addColumn('users', 'user_company_name', {
      type: Sequelize.STRING(255),
      allowNull: true
    });

    await queryInterface.addColumn('users', 'user_company_type', {
      type: Sequelize.ENUM(
        'partner firm',
        'proprietorship',
        'llc',
        'pvt ltd',
        'other'
      ),
      allowNull: true
    });
  
    await queryInterface.addColumn('users', 'user_company_website', {
      type: Sequelize.STRING(255),
      allowNull: true
    });

    await queryInterface.addColumn('users', 'user_company_phone', {
      type: Sequelize.STRING(255),
      allowNull: true
    });

    await queryInterface.addColumn('users', 'user_country_id', {
      type: Sequelize.INTEGER,
      allowNull: true
    });

    await queryInterface.addColumn('users', 'user_city_id', {
      type: Sequelize.INTEGER,
      allowNull: true
    });

    await queryInterface.addColumn('users', 'user_country_name', {
      type: Sequelize.STRING(255),
      allowNull: true
    });

    await queryInterface.addColumn('users', 'user_city_name', {
      type: Sequelize.STRING(255),
      allowNull: true
    });

    await queryInterface.addColumn('users', 'user_tax_id_number', {
      type: Sequelize.STRING(255),
      allowNull: true
    });

    await queryInterface.addColumn('users', 'user_tax_certificate', {
      type: Sequelize.STRING(255),
      allowNull: true
    });

    await queryInterface.addColumn('users', 'user_legal_entity_name', {
      type: Sequelize.STRING(255),
      allowNull: true
    });

    // Fixed: removed space before 'ag_legal_entity_city_id'
    await queryInterface.addColumn('users', 'user_legal_entity_city_id', {
      type: Sequelize.INTEGER,
      allowNull: true
    });

    await queryInterface.addColumn('users', 'user_legal_city_name', {
      type: Sequelize.STRING(255),
      allowNull: true
    });

    await queryInterface.addColumn('users', 'user_legal_country_name', {
      type: Sequelize.STRING(255),
      allowNull: true
    });

    await queryInterface.addColumn('users', 'user_legal_address', {
      type: Sequelize.TEXT,
      allowNull: true
    });

    await queryInterface.addColumn('users', 'user_legal_address_postcode', {
      type: Sequelize.STRING(255),
      allowNull: true
    });

    // Fixed: removed hyphen in column name
    await queryInterface.addColumn('users', 'user_legal_contract_currency', {
      type: Sequelize.STRING(255),
      allowNull: true,
      defaultValue: "USD"
    });

    await queryInterface.addColumn('users', 'user_brand_name', {
      type: Sequelize.STRING(255),
      allowNull: true
    });

    await queryInterface.addColumn('users', 'user_brand_logo', {
      type: Sequelize.STRING(255),
      allowNull: true
    });

    await queryInterface.addColumn('users', 'user_consent_signed', {
      type: Sequelize.BOOLEAN,
      defaultValue: false
    });

    await queryInterface.addColumn('users', 'user_consent_signed_at', {
      type: Sequelize.DATE,
      allowNull: true
    });

    await queryInterface.addColumn('users', 'user_consent_ip_address', {
      type: Sequelize.STRING(255),
      allowNull: true
    });

    await queryInterface.addColumn('users', 'user_consent_sign', {
      type: Sequelize.STRING(255),
      allowNull: true
    });

    await queryInterface.addColumn('users', 'user_account_status', {
      type: Sequelize.ENUM('pending', 'requested', 'blocked', 'active'),
      allowNull: false,
      defaultValue: 'pending'
    });

    await queryInterface.addColumn('users', 'user_admin_verified', {
      type: Sequelize.BOOLEAN,
      defaultValue: false
    });

    await queryInterface.addColumn('users', 'user_admin_verified_by', {
      type: Sequelize.BIGINT,
      allowNull: true
    });

    await queryInterface.addColumn('users', 'user_admin_verified_at', {
      type: Sequelize.DATE,
      allowNull: true
    });

    await queryInterface.addColumn('users', 'user_parent_agent_id', {
      type: Sequelize.BIGINT,
      allowNull: true
    });

    await queryInterface.addColumn('users', 'user_last_login', {
      type: Sequelize.DATE,
      allowNull: true
    });

    await queryInterface.addColumn('users', 'user_failed_login_attempts', {
      type: Sequelize.INTEGER,
      defaultValue: 0
    });

    await queryInterface.addColumn('users', 'user_locked_until', {
      type: Sequelize.DATE,
      allowNull: true
    });

    // Removed duplicate: user_parent_agent_id was already added above
    await queryInterface.addColumn('users', 'parent_agent_id', {
      type: Sequelize.BIGINT,
      allowNull: true
    });
  },

  async down (queryInterface, Sequelize) {
    /**
     * Add reverting commands here.
     */
    
    await queryInterface.removeColumn('users', 'user_company_name');
    await queryInterface.removeColumn('users', 'user_company_type');
    await queryInterface.removeColumn('users', 'user_company_website');
    await queryInterface.removeColumn('users', 'user_company_phone');
    await queryInterface.removeColumn('users', 'user_country_id');
    await queryInterface.removeColumn('users', 'user_city_id');
    await queryInterface.removeColumn('users', 'user_country_name');
    await queryInterface.removeColumn('users', 'user_city_name');
    await queryInterface.removeColumn('users', 'user_tax_id_number');
    await queryInterface.removeColumn('users', 'user_tax_certificate');
    await queryInterface.removeColumn('users', 'user_legal_entity_name');
    await queryInterface.removeColumn('users', 'user_legal_entity_city_id');
    await queryInterface.removeColumn('users', 'user_legal_city_name');
    await queryInterface.removeColumn('users', 'user_legal_country_name');
    await queryInterface.removeColumn('users', 'user_legal_address');
    await queryInterface.removeColumn('users', 'user_legal_address_postcode');
    await queryInterface.removeColumn('users', 'user_legal_contract_currency');
    await queryInterface.removeColumn('users', 'user_brand_name');
    await queryInterface.removeColumn('users', 'user_brand_logo');
    await queryInterface.removeColumn('users', 'user_consent_signed');
    await queryInterface.removeColumn('users', 'user_consent_signed_at');
    await queryInterface.removeColumn('users', 'user_consent_ip_address');
    await queryInterface.removeColumn('users', 'user_consent_sign');
    await queryInterface.removeColumn('users', 'user_account_status');
    await queryInterface.removeColumn('users', 'user_admin_verified');
    await queryInterface.removeColumn('users', 'user_admin_verified_by');
    await queryInterface.removeColumn('users', 'user_admin_verified_at');
    await queryInterface.removeColumn('users', 'user_parent_agent_id');
    await queryInterface.removeColumn('users', 'user_last_login');
    await queryInterface.removeColumn('users', 'user_failed_login_attempts');
    await queryInterface.removeColumn('users', 'user_locked_until');
    await queryInterface.removeColumn('users', 'parent_agent_id');
  }
};