const express = require("express");
const router = express.Router();

const nhacLichTiemController = require(
    "../controllers/nhac-lich-tiem.controller"
);

const {
    requireStaff
} = require("../middlewares/nhac-lich-tiem.middleware");

const {
    verifyToken,
    requireRole
} = require("../middlewares/jwt.middleware");

router.get(
    "/danh-sach",
    verifyToken,
    requireRole("ADMIN", "NHAN_VIEN_Y_TE"),
    requireStaff,
    nhacLichTiemController.getDanhSachNhacLich
);

router.post(
    "/gui/:id",
    nhacLichTiemController.validateLichId,
    verifyToken,
    requireRole("ADMIN", "NHAN_VIEN_Y_TE"),
    requireStaff,
    nhacLichTiemController.guiEmailNhacLich
);

module.exports = router;