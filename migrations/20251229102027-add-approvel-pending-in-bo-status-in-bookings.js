'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    /**
     * Add booking approval pending status (10)
     */
    await queryInterface.changeColumn('bookings', 'bo_status', {
      type: Sequelize.TINYINT,
      allowNull: false,
      defaultValue: 0,
      comment:
        '0 booked, 1 booking started, 2 driver reached, 3 cancel, 4 guest pickup, 5 completed, 6 driver no show, 7 guest no show, 8 assigned to operator, 9 soft assign, 10 booking approval pending',
    });

    /**
     * Update bo_type enum
     * Remove: experience
     * Add: flight, insurance
     */
    await queryInterface.changeColumn('bookings', 'bo_type', {
      type: Sequelize.ENUM(
        'transfer',
        'rental',
        'hotel',
        'esim',
        'ferry',
        'flight',
        'insurance'
      ),
   
    });
  },

  async down (queryInterface, Sequelize) {
    /**
     * Revert booking status comment
     */
    await queryInterface.changeColumn('bookings', 'bo_status', {
      type: Sequelize.TINYINT,
      allowNull: false,
      defaultValue: 0,
      comment:
        '0 booked, 1 booking started, 2 driver reached, 3 cancel, 4 guest pickup, 5 completed, 6 driver no show, 7 guest no show, 8 assigned to operator, 9 soft assign',
    });

    /**
     * Revert bo_type enum
     */
    await queryInterface.changeColumn('bookings', 'bo_type', {
      type: Sequelize.ENUM(
        'transfer',
        'rental',
        'experience',
        'hotel',
        'esim',
        'ferry'
      ),
   
    });
  }
};
