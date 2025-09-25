const {DataTypes} = require('sequelize');
const {sequelize} = require('./index');

const Airport = sequelize.define('Airport',{
    id:{
        type:DataTypes.INTEGER,
        allowNull:false,
       autoIncrement: true,
    primaryKey: true,
    },
    code:{
        type:DataTypes.STRING,
        allowNull:false
    },
    name:{
        type: DataTypes.STRING,
    allowNull: false,
    },
    city_id:{
          type: DataTypes.INTEGER,
    allowNull: false,
    },

    status: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
  },
   lat: {
    type: DataTypes.DECIMAL(10, 8),
    allowNull: false,
  },
  lng: {
    type: DataTypes.DECIMAL(11, 8),
    allowNull: false,
  },
},{
     tableName: 'airport',
  timestamps: true,
} );

module.exports = Airport;