const db = require("../config/db");

async function getVaccines() {
    const [rows] = await db.query(`
        SELECT
            id,
            ten_vaccine,
            phong_benh,
            loai_doi_tuong,
            nuoc_sx,
            nha_cung_cap,
            trang_thai,
            mo_ta,
            hinh_anh,
            noi_dung_chi_tiet,
            nguon_tham_khao,
            ngay_cap_nhat_noi_dung
        FROM vaccine
        ORDER BY id DESC
    `);

    return rows;
}

async function getVaccineById(id) {
    const [rows] = await db.query(
        `
        SELECT
            id,
            ten_vaccine,
            phong_benh,
            loai_doi_tuong,
            nuoc_sx,
            nha_cung_cap,
            trang_thai,
            mo_ta,
            hinh_anh,
            noi_dung_chi_tiet,
            nguon_tham_khao,
            ngay_cap_nhat_noi_dung
        FROM vaccine
        WHERE id = ?
        LIMIT 1
        `,
        [id]
    );

    return rows[0] || null;
}

async function createVaccine(data) {
    const {
        ten_vaccine,
        phong_benh,
        loai_doi_tuong,
        nuoc_sx,
        nha_cung_cap,
        mo_ta,
        hinh_anh,
        noi_dung_chi_tiet,
        nguon_tham_khao
    } = data;

    const [duplicates] = await db.query(
        `
            SELECT id
            FROM vaccine
            WHERE LOWER(TRIM(ten_vaccine))
                  = LOWER(TRIM(?))
            LIMIT 1
        `,
        [ten_vaccine]
    );

    if (duplicates.length > 0) {
        return {
            status: "DUPLICATE"
        };
    }

    const [result] = await db.query(
        `
        INSERT INTO vaccine (
            ten_vaccine,
            phong_benh,
            loai_doi_tuong,
            nuoc_sx,
            nha_cung_cap,
            trang_thai,
            mo_ta,
            hinh_anh,
            noi_dung_chi_tiet,
            nguon_tham_khao,
            ngay_cap_nhat_noi_dung
        )
        VALUES (
            ?, ?, ?, ?, ?,
            'HET',
            ?, ?, ?, ?,
            CASE
                WHEN ? <> '' OR ? <> ''
                THEN NOW()
                ELSE NULL
            END
        )
        `,
        [
            ten_vaccine,
            phong_benh,
            loai_doi_tuong,
            nuoc_sx,
            nha_cung_cap,
            mo_ta,
            hinh_anh || null,
            noi_dung_chi_tiet || "",
            nguon_tham_khao || "",
            noi_dung_chi_tiet || "",
            nguon_tham_khao || ""
        ]
    );

    return {
        status: "SUCCESS",
        insertId: result.insertId
    };
}

async function updateVaccine(id, data) {
    const {
        ten_vaccine,
        phong_benh,
        loai_doi_tuong,
        nuoc_sx,
        nha_cung_cap,
        mo_ta,
        hinh_anh,
        noi_dung_chi_tiet,
        nguon_tham_khao
    } = data;

    const [vaccines] = await db.query(
        `
            SELECT id, hinh_anh
            FROM vaccine
            WHERE id = ?
            LIMIT 1
        `,
        [id]
    );

    if (vaccines.length === 0) {
        return {
            status: "NOT_FOUND"
        };
    }

    const oldImage = vaccines[0].hinh_anh;

    const [duplicates] = await db.query(
        `
            SELECT id
            FROM vaccine
            WHERE LOWER(TRIM(ten_vaccine))
                  = LOWER(TRIM(?))
              AND id <> ?
            LIMIT 1
        `,
        [
            ten_vaccine,
            id
        ]
    );

    if (duplicates.length > 0) {
        return {
            status: "DUPLICATE"
        };
    }

    await db.query(
        `
        UPDATE vaccine
        SET
            ten_vaccine = ?,
            phong_benh = ?,
            loai_doi_tuong = ?,
            nuoc_sx = ?,
            nha_cung_cap = ?,
            mo_ta = ?,

            hinh_anh = COALESCE(?, hinh_anh),

            ngay_cap_nhat_noi_dung =
                CASE
                    WHEN NOT (
                        noi_dung_chi_tiet <=> ?
                        AND nguon_tham_khao <=> ?
                    )
                    THEN NOW()
                    ELSE ngay_cap_nhat_noi_dung
                END,

            noi_dung_chi_tiet = ?,
            nguon_tham_khao = ?

        WHERE id = ?
        `,
        [
            ten_vaccine,
            phong_benh,
            loai_doi_tuong,
            nuoc_sx,
            nha_cung_cap,
            mo_ta,
            hinh_anh || null,
            noi_dung_chi_tiet || "",
            nguon_tham_khao || "",
            noi_dung_chi_tiet || "",
            nguon_tham_khao || "",
            id
        ]
    );

    return {
        status: "SUCCESS",
        oldImage
    };
}

async function stopVaccine(id) {
    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();
        const [vaccines] = await connection.query(
            `
                SELECT
                    id,
                    ten_vaccine,
                    trang_thai
                FROM vaccine
                WHERE id = ?
                LIMIT 1
                FOR UPDATE
            `,
            [id]
        );

        if (vaccines.length === 0) {
            await connection.rollback();

            return {
                status: "NOT_FOUND"
            };
        }

        if (vaccines[0].trang_thai === "NGUNG") {
            await connection.rollback();

            return {
                status: "ALREADY_STOPPED"
            };
        }

        await connection.query(
            `
                UPDATE vaccine
                SET trang_thai = 'NGUNG'
                WHERE id = ?
            `,
            [id]
        );

        await connection.query(
            `
                UPDATE bang_gia_vaccine
                SET
                    trang_thai = 'HET_HIEU_LUC',
                    ngay_ket_thuc = NOW()
                WHERE vaccine_id = ?
                  AND trang_thai = 'DANG_AP_DUNG'
            `,
            [id]
        );

        await connection.commit();

        return {
            status: "SUCCESS"
        };

    } catch (err) {
        await connection.rollback();
        throw err;

    } finally {
        connection.release();
    }
}

async function activateVaccine(id) {
    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        const [vaccines] = await connection.query(
            `
                SELECT
                    id,
                    ten_vaccine,
                    trang_thai
                FROM vaccine
                WHERE id = ?
                LIMIT 1
                FOR UPDATE
            `,
            [id]
        );

        if (vaccines.length === 0) {
            await connection.rollback();

            return {
                status: "NOT_FOUND"
            };
        }

        if (vaccines[0].trang_thai !== "NGUNG") {
            await connection.rollback();

            return {
                status: "NOT_STOPPED"
            };
        }

        await connection.query(
            `
                UPDATE lo_vaccine
                SET trang_thai = 'HET_HAN'
                WHERE vaccine_id = ?
                  AND trang_thai IN (
                      'DANG_SU_DUNG',
                      'HET_HANG'
                  )
                  AND han_su_dung < CURDATE()
            `,
            [id]
        );

        await connection.query(
            `
                UPDATE lo_vaccine
                SET trang_thai = 'HET_HANG'
                WHERE vaccine_id = ?
                  AND trang_thai = 'DANG_SU_DUNG'
                  AND so_luong_con = 0
                  AND han_su_dung >= CURDATE()
            `,
            [id]
        );

        const [usableLots] = await connection.query(
            `
                SELECT id
                FROM lo_vaccine
                WHERE vaccine_id = ?
                  AND trang_thai = 'DANG_SU_DUNG'
                  AND so_luong_con > 0
                  AND han_su_dung >= CURDATE()
                LIMIT 1
            `,
            [id]
        );

        const newStatus =
            usableLots.length > 0
                ? "CON"
                : "HET";

        await connection.query(
            `
                UPDATE vaccine
                SET trang_thai = ?
                WHERE id = ?
            `,
            [
                newStatus,
                id
            ]
        );

        await connection.commit();

        return {
            status: "SUCCESS",
            trang_thai: newStatus
        };

    } catch (err) {
        await connection.rollback();
        throw err;

    } finally {
        connection.release();
    }
}

module.exports = {
    getVaccines,
    getVaccineById,
    createVaccine,
    updateVaccine,
    stopVaccine,
    activateVaccine
};