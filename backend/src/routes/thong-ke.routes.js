const express = require("express");
const router = express.Router();

const thongKeController = require(
    "../controllers/thong-ke.controller"
);

const {
    verifyToken,
    requireRole
} = require("../middlewares/jwt.middleware");

const {
    requireStatsUser
} = require("../middlewares/thong-ke.middleware");

router.use(verifyToken);
router.use(requireStatsUser);

router.get(
    "/overview",
    requireRole("ADMIN", "NHAN_VIEN_Y_TE"),
    thongKeController.getOverview
);

router.get(
    "/summary",
    requireRole("ADMIN", "NHAN_VIEN_Y_TE"),
    thongKeController.getOverview
);

router.get(
    "/vaccines",
    requireRole("ADMIN", "NHAN_VIEN_Y_TE"),
    thongKeController.getVaccines
);

router.get(
    "/injection-report",
    requireRole("ADMIN", "NHAN_VIEN_Y_TE"),
    thongKeController.getInjectionReport
);

router.get(
    "/tiem-report",
    requireRole("ADMIN", "NHAN_VIEN_Y_TE"),
    thongKeController.getInjectionReport
);

router.get(
    "/stock-report",
    requireRole("ADMIN", "NHAN_VIEN_Y_TE"),
    thongKeController.getStockReport
);

router.get(
    "/kho-report",
    requireRole("ADMIN", "NHAN_VIEN_Y_TE"),
    thongKeController.getStockReport
);

router.get(
    "/vaccine-kho",
    requireRole("ADMIN", "NHAN_VIEN_Y_TE"),
    thongKeController.getStockReport
);

router.get(
    "/vaccine-report",
    requireRole("ADMIN", "NHAN_VIEN_Y_TE"),
    thongKeController.getVaccineReport
);

router.get(
    "/revenue-report",
    requireRole("ADMIN"),
    thongKeController.getRevenueReport
);

router.use(
    thongKeController.handleStatsError
);

module.exports = router;
