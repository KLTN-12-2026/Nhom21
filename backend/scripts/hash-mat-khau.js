const bcrypt = require("bcrypt");
const db = require("../src/config/db");

const SALT_ROUNDS = 12;

async function chuyenMatKhau() {
    try {
        const [danhSach] = await db.query(`
            SELECT
                id,
                ten_dang_nhap,
                mat_khau
            FROM nguoi_dung
        `);

        for (const nguoiDung of danhSach) {
            const matKhau = nguoiDung.mat_khau;

            // Bỏ qua tài khoản đã bcrypt
            if (
                matKhau.startsWith("$2a$") ||
                matKhau.startsWith("$2b$") ||
                matKhau.startsWith("$2y$")
            ) {
                console.log(
                    `Bỏ qua ${nguoiDung.ten_dang_nhap}: đã hash`
                );
                continue;
            }

            const matKhauDaHash =
                await bcrypt.hash(
                    matKhau,
                    SALT_ROUNDS
                );

            await db.query(
                `
                    UPDATE nguoi_dung
                    SET mat_khau = ?
                    WHERE id = ?
                `,
                [
                    matKhauDaHash,
                    nguoiDung.id
                ]
            );

            console.log(
                `Đã hash: ${nguoiDung.ten_dang_nhap}`
            );
        }

        console.log("Hoàn tất migration bcrypt.");
        process.exit(0);

    } catch (err) {
        console.error(
            "Lỗi migration:",
            err
        );
        process.exit(1);
    }
}

chuyenMatKhau();