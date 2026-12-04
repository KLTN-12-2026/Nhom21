const express = require("express");
const router = express.Router();
const {
    verifyToken,
    requireRole
} = require("../middlewares/jwt.middleware");

const thanhToanController = require("../controllers/thanh-toan.controller");

router.get(
    "/thong-tin/:lichTiemId",
    verifyToken,
    requireRole("KHACH_HANG", "ADMIN", "NHAN_VIEN_Y_TE"),
    thanhToanController.getThongTinThanhToan
);

router.post(
    "/vnpay/create",
    verifyToken,
    requireRole("KHACH_HANG"),
    thanhToanController.createVnpayPayment
);

router.get(
    "/vnpay/return",
    thanhToanController.vnpayReturn
);

router.get(
    "/vnpay/ipn",
    thanhToanController.vnpayIpn
);

router.post(
    "/tien-mat",
    verifyToken,
    requireRole("KHACH_HANG"),
    thanhToanController.createCashPayment
);

router.post(
    "/tien-mat/xac-nhan",
    verifyToken,
    requireRole("ADMIN", "NHAN_VIEN_Y_TE"),
    thanhToanController.confirmCashPayment
);

router.get(
    "/admin",
    verifyToken,
    requireRole("ADMIN"),
    thanhToanController.getAdminPayments
);

router.get(
    "/khach-hang",
    verifyToken,
    requireRole("KHACH_HANG"),
    thanhToanController.getCustomerPayments
);

module.exports = router;
