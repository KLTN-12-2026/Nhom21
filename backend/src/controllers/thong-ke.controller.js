const thongKeService = require(
    "../services/thong-ke.service"
);

function isValidDate(value) {
    return /^\d{4}-\d{2}-\d{2}$/.test(
        String(value || "").trim()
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

function buildDateRange(req) {
    const fromDate = String(
        req.query.fromDate || ""
    ).trim();

    const toDate = String(
        req.query.toDate || ""
    ).trim();

    return {
        from: isValidDate(fromDate)
            ? fromDate
            : null,

        to: isValidDate(toDate)
            ? toDate
            : null
    };
}

function buildVaccineReportDateRange(req) {
    const fromDate = String(
        req.query.fromDate ?? ""
    ).trim();

    const toDate = String(
        req.query.toDate ?? ""
    ).trim();

    return {
        from: fromDate || null,
        to: toDate || null
    };
}
function normalizeVaccineFilter(req) {
    const vaccine = String(
        req.query.vaccine || ""
    ).trim();

    if (
        !vaccine ||
        vaccine === "ALL"
    ) {
        return null;
    }

    return vaccine;
}

function normalizePaymentMethod(req) {
    const method = String(
        req.query.paymentMethod || ""
    ).trim();

    if (
        !method ||
        method === "ALL"
    ) {
        return null;
    }

    if (
        method !== "VNPAY" &&
        method !== "TIEN_MAT"
    ) {
        return null;
    }

    return method;
}

function normalizeFacilityFilter(req) {
    const staff = req.statsUser;

    // Nhân viên y tế chỉ được xem cơ sở được phân công.
    if (staff.vai_tro === "NHAN_VIEN_Y_TE") {
        return staff.co_so_id;
    }

    // Chỉ Admin được chọn cơ sở.
    const raw = String(req.query.co_so_id || "").trim();

    if (!raw || raw === "ALL") {
        return null;
    }

    const coSoId = Number(raw);

    if (
        !Number.isSafeInteger(coSoId) ||
        coSoId <= 0
    ) {
        const error = new Error("Cơ sở tiêm không hợp lệ");
        error.status = 400;
        throw error;
    }

    return coSoId;
}

async function getOverview(req, res) {
    try {
        const staff = req.statsUser;

        const { from, to } = buildDateRange(req);

        const today = getTodayString();

        const result =
            await thongKeService.getOverview(
                staff,
                from,
                to,
                today
            );

        return res.json(result);

    } catch (err) {
        console.error(
            "Lỗi stats/overview:",
            err
        );

        return res.status(500).json({
            message:
                "Lỗi server khi lấy thống kê tổng quan"
        });
    }
}
async function getVaccines(req, res) {
    try {
        const staff = req.statsUser;

        const rows =
            await thongKeService.getVaccines(staff);

        return res.json(rows);

    } catch (err) {
        console.error(
            "Lỗi stats/vaccines:",
            err
        );

        return res.status(500).json({
            message:
                "Lỗi server khi lấy danh sách vaccine"
        });
    }
}

async function getInjectionReport(req, res) {
    try {
        const staff = req.statsUser;

        const { from, to } = buildDateRange(req);

        const vaccine =
            normalizeVaccineFilter(req);

        const rows =
            await thongKeService.getInjectionReport(
                staff,
                from,
                to,
                vaccine
            );

        return res.json(rows);

    } catch (err) {
        console.error(
            "Lỗi stats/injection-report:",
            err
        );

        return res.status(500).json({
            message:
                "Lỗi server khi lấy thống kê tiêm"
        });
    }
}

async function getStockReport(req, res) {
    try {
        const staff = req.statsUser;

        const { from, to } = buildDateRange(req);

        const vaccine =
            normalizeVaccineFilter(req);

        const result =
            await thongKeService.getStockReport(
                staff,
                vaccine,
                from,
                to
            );
        return res.json(result);

    } catch (err) {
        console.error(
            "Lỗi stats/stock-report:",
            err
        );

        return res.status(500).json({
            message:
                "Lỗi server khi lấy thống kê kho"
        });
    }
}

async function getVaccineReport(req, res) {
    try {
        const staff = req.statsUser;

        const { from, to } = buildVaccineReportDateRange(req);

        const vaccine =
            normalizeVaccineFilter(req);

        const coSoId = normalizeFacilityFilter(req);

        const result =
            await thongKeService.getVaccineReport(
                staff,
                from,
                to,
                vaccine,
                coSoId
            );

        return res.json(result);

    } catch (err) {
        if (err.status === 400) {
            return res.status(400).json({
                message: err.message
            });
        }

        console.error(
            "Lỗi stats/vaccine-report:",
            err
        );
        return res.status(500).json({
            message:
                "Lỗi server khi thống kê vaccine"
        });
    }
}

async function getRevenueReport(req, res) {
    try {
        const { from, to } = buildDateRange(req);

        const vaccine =
            normalizeVaccineFilter(req);

        const paymentMethod =
            normalizePaymentMethod(req);

        const type = req.query.type;
        const coSoId = normalizeFacilityFilter(req);

        const result =
            await thongKeService.getRevenueReport(
                from,
                to,
                vaccine,
                paymentMethod,
                type,
                coSoId
            );


        return res.json(result);

    } catch (err) {
        if (err.status === 400) {
            return res.status(400).json({
                message: err.message
            });
        }

        console.error(
            "Lỗi stats/revenue-report:",
            err
        );

        return res.status(500).json({
            message:
                "Lỗi server khi thống kê doanh thu"
        });
    }
}

function handleStatsError(err, req, res, next) {
    const path = req.path;

    let logMessage;
    let responseMessage;

    switch (path) {
        case "/overview":
        case "/summary":
            logMessage = "Lỗi stats/overview:";
            responseMessage =
                "Lỗi server khi lấy thống kê tổng quan";
            break;

        case "/vaccines":
            logMessage = "Lỗi stats/vaccines:";
            responseMessage =
                "Lỗi server khi lấy danh sách vaccine";
            break;

        case "/injection-report":
        case "/tiem-report":
            logMessage = "Lỗi stats/injection-report:";
            responseMessage =
                "Lỗi server khi lấy thống kê tiêm";
            break;

        case "/stock-report":
        case "/kho-report":
        case "/vaccine-kho":
            logMessage = "Lỗi stats/stock-report:";
            responseMessage =
                "Lỗi server khi lấy thống kê kho";
            break;

        case "/vaccine-report":
            logMessage = "Lỗi stats/vaccine-report:";
            responseMessage =
                "Lỗi server khi thống kê vaccine";
            break;

        case "/revenue-report":
            logMessage = "Lỗi stats/revenue-report:";
            responseMessage =
                "Lỗi server khi thống kê doanh thu";
            break;

        default:
            return next(err);
    }

    console.error(logMessage, err);

    return res.status(500).json({
        message: responseMessage
    });
}

module.exports = {
    getOverview,
    getVaccines,
    getInjectionReport,
    getStockReport,
    getVaccineReport,
    getRevenueReport,
    handleStatsError
};
