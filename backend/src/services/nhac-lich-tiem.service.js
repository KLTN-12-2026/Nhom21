const db = require("../config/db");
const nodemailer = require("nodemailer");


const transporter = nodemailer.createTransport({
    service: "gmail",

    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

async function sendEmail(to, subject, html) {
    return transporter.sendMail({
        from: `"Hệ thống tiêm chủng" <${process.env.EMAIL_USER}>`,
        to,
        subject,
        html
    });
}

function response(status, body) {
    return { status, body };
}

async function getDanhSachNhacLich(req) {

    const staff = req.staff;
    const {
        date,
        reminderStatus,
        smsStatus
    } = req.query;

    const trangThaiNhac =
        reminderStatus ||
        smsStatus ||
        "ALL";

    let sql = `
        SELECT
            l.id,
            l.nguoi_dung_id,
            l.ho_ten,
            l.moi_quan_he,
            v.ten_vaccine AS vaccine,

            DATE_FORMAT(
                l.ngay_tiem,
                '%Y-%m-%d'
            ) AS ngay_tiem,

            TIME_FORMAT(
                l.gio_tiem,
                '%H:%i'
            ) AS gio_tiem,

            l.trang_thai
                AS trang_thai_lich,

            l.ghi_chu,
            l.email_nguoi_tiem,
            l.co_so_id,

            COALESCE(
                NULLIF(
                    l.email_nguoi_tiem,
                    ''
                ),
                t.email
            ) AS email,

            tt.trang_thai
                AS trang_thai_thanh_toan,

            tt.phuong_thuc,

            n.trang_thai
                AS email_trang_thai,

            n.ghi_chu
                AS email_ghi_chu,

            n.thoi_gian_nhac

        FROM lich_tiem l

        LEFT JOIN vaccine v
            ON v.id = l.vaccine_id

        LEFT JOIN thong_tin_ca_nhan t
             ON l.nguoi_dung_id = t.nguoi_dung_id

        LEFT JOIN thanh_toan tt
            ON tt.lich_tiem_id = l.id

        LEFT JOIN (
            SELECT
                n1.*
            FROM nhac_lich_tiem n1

           INNER JOIN (
    SELECT
        lich_tiem_id,
        COALESCE(
            MAX(
                CASE
                    WHEN trang_thai = 'DA_GUI'
                    THEN id
                END
            ),
            MAX(id)
        ) AS max_id
    FROM nhac_lich_tiem
    WHERE kenh_nhac = 'EMAIL'
    GROUP BY lich_tiem_id
) latest
    ON n1.id = latest.max_id

        ) n
            ON l.id = n.lich_tiem_id

        WHERE
    l.trang_thai = 'DA_DUYET'

    AND NOT EXISTS (
        SELECT 1
        FROM hoan_tien ht
        WHERE ht.lich_tiem_id = l.id
          AND ht.trang_thai = 'CHO_XU_LY'
    )

            AND (
    DATE(l.ngay_tiem) > CURDATE()

    OR n.trang_thai IN (
        'DA_GUI',
        'GUI_LOI'
    )
)
    `;

    const params = [];

    if (staff.vai_tro === "NHAN_VIEN_Y_TE") {

        sql += `
            AND l.co_so_id = ?
        `;

        params.push(staff.co_so_id);
    }

    if (date) {

        sql += `
            AND DATE(l.ngay_tiem) = ?
        `;

        params.push(date);
    }

    if (
        trangThaiNhac &&
        trangThaiNhac !== "ALL"
    ) {

        if (trangThaiNhac === "CHUA_GUI") {

            sql += `
                AND (
                    n.trang_thai IS NULL
                    OR n.trang_thai = 'CHUA_GUI'
                )
            `;

        } else if (trangThaiNhac === "DA_GUI") {

            sql += `
                AND n.trang_thai = 'DA_GUI'
            `;

        } else if (trangThaiNhac === "GUI_LOI") {

            sql += `
                AND n.trang_thai = 'GUI_LOI'
            `;

        } else {

            return response(400, {
                message:
                    "Trạng thái nhắc lịch không hợp lệ"
            });
        }
    }

    sql += `
        ORDER BY
            l.ngay_tiem ASC,
            l.gio_tiem ASC
    `;

    const [rows] = await db.query(
        sql,
        params
    );

    const result = rows.map(
        (item) => ({
            ...item,

            email_trang_thai:
                item.email_trang_thai ||
                "CHUA_GUI"
        })
    );

    return response(200, result);
}

async function guiEmailNhacLich(req) {
    const lichId = req.lichId;
    const staff = req.staff;
    const lockName = `nhac_lich_email_${lichId}`;
    const connection = await db.getConnection();
    let lockAcquired = false;

    try {
        const [lockRows] = await connection.query(
            "SELECT GET_LOCK(?, 0) AS acquired",
            [lockName]
        );

        if (Number(lockRows[0]?.acquired) !== 1) {
            return response(409, {
                message: "Lịch này đang được gửi Gmail, vui lòng không gửi trùng."
            });
        }

        lockAcquired = true;

        let sql = `
        SELECT
            l.id,
            l.nguoi_dung_id,
            l.ho_ten,
            l.moi_quan_he,
            l.email_nguoi_tiem,
            v.ten_vaccine AS vaccine,
            l.co_so_id,

            DATE_FORMAT(
                l.ngay_tiem,
                '%Y-%m-%d'
            ) AS ngay_tiem,

            TIME_FORMAT(
                l.gio_tiem,
                '%H:%i'
            ) AS gio_tiem,

            l.trang_thai,

            tt.trang_thai
                AS trang_thai_thanh_toan,

            tt.phuong_thuc,

            COALESCE(
                NULLIF(
                    l.email_nguoi_tiem,
                    ''
                ),
                t.email
            ) AS email,

            c.ten_co_so

        FROM lich_tiem l

        LEFT JOIN vaccine v
            ON v.id = l.vaccine_id

        LEFT JOIN thong_tin_ca_nhan t
            ON l.nguoi_dung_id = t.nguoi_dung_id

        LEFT JOIN thanh_toan tt
            ON tt.lich_tiem_id = l.id

        LEFT JOIN co_so_tiem c
            ON c.id = l.co_so_id

        WHERE l.id = ?
    `;

        const params = [lichId];

        if (staff.vai_tro === "NHAN_VIEN_Y_TE") {

            sql += `
            AND l.co_so_id = ?
        `;

            params.push(staff.co_so_id);
        }

        sql += `
        LIMIT 1
    `;

        const [rows] = await connection.query(
            sql,
            params
        );

        if (!rows.length) {

            if (staff.vai_tro === "NHAN_VIEN_Y_TE") {

                return response(404, {
                    message:
                        "Không tìm thấy lịch tiêm thuộc cơ sở của bạn"
                });
            }

            return response(404, {
                message: "Không tìm thấy lịch tiêm"
            });
        }

        const lich = rows[0];

        if (lich.trang_thai !== "DA_DUYET") {

            return response(400, {
                message:
                    "Chỉ lịch đã duyệt mới có thể gửi nhắc lịch"
            });
        }
        const [timeRows] = await connection.query(
            `
    SELECT
        CASE
            WHEN DATE(?) > CURDATE()
            THEN 1
            ELSE 0
        END AS con_hieu_luc
    `,
            [lich.ngay_tiem]
        );

        if (
            !timeRows.length ||
            Number(timeRows[0].con_hieu_luc) !== 1
        ) {
            return response(400, {
                message:
                    "Chỉ được gửi nhắc lịch trước ngày tiêm."
            });
        }

        const [hoanTienRows] = await connection.query(
            `
    SELECT id
    FROM hoan_tien
    WHERE lich_tiem_id = ?
      AND trang_thai = 'CHO_XU_LY'
    LIMIT 1
    `,
            [lich.id]
        );

        if (hoanTienRows.length > 0) {
            return response(409, {
                message:
                    "Lịch đang chờ xử lý hoàn tiền, không thể gửi nhắc lịch."
            });
        }

        const email = String(
            lich.email || ""
        ).trim();

        if (!email) {

            return response(400, {
                message:
                    "Không tìm thấy email để gửi nhắc lịch"
            });
        }

        const [sentRows] = await connection.query(
            `
        SELECT
            id

        FROM nhac_lich_tiem

        WHERE
            lich_tiem_id = ?

            AND kenh_nhac = 'EMAIL'

            AND trang_thai = 'DA_GUI'

        LIMIT 1
        `,
            [lich.id]
        );

        if (sentRows.length > 0) {

            return response(409, {
                message:
                    "Lịch này đã được gửi email nhắc lịch"
            });
        }

        const isGuiChoNguoiDuocTiem =
            lich.email_nguoi_tiem &&
            String(
                lich.email_nguoi_tiem
            ).trim() !== "";

        const loiChao =
            isGuiChoNguoiDuocTiem
                ? `Xin chào <b>${lich.ho_ten}</b>,`
                : `Xin chào Quý khách,`;

        const thongTinNguoiDuocTiem =
            isGuiChoNguoiDuocTiem
                ? ""
                : `
                <p>
                    Đây là thư nhắc lịch tiêm cho:
                </p>

                <ul>
                    <li>
                        <b>Người được tiêm:</b>
                        ${lich.ho_ten}
                    </li>

                    <li>
                        <b>Mối quan hệ:</b>
                        ${lich.moi_quan_he || "Không có"}
                    </li>
                </ul>
            `;

        const htmlContent = `
        <div
            style="
                font-family: Arial, sans-serif;
                line-height: 1.6;
                color: #1f2937;
            "
        >

            <h2 style="color:#0288d1;">
                Nhắc lịch tiêm chủng
            </h2>

            <p>
                ${loiChao}
            </p>

            ${thongTinNguoiDuocTiem}

            <p>
                Bạn có lịch tiêm chủng sắp tới:
            </p>

            <ul>

                <li>
                    <b>Vaccine:</b>
                    ${lich.vaccine}
                </li>

                <li>
                    <b>Ngày tiêm:</b>
                    ${lich.ngay_tiem}
                </li>

                <li>
                    <b>Giờ tiêm:</b>
                    ${lich.gio_tiem}
                </li>

                <li>
                    <b>Cơ sở:</b>
                    ${lich.ten_co_so || "Không xác định"}
                </li>

            </ul>

            <p>
            Quý khách vui lòng đến cơ sở tiêm chủng đúng
            ngày giờ đã đăng ký để được khám sàng lọc
            trước khi tiêm.
            </p>
            <p>
            Quý khách vui lòng mang theo giấy tờ
            cần thiết nếu có.
            </p>
            <p style="color:#607d8b;">
                Trân trọng,
                <br>
                Hệ thống tiêm chủng VAX AI
            </p>

        </div>
    `;

        try {

            await sendEmail(
                email,
                "Nhắc lịch tiêm chủng",
                htmlContent
            );

        } catch (emailError) {

            console.error(
                "Lỗi Nodemailer:",
                emailError
            );

            // Ghi nhận lần gửi email thất bại.

            await connection.query(
                `
            INSERT INTO nhac_lich_tiem
            (
                nguoi_dung_id,
                lich_tiem_id,
                thoi_gian,
                thoi_gian_nhac,
                kenh_nhac,
                trang_thai,
                ghi_chu
            )

            VALUES
            (
                ?,
                ?,
                NOW(),
                NOW(),
                'EMAIL',
                'GUI_LOI',
                ?
            )
            `,
                [
                    lich.nguoi_dung_id,
                    lich.id,
                    `Gửi email thất bại tới ${email}`
                ]
            );

            return response(500, {
                message: "Gửi Gmail thất bại"
            });
        }

        await connection.query(
            `
        INSERT INTO nhac_lich_tiem
        (
            nguoi_dung_id,
            lich_tiem_id,
            thoi_gian,
            thoi_gian_nhac,
            kenh_nhac,
            trang_thai,
            ghi_chu
        )

        VALUES
        (
            ?,
            ?,
            NOW(),
            NOW(),
            'EMAIL',
            'DA_GUI',
            ?
        )
        `,
            [
                lich.nguoi_dung_id,
                lich.id,
                `Gửi email thành công tới ${email}`
            ]
        );

        return response(200, {
            message: "Gửi email nhắc lịch thành công"
        });

    } finally {
        try {
            if (lockAcquired) {
                await connection.query(
                    "SELECT RELEASE_LOCK(?)",
                    [lockName]
                );
            }
        } finally {
            connection.release();
        }
    }
}

module.exports = {
    getDanhSachNhacLich,
    guiEmailNhacLich
};
