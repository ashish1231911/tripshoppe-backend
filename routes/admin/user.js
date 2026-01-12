var express = require("express");
var router= express.Router();

const agentController = require("../../controllers/admin/user.controller");


router.post("/details", agentController.agentDetails);
router.get("/details/:id", agentController.getAgentDetailById);
router.get("/documents", agentController.getAgentDocuments);
router.get("/commissions/:id", agentController.getAgentCommissionsById);
router.post("/details/save", agentController.saveAgentDetails);
router.post("/update-agent-details", agentController.updateAgentDetails);
router.post("/update-account-status",agentController.updateAccountStatus);
router.post("/update-agent-commissions", agentController.updateAgentCommissions);
router.post("/recharge-wallet", agentController.rechargeWallet);
router.post("/update-password", agentController.updatePassword);
// router.post("/link-patner-agent", agentController.linkPatnerAgent);

// router.get("/api-details/:id", agentController.getAgentApiDetails);
// router.post("/update-agent-api-key-details", agentController.updateAgentApiKeyDetails);

router.post("/admin-employee", agentController.adminEmployee);




module.exports = router;