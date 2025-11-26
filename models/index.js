"use strict";

const fs = require("fs");
const path = require("path");
const Sequelize = require("sequelize");
const basename  = path.basename(__filename);
const env = process.env.NODE_ENV  || "development";
const config =  require("../config/config")
const dbConfig = config[env];


const sequelize = new Sequelize(dbConfig.database ,
    dbConfig.username,
    dbConfig.password, 
    {
        host: dbConfig.host,
        port: dbConfig.port,
        dialect: dbConfig.dialect,
        // dialectOptions: {
        //     ssl: {
        //       require: true, // Enforce SSL
        //       rejectUnauthorized: true // Recommended for security
        //     }
        //   },
        pool:{
            max:10,
            acquire:60000
        }
    }

)

console.log("db connection");

exports.sequelize = sequelize;