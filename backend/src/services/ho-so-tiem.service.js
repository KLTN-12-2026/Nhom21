const db = require("../config/db");

async function getProfile(userId) {
    const [rows] = await db.query(
        `
            SELECT
                nguoi_dung_id,
                ho_ten,

                DATE_FORMAT(
                    ngay_sinh,
                    '%Y-%m-%d'
                ) AS ngay_sinh,

                gioi_tinh,
                so_dien_thoai,
                email,
                dia_chi

            FROM thong_tin_ca_nhan

            WHERE nguoi_dung_id = ?

            LIMIT 1
        `,
        [userId]
    );

    return rows;
}

async function getUserById(userId) {
    const [rows] = await db.query(
        `
            SELECT id
            FROM nguoi_dung
            WHERE id = ?
            LIMIT 1
        `,
        [userId]
    );

    return rows;
}

async function checkDuplicateEmail(email, userId) {
    const [rows] = await db.query(
        `
            SELECT
                nguoi_dung_id

            FROM thong_tin_ca_nhan

            WHERE email = ?
                AND nguoi_dung_id <> ?

            LIMIT 1
        `,
        [
            email,
            userId
        ]
    );

    return rows;
}

async function checkProfileExists(userId) {
    const [rows] = await db.query(
        `
            SELECT
                nguoi_dung_id

            FROM thong_tin_ca_nhan

            WHERE nguoi_dung_id = ?

            LIMIT 1
        `,
        [userId]
    );

    return rows;
}

async function createProfile(userId, data) {
    const {
        ho_ten,
        ngay_sinh,
        gioi_tinh,
        so_dien_thoai,
        email,
        dia_chi
    } = data;

    const [result] = await db.query(
        `
            INSERT INTO thong_tin_ca_nhan
            (
                nguoi_dung_id,
                ho_ten,
                ngay_sinh,
                gioi_tinh,
                so_dien_thoai,
                email,
                dia_chi
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `,
        [
            userId,
            ho_ten,
            ngay_sinh,
            gioi_tinh,
            so_dien_thoai,
            email,
            dia_chi
        ]
    );

    return result;
}

async function updateProfile(userId, data) {
    const {
        ho_ten,
        ngay_sinh,
        gioi_tinh,
        so_dien_thoai,
        email,
        dia_chi
    } = data;

    const [result] = await db.query(
        `
            UPDATE thong_tin_ca_nhan

            SET
                ho_ten = ?,
                ngay_sinh = ?,
                gioi_tinh = ?,
                so_dien_thoai = ?,
                email = ?,
                dia_chi = ?

            WHERE nguoi_dung_id = ?
        `,
        [
            ho_ten,
            ngay_sinh,
            gioi_tinh,
            so_dien_thoai,
            email,
            dia_chi,
            userId
        ]
    );

    return result;
}

async function searchCustomers(search) {
    let sql = `
        SELECT
            u.id AS nguoi_dung_id,
            u.ten_dang_nhap,
            t.ho_ten,
            t.so_dien_thoai,
            t.dia_chi

        FROM nguoi_dung u

        JOIN thong_tin_ca_nhan t
            ON u.id = t.nguoi_dung_id

        WHERE u.vai_tro = 'KHACH_HANG'
    `;

    const params = [];

    // TÌM THEO TÊN ĐĂNG NHẬP, HỌ TÊN, SỐ ĐIỆN THOẠI
    if (
        search &&
        search.trim() !== ""
    ) {
        const like = `%${search.trim()}%`;

        sql += `
            AND (
                u.ten_dang_nhap LIKE ?
                OR t.ho_ten LIKE ?
                OR t.so_dien_thoai LIKE ?
            )
        `;

        params.push(
            like,
            like,
            like
        );
    }

    sql += `
        ORDER BY
            t.ho_ten ASC
    `;

    const [rows] = await db.query(
        sql,
        params
    );

    return rows;
}
async function getCustomerById(userId) {
    const [rows] = await db.query(
        `
            SELECT id

            FROM nguoi_dung

            WHERE id = ?
                AND vai_tro = 'KHACH_HANG'

            LIMIT 1
        `,
        [userId]
    );

    return rows;
}

async function getVaccinationHistory(userId) {
    const sql = `
        SELECT
            h.id,
            h.lich_tiem_id,

            h.ho_ten,
            h.moi_quan_he,

            DATE_FORMAT(
                h.ngay_sinh,
                '%Y-%m-%d'
            ) AS ngay_sinh,

            h.gioi_tinh,
            h.so_dien_thoai,
            h.dia_chi,

            h.ten_vaccine,
            h.mui_so,

            DATE_FORMAT(
                h.ngay_tiem,
                '%Y-%m-%d'
            ) AS ngay_tiem,

            h.co_so_id,
            cs.ten_co_so,

            h.ghi_chu

        FROM ho_so_tiem h

        LEFT JOIN co_so_tiem cs
            ON h.co_so_id = cs.id

        WHERE h.nguoi_dung_id = ?

        ORDER BY
            h.ngay_tiem DESC,
            h.id DESC
    `;

    const [rows] = await db.query(
        sql,
        [userId]
    );

    return rows;
}

module.exports = {
    getProfile,
    getUserById,
    checkDuplicateEmail,
    checkProfileExists,
    createProfile,
    updateProfile,
    searchCustomers,
    getCustomerById,
    getVaccinationHistory
};
