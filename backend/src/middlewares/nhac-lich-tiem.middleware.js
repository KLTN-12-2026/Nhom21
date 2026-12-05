const db = require("../config/db");

function getAuthInfo(req) {

    const nguoiDungId = Number(req.user?.id);

    const vaiTro = String(
        req.user?.vai_tro || ""
    ).trim();

    return {
        nguoi_dung_id:
            Number.isInteger(nguoiDungId) &&
                nguoiDungId > 0
                ? nguoiDungId
                : null,

        vai_tro: vaiTro
    };
}

async function requireStaff(req, res, next) {

    try {

        const auth = getAuthInfo(req);
        if (!auth.nguoi_dung_id) {
            return res.status(401).json({
                message: "Không xác định được người dùng"
            });
        }

        if (
            auth.vai_tro !== "ADMIN" &&
            auth.vai_tro !== "NHAN_VIEN_Y_TE"
        ) {
            return res.status(403).json({
                message: "Bạn không có quyền truy cập"
            });
        }

        const [rows] = await db.query(
            `
            SELECT
                id,
                ten_dang_nhap,
                vai_tro,
                trang_thai
            FROM nguoi_dung
            WHERE id = ?
            LIMIT 1
            `,
            [auth.nguoi_dung_id]
        );

        if (!rows.length) {
            return res.status(401).json({
                message: "Tài khoản không tồn tại"
            });
        }

        const nguoiDung = rows[0];

        if (nguoiDung.trang_thai !== "HOAT_DONG") {
            return res.status(403).json({
                message: "Tài khoản hiện không hoạt động"
            });
        }

        if (nguoiDung.vai_tro !== auth.vai_tro) {
            return res.status(403).json({
                message:
                    "Thông tin quyền truy cập không hợp lệ"
            });
        }

        if (
            nguoiDung.vai_tro !== "ADMIN" &&
            nguoiDung.vai_tro !== "NHAN_VIEN_Y_TE"
        ) {
            return res.status(403).json({
                message: "Bạn không có quyền truy cập"
            });
        }

        if (nguoiDung.vai_tro === "ADMIN") {

            req.staff = {
                nguoi_dung_id: nguoiDung.id,
                vai_tro: nguoiDung.vai_tro,
                co_so_id: null
            };

            return next();
        }

        const [nhanVienRows] = await db.query(
            `
            SELECT
                co_so_id
            FROM nhan_vien_y_te
            WHERE nguoi_dung_id = ?
            LIMIT 1
            `,
            [nguoiDung.id]
        );

        if (!nhanVienRows.length) {
            return res.status(403).json({
                message:
                    "Nhân viên y tế chưa được phân công cơ sở tiêm"
            });
        }

        const coSoId = Number(
            nhanVienRows[0].co_so_id
        );

        if (
            !Number.isInteger(coSoId) ||
            coSoId <= 0
        ) {
            return res.status(403).json({
                message:
                    "Thông tin cơ sở của nhân viên không hợp lệ"
            });
        }
        req.staff = {
            nguoi_dung_id: nguoiDung.id,
            vai_tro: nguoiDung.vai_tro,
            co_so_id: coSoId
        };

        return next();

    } catch (err) {

        if (
            req.method === "GET" &&
            req.path === "/danh-sach"
        ) {
            console.error(
                "Lỗi danh sách nhắc lịch:",
                err
            );

            return res.status(500).json({
                message:
                    "Lỗi server khi tải danh sách nhắc lịch"
            });
        }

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
    getAuthInfo,
    requireStaff
};
