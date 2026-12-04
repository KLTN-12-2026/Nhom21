const db = require("../config/db");

function getAuthInfo(req) {

    const currentUserId = Number(
        req.user?.id
    );

    const currentRole = String(
        req.user?.vai_tro || ""
    ).trim();

    return {
        currentUserId,
        currentRole
    };
}

async function requireAdmin(req, res, next) {

    const {
        currentUserId,
        currentRole
    } = getAuthInfo(req);

    if (
        !Number.isInteger(currentUserId) ||
        currentUserId <= 0
    ) {
        return res.status(401).json({
            message: "Bạn chưa đăng nhập"
        });
    }

    if (currentRole !== "ADMIN") {
        return res.status(403).json({
            message: "Chức năng này chỉ dành cho ADMIN"
        });
    }

    try {

        const [rows] = await db.query(
            `
            SELECT
                id,
                vai_tro,
                trang_thai
            FROM nguoi_dung
            WHERE id = ?
            LIMIT 1
            `,
            [currentUserId]
        );

        // Không tìm thấy tài khoản
        if (rows.length === 0) {
            return res.status(401).json({
                message: "Không tìm thấy tài khoản đăng nhập"
            });
        }

        const nguoiDung = rows[0];

        // Tài khoản trong DB không phải ADMIN
        if (nguoiDung.vai_tro !== "ADMIN") {
            return res.status(403).json({
                message:
                    "Bạn không có quyền thực hiện chức năng này"
            });
        }

        // Tài khoản ADMIN không hoạt động
        if (nguoiDung.trang_thai !== "HOAT_DONG") {
            return res.status(403).json({
                message:
                    "Tài khoản ADMIN hiện không hoạt động"
            });
        }

        req.auth = {
            currentUserId,
            currentRole
        };

        // Cho phép xử lý API tiếp theo
        return next();

    } catch (err) {

        console.error(
            "Lỗi kiểm tra quyền ADMIN:",
            err
        );

        return res.status(500).json({
            message: "Lỗi server"
        });
    }
}

module.exports = {
    getAuthInfo,
    requireAdmin
};
