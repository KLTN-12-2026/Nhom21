const hoanTienService = require("../services/hoan-tien.service");



async function getDanhSachHoanTien(req, res) {
    try {
        const result =
            await hoanTienService.getDanhSachHoanTien(req);

        return res.status(result.status || 200).json(result.body);

    } catch (err) {
        console.error(
            "Lỗi lấy danh sách hoàn tiền:",
            err
        );

        return res.status(500).json({
            message:
                "Lỗi server khi lấy danh sách yêu cầu hoàn tiền"
        });
    }
}

async function getChiTietHoanTien(req, res) {
    try {
        const result =
            await hoanTienService.getChiTietHoanTien(req);

        return res.status(result.status || 200).json(result.body);

    } catch (err) {
        console.error(
            "Lỗi lấy chi tiết hoàn tiền:",
            err
        );

        return res.status(500).json({
            message:
                "Lỗi server khi lấy chi tiết yêu cầu hoàn tiền"
        });
    }
}

async function tuChoiHoanTien(req, res) {
    try {
        const result =
            await hoanTienService.tuChoiHoanTien(req);

        return res.status(result.status || 200).json(result.body);

    } catch (err) {
        console.error(
            "Lỗi từ chối hoàn tiền:",
            err
        );

        return res.status(500).json({
            message:
                "Lỗi server khi từ chối yêu cầu hoàn tiền"
        });
    }
}

async function xacNhanHoanTien(req, res) {
    try {
        const result =
            await hoanTienService.xacNhanHoanTien(req);

        return res.status(result.status || 200).json(result.body);

    } catch (err) {
        console.error(
            "Lỗi xác nhận hoàn tiền:",
            err
        );

        return res.status(500).json({
            message:
                "Lỗi server khi xác nhận hoàn tiền"
        });
    }
}

module.exports = {
    getDanhSachHoanTien,
    getChiTietHoanTien,
    tuChoiHoanTien,
    xacNhanHoanTien
};
