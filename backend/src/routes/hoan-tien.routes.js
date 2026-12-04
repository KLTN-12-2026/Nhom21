const express = require("express");
const router = express.Router();
const hoanTienController = require("../controllers/hoan-tien.controller");

const {
    requireAdmin
} = require("../middlewares/hoan-tien.middleware");

const {
    verifyToken,
    requireRole
} = require("../middlewares/jwt.middleware");

router.use(verifyToken);
router.use(requireRole("ADMIN"));
router.use(requireAdmin);

router.get(
    "/",
    hoanTienController.getDanhSachHoanTien
);

router.get(
    "/:id",
    hoanTienController.getChiTietHoanTien
);

router.put(
    "/:id/tu-choi",
    hoanTienController.tuChoiHoanTien
);

router.put(
    "/:id/hoan-tien",
    hoanTienController.xacNhanHoanTien
);

module.exports = router;
