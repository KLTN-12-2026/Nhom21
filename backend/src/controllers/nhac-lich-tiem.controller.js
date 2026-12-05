const nhacLichTiemService = require(
    "../services/nhac-lich-tiem.service"
);

async function getDanhSachNhacLich(req, res) {

    try {

        const result =
            await nhacLichTiemService.getDanhSachNhacLich(
                req
            );

        return res
            .status(result.status || 200)
            .json(result.body);

    } catch (err) {

        console.error(
            "Lỗi danh sách nhắc lịch:",
            err
        );

        return res.status(500).json({
            message:
                "Lỗi server khi tải danh sách nhắc lịch"
        });
    }
}

function validateLichId(req, res, next) {

    const lichId = Number(req.params.id);

    if (
        !Number.isInteger(lichId) ||
        lichId <= 0
    ) {
        return res.status(400).json({
            message:
                "Mã lịch tiêm không hợp lệ"
        });
    }

    // Lưu ID đã kiểm tra để Service sử dụng.
    req.lichId = lichId;

    return next();
}

async function guiEmailNhacLich(req, res) {

    try {

        const result =
            await nhacLichTiemService.guiEmailNhacLich(
                req
            );

        return res
            .status(result.status || 200)
            .json(result.body);

    } catch (err) {

        console.error(
            "Lỗi gửi email nhắc lịch:",
            err
        );

        return res.status(500).json({
            message:
                "Lỗi server khi gửi email nhắc lịch"
        });
    }
}


module.exports = {
    getDanhSachNhacLich,
    validateLichId,
    guiEmailNhacLich
};
