const hoSoTiemService = require(
    "../services/ho-so-tiem.service"
);

const {
    canAccessOwnProfileOrAdmin,
    isMedicalStaff,
    canViewVaccinationHistory,
    validateProfilePayload
} = require(
    "../middlewares/ho-so-tiem.middleware"
);

async function getProfile(req, res) {
    const { userId } = req.params;

    // KIỂM TRA USER ID
    if (!userId) {
        return res.status(400).json({
            message: "Thiếu userId"
        });
    }

    // PHÂN QUYỀN
    if (
        !canAccessOwnProfileOrAdmin(
            req,
            userId
        )
    ) {
        return res.status(403).json({
            message:
                "Bạn không có quyền xem thông tin này"
        });
    }

    try {
        const rows =
            await hoSoTiemService.getProfile(
                userId
            );

        if (rows.length === 0) {
            return res.status(404).json({
                message:
                    "Không tìm thấy thông tin cá nhân"
            });
        }

        return res.json(rows[0]);

    } catch (err) {
        console.error(
            "Lỗi lấy thông tin cá nhân:",
            err
        );

        return res.status(500).json({
            message:
                "Lỗi server khi lấy thông tin cá nhân"
        });
    }
}

async function updateProfile(req, res) {
    const { userId } = req.params;

    // KIỂM TRA USER ID
    if (!userId) {
        return res.status(400).json({
            message: "Thiếu userId"
        });
    }

    // PHÂN QUYỀN
    if (
        !canAccessOwnProfileOrAdmin(
            req,
            userId
        )
    ) {
        return res.status(403).json({
            message:
                "Bạn không có quyền cập nhật thông tin này"
        });
    }

    // VALIDATION THÔNG TIN CÁ NHÂN
    const validated =
        validateProfilePayload(
            req.body
        );

    if (!validated.ok) {
        return res.status(400).json({
            message: validated.message
        });
    }

    try {
        // KIỂM TRA NGƯỜI DÙNG
        const userRows =
            await hoSoTiemService.getUserById(
                userId
            );

        if (userRows.length === 0) {
            return res.status(404).json({
                message:
                    "Không tìm thấy người dùng"
            });
        }

        // KIỂM TRA EMAIL TRÙNG
        const emailRows =
            await hoSoTiemService.checkDuplicateEmail(
                validated.data.email,
                userId
            );

        if (emailRows.length > 0) {
            return res.status(400).json({
                message: "Email đã tồn tại"
            });
        }

        // KIỂM TRA PROFILE ĐÃ TỒN TẠI
        const existsRows =
            await hoSoTiemService.checkProfileExists(
                userId
            );

        if (existsRows.length === 0) {
            // CHƯA CÓ PROFILE → INSERT
            await hoSoTiemService.createProfile(
                userId,
                validated.data
            );
        } else {
            // ĐÃ CÓ PROFILE → UPDATE
            await hoSoTiemService.updateProfile(
                userId,
                validated.data
            );
        }

        return res.json({
            message:
                "Cập nhật thông tin cá nhân thành công"
        });

    } catch (err) {
        console.error(
            "Lỗi cập nhật thông tin cá nhân:",
            err
        );

        return res.status(500).json({
            message:
                "Lỗi server khi cập nhật thông tin cá nhân"
        });
    }
}

async function searchCustomers(req, res) {
    // PHÂN QUYỀN
    if (!isMedicalStaff(req)) {
        return res.status(403).json({
            message:
                "Chỉ nhân viên y tế mới có quyền sử dụng chức năng này"
        });
    }

    const { search } = req.query;

    try {
        const rows =
            await hoSoTiemService.searchCustomers(
                search
            );

        return res.json(rows);

    } catch (err) {
        console.error(
            "Lỗi lấy danh sách khách hàng:",
            err
        );

        return res.status(500).json({
            message:
                "Lỗi server khi lấy danh sách khách hàng"
        });
    }
}

async function getVaccinationHistory(req, res) {
    const { userId } = req.params;

    // KIỂM TRA ID
    const targetUserId = Number(userId);

    if (
        !Number.isInteger(targetUserId) ||
        targetUserId <= 0
    ) {
        return res.status(400).json({
            message:
                "ID người dùng không hợp lệ"
        });
    }

    // PHÂN QUYỀN
    if (
        !canViewVaccinationHistory(
            req,
            targetUserId
        )
    ) {
        return res.status(403).json({
            message:
                "Bạn không có quyền xem hồ sơ tiêm này"
        });
    }

    try {
        // KIỂM TRA KHÁCH HÀNG
        const userRows =
            await hoSoTiemService.getCustomerById(
                targetUserId
            );

        if (userRows.length === 0) {
            return res.status(404).json({
                message:
                    "Không tìm thấy khách hàng"
            });
        }

        // LẤY LỊCH SỬ TIÊM
        const rows =
            await hoSoTiemService.getVaccinationHistory(
                targetUserId
            );

        return res.json(rows);

    } catch (err) {
        console.error(
            "Lỗi truy vấn hồ sơ tiêm:",
            err
        );

        return res.status(500).json({
            message:
                "Lỗi server khi lấy hồ sơ tiêm"
        });
    }
}

module.exports = {
    getProfile,
    updateProfile,
    searchCustomers,
    getVaccinationHistory
};
