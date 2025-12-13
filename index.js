const express = require("express");
const cors = require("cors");
const path = require("path");
const logger = require("morgan");
const cookieParser = require("cookie-parser");
const createError = require("http-errors"); 
require("dotenv").config({ path: "./.env" });


const { sequelize } = require("./models/index");
const agentRouter  = require("./routes/agent/index");
const adminRouter  = require("./routes/admin/index")
const {client,initExchangeRates} = require("./helpers/redis.helper")

const app = express();

client
 .connect()
 .then(()=> {
  console.log("Redis client connected");
  initExchangeRates();

 }).catch((err)=>{
  console.error("Failed to connect to Redis:", err)
 })

 const dns = require("dns");


const allowedOrigins =
  process.env.NODE_ENV === "production"
    ? [
        "https://www.operose.net.in",
        "https://operose.net.in",
      ]
    : [
        "http://localhost:3000",
        "http://localhost:3001",
        "http://localhost:3003",
      ];

app.use(cors({
  origin: function (origin, callback) {
    // allow mobile apps / postman / server-to-server
    if (!origin) return callback(null, true);

    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error(`CORS blocked: ${origin}`));
    }
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "x-api-key"
  ],
  exposedHeaders: ["Authorization"]
}));

// 🔥 REQUIRED for Azure + Axios
app.options("*", cors());


// Set IPv4 preference globally
dns.setDefaultResultOrder('ipv4first');

app.use(logger("dev"));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, "public")));
app.use(express.json({ limit: "10mb" })); 
app.use(
  express.urlencoded({ limit: "10mb", extended: true, parameterLimit: 50000 })
);

// View engine setup
app.set("views", path.join(__dirname, "views"));
app.set("view engine", "ejs");
app.set("trust proxy", true);

// Routes (example route so app doesn't 404 immediately)
app.get("/", (req, res) => {
  res.send("API is running...");
});

app.use("/agent",agentRouter );
app.use("/admin", adminRouter);

// Catch 404 and forward to error handler
app.use((req, res, next) => {
  next(createError(404));
});

// Error log middleware
app.use((err, req, res, next) => {
  const xForwardedFor = req.headers["x-forwarded-for"];
  const ipAddress = xForwardedFor
    ? xForwardedFor.split(",")[0].trim()
    : req.connection.remoteAddress;

  console.error("Error occurred:", err, "IP:", ipAddress);

  let statusCode = err.status || 500;
  let message = "We're experiencing technical difficulties. Please try again later.";

  if (statusCode !== 500) {
    if (statusCode === 404) message = "The requested resource was not found.";
    else if (statusCode === 401) message = "You are not authorized to access this resource.";
    else if (statusCode === 403) message = "Access to this resource is forbidden.";
    else if (statusCode === 400) message = "Invalid request. Please check your input and try again.";
  }

  res.status(statusCode).json({
    status: false,
    message,
  });
});


sequelize.authenticate()
  .then(() => {
    console.log("Database connected successfully.");
    app.listen(process.env.PORT || 5000, () => {
      console.log(`Server running on port ${process.env.PORT || 5000}`);
    });
  })
  .catch(err => {
    console.error(" Unable to connect to database:", err);
  });

module.exports = app;
