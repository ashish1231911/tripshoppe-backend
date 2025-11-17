const winston = require('winston');
const moment = require('moment');
const fs = require('fs');
const path = require('path');

// Create logs directory if it doesn't exist
const logsDir = path.join(process.cwd(), 'logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir);
}

// Custom log formats
const logFormat = winston.format.printf(({ level, message, timestamp, module }) => {
  return `${timestamp} [${level.toUpperCase()}] ${module ? `[${module}] ` : ''}${message}`;
});

// Function to create transport for each module
function createModuleTransport(moduleName) {
  const today = moment().format('YYYY-MM-DD');
  console.log("log data",today);
  const moduleDir = path.join(logsDir, today, moduleName);
  console.log("log path",moduleDir)
  if (!fs.existsSync(moduleDir)) {
    //creating folder
    console.log("creating folder")
    fs.mkdirSync(moduleDir, { recursive: true });
  }
  return new winston.transports.File({
    filename: path.join(moduleDir, `${moduleName}-logs.log`),
    level: 'info',
    format: winston.format.combine(
      winston.format.timestamp(),
      winston.format.json(),
      winston.format.metadata({ fillExcept: ['timestamp', 'level', 'message'] }),
      logFormat
    ),
    defaultMeta: { module: moduleName }
  });
}

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json(),
    winston.format.metadata({ fillExcept: ['timestamp', 'level', 'message'] }),
    logFormat
  ),
  transports: [
    createModuleTransport('app'), // Default transport for general logs
  ],
});

// Function to add transport for a new module
function addModuleTransport(moduleName) {
  logger.add(createModuleTransport(moduleName));
}

module.exports = { logger, addModuleTransport };
