const db = require("../config/db");

const fullNameRegex =
    /^[A-Za-zÀ-ỹ]+(?:\s[A-Za-zÀ-ỹ]+)*$/;

function isEmpty(value) {
    return !value || value.toString().trim() === "";
}


function isValidDateFormat(dateStr) {
    if (
        typeof dateStr !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)
    ) {
        return false;
    }

    const [year, month, day] = dateStr.split("-").map(Number);

    if (year < 1) {
        return false;
    }

    const date = new Date(0);
    date.setFullYear(year, month - 1, day);
    date.setHours(0, 0, 0, 0);

    return (
        date.getFullYear() === year &&
        date.getMonth() === month - 1 &&
        date.getDate() === day
    );
}

function isValidTimeFormat(timeStr) {
    if (
        typeof timeStr !== "string" ||
        !/^\d{2}:\d{2}$/.test(timeStr)
    ) {
        return false;
    }

    const [hour, minute] = timeStr.split(":").map(Number);

    return hour >= 0 && hour <= 23 &&
        minute >= 0 && minute <= 59;
}

function toMinutes(timeStr) {
    const [h, m] = timeStr.split(":").map(Number);

    return h * 60 + m;
}

function isWithinWorkingHours(timeStr) {
    if (!isValidTimeFormat(timeStr)) {
        return false;
    }

    const minutes = toMinutes(timeStr);

    const morningStart = 7 * 60;
    const morningEnd = 11 * 60;

    const afternoonStart = 13 * 60;
    const afternoonEnd = 16 * 60 + 30;

    return (
        (minutes >= morningStart && minutes <= morningEnd) ||
        (minutes >= afternoonStart && minutes <= afternoonEnd)
    );
}

function getTodayString() {
    const now = new Date();

    const y = now.getFullYear();

    const m = String(
        now.getMonth() + 1
    ).padStart(2, "0");

    const d = String(
        now.getDate()
    ).padStart(2, "0");

    return `${y}-${m}-${d}`;
}

function addDays(dateStr, days) {
    const date = new Date(
        dateStr + "T00:00:00"
    );

    date.setDate(
        date.getDate() + days
    );

    const y = date.getFullYear();

    const m = String(
        date.getMonth() + 1
    ).padStart(2, "0");

    const d = String(
        date.getDate()
    ).padStart(2, "0");

    return `${y}-${m}-${d}`;
}

function getAuthInfo(req) {
    const currentUserId = Number(req.user?.id);

    const currentRole = String(
        req.user?.vai_tro || ""
    ).trim();

    return {
        currentUserId,
        currentRole
    };
}

async function getStaffFacility(
    req,
    executor = db
) {
    const {
        currentUserId,
        currentRole
    } = getAuthInfo(req);

    if (
        !Number.isInteger(currentUserId) ||
        currentUserId <= 0
    ) {
        return {
            ok: false,
            status: 401,
            message: "Bạn chưa đăng nhập"
        };
    }

    if (
        currentRole !== "NHAN_VIEN_Y_TE" &&
        currentRole !== "ADMIN"
    ) {
        return {
            ok: false,
            status: 403,
            message:
                "Bạn không có quyền thực hiện chức năng này"
        };
    }

    if (currentRole === "ADMIN") {
        return {
            ok: true,
            currentUserId,
            currentRole,
            coSoId: null
        };
    }

    const [rows] = await executor.query(
        `
            SELECT
                co_so_id
            FROM nhan_vien_y_te
            WHERE nguoi_dung_id = ?
            LIMIT 1
        `,
        [currentUserId]
    );

    if (rows.length === 0) {
        return {
            ok: false,
            status: 403,
            message:
                "Nhân viên y tế chưa được phân công cơ sở tiêm"
        };
    }

    const coSoId = Number(
        rows[0].co_so_id
    );

    if (
        !Number.isInteger(coSoId) ||
        coSoId <= 0
    ) {
        return {
            ok: false,
            status: 403,
            message:
                "Cơ sở của nhân viên y tế không hợp lệ"
        };
    }
    return {
        ok: true,
        currentUserId,
        currentRole,
        coSoId
    };
}

module.exports = {
    fullNameRegex,
    isEmpty,
    isValidDateFormat,
    isValidTimeFormat,
    toMinutes,
    isWithinWorkingHours,
    getTodayString,
    addDays,
    getAuthInfo,
    getStaffFacility
};
