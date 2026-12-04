const db = require("../config/db");


function response(status, body) {
    return { status, body };
}

async function getDanhSachHoanTien(req) {

    const trangThai = String(
        req.query.trang_thai || ""
    ).trim();

    const allowedStatus = [
        "CHO_XU_LY",
        "DA_HOAN_TIEN",
        "TU_CHOI"
    ];

    if (
        trangThai &&
        !allowedStatus.includes(trangThai)
    ) {
        return response(400, {
            message: "Trạng thái hoàn tiền không hợp lệ"
        });
    }

    let sql = `
        SELECT
            ht.id,

            ht.lich_tiem_id,
            ht.thanh_toan_id,

            ht.so_tien,
            ht.ly_do,

            ht.nguoi_yeu_cau_id,
            nd_yc.ten_dang_nhap
                AS ten_dang_nhap_nguoi_yeu_cau,
            nd_yc.vai_tro
                AS vai_tro_nguoi_yeu_cau,

            DATE_FORMAT(
                ht.ngay_yeu_cau,
                '%Y-%m-%d %H:%i:%s'
            ) AS ngay_yeu_cau,

            ht.nguoi_xu_ly_id,
            nd_xl.ten_dang_nhap
                AS ten_dang_nhap_nguoi_xu_ly,

            DATE_FORMAT(
                ht.ngay_xu_ly,
                '%Y-%m-%d %H:%i:%s'
            ) AS ngay_xu_ly,

            ht.trang_thai,
            ht.ma_giao_dich_hoan,
            ht.ghi_chu_admin,

            lt.nguoi_dung_id,
            lt.ho_ten,
            lt.moi_quan_he,

            DATE_FORMAT(
                lt.ngay_sinh_nguoi_tiem,
                '%Y-%m-%d'
            ) AS ngay_sinh_nguoi_tiem,

            lt.gioi_tinh_nguoi_tiem,
            lt.so_dien_thoai,
            lt.email_nguoi_tiem,

            lt.vaccine_id,
            v.ten_vaccine AS vaccine,

            DATE_FORMAT(
                lt.ngay_tiem,
                '%Y-%m-%d'
            ) AS ngay_tiem,

            TIME_FORMAT(
                lt.gio_tiem,
                '%H:%i'
            ) AS gio_tiem,

            lt.trang_thai
                AS trang_thai_lich,

            lt.co_so_id,
            cs.ten_co_so,

            tt.phuong_thuc,
            tt.trang_thai
                AS trang_thai_thanh_toan,

            tt.ma_giao_dich,

            DATE_FORMAT(
                tt.ngay_thanh_toan,
                '%Y-%m-%d %H:%i:%s'
            ) AS ngay_thanh_toan,

            tt.ma_tham_chieu_vnpay,
            tt.ma_giao_dich_vnpay,
            tt.ma_phan_hoi_vnpay,
            tt.trang_thai_vnpay

        FROM hoan_tien ht

        INNER JOIN lich_tiem lt
            ON lt.id = ht.lich_tiem_id

        INNER JOIN thanh_toan tt
            ON tt.id = ht.thanh_toan_id

        INNER JOIN nguoi_dung nd_yc
            ON nd_yc.id = ht.nguoi_yeu_cau_id

        LEFT JOIN nguoi_dung nd_xl
            ON nd_xl.id = ht.nguoi_xu_ly_id

        LEFT JOIN co_so_tiem cs
            ON cs.id = lt.co_so_id
        LEFT JOIN vaccine v
            ON v.id = lt.vaccine_id    
    `;

    const params = [];

    if (trangThai) {
        sql += `
            WHERE ht.trang_thai = ?
        `;

        params.push(trangThai);
    }

    sql += `
        ORDER BY
            CASE
                WHEN ht.trang_thai = 'CHO_XU_LY'
                THEN 0
                ELSE 1
            END,
            ht.ngay_yeu_cau DESC,
            ht.id DESC
    `;

    const [rows] = await db.query(sql, params);

    return response(200, rows);
}

async function getChiTietHoanTien(req) {

    const id = Number(req.params.id);

    if (
        !Number.isInteger(id) ||
        id <= 0
    ) {
        return response(400, {
            message: "Mã yêu cầu hoàn tiền không hợp lệ"
        });
    }

    const [rows] = await db.query(
        `
        SELECT
            ht.id,

            ht.lich_tiem_id,
            ht.thanh_toan_id,

            ht.so_tien,
            ht.ly_do,

            ht.nguoi_yeu_cau_id,

            nd_yc.ten_dang_nhap
                AS ten_dang_nhap_nguoi_yeu_cau,

            nd_yc.vai_tro
                AS vai_tro_nguoi_yeu_cau,

            DATE_FORMAT(
                ht.ngay_yeu_cau,
                '%Y-%m-%d %H:%i:%s'
            ) AS ngay_yeu_cau,

            ht.nguoi_xu_ly_id,

            nd_xl.ten_dang_nhap
                AS ten_dang_nhap_nguoi_xu_ly,

            DATE_FORMAT(
                ht.ngay_xu_ly,
                '%Y-%m-%d %H:%i:%s'
            ) AS ngay_xu_ly,

            ht.trang_thai,
            ht.ma_giao_dich_hoan,
            ht.ghi_chu_admin,

            lt.nguoi_dung_id,
            lt.ho_ten,
            lt.moi_quan_he,

            DATE_FORMAT(
                lt.ngay_sinh_nguoi_tiem,
                '%Y-%m-%d'
            ) AS ngay_sinh_nguoi_tiem,

            lt.gioi_tinh_nguoi_tiem,
            lt.so_dien_thoai,
            lt.email_nguoi_tiem,

           lt.vaccine_id,
            v.ten_vaccine AS vaccine,
            DATE_FORMAT(
                lt.ngay_tiem,
                '%Y-%m-%d'
            ) AS ngay_tiem,

            TIME_FORMAT(
                lt.gio_tiem,
                '%H:%i'
            ) AS gio_tiem,

            lt.trang_thai
                AS trang_thai_lich,

            lt.ghi_chu
                AS ghi_chu_lich,

            lt.co_so_id,
            cs.ten_co_so,
            cs.dia_chi
                AS dia_chi_co_so,

            tt.so_tien
                AS so_tien_thanh_toan,

            tt.phuong_thuc,

            tt.trang_thai
                AS trang_thai_thanh_toan,

            tt.ma_giao_dich,

            DATE_FORMAT(
                tt.ngay_thanh_toan,
                '%Y-%m-%d %H:%i:%s'
            ) AS ngay_thanh_toan,

            tt.ma_tham_chieu_vnpay,
            tt.ma_giao_dich_vnpay,
            tt.ma_phan_hoi_vnpay,
            tt.trang_thai_vnpay

        FROM hoan_tien ht

        INNER JOIN lich_tiem lt
            ON lt.id = ht.lich_tiem_id

        INNER JOIN thanh_toan tt
            ON tt.id = ht.thanh_toan_id

        INNER JOIN nguoi_dung nd_yc
            ON nd_yc.id = ht.nguoi_yeu_cau_id

        LEFT JOIN nguoi_dung nd_xl
            ON nd_xl.id = ht.nguoi_xu_ly_id

        LEFT JOIN co_so_tiem cs
            ON cs.id = lt.co_so_id
        LEFT JOIN vaccine v
            ON v.id = lt.vaccine_id
            
        WHERE ht.id = ?

        LIMIT 1
        `,
        [id]
    );

    if (rows.length === 0) {
        return response(404, {
            message: "Không tìm thấy yêu cầu hoàn tiền"
        });
    }

    return response(200, rows[0]);
}

async function tuChoiHoanTien(req) {

    const id = Number(req.params.id);

    const ghiChuAdmin = String(
        req.body?.ghi_chu_admin || ""
    ).trim();

    if (
        !Number.isInteger(id) ||
        id <= 0
    ) {
        return response(400, {
            message: "Mã yêu cầu hoàn tiền không hợp lệ"
        });
    }

    if (!ghiChuAdmin) {
        return response(400, {
            message: "Vui lòng nhập lý do từ chối"
        });
    }

    if (ghiChuAdmin.length > 500) {
        return response(400, {
            message:
                "Ghi chú ADMIN không được vượt quá 500 ký tự"
        });
    }

    const conn = await db.getConnection();

    try {

        await conn.beginTransaction();

        const [rows] = await conn.query(
            `
            SELECT
                ht.id,
                ht.lich_tiem_id,
                ht.thanh_toan_id,
                ht.trang_thai,

                lt.trang_thai
                    AS trang_thai_lich

            FROM hoan_tien ht

            INNER JOIN lich_tiem lt
                ON lt.id = ht.lich_tiem_id

            WHERE ht.id = ?

            LIMIT 1

            FOR UPDATE
            `,
            [id]
        );

        if (rows.length === 0) {
            await conn.rollback();

            return response(404, {
                message: "Không tìm thấy yêu cầu hoàn tiền"
            });
        }

        const yeuCau = rows[0];

        if (yeuCau.trang_thai !== "CHO_XU_LY") {
            await conn.rollback();

            return response(409, {
                message:
                    "Yêu cầu hoàn tiền này đã được xử lý"
            });
        }

        if (yeuCau.trang_thai_lich === "DA_TIEM") {
            await conn.rollback();

            return response(409, {
                message:
                    "Lịch đã được xác nhận tiêm, không thể xử lý yêu cầu hủy"
            });
        }

        await conn.query(
            `
            UPDATE hoan_tien

            SET
                trang_thai = 'TU_CHOI',
                nguoi_xu_ly_id = ?,
                ngay_xu_ly = NOW(),
                ghi_chu_admin = ?

            WHERE id = ?
              AND trang_thai = 'CHO_XU_LY'
            `,
            [
                req.auth.currentUserId,
                ghiChuAdmin,
                id
            ]
        );

        await conn.commit();

        return response(200, {
            message: "Đã từ chối yêu cầu hoàn tiền",
            trang_thai: "TU_CHOI"
        });

    } catch (err) {

        await conn.rollback();

        console.error(
            "Lỗi từ chối hoàn tiền:",
            err
        );

        return response(500, {
            message:
                "Lỗi server khi từ chối yêu cầu hoàn tiền"
        });

    } finally {
        conn.release();
    }
}

async function xacNhanHoanTien(req) {

    const id = Number(req.params.id);

    const maGiaoDichHoan = String(
        req.body?.ma_giao_dich_hoan || ""
    ).trim();

    const ghiChuAdmin = String(
        req.body?.ghi_chu_admin || ""
    ).trim();

    if (
        !Number.isInteger(id) ||
        id <= 0
    ) {
        return response(400, {
            message: "Mã yêu cầu hoàn tiền không hợp lệ"
        });
    }

    if (maGiaoDichHoan.length > 50) {
        return response(400, {
            message:
                "Mã giao dịch hoàn không được vượt quá 50 ký tự"
        });
    }

    if (ghiChuAdmin.length > 500) {
        return response(400, {
            message:
                "Ghi chú ADMIN không được vượt quá 500 ký tự"
        });
    }

    const conn = await db.getConnection();

    try {

        await conn.beginTransaction();

        const [rows] = await conn.query(
            `
            SELECT
                ht.id,
                ht.lich_tiem_id,
                ht.thanh_toan_id,
                ht.so_tien,
                ht.trang_thai,

                lt.trang_thai
                    AS trang_thai_lich,

                tt.so_tien
                    AS so_tien_thanh_toan,

                tt.phuong_thuc,

                tt.trang_thai
                    AS trang_thai_thanh_toan

            FROM hoan_tien ht

            INNER JOIN lich_tiem lt
                ON lt.id = ht.lich_tiem_id

            INNER JOIN thanh_toan tt
                ON tt.id = ht.thanh_toan_id

            WHERE ht.id = ?

            LIMIT 1

            FOR UPDATE
            `,
            [id]
        );

        if (rows.length === 0) {
            await conn.rollback();

            return response(404, {
                message: "Không tìm thấy yêu cầu hoàn tiền"
            });
        }

        const yeuCau = rows[0];

        if (yeuCau.trang_thai !== "CHO_XU_LY") {
            await conn.rollback();

            return response(409, {
                message:
                    "Yêu cầu hoàn tiền này đã được xử lý"
            });
        }

        if (yeuCau.trang_thai_lich === "DA_TIEM") {
            await conn.rollback();

            return response(409, {
                message:
                    "Lịch đã được xác nhận tiêm, không thể hoàn tiền theo yêu cầu hủy"
            });
        }

        if (yeuCau.trang_thai_lich === "DA_HUY") {
            await conn.rollback();

            return response(409, {
                message:
                    "Lịch tiêm đã bị hủy trước đó"
            });
        }
        // Chỉ xác nhận hoàn tiền đối với giao dịch VNPAY
        if (yeuCau.phuong_thuc !== "VNPAY") {
            await conn.rollback();

            return response(409, {
                message:
                    "Yêu cầu hoàn tiền này không thuộc giao dịch VNPAY. Vui lòng kiểm tra lại phương thức thanh toán."
            });
        }

        if (
            yeuCau.trang_thai_thanh_toan !==
            "DA_THANH_TOAN"
        ) {
            await conn.rollback();

            return response(409, {
                message:
                    "Giao dịch chưa ở trạng thái đã thanh toán"
            });
        }

        if (
            Number(yeuCau.so_tien) <= 0 ||
            Number(yeuCau.so_tien_thanh_toan) <= 0
        ) {
            await conn.rollback();

            return response(409, {
                message: "Số tiền hoàn không hợp lệ"
            });
        }

        if (
            Number(yeuCau.so_tien) !==
            Number(yeuCau.so_tien_thanh_toan)
        ) {
            await conn.rollback();

            return response(409, {
                message:
                    "Số tiền hoàn không khớp với giao dịch thanh toán"
            });
        }

        const [updateHoanTien] = await conn.query(
            `
            UPDATE hoan_tien

            SET
                trang_thai = 'DA_HOAN_TIEN',
                nguoi_xu_ly_id = ?,
                ngay_xu_ly = NOW(),
                ma_giao_dich_hoan = ?,
                ghi_chu_admin = ?

            WHERE id = ?
              AND trang_thai = 'CHO_XU_LY'
            `,
            [
                req.auth.currentUserId,
                maGiaoDichHoan || null,
                ghiChuAdmin || null,
                id
            ]
        );

        if (updateHoanTien.affectedRows !== 1) {
            throw new Error(
                "Không thể cập nhật yêu cầu hoàn tiền"
            );
        }


        const [updateThanhToan] = await conn.query(
            `
            UPDATE thanh_toan

            SET trang_thai = 'DA_HOAN_TIEN'

            WHERE id = ?
              AND trang_thai = 'DA_THANH_TOAN'
            `,
            [yeuCau.thanh_toan_id]
        );

        if (updateThanhToan.affectedRows !== 1) {
            throw new Error(
                "Không thể cập nhật trạng thái thanh toán sau khi hoàn tiền"
            );
        }


        const [updateLich] = await conn.query(
            `
            UPDATE lich_tiem

            SET trang_thai = 'DA_HUY'

            WHERE id = ?
              AND trang_thai <> 'DA_TIEM'
              AND trang_thai <> 'DA_HUY'
            `,
            [yeuCau.lich_tiem_id]
        );

        if (updateLich.affectedRows !== 1) {
            throw new Error(
                "Không thể cập nhật lịch tiêm sau khi hoàn tiền"
            );
        }

        await conn.commit();

        return response(200, {
            message:
                "Hoàn tiền thành công và lịch tiêm đã được hủy",

            hoan_tien_id: id,

            lich_tiem_id: yeuCau.lich_tiem_id,

            thanh_toan_id: yeuCau.thanh_toan_id,

            phuong_thuc: yeuCau.phuong_thuc,

            so_tien: Number(yeuCau.so_tien),

            trang_thai_hoan_tien: "DA_HOAN_TIEN",

            trang_thai_lich: "DA_HUY"
        });

    } catch (err) {

        await conn.rollback();

        console.error(
            "Lỗi xác nhận hoàn tiền:",
            err
        );

        return response(500, {
            message: "Lỗi server khi xác nhận hoàn tiền"
        });

    } finally {
        conn.release();
    }
}

module.exports = {
    getDanhSachHoanTien,
    getChiTietHoanTien,
    tuChoiHoanTien,
    xacNhanHoanTien
};
