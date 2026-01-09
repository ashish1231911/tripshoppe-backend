var express = require("express");
var router = express.Router();
const employeeController = require("../../controllers/empolyee/employee.controller");
const multer = require("multer");

const {authMiddleware} = require("../../middlewares/userAuthMiddleware");


const storage = multer.memoryStorage();

const upload = multer({
    storage:storage,
    limits:{
         fileSize: 5 * 1024 * 1024, // 5MB limit 
    },
    fileFilter:(req, file, cb) => {
           // Accept only image files
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed!'), false);
    }
 
    }
})



router.get("/get-employees-with-bookings", authMiddleware,employeeController.getEmployeeWithBookings )
router.post("/add-employee", authMiddleware,  upload.single('photo'),  employeeController.addEmployee);
router.get("/get-employees", authMiddleware, employeeController.getEmployees);
router.post("/create-group", authMiddleware,employeeController.createGroup );
router.get("/get-all-groups", authMiddleware,employeeController.getAllGroups);
router.get('/get-group/:group_id', authMiddleware, employeeController.getGroupDetails);
router.put("/update-booking-approval",authMiddleware, employeeController.updateBookingApproval);
router.post("/add-company-details", authMiddleware, upload.single('company_logo'), employeeController.addCompnayDetails);
router.post("/create-reports", authMiddleware, employeeController.createReport);
router.get("/get-bookings", authMiddleware, employeeController.getBookings);
router.get("/get-report",authMiddleware, employeeController.getReports);
router.post("/add-service-issue", authMiddleware, employeeController.addServiceIssue);
router.get("/wallet-transaction-data", authMiddleware, employeeController.walletTransactionData);
router.get("/get-employee-details", authMiddleware, employeeController.getLoggedEmpoyeeDetails);
router.put("/update-employee-details", 
  authMiddleware, 
  upload.single('photo'), 
  employeeController.updateLoggedEmployeeDetails
)

router.post("/update-employee-password", authMiddleware, employeeController.updatePassword)






module.exports = router