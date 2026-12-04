const express = require("express");
const router = express.Router();

const hoSoTiemController = require(
    "../controllers/ho-so-tiem.controller"
);

const { verifyToken } = require(
    "../middlewares/jwt.middleware"
);

router.get(
    "/profile/:userId",
    verifyToken,
    hoSoTiemController.getProfile
);

router.put(
    "/profile/:userId",
    verifyToken,
    hoSoTiemController.updateProfile
);

router.get(
    "/",
    verifyToken,
    hoSoTiemController.searchCustomers
);

router.get(
    "/user/:userId",
    verifyToken,
    hoSoTiemController.getVaccinationHistory
);

module.exports = router;
