const express = require("express");
const router = express.Router();
const priceController = require(
    "../controllers/bang-gia-vaccine.controller"
);

const {
    requireAdmin
} = require(
    "../middlewares/bang-gia-vaccine.middleware"
);

const {
    verifyToken,
    requireRole
} = require(
    "../middlewares/jwt.middleware"
);


router.get(
    "/",
    priceController.getAll
);

router.get(
    "/history/:vaccineId",
    verifyToken,
    requireRole("ADMIN"),
    requireAdmin,
    priceController.getHistory
);

router.post(
    "/",
    verifyToken,
    requireRole("ADMIN"),
    requireAdmin,
    priceController.create
);

router.put(
    "/:id",
    verifyToken,
    requireRole("ADMIN"),
    requireAdmin,
    priceController.update
);

module.exports = router;
