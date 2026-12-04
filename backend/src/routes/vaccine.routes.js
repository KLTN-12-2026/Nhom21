const express = require("express");
const router = express.Router();
const vaccineController = require("../controllers/vaccine.controller");

const {
    verifyToken,
    requireRole
} = require("../middlewares/jwt.middleware");

const {
    validateVaccine,
    validateVaccineId
} = require("../middlewares/vaccine.middleware");

const {
    uploadSingleImage
} = require("../middlewares/vaccine-upload.middleware");

router.get(
    "/",
    vaccineController.getVaccines
);

router.get(
    "/:id",
    validateVaccineId,
    vaccineController.getVaccineById
);

router.post(
    "/",
    verifyToken,
    requireRole("ADMIN"),
    uploadSingleImage,
    validateVaccine,
    vaccineController.createVaccine
);

router.put(
    "/:id",
    verifyToken,
    requireRole("ADMIN"),
    validateVaccineId,
    uploadSingleImage,
    validateVaccine,
    vaccineController.updateVaccine
);

router.patch(
    "/:id/stop",
    verifyToken,
    requireRole("ADMIN"),
    validateVaccineId,
    vaccineController.stopVaccine
);

router.patch(
    "/:id/activate",
    verifyToken,
    requireRole("ADMIN"),
    validateVaccineId,
    vaccineController.activateVaccine
);

module.exports = router;
