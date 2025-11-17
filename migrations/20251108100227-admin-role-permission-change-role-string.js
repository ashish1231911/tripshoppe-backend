'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Step 1: Drop the existing foreign key constraint
    await queryInterface.removeConstraint(
      'admin_role_permissions',
      'admin_role_permissions_ibfk_1' // This might be different, check your DB
    );
    
    // Alternative if you don't know the constraint name:
    // await queryInterface.sequelize.query(
    //   'ALTER TABLE admin_role_permissions DROP FOREIGN KEY admin_role_permissions_ibfk_1'
    // );

    // Step 2: Change role_id column type to STRING
    await queryInterface.changeColumn('admin_role_permissions', 'role_id', {
      type: Sequelize.STRING,
      allowNull: false,
    });

    // Step 3: Update existing data - convert role IDs to role names
    await queryInterface.sequelize.query(`
      UPDATE admin_role_permissions arp
      INNER JOIN admin_roles ar ON arp.role_id = ar.id
      SET arp.role_id = ar.name
    `);

    // Step 4: Add new foreign key constraint referencing admin_roles.name
    await queryInterface.addConstraint('admin_role_permissions', {
      fields: ['role_id'],
      type: 'foreign key',
      name: 'admin_role_permissions_role_name_fk',
      references: {
        table: 'admin_roles',
        field: 'name',
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
    });
  },

  async down(queryInterface, Sequelize) {
    // Step 1: Drop the new foreign key constraint
    await queryInterface.removeConstraint(
      'admin_role_permissions',
      'admin_role_permissions_role_name_fk'
    );

    // Step 2: Convert role names back to IDs (if rolling back)
    await queryInterface.sequelize.query(`
      UPDATE admin_role_permissions arp
      INNER JOIN admin_roles ar ON arp.role_id = ar.name
      SET arp.role_id = ar.id
    `);

    // Step 3: Change role_id column type back to INTEGER
    await queryInterface.changeColumn('admin_role_permissions', 'role_id', {
      type: Sequelize.INTEGER,
      allowNull: false,
    });

    // Step 4: Restore original foreign key constraint
    await queryInterface.addConstraint('admin_role_permissions', {
      fields: ['role_id'],
      type: 'foreign key',
      name: 'admin_role_permissions_ibfk_1',
      references: {
        table: 'admin_roles',
        field: 'id',
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
    });
  }
};