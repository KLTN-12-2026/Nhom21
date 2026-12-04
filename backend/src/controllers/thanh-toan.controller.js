const thanhToanService = require("../services/thanh-toan.service");

async function getThongTinThanhToan(req, res) {
    try {
        const result =
            await thanhToanService.getThongTinThanhToan(req);

        return res.status(result.status || 200).json(result.body);

    } catch (err) {
        console.error(
            "Lỗi lấy thông tin thanh toán:",
            err
        );

        return res.status(500).json({
            message: "Lỗi server khi lấy thông tin thanh toán"
        });
    }
}

async function createVnpayPayment(req, res) {
    try {
        const result =
            await thanhToanService.createVnpayPayment(req);

        return res.status(result.status || 200).json(result.body);

    } catch (err) {
        console.error(
            "Lỗi tạo thanh toán VNPAY:",
            err
        );

        return res.status(500).json({
            message:
                err?.message ||
                "Lỗi server khi tạo thanh toán VNPAY"
        });
    }
}

async function vnpayReturn(req, res) {
    try {
        const result =
            await thanhToanService.vnpayReturn(req);

        return res.status(result.status || 200).json(result.body);

    } catch (err) {
        console.error(
            "Lỗi xử lý VNPAY return:",
            err
        );

        return res.status(500).json({
            success: false,
            message: "Lỗi server khi xử lý kết quả VNPAY"
        });
    }
}


async function vnpayIpn(req, res) {
    try {
        const result =
            await thanhToanService.vnpayIpn(req);

        return res.status(result.status || 200).json(result.body);

    } catch (err) {
        console.error(
            "Lỗi xử lý VNPAY IPN:",
            err
        );

        // Giữ nguyên định dạng phản hồi IPN của VNPAY
        return res.status(200).json({
            RspCode: "99",
            Message: "Unknown error"
        });
    }
}

async function createCashPayment(req, res) {
    try {
        const result =
            await thanhToanService.createCashPayment(req);

        return res.status(result.status || 200).json(result.body);

    } catch (err) {
        console.error(
            "Lỗi tạo thanh toán tiền mặt:",
            err
        );

        return res.status(500).json({
            message: "Lỗi server khi tạo thanh toán tiền mặt"
        });
    }
}

async function confirmCashPayment(req, res) {
    try {
        const result =
            await thanhToanService.confirmCashPayment(req);

        return res.status(result.status || 200).json(result.body);

    } catch (err) {
        console.error(
            "Lỗi xác nhận tiền mặt:",
            err
        );

        return res.status(500).json({
            message: "Lỗi server khi xác nhận tiền mặt"
        });
    }
}

async function getAdminPayments(req, res) {
    try {
        const result =
            await thanhToanService.getAdminPayments(req);

        return res.status(result.status || 200).json(result.body);

    } catch (err) {
        console.error(
            "Lỗi lấy danh sách thanh toán Admin:",
            err
        );

        return res.status(500).json({
            message: "Lỗi server khi lấy danh sách thanh toán"
        });
    }
}

// Lấy danh sách thanh toán của khách hàng
const getCustomerPayments = async (req, res) => {
    try {
        const result = await thanhToanService.getCustomerPayments(req);

        return res.status(result.status || 200).json(result.body);
    } catch (error) {
        console.error(
            "Lỗi lấy danh sách thanh toán khách hàng:",
            error
        );

        return res.status(500).json({
            message: "Lỗi máy chủ khi lấy danh sách thanh toán."
        });
    }
};

module.exports = {
    getThongTinThanhToan,
    createVnpayPayment,
    vnpayReturn,
    vnpayIpn,
    createCashPayment,
    confirmCashPayment,
    getAdminPayments,
    getCustomerPayments
};
