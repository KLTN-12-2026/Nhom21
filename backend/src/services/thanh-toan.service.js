const db = require("../config/db");
const {
    getStaffFacility
} = require("../middlewares/lich-tiem.middleware");
const {
    VNPay,
    ProductCode,
    VnpLocale
} = require("vnpay");

const {
    getClientIp,
    getNguoiDungId,
    taoMaThamChieuVnpay
} = require("../middlewares/thanh-toan.middleware");

function response(status, body) {
    return { status, body };
}
function createVnpayInstance() {
    const tmnCode = process.env.VNP_TMN_CODE;
    const secureSecret = process.env.VNP_HASH_SECRET;

    if (!tmnCode || !secureSecret) {
        throw new Error(
            "Thiếu VNP_TMN_CODE hoặc VNP_HASH_SECRET trong .env"
        );
    }

    return new VNPay({
        tmnCode: tmnCode,
        secureSecret: secureSecret,
        vnpayHost: "https://sandbox.vnpayment.vn",
        testMode: true,
        hashAlgorithm: "SHA512",
        enableLog: false
    });
}

async function getLichVaGia(lichTiemId, nguoiDungId) {
    const [rows] = await db.query(
        `
        SELECT
            l.id,
            l.nguoi_dung_id,
            l.trang_thai,
            l.vaccine_id,
            v.ten_vaccine AS vaccine,
            bg.gia_ban,
            bg.gia_uu_dai,
            bg.trang_thai AS trang_thai_gia,
            bg.ngay_bat_dau,
            bg.ngay_ket_thuc,

            CASE
                WHEN
                    bg.gia_uu_dai IS NOT NULL
                    AND bg.gia_uu_dai > 0
                    AND bg.trang_thai = 'DANG_AP_DUNG'
                    AND (
                        bg.ngay_bat_dau IS NULL
                        OR bg.ngay_bat_dau <= NOW()
                    )
                    AND (
                        bg.ngay_ket_thuc IS NULL
                        OR bg.ngay_ket_thuc >= NOW()
                    )
                THEN bg.gia_uu_dai
                ELSE bg.gia_ban
            END AS so_tien

        FROM lich_tiem l

       LEFT JOIN vaccine v
    ON v.id = l.vaccine_id

        LEFT JOIN bang_gia_vaccine bg
            ON bg.vaccine_id = v.id

        WHERE l.id = ?
          AND l.nguoi_dung_id = ?

        ORDER BY bg.id DESC

        LIMIT 1
        `,
        [lichTiemId, nguoiDungId]
    );

    return rows;
}

async function getThongTinThanhToan(req) {
    const nguoiDungId = getNguoiDungId(req);

    if (!nguoiDungId) {
        return response(401, {
            message: "Không xác định được người dùng đăng nhập"
        });
    }

    const lichTiemId = Number(req.params.lichTiemId);

    if (
        !Number.isInteger(lichTiemId) ||
        lichTiemId <= 0
    ) {
        return response(400, {
            message: "ID lịch tiêm không hợp lệ"
        });
    }

    const lichRows = await getLichVaGia(
        lichTiemId,
        nguoiDungId
    );

    if (!lichRows.length) {
        return response(404, {
            message:
                "Không tìm thấy lịch tiêm hoặc lịch không thuộc tài khoản này"
        });
    }

    const lich = lichRows[0];
    const soTien = Number(lich.so_tien || 0);

    if (
        !Number.isFinite(soTien) ||
        soTien <= 0
    ) {
        return response(400, {
            message: "Vaccine hiện chưa có giá bán hợp lệ"
        });
    }

    return response(200, {
        lich_tiem_id: lich.id,
        vaccine: lich.vaccine,
        so_tien: soTien
    });
}

async function createVnpayPayment(req) {
    const nguoiDungId = getNguoiDungId(req);

    if (!nguoiDungId) {
        return response(401, {
            message: "Không xác định được người dùng đăng nhập"
        });
    }

    const { lich_tiem_id } = req.body;
    const lichTiemId = Number(lich_tiem_id);

    if (
        !Number.isInteger(lichTiemId) ||
        lichTiemId <= 0
    ) {
        return response(400, {
            message: "Thiếu hoặc sai lich_tiem_id"
        });
    }

    if (
        !process.env.VNP_TMN_CODE ||
        !process.env.VNP_HASH_SECRET ||
        !process.env.VNP_RETURN_URL
    ) {
        console.error("Thiếu cấu hình VNPAY trong .env");

        return response(500, {
            message: "Server chưa cấu hình đầy đủ VNPAY"
        });
    }

    const lichRows = await getLichVaGia(
        lichTiemId,
        nguoiDungId
    );

    if (!lichRows.length) {
        return response(404, {
            message:
                "Không tìm thấy lịch tiêm hoặc lịch không thuộc tài khoản này"
        });
    }

    const lich = lichRows[0];

    if (lich.trang_thai !== "DA_DUYET") {
        return response(400, {
            message:
                "Lịch tiêm chưa được duyệt, chưa thể thanh toán"
        });
    }

    const soTien = Number(lich.so_tien || 0);

    if (
        !Number.isFinite(soTien) ||
        soTien <= 0
    ) {
        return response(400, {
            message: "Không tìm thấy giá vaccine"
        });
    }

    const [oldPayment] = await db.query(
        `
        SELECT
            id,
            phuong_thuc,
            trang_thai
        FROM thanh_toan
        WHERE lich_tiem_id = ?
        LIMIT 1
        `,
        [lichTiemId]
    );

    if (oldPayment.length > 0) {
        const payment = oldPayment[0];

        // 1. Đã thanh toán thành công
        if (payment.trang_thai === "DA_THANH_TOAN") {
            return response(409, {
                message: "Lịch tiêm này đã được thanh toán."
            });
        }

        // 2. Đã hoàn tiền: không tạo giao dịch mới
        if (payment.trang_thai === "DA_HOAN_TIEN") {
            return response(409, {
                message: "Lịch tiêm đã hoàn tiền, không thể thanh toán lại."
            });
        }

        // 3. Đã chọn tiền mặt tại cơ sở
        if (
            payment.phuong_thuc === "TIEN_MAT" &&
            payment.trang_thai === "CHUA_THANH_TOAN"
        ) {
            return response(409, {
                message:
                    "Lịch tiêm đã chọn thanh toán tiền mặt tại cơ sở."
            });
        }

        // 4. Giao dịch VNPAY chưa có kết quả cuối cùng
        if (
            payment.phuong_thuc === "VNPAY" &&
            payment.trang_thai === "CHUA_THANH_TOAN"
        ) {
            return response(409, {
                message:
                    "Giao dịch VNPAY trước đó chưa có kết quả cuối cùng. " +
                    "Vui lòng kiểm tra trạng thái thanh toán trước khi thử lại."
            });
        }

        // 5. Giao dịch thất bại: cho phép thử lại
        if (payment.trang_thai !== "THAT_BAI") {
            return response(409, {
                message: "Trạng thái thanh toán hiện tại không hợp lệ."
            });
        }
    }

    const maThamChieuVnpay =
        taoMaThamChieuVnpay(lichTiemId);

    let thanhToanId = null;

    if (oldPayment.length > 0) {
        thanhToanId = oldPayment[0].id;

        await db.query(
            `
           UPDATE thanh_toan
SET
    nguoi_dung_id = ?,
    so_tien = ?,
    phuong_thuc = 'VNPAY',
    trang_thai = 'CHUA_THANH_TOAN',
    ma_giao_dich = NULL,
    ngay_thanh_toan = NULL,
    ma_tham_chieu_vnpay = ?,
    ma_giao_dich_vnpay = NULL,
    ma_phan_hoi_vnpay = NULL
WHERE id = ?
            `,
            [
                nguoiDungId,
                soTien,
                maThamChieuVnpay,
                thanhToanId
            ]
        );
    } else {
        const [result] = await db.query(
            `
            INSERT INTO thanh_toan
            (
                lich_tiem_id,
                nguoi_dung_id,
                so_tien,
                phuong_thuc,
                trang_thai,
                ma_giao_dich,
                ngay_thanh_toan,
                ma_tham_chieu_vnpay,
                ma_giao_dich_vnpay,
                ma_phan_hoi_vnpay
            )
            VALUES
            (
                ?, ?, ?,
                'VNPAY',
                'CHUA_THANH_TOAN',
                NULL,
                NULL,
                ?,
                NULL,
                NULL
            )
            `,
            [
                lichTiemId,
                nguoiDungId,
                soTien,
                maThamChieuVnpay
            ]
        );

        thanhToanId = result.insertId;
    }

    const vnpay = createVnpayInstance();

    const paymentUrl = await vnpay.buildPaymentUrl({
        vnp_Amount: Math.round(soTien),
        vnp_IpAddr: getClientIp(req),
        vnp_TxnRef: maThamChieuVnpay,
        vnp_OrderInfo: `Thanh toan lich tiem ${lichTiemId}`,
        vnp_OrderType: ProductCode.Other,
        vnp_ReturnUrl: process.env.VNP_RETURN_URL,
        vnp_Locale: VnpLocale.VN
    });

    return response(200, {
        message: "Tạo thanh toán VNPAY thành công",
        thanh_toan_id: thanhToanId,
        lich_tiem_id: lichTiemId,
        nguoi_dung_id: nguoiDungId,
        so_tien: soTien,
        ma_tham_chieu_vnpay: maThamChieuVnpay,
        payment_url: paymentUrl
    });
}

async function vnpayReturn(req) {
    const vnpay = createVnpayInstance();

    let verify;

    try {
        verify = vnpay.verifyReturnUrl(req.query);
    } catch (verifyError) {
        console.error(
            "VNPAY verify return lỗi:",
            verifyError
        );

        return response(400, {
            success: false,
            code: "97",
            message: "Chữ ký VNPAY không hợp lệ"
        });
    }

    if (!verify || !verify.isVerified) {
        return response(400, {
            success: false,
            code: "97",
            message: "Chữ ký VNPAY không hợp lệ"
        });
    }

    const maThamChieu = req.query.vnp_TxnRef;
    const responseCode = req.query.vnp_ResponseCode;
    const transactionStatus = req.query.vnp_TransactionStatus;
    const transactionNo = req.query.vnp_TransactionNo || null;
    const vnpAmount = Number(req.query.vnp_Amount || 0) / 100;
    const [paymentRows] = await db.query(
        `
        SELECT
            id,
            lich_tiem_id,
            nguoi_dung_id,
            so_tien,
            phuong_thuc,
            trang_thai,
            ma_tham_chieu_vnpay
        FROM thanh_toan
        WHERE ma_tham_chieu_vnpay = ?
        LIMIT 1
        `,
        [maThamChieu]
    );

    if (!paymentRows.length) {
        return response(404, {
            success: false,
            message: "Không tìm thấy giao dịch thanh toán"
        });
    }

    const payment = paymentRows[0];

    if (Number(payment.so_tien) !== Number(vnpAmount)) {
        return response(400, {
            success: false,
            message: "Số tiền giao dịch không khớp"
        });
    }
    if (
        payment.trang_thai === "DA_THANH_TOAN" ||
        payment.trang_thai === "DA_HOAN_TIEN"
    ) {
        return response(200, {
            success: true,
            code: "00",
            message: "Giao dịch đã được ghi nhận trước đó",
            lich_tiem_id: payment.lich_tiem_id,
            trang_thai: payment.trang_thai
        });
    }
    if (
        responseCode === "00" &&
        (
            !transactionStatus ||
            transactionStatus === "00"
        )
    ) {
        const maGiaoDich = transactionNo
            ? `VNPAY_${transactionNo}`
            : `VNPAY_${maThamChieu}`;

        await db.query(
            `
    UPDATE thanh_toan
    SET
        trang_thai = 'DA_THANH_TOAN',
        ma_giao_dich = ?,
        ngay_thanh_toan = NOW(),
        ma_giao_dich_vnpay = ?,
        ma_phan_hoi_vnpay = ?
    WHERE id = ?
      AND trang_thai IN ('CHUA_THANH_TOAN', 'THAT_BAI')
      AND phuong_thuc = 'VNPAY'
    `,
            [
                maGiaoDich,
                transactionNo,
                responseCode,
                payment.id
            ]
        );

        return response(200, {
            success: true,
            code: responseCode,
            message: "Thanh toán VNPAY thành công",
            lich_tiem_id: payment.lich_tiem_id,
            trang_thai: "DA_THANH_TOAN"
        });
    }

    await db.query(
        `
        UPDATE thanh_toan
        SET
            trang_thai = 'THAT_BAI',
            ma_giao_dich_vnpay = ?,
            ma_phan_hoi_vnpay = ?
        WHERE id = ?
         AND trang_thai = 'CHUA_THANH_TOAN'
            AND phuong_thuc = 'VNPAY'
        `,
        [
            transactionNo,
            responseCode || null,
            payment.id
        ]
    );

    return response(200, {
        success: false,
        code: responseCode || null,
        message: "Thanh toán VNPAY không thành công",
        lich_tiem_id: payment.lich_tiem_id,
        trang_thai: "THAT_BAI"
    });
}

async function vnpayIpn(req) {
    const vnpay = createVnpayInstance();

    let verify;

    try {
        verify = vnpay.verifyIpnCall(req.query);
    } catch (verifyError) {
        console.error(
            "VNPAY verify IPN lỗi:",
            verifyError
        );

        return response(200, {
            RspCode: "97",
            Message: "Checksum failed"
        });
    }

    if (!verify || !verify.isVerified) {
        return response(200, {
            RspCode: "97",
            Message: "Checksum failed"
        });
    }

    const maThamChieu = req.query.vnp_TxnRef;
    const responseCode = req.query.vnp_ResponseCode;
    const transactionStatus = req.query.vnp_TransactionStatus;
    const transactionNo = req.query.vnp_TransactionNo || null;
    const vnpAmount = Number(req.query.vnp_Amount || 0) / 100;

    const [paymentRows] = await db.query(
        `
        SELECT
            id,
            lich_tiem_id,
            so_tien,
            phuong_thuc,
            trang_thai,
            ma_tham_chieu_vnpay
        FROM thanh_toan
        WHERE ma_tham_chieu_vnpay = ?
        LIMIT 1
        `,
        [maThamChieu]
    );

    if (!paymentRows.length) {
        return response(200, {
            RspCode: "01",
            Message: "Order not found"
        });
    }

    const payment = paymentRows[0];
    if (Number(payment.so_tien) !== Number(vnpAmount)) {
        return response(200, {
            RspCode: "04",
            Message: "Amount invalid"
        });
    }

    // Giao dịch đã được xử lý trước đó
    if (
        payment.trang_thai === "DA_THANH_TOAN" ||
        payment.trang_thai === "DA_HOAN_TIEN"
    ) {
        return response(200, {
            RspCode: "02",
            Message: "Order already confirmed"
        });
    }

    // VNPAY thông báo thanh toán thành công
    if (
        responseCode === "00" &&
        (!transactionStatus || transactionStatus === "00")
    ) {
        const maGiaoDich = transactionNo
            ? `VNPAY_${transactionNo}`
            : `VNPAY_${maThamChieu}`;

        const [result] = await db.query(
            `
        UPDATE thanh_toan
        SET
            trang_thai = 'DA_THANH_TOAN',
            ma_giao_dich = ?,
            ngay_thanh_toan = NOW(),
            ma_giao_dich_vnpay = ?,
            ma_phan_hoi_vnpay = ?
        WHERE id = ?
          AND trang_thai = 'CHUA_THANH_TOAN'
          AND phuong_thuc = 'VNPAY'
          AND ma_tham_chieu_vnpay = ?
        `,
            [
                maGiaoDich,
                transactionNo,
                responseCode,
                payment.id,
                maThamChieu
            ]
        );

        if (result.affectedRows === 0) {
            return response(200, {
                RspCode: "02",
                Message: "Order already confirmed"
            });
        }

        return response(200, {
            RspCode: "00",
            Message: "Confirm Success"
        });
    }

    // VNPAY thông báo thanh toán thất bại
    const [result] = await db.query(
        `
    UPDATE thanh_toan
    SET
        trang_thai = 'THAT_BAI',
        ma_giao_dich_vnpay = ?,
        ma_phan_hoi_vnpay = ?
    WHERE id = ?
      AND trang_thai = 'CHUA_THANH_TOAN'
      AND phuong_thuc = 'VNPAY'
      AND ma_tham_chieu_vnpay = ?
    `,
        [
            transactionNo,
            responseCode || null,
            payment.id,
            maThamChieu
        ]
    );

    if (result.affectedRows === 0) {
        return response(200, {
            RspCode: "02",
            Message: "Order already confirmed"
        });
    }

    return response(200, {
        RspCode: "00",
        Message: "Confirm Success"
    });
}

async function createCashPayment(req) {
    const nguoiDungId = getNguoiDungId(req);

    if (!nguoiDungId) {
        return response(401, {
            message: "Không xác định được người dùng đăng nhập"
        });
    }

    const { lich_tiem_id } = req.body;
    const lichTiemId = Number(lich_tiem_id);

    if (
        !Number.isInteger(lichTiemId) ||
        lichTiemId <= 0
    ) {
        return response(400, {
            message: "Thiếu hoặc sai lich_tiem_id"
        });
    }

    const lichRows = await getLichVaGia(
        lichTiemId,
        nguoiDungId
    );

    if (!lichRows.length) {
        return response(404, {
            message:
                "Không tìm thấy lịch tiêm hoặc lịch không thuộc tài khoản này"
        });
    }

    const lich = lichRows[0];

    if (lich.trang_thai !== "DA_DUYET") {
        return response(400, {
            message:
                "Lịch tiêm chưa được duyệt, chưa thể thanh toán"
        });
    }

    const soTien = Number(lich.so_tien || 0);

    if (
        !Number.isFinite(soTien) ||
        soTien <= 0
    ) {
        return response(400, {
            message: "Vaccine hiện chưa có giá bán hợp lệ"
        });
    }

    const [oldPayment] = await db.query(
        `
        SELECT
            id,
            phuong_thuc,
            trang_thai
        FROM thanh_toan
        WHERE lich_tiem_id = ?
        LIMIT 1
        `,
        [lichTiemId]
    );

    if (oldPayment.length > 0) {
        const payment = oldPayment[0];

        // 1. Đã thanh toán thì không được chọn tiền mặt nữa
        if (payment.trang_thai === "DA_THANH_TOAN") {
            return response(409, {
                message: "Lịch tiêm này đã được thanh toán."
            });
        }

        // 2. Đã hoàn tiền thì không được thanh toán lại
        if (payment.trang_thai === "DA_HOAN_TIEN") {
            return response(409, {
                message: "Lịch tiêm đã hoàn tiền, không thể thanh toán lại."
            });
        }

        // 3. VNPAY đang chờ kết quả, không được chuyển sang tiền mặt
        if (
            payment.phuong_thuc === "VNPAY" &&
            payment.trang_thai === "CHUA_THANH_TOAN"
        ) {
            return response(409, {
                message:
                    "Giao dịch VNPAY đang chờ kết quả. " +
                    "Vui lòng kiểm tra giao dịch trước khi chọn tiền mặt."
            });
        }

        // 4. Đã chọn tiền mặt, chưa thu tiền
        if (
            payment.phuong_thuc === "TIEN_MAT" &&
            payment.trang_thai === "CHUA_THANH_TOAN"
        ) {
            return response(200, {
                message: "Bạn đã chọn thanh toán tiền mặt tại cơ sở.",
                thanh_toan_id: payment.id,
                lich_tiem_id: lichTiemId,
                nguoi_dung_id: nguoiDungId,
                so_tien: soTien,
                phuong_thuc: "TIEN_MAT",
                trang_thai: "CHUA_THANH_TOAN"
            });
        }

        // 5. Chỉ cho chuyển sang tiền mặt khi giao dịch trước
        // đã được xác nhận thất bại
        if (payment.trang_thai !== "THAT_BAI") {
            return response(409, {
                message: "Trạng thái thanh toán hiện tại không hợp lệ."
            });
        }
    }
    if (oldPayment.length > 0) {
        await db.query(
            `
            UPDATE thanh_toan
SET
    nguoi_dung_id = ?,
    so_tien = ?,
    phuong_thuc = 'TIEN_MAT',
    trang_thai = 'CHUA_THANH_TOAN',
    ma_giao_dich = NULL,
    ngay_thanh_toan = NULL,
    ma_tham_chieu_vnpay = NULL,
    ma_giao_dich_vnpay = NULL,
    ma_phan_hoi_vnpay = NULL
WHERE id = ?
            `,
            [
                nguoiDungId,
                soTien,
                oldPayment[0].id
            ]
        );

        return response(200, {
            message: "Đã chọn thanh toán tiền mặt tại cơ sở",
            thanh_toan_id: oldPayment[0].id,
            lich_tiem_id: lichTiemId,
            nguoi_dung_id: nguoiDungId,
            so_tien: soTien,
            phuong_thuc: "TIEN_MAT",
            trang_thai: "CHUA_THANH_TOAN"
        });
    }

    const [result] = await db.query(
        `
        INSERT INTO thanh_toan
        (
            lich_tiem_id,
            nguoi_dung_id,
            so_tien,
            phuong_thuc,
            trang_thai,
            ma_giao_dich,
            ngay_thanh_toan,
            ma_tham_chieu_vnpay,
            ma_giao_dich_vnpay,
            ma_phan_hoi_vnpay
        )
        VALUES
        (
            ?, ?, ?,
            'TIEN_MAT',
            'CHUA_THANH_TOAN',
            NULL,
            NULL,
            NULL,
            NULL,
            NULL
        )
        `,
        [
            lichTiemId,
            nguoiDungId,
            soTien
        ]
    );

    return response(200, {
        message: "Đã chọn thanh toán tiền mặt tại cơ sở",
        thanh_toan_id: result.insertId,
        lich_tiem_id: lichTiemId,
        nguoi_dung_id: nguoiDungId,
        so_tien: soTien,
        phuong_thuc: "TIEN_MAT",
        trang_thai: "CHUA_THANH_TOAN"
    });
}


async function confirmCashPayment(req) {
    const lichTiemId = Number(req.body?.lich_tiem_id);

    if (!Number.isInteger(lichTiemId) || lichTiemId <= 0) {
        return response(400, {
            message: "Thiếu hoặc sai lich_tiem_id"
        });
    }

    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();
        const auth = await getStaffFacility(req, connection);

        if (!auth.ok) {
            await connection.rollback();

            return response(auth.status, {
                message: auth.message
            });
        }

        // 1. Khóa lịch tiêm để tránh xác nhận đồng thời
        const [lichRows] = await connection.query(
            `
    SELECT
    id,
    co_so_id,
    nguoi_dung_id,
    trang_thai,
    vaccine_id,
    ngay_tiem,
        (DATE(ngay_tiem) = CURDATE()) AS dung_ngay_tiem
    FROM lich_tiem
    WHERE id = ?
    FOR UPDATE
    `,
            [lichTiemId]
        );

        if (!lichRows.length) {
            await connection.rollback();
            return response(404, {
                message: "Không tìm thấy lịch tiêm"
            });
        }

        const lich = lichRows[0];
        if (
            auth.currentRole === "NHAN_VIEN_Y_TE" &&
            Number(lich.co_so_id) !== Number(auth.coSoId)
        ) {
            await connection.rollback();

            return response(403, {
                message:
                    "Bạn không có quyền xác nhận thanh toán cho lịch tiêm của cơ sở khác."
            });
        }
        if (lich.trang_thai !== "DA_DUYET") {
            await connection.rollback();
            return response(400, {
                message: "Chỉ được thu tiền khi lịch tiêm đã duyệt"
            });
        }

        // Chỉ được xác nhận thu tiền mặt đúng ngày tiêm
        if (Number(lich.dung_ngay_tiem) !== 1) {
            await connection.rollback();

            return response(400, {
                message:
                    "Chỉ được xác nhận thanh toán tiền mặt đúng ngày tiêm đã đăng ký."
            });
        }

        const [sangLocRows] = await connection.query(
            `SELECT
         ket_qua,
         DATE_FORMAT(thoi_gian_kham, '%Y-%m-%d') AS ngay_kham
     FROM kham_sang_loc
     WHERE lich_tiem_id = ?
     LIMIT 1
     FOR UPDATE`,
            [lichTiemId]
        );

        if (sangLocRows.length === 0) {
            await connection.rollback();

            return response(400, {
                message:
                    "Lịch tiêm chưa có kết quả khám sàng lọc. " +
                    "Không thể xác nhận thu tiền mặt."
            });
        }

        if (sangLocRows[0].ket_qua !== "DU_DIEU_KIEN") {
            await connection.rollback();

            return response(400, {
                message:
                    "Khách hàng chưa đủ điều kiện tiêm. " +
                    "Không thể xác nhận thu tiền mặt."
            });
        }
        const [ngayRows] = await connection.query(
            `SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS hom_nay`
        );

        if (sangLocRows[0].ngay_kham !== ngayRows[0].hom_nay) {
            await connection.rollback();

            return response(400, {
                message:
                    "Kết quả khám sàng lọc không thuộc ngày tiêm hôm nay. Không thể xác nhận thu tiền mặt."
            });
        }
        // 2. Kiểm tra thanh toán hiện tại
        const [paymentRows] = await connection.query(
            `
            SELECT *
            FROM thanh_toan
            WHERE lich_tiem_id = ?
            FOR UPDATE
            `,
            [lichTiemId]
        );

        const payment = paymentRows[0];

        if (payment) {
            if (payment.trang_thai === "DA_HOAN_TIEN") {
                await connection.rollback();
                return response(400, {
                    message: "Lịch tiêm đã hoàn tiền, không thể thu tiền lại"
                });
            }

            if (payment.trang_thai === "DA_THANH_TOAN") {
                await connection.commit();

                return response(200, {
                    message: "Lịch tiêm đã được thanh toán trước đó",
                    lich_tiem_id: lichTiemId,
                    thanh_toan_id: payment.id,
                    phuong_thuc: payment.phuong_thuc,
                    trang_thai: "DA_THANH_TOAN"
                });
            }

            // Không được ghi đè giao dịch VNPAY chưa
            // xác minh kết quả cuối cùng.
            if (payment.phuong_thuc === "VNPAY") {
                await connection.rollback();

                return response(409, {
                    message:
                        "Lịch tiêm có giao dịch VNPAY chưa được đối soát. " +
                        "Vui lòng kiểm tra kết quả giao dịch trước khi thu tiền mặt."
                });
            }

            if (
                payment.phuong_thuc !== "TIEN_MAT" ||
                payment.trang_thai !== "CHUA_THANH_TOAN"
            ) {
                await connection.rollback();

                return response(400, {
                    message: "Trạng thái thanh toán không hợp lệ"
                });
            }
        }

        // 3. Lấy giá vaccine nếu chưa có bản ghi thanh toán
        let soTien = payment ? Number(payment.so_tien) : 0;

        if (!payment) {
            const [giaRows] = await connection.query(
                `
                SELECT
                    CASE
                        WHEN
                            bg.gia_uu_dai IS NOT NULL
                            AND bg.gia_uu_dai > 0
                            AND bg.trang_thai = 'DANG_AP_DUNG'
                            AND (
                                bg.ngay_bat_dau IS NULL
                                OR bg.ngay_bat_dau <= NOW()
                            )
                            AND (
                                bg.ngay_ket_thuc IS NULL
                                OR bg.ngay_ket_thuc >= NOW()
                            )
                        THEN bg.gia_uu_dai
                        ELSE bg.gia_ban
                    END AS so_tien
                FROM vaccine v
                LEFT JOIN bang_gia_vaccine bg
                    ON bg.vaccine_id = v.id
                WHERE v.id = ?
                ORDER BY bg.id DESC
                LIMIT 1
                `,
                [lich.vaccine_id]
            );

            soTien = Number(giaRows[0]?.so_tien || 0);
        }

        if (!Number.isFinite(soTien) || soTien <= 0) {
            await connection.rollback();

            return response(400, {
                message: "Không tìm thấy số tiền thanh toán hợp lệ"
            });
        }

        // 4. Ghi nhận đã thu tiền mặt
        const maGiaoDich = `TM_${lichTiemId}_${Date.now()}`;
        let thanhToanId;

        if (payment) {
            await connection.query(
                `
                UPDATE thanh_toan
                SET
                    trang_thai = 'DA_THANH_TOAN',
                    ma_giao_dich = ?,
                    ngay_thanh_toan = NOW()
                WHERE id = ?
                `,
                [maGiaoDich, payment.id]
            );

            thanhToanId = payment.id;
        } else {
            const [result] = await connection.query(
                `
                INSERT INTO thanh_toan (
                    lich_tiem_id,
                    nguoi_dung_id,
                    so_tien,
                    phuong_thuc,
                    trang_thai,
                    ma_giao_dich,
                    ngay_thanh_toan
                )
                VALUES (
                    ?, ?, ?,
                    'TIEN_MAT',
                    'DA_THANH_TOAN',
                    ?,
                    NOW()
                )
                `,
                [
                    lichTiemId,
                    lich.nguoi_dung_id,
                    soTien,
                    maGiaoDich
                ]
            );

            thanhToanId = result.insertId;
        }

        await connection.commit();

        return response(200, {
            message: "Xác nhận đã thu tiền mặt thành công",
            lich_tiem_id: lichTiemId,
            thanh_toan_id: thanhToanId,
            so_tien: soTien,
            phuong_thuc: "TIEN_MAT",
            trang_thai: "DA_THANH_TOAN",
            ma_giao_dich: maGiaoDich
        });

    } catch (error) {
        try {
            await connection.rollback();
        } catch (rollbackError) {
            console.error("Rollback lỗi:", rollbackError);
        }

        console.error("Lỗi xác nhận tiền mặt:", error);

        return response(500, {
            message: "Không thể xác nhận thanh toán tiền mặt"
        });

    } finally {
        connection.release();
    }
}

async function getAdminPayments() {
    const [rows] = await db.query(
        `
        SELECT
            tt.id,
            tt.lich_tiem_id,
            tt.nguoi_dung_id,
            tt.so_tien,
            tt.phuong_thuc,
            tt.trang_thai,
            tt.ma_giao_dich,
            tt.ngay_thanh_toan,
            tt.ngay_tao,
            tt.ma_tham_chieu_vnpay,
            tt.ma_giao_dich_vnpay,
            tt.ma_phan_hoi_vnpay,
            tt.trang_thai_vnpay,

            nd.ten_dang_nhap,

            lt.ho_ten AS ten_khach_hang,
            lt.ngay_tiem,
            lt.gio_tiem,
            lt.so_dien_thoai,
            lt.email_nguoi_tiem,
            lt.vaccine_id,
            v.ten_vaccine AS vaccine,
            lt.trang_thai AS trang_thai_lich,

            ht.id AS hoan_tien_id,
            ht.so_tien AS so_tien_hoan,
            ht.ly_do AS ly_do_hoan_tien,
            ht.nguoi_yeu_cau_id,
            ht.ngay_yeu_cau,
            ht.nguoi_xu_ly_id,
            ht.ngay_xu_ly,
            ht.trang_thai AS trang_thai_hoan_tien,
            ht.ma_giao_dich_hoan,
            
            ht.ma_giao_dich_hoan,
            ht.ghi_chu_admin,

            nd_yeu_cau.ten_dang_nhap AS ten_nguoi_yeu_cau,
            nd_yeu_cau.vai_tro AS vai_tro_nguoi_yeu_cau,

            nd_xu_ly.ten_dang_nhap AS ten_nguoi_xu_ly


        FROM thanh_toan tt

        INNER JOIN lich_tiem lt
            ON lt.id = tt.lich_tiem_id
        LEFT JOIN vaccine v
            ON v.id = lt.vaccine_id    

        INNER JOIN nguoi_dung nd
            ON nd.id = tt.nguoi_dung_id

        LEFT JOIN hoan_tien ht
            ON ht.thanh_toan_id = tt.id
        
        LEFT JOIN nguoi_dung nd_yeu_cau
            ON nd_yeu_cau.id = ht.nguoi_yeu_cau_id    

        LEFT JOIN nguoi_dung nd_xu_ly
            ON nd_xu_ly.id = ht.nguoi_xu_ly_id

        ORDER BY
            tt.ngay_tao DESC,
            tt.id DESC
        `
    );

    return response(200, {
        message: "Lấy danh sách thanh toán thành công",
        data: rows
    });
}

// Lấy danh sách thanh toán của khách hàng

async function getCustomerPayments(req) {
    try {
        const nguoiDungId = getNguoiDungId(req);

        if (!nguoiDungId) {
            return response(401, {
                message: "Không xác định được khách hàng đăng nhập."
            });
        }

        const [rows] = await db.query(
            `
            SELECT
                lt.id AS lich_tiem_id,
                lt.ho_ten,
                lt.vaccine_id,
                v.ten_vaccine AS vaccine,
                cs.ten_co_so AS ten_co_so,
                lt.ngay_tiem,
                lt.gio_tiem,
                lt.trang_thai AS trang_thai_lich,

                tt.id AS thanh_toan_id,

                COALESCE(
                    tt.so_tien,
                    CASE
                        WHEN
                            bg.gia_uu_dai IS NOT NULL
                            AND bg.gia_uu_dai > 0
                            AND bg.trang_thai = 'DANG_AP_DUNG'
                            AND (
                                bg.ngay_bat_dau IS NULL
                                OR bg.ngay_bat_dau <= NOW()
                            )
                            AND (
                                bg.ngay_ket_thuc IS NULL
                                OR bg.ngay_ket_thuc >= NOW()
                            )
                        THEN bg.gia_uu_dai
                        ELSE bg.gia_ban
                    END
                ) AS so_tien,

                tt.phuong_thuc,
                tt.trang_thai AS trang_thai_thanh_toan,
                tt.ma_giao_dich,
                tt.ngay_thanh_toan,
                tt.ngay_tao,

                (
                SELECT ht.trang_thai
                FROM hoan_tien ht
                WHERE ht.lich_tiem_id = lt.id
                ORDER BY ht.id DESC
                LIMIT 1
                ) AS trang_thai_hoan_tien,

                (
                SELECT ht.ly_do
                FROM hoan_tien ht
                WHERE ht.lich_tiem_id = lt.id
                ORDER BY ht.id DESC
                LIMIT 1
                ) AS ly_do_hoan_tien

            FROM lich_tiem lt

            LEFT JOIN co_so_tiem cs
                ON lt.co_so_id = cs.id

            LEFT JOIN thanh_toan tt
                ON tt.lich_tiem_id = lt.id
                AND tt.nguoi_dung_id = lt.nguoi_dung_id

           LEFT JOIN vaccine v
                ON v.id = lt.vaccine_id

            LEFT JOIN bang_gia_vaccine bg
                ON bg.id = (
                    SELECT bg2.id
                    FROM bang_gia_vaccine bg2
                    WHERE bg2.vaccine_id = v.id
                    ORDER BY bg2.id DESC
                    LIMIT 1
                )

            WHERE lt.nguoi_dung_id = ?

            ORDER BY lt.id DESC
            `,
            [nguoiDungId]
        );

        const data = rows.map((item) => ({
            ...item,
            trang_thai_thanh_toan:
                item.trang_thai_thanh_toan || "CHUA_THANH_TOAN"
        }));

        return response(200, {
            message: "Lấy danh sách thanh toán thành công.",
            data
        });

    } catch (error) {
        console.error(
            "Lỗi lấy danh sách thanh toán khách hàng:",
            error
        );

        return response(500, {
            message: "Không thể lấy danh sách thanh toán."
        });
    }
}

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