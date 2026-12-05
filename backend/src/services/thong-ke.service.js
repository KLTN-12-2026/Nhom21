const db = require("../config/db");

function buildDateWhere(columnName, from, to, params) {
    let where = "";

    if (from) {
        where += ` AND DATE(${columnName}) >= ?`;
        params.push(from);
    }

    if (to) {
        where += ` AND DATE(${columnName}) <= ?`;
        params.push(to);
    }

    return where;
}

function normalizeVaccineName(name) {
    return name === "6in1"
        ? "Infanrix Hexa (6in1)"
        : name;
}

function vaccineCondition(columnName) {
    return `(
        ${columnName} = ?
        OR (
            ? = 'Infanrix Hexa (6in1)'
            AND ${columnName} = '6in1'
        )
    )`;
}

function getFacilityId(staff, coSoId = null) {
    if (
        staff.vai_tro !== "ADMIN" &&
        staff.vai_tro !== "NHAN_VIEN_Y_TE"
    ) {
        throw new Error("Không có quyền xem thống kê");
    }

    if (staff.vai_tro === "NHAN_VIEN_Y_TE") {
        const id = Number(staff.co_so_id);

        if (!Number.isSafeInteger(id) || id <= 0) {
            throw new Error("Cơ sở nhân viên không hợp lệ");
        }

        return id;
    }

    if (
        coSoId === null ||
        coSoId === undefined ||
        coSoId === ""
    ) {
        return null;
    }

    const id = Number(coSoId);

    if (!Number.isSafeInteger(id) || id <= 0) {
        throw new Error("Cơ sở không hợp lệ");
    }

    return id;
}

function getStockStatus(available) {
    if (available <= 0) return "KHONG_KHA_DUNG";
    if (available <= 20) return "SAP_HET";
    return "CON_HANG";
}

function sortByVaccineName(a, b) {
    return String(a.ten_vaccine).localeCompare(
        String(b.ten_vaccine),
        "vi"
    );
}

function reportValidationError(message) {
    const error = new Error(message);
    error.status = 400;
    return error;
}
function validateReportDateRange(from, to) {
    const now = new Date();

    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");

    const today = `${year}-${month}-${day}`;
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

    for (const value of [from, to]) {
        if (value == null || value === "") {
            continue;
        }

        if (
            typeof value !== "string" ||
            !dateRegex.test(value)
        ) {
            throw reportValidationError("Định dạng ngày thống kê không hợp lệ.");
        }

        const date = new Date(`${value}T00:00:00`);

        if (
            Number.isNaN(date.getTime()) ||
            date.getFullYear() !== Number(value.slice(0, 4)) ||
            date.getMonth() + 1 !== Number(value.slice(5, 7)) ||
            date.getDate() !== Number(value.slice(8, 10))
        ) {
            throw reportValidationError("Ngày thống kê không hợp lệ.");
        }
    }

    if (from && to && from > to) {
        throw reportValidationError(
            "Ngày bắt đầu không được lớn hơn ngày kết thúc."
        );
    }

    if (from && from > today) {
        throw reportValidationError(
            "Không được thống kê thời gian trong tương lai."
        );
    }

    return {
        from: from || null,
        to: to && to < today ? to : today
    };
}

async function getOverview(staff, from, to, today) {
    const facilityId = getFacilityId(staff);

    const lichParams = [];
    const pendingParams = [];
    const hoSoParams = [];
    const totalDoseParams = [];
    const vaccineTypeParams = [];
    const stockParams = [];

    let lichWhere = "WHERE 1 = 1";

    let pendingWhere = `
        WHERE l.trang_thai IN ('CHO_DUYET', 'DA_DUYET')
    `;

    let hoSoWhere = "WHERE 1 = 1";
    let totalDoseWhere = "WHERE 1 = 1";

    let stockWhere = `
        WHERE lv.trang_thai = 'DANG_SU_DUNG'
          AND lv.han_su_dung >= CURDATE()
          AND lv.so_luong_con > 0
    `;

    if (from || to) {
        lichWhere += buildDateWhere(
            "l.ngay_tiem",
            from,
            to,
            lichParams
        );

        hoSoWhere += buildDateWhere(
            "h.ngay_tiem",
            from,
            to,
            hoSoParams
        );
    } else {
        lichWhere += " AND DATE(l.ngay_tiem) = ?";
        lichParams.push(today);

        hoSoWhere += " AND DATE(h.ngay_tiem) = ?";
        hoSoParams.push(today);
    }

    pendingWhere += buildDateWhere(
        "l.ngay_tiem",
        from,
        to,
        pendingParams
    );

    if (facilityId !== null) {
        lichWhere += " AND l.co_so_id = ?";
        lichParams.push(facilityId);

        pendingWhere += " AND l.co_so_id = ?";
        pendingParams.push(facilityId);

        hoSoWhere += " AND h.co_so_id = ?";
        hoSoParams.push(facilityId);

        totalDoseWhere += " AND h.co_so_id = ?";
        totalDoseParams.push(facilityId);

        stockWhere += " AND lv.co_so_id = ?";
        stockParams.push(facilityId);
    }

    let vaccineTypeSql;

    if (facilityId !== null) {
        vaccineTypeSql = `
            SELECT COUNT(DISTINCT lv.vaccine_id) AS total
            FROM lo_vaccine lv
            WHERE lv.co_so_id = ?
        `;

        vaccineTypeParams.push(facilityId);
    } else {
        vaccineTypeSql = `
            SELECT COUNT(*) AS total
            FROM vaccine
        `;
    }

    const [
        [lichRows],
        [pendingRows],
        [todayDoseRows],
        [totalDoseRows],
        [vaccineTypeRows],
        [stockRows]
    ] = await Promise.all([
        db.query(
            `SELECT COUNT(*) AS total
             FROM lich_tiem l ${lichWhere}`,
            lichParams
        ),

        db.query(
            `SELECT COUNT(*) AS total
             FROM lich_tiem l ${pendingWhere}`,
            pendingParams
        ),

        db.query(
            `SELECT COUNT(*) AS total
             FROM ho_so_tiem h ${hoSoWhere}`,
            hoSoParams
        ),

        db.query(
            `SELECT COUNT(*) AS total
             FROM ho_so_tiem h ${totalDoseWhere}`,
            totalDoseParams
        ),

        db.query(vaccineTypeSql, vaccineTypeParams),

        db.query(
            `SELECT COALESCE(SUM(lv.so_luong_con), 0) AS total
             FROM lo_vaccine lv ${stockWhere}`,
            stockParams
        )
    ]);

    return {
        todaySchedules: Number(lichRows[0]?.total || 0),

        pendingSchedules: Number(
            pendingRows[0]?.total || 0
        ),

        todayDoses: Number(
            todayDoseRows[0]?.total || 0
        ),

        totalDosesInjected: Number(
            totalDoseRows[0]?.total || 0
        ),

        vaccineTypes: Number(
            vaccineTypeRows[0]?.total || 0
        ),

        totalStockDoses: Number(
            stockRows[0]?.total || 0
        )
    };
}

async function getVaccines(staff) {
    const facilityId = getFacilityId(staff);

    let sql;
    let params = [];

    if (facilityId !== null) {
        sql = `
            SELECT DISTINCT v.ten_vaccine
            FROM vaccine v
            INNER JOIN lo_vaccine lv
                ON lv.vaccine_id = v.id
            WHERE lv.co_so_id = ?
            ORDER BY v.ten_vaccine ASC
        `;

        params = [facilityId];
    } else {
        sql = `
            SELECT ten_vaccine
            FROM vaccine
            ORDER BY ten_vaccine ASC
        `;
    }

    const [rows] = await db.query(sql, params);

    return rows;
}

async function getInjectionReport(staff, from, to, vaccine) {
    const facilityId = getFacilityId(staff);

    const injectedParams = [];
    const pendingParams = [];

    let injectedWhere = "WHERE 1 = 1";

    let pendingWhere = `
        WHERE l.trang_thai IN ('CHO_DUYET', 'DA_DUYET')
    `;

    injectedWhere += buildDateWhere(
        "h.ngay_tiem",
        from,
        to,
        injectedParams
    );

    pendingWhere += buildDateWhere(
        "l.ngay_tiem",
        from,
        to,
        pendingParams
    );

    if (facilityId !== null) {
        injectedWhere += " AND h.co_so_id = ?";
        injectedParams.push(facilityId);

        pendingWhere += " AND l.co_so_id = ?";
        pendingParams.push(facilityId);
    }

    if (vaccine && vaccine !== "ALL") {
        injectedWhere += `
            AND ${vaccineCondition("h.ten_vaccine")}
        `;

        injectedParams.push(vaccine, vaccine);

        pendingWhere += `
           AND ${vaccineCondition("v.ten_vaccine")}
        `;

        pendingParams.push(vaccine, vaccine);
    }

    const [rows] = await db.query(
        `
        SELECT
            x.ten_vaccine,

            SUM(x.so_mui_da_tiem) AS so_mui_da_tiem,

            SUM(x.so_lich_cho_tiem) AS so_lich_cho_tiem,

            SUM(
                x.so_mui_da_tiem + x.so_lich_cho_tiem
            ) AS tong_lich

        FROM (
            SELECT
                CASE
                    WHEN h.ten_vaccine = '6in1'
                    THEN 'Infanrix Hexa (6in1)'
                    ELSE h.ten_vaccine
                END AS ten_vaccine,

                COUNT(*) AS so_mui_da_tiem,

                0 AS so_lich_cho_tiem

            FROM ho_so_tiem h
            ${injectedWhere}

            GROUP BY ten_vaccine

            UNION ALL

           SELECT
    CASE
        WHEN v.ten_vaccine = '6in1'
        THEN 'Infanrix Hexa (6in1)'
        ELSE v.ten_vaccine
    END AS ten_vaccine,

    0 AS so_mui_da_tiem,

    COUNT(*) AS so_lich_cho_tiem

FROM lich_tiem l

LEFT JOIN vaccine v
    ON v.id = l.vaccine_id

${pendingWhere}

GROUP BY ten_vaccine
        ) x

        GROUP BY x.ten_vaccine
        ORDER BY x.ten_vaccine ASC
        `,
        [...injectedParams, ...pendingParams]
    );

    return rows;
}

function mergeStockRows(stockRows, usedRows) {
    const map = new Map();

    stockRows.forEach((row) => {
        map.set(row.ten_vaccine, {
            ten_vaccine: row.ten_vaccine,
            so_lieu_con: Number(row.so_lieu_con || 0),
            so_lieu_da_dung: 0
        });
    });

    usedRows.forEach((row) => {
        const current = map.get(row.ten_vaccine);

        if (current) {
            current.so_lieu_da_dung = Number(
                row.so_lieu_da_dung || 0
            );
        } else {
            map.set(row.ten_vaccine, {
                ten_vaccine: row.ten_vaccine,
                so_lieu_con: 0,
                so_lieu_da_dung: Number(
                    row.so_lieu_da_dung || 0
                )
            });
        }
    });

    return Array.from(map.values()).sort(
        sortByVaccineName
    );
}

async function getStockReport(staff, vaccine, from, to) {
    const facilityId = getFacilityId(staff);

    const stockParams = [];
    let stockWhere = "WHERE 1 = 1";

    if (facilityId !== null) {
        stockWhere += " AND lv.co_so_id = ?";
        stockParams.push(facilityId);
    }

    if (vaccine && vaccine !== "ALL") {
        stockWhere += " AND v.ten_vaccine = ?";
        stockParams.push(vaccine);
    }

    const endDate = to || null;

    const [stockRows] = await db.query(
        `
        SELECT
            v.ten_vaccine,

            COALESCE(SUM(
                CASE
                    WHEN ls.loai_bien_dong = 'NHAP'
                    THEN ls.so_luong

                    WHEN ls.loai_bien_dong = 'TIEM'
                    THEN -ls.so_luong

                    ELSE 0
                END
            ), 0) AS so_lieu_con

        FROM lo_vaccine lv

        INNER JOIN vaccine v
            ON v.id = lv.vaccine_id

        LEFT JOIN lich_su_bien_dong_kho ls
            ON ls.lo_vaccine_id = lv.id

            AND ls.thoi_gian <= NOW()

            AND (
                ? IS NULL
                OR ls.thoi_gian < DATE_ADD(?, INTERVAL 1 DAY)
            )

        ${stockWhere}

        GROUP BY v.id, v.ten_vaccine
        ORDER BY v.ten_vaccine ASC
        `,
        [endDate, endDate, ...stockParams]
    );

    const usedParams = [];

    let usedWhere = `
        WHERE ls.loai_bien_dong = 'TIEM'
          AND ls.thoi_gian <= NOW()
    `;

    if (from) {
        usedWhere += " AND ls.thoi_gian >= ?";
        usedParams.push(from);
    }

    if (to) {
        usedWhere += `
            AND ls.thoi_gian < DATE_ADD(?, INTERVAL 1 DAY)
        `;

        usedParams.push(to);
    }

    if (facilityId !== null) {
        usedWhere += " AND lv.co_so_id = ?";
        usedParams.push(facilityId);
    }

    if (vaccine && vaccine !== "ALL") {
        usedWhere += " AND v.ten_vaccine = ?";
        usedParams.push(vaccine);
    }

    const [usedRows] = await db.query(
        `
        SELECT
            v.ten_vaccine,

            COALESCE(SUM(ls.so_luong), 0)
                AS so_lieu_da_dung

        FROM lich_su_bien_dong_kho ls

        INNER JOIN lo_vaccine lv
            ON lv.id = ls.lo_vaccine_id

        INNER JOIN vaccine v
            ON v.id = lv.vaccine_id

        ${usedWhere}

        GROUP BY v.id, v.ten_vaccine
        `,
        usedParams
    );

    return mergeStockRows(stockRows, usedRows);
}

async function getVaccineReport(
    staff,
    from,
    to,
    vaccine,
    coSoId
) {
    const facilityId = getFacilityId(staff, coSoId);

    // Kiểm tra và giới hạn khoảng thời gian thống kê
    const validatedRange = validateReportDateRange(from, to);

    from = validatedRange.from;
    to = validatedRange.to;

    const selectedVaccine =
        vaccine && vaccine !== "ALL"
            ? vaccine
            : null;


    const lichParams = [];
    let lichWhere = "WHERE 1 = 1";

    lichWhere += buildDateWhere(
        "l.ngay_tiem",
        from,
        to,
        lichParams
    );

    if (facilityId !== null) {
        lichWhere += " AND l.co_so_id = ?";
        lichParams.push(facilityId);
    }

    if (selectedVaccine) {
        lichWhere += `
            AND ${vaccineCondition("v.ten_vaccine")}
        `;

        lichParams.push(
            selectedVaccine,
            selectedVaccine
        );
    }

    const hoSoParams = [];
    let hoSoWhere = "WHERE 1 = 1";

    hoSoWhere += buildDateWhere(
        "h.ngay_tiem",
        from,
        to,
        hoSoParams
    );

    if (facilityId !== null) {
        hoSoWhere += " AND h.co_so_id = ?";
        hoSoParams.push(facilityId);
    }

    if (selectedVaccine) {
        hoSoWhere += `
            AND ${vaccineCondition("h.ten_vaccine")}
        `;

        hoSoParams.push(
            selectedVaccine,
            selectedVaccine
        );
    }

    const stockParams = [];
    let stockWhere = "WHERE 1 = 1";

    if (facilityId !== null) {
        stockWhere += " AND lv.co_so_id = ?";
        stockParams.push(facilityId);
    }

    if (selectedVaccine) {
        stockWhere += " AND v.ten_vaccine = ?";
        stockParams.push(selectedVaccine);
    }

    const [scheduleStats] = await db.query(
        `
        SELECT
            CASE
            WHEN v.ten_vaccine = '6in1'
            THEN 'Infanrix Hexa (6in1)'
            ELSE v.ten_vaccine
            END AS ten_vaccine,

            COUNT(*) AS tong_lich,

            COALESCE(SUM(
                CASE
                    WHEN l.trang_thai IN (
                        'CHO_DUYET',
                        'DA_DUYET'
                    )
                    THEN 1
                    ELSE 0
                END
            ), 0) AS so_lich_cho_tiem,

            COALESCE(SUM(
                CASE
                    WHEN l.trang_thai = 'DA_HUY'
                    THEN 1
                    ELSE 0
                END
            ), 0) AS so_lich_da_huy

        FROM lich_tiem l
        LEFT JOIN vaccine v
        ON v.id = l.vaccine_id
        ${lichWhere}

        GROUP BY ten_vaccine
        `,
        lichParams
    );

    const [injectedStats] = await db.query(
        `
        SELECT
            CASE
                WHEN h.ten_vaccine = '6in1'
                THEN 'Infanrix Hexa (6in1)'
                ELSE h.ten_vaccine
            END AS ten_vaccine,

            COUNT(*) AS so_mui_da_tiem

        FROM ho_so_tiem h

        ${hoSoWhere}

        GROUP BY ten_vaccine
        `,
        hoSoParams
    );

    const endDate = to || null;

    const [remainingRows] = await db.query(
        `
        SELECT
            v.ten_vaccine,

            COALESCE(SUM(
                CASE
                    WHEN ls.loai_bien_dong = 'NHAP'
                    THEN ls.so_luong

                    WHEN ls.loai_bien_dong = 'TIEM'
                    THEN -ls.so_luong

                    ELSE 0
                END
            ), 0) AS so_lieu_con

        FROM lo_vaccine lv

        INNER JOIN vaccine v
            ON v.id = lv.vaccine_id

        LEFT JOIN lich_su_bien_dong_kho ls
            ON ls.lo_vaccine_id = lv.id

            AND ls.thoi_gian <= NOW()

            AND (
                ? IS NULL
                OR ls.thoi_gian <
                    DATE_ADD(?, INTERVAL 1 DAY)
            )

        ${stockWhere}

        GROUP BY v.id, v.ten_vaccine

        ORDER BY v.ten_vaccine ASC
        `,
        [
            endDate,
            endDate,
            ...stockParams
        ]
    );

    const [statusRows] = await db.query(
        `
        SELECT
            v.ten_vaccine,

            COALESCE(SUM(
                CASE
                    WHEN lv.trang_thai = 'DANG_SU_DUNG'
                     AND lv.han_su_dung >= CURDATE()
                     AND lv.so_luong_con > 0
                    THEN lv.so_luong_con
                    ELSE 0
                END
            ), 0) AS so_lieu_kha_dung

        FROM lo_vaccine lv

        INNER JOIN vaccine v
            ON v.id = lv.vaccine_id

        ${stockWhere}

        GROUP BY v.id, v.ten_vaccine
        `,
        stockParams
    );

    const vaccineMap = new Map();

    for (const row of scheduleStats) {
        if (!row.ten_vaccine) continue;

        const name = normalizeVaccineName(
            row.ten_vaccine
        );

        vaccineMap.set(name, {
            ten_vaccine: name,

            so_mui_da_tiem: 0,

            so_lich_cho_tiem: Number(
                row.so_lich_cho_tiem || 0
            ),

            so_lich_da_huy: Number(
                row.so_lich_da_huy || 0
            ),

            tong_lich: Number(
                row.tong_lich || 0
            )
        });
    }

    for (const row of injectedStats) {
        if (!row.ten_vaccine) continue;

        const name = normalizeVaccineName(
            row.ten_vaccine
        );

        const current = vaccineMap.get(name) || {
            ten_vaccine: name,

            so_mui_da_tiem: 0,

            so_lich_cho_tiem: 0,

            so_lich_da_huy: 0,

            tong_lich: 0
        };

        current.so_mui_da_tiem = Number(
            row.so_mui_da_tiem || 0
        );

        vaccineMap.set(name, current);
    }

    // GHÉP TỒN KHO VÀ TRẠNG THÁI

    const stockMap = new Map();

    for (const row of remainingRows) {
        stockMap.set(row.ten_vaccine, {
            ten_vaccine: row.ten_vaccine,

            so_lieu_con: Number(
                row.so_lieu_con || 0
            ),

            so_lieu_kha_dung: 0,

            trang_thai_kho: "KHONG_KHA_DUNG"
        });
    }

    for (const row of statusRows) {
        const name = row.ten_vaccine;

        const current = stockMap.get(name);

        if (!current) continue;

        const available = Number(
            row.so_lieu_kha_dung || 0
        );

        current.so_lieu_kha_dung = available;

        current.trang_thai_kho =
            getStockStatus(available);
    }

    for (const name of vaccineMap.keys()) {
        if (!stockMap.has(name)) {
            stockMap.set(name, {
                ten_vaccine: name,
                so_lieu_con: 0,
                so_lieu_kha_dung: 0,
                trang_thai_kho: "KHONG_KHA_DUNG"
            });
        }
    }

    const vaccineStats = Array.from(
        vaccineMap.values()
    ).sort(sortByVaccineName);

    const stockStats = Array.from(
        stockMap.values()
    ).sort(sortByVaccineName);

    const totalSchedules = vaccineStats.reduce(
        (sum, item) =>
            sum + item.tong_lich,
        0
    );

    const pendingSchedules = vaccineStats.reduce(
        (sum, item) =>
            sum + item.so_lich_cho_tiem,
        0
    );

    const totalDosesInjected = vaccineStats.reduce(
        (sum, item) =>
            sum + item.so_mui_da_tiem,
        0
    );

    const totalStockDoses = stockStats.reduce(
        (sum, item) =>
            sum + item.so_lieu_con,
        0
    );

    return {
        overview: {
            totalSchedules,
            pendingSchedules,
            totalDosesInjected,
            totalStockDoses
        },

        vaccineStats,
        stockStats
    };
}

async function getRevenueReport(
    from,
    to,
    vaccine,
    paymentMethod,
    type,
    coSoId
) {
    const params = [];
    let where = "WHERE 1 = 1";

    // BỘ LỌC NGÀY THANH TOÁN

    if (from && to) {
        where += `
            AND DATE(
                COALESCE(
                    tt.ngay_thanh_toan,
                    tt.ngay_tao
                )
            ) BETWEEN ? AND ?
        `;

        params.push(from, to);

    } else if (from) {
        where += `
            AND DATE(
                COALESCE(
                    tt.ngay_thanh_toan,
                    tt.ngay_tao
                )
            ) >= ?
        `;

        params.push(from);

    } else if (to) {
        where += `
            AND DATE(
                COALESCE(
                    tt.ngay_thanh_toan,
                    tt.ngay_tao
                )
            ) <= ?
        `;

        params.push(to);
    }

    // Phương thức thanh toán

    if (paymentMethod) {
        where += " AND tt.phuong_thuc = ?";
        params.push(paymentMethod);
    }

    // Vaccine

    if (vaccine) {
        where += " AND v.ten_vaccine = ?";
        params.push(vaccine);
    }

    // Cơ sở

    if (coSoId != null) {
        where += " AND lt.co_so_id = ?";
        params.push(coSoId);
    }

    const [paymentOverviewRows] = await db.query(
        `
        SELECT
            COALESCE(
                SUM(
                    CASE
                        WHEN tt.trang_thai IN (
                            'DA_THANH_TOAN',
                            'DA_HOAN_TIEN'
                        )
                        THEN tt.so_tien
                        ELSE 0
                    END
                ),
                0
            ) AS totalRevenue,

            COUNT(*) AS totalTransactions

        FROM thanh_toan tt

        LEFT JOIN lich_tiem lt
            ON tt.lich_tiem_id = lt.id
        LEFT JOIN vaccine v
            ON v.id = lt.vaccine_id

        ${where}
        `,
        params
    );
    // 8.3. TỔNG TIỀN HOÀN
    const refundParams = [];

    let refundWhere = `
        WHERE ht.trang_thai = 'DA_HOAN_TIEN'
    `;

    if (from && to) {
        refundWhere += `
            AND DATE(ht.ngay_xu_ly) BETWEEN ? AND ?
        `;

        refundParams.push(from, to);

    } else if (from) {
        refundWhere += `
            AND DATE(ht.ngay_xu_ly) >= ?
        `;

        refundParams.push(from);

    } else if (to) {
        refundWhere += `
            AND DATE(ht.ngay_xu_ly) <= ?
        `;

        refundParams.push(to);
    }

    if (paymentMethod) {
        refundWhere += " AND tt.phuong_thuc = ?";
        refundParams.push(paymentMethod);
    }

    if (coSoId != null) {
        refundWhere += " AND lt.co_so_id = ?";
        refundParams.push(coSoId);
    }

    if (vaccine) {
        refundWhere += " AND v.ten_vaccine = ?";
        refundParams.push(vaccine);
    }

    const [refundRows] = await db.query(
        `
        SELECT
            COALESCE(
                SUM(ht.so_tien),
                0
            ) AS refundRevenue

        FROM hoan_tien ht

        INNER JOIN thanh_toan tt
            ON tt.id = ht.thanh_toan_id

       INNER JOIN lich_tiem lt
            ON lt.id = ht.lich_tiem_id

        LEFT JOIN vaccine v
            ON v.id = lt.vaccine_id

${refundWhere}
        `,
        refundParams
    );

    const totalRevenue = Number(
        paymentOverviewRows[0]?.totalRevenue || 0
    );

    const refundRevenue = Number(
        refundRows[0]?.refundRevenue || 0
    );

    let groupExpr;

    if (type === "year") {
        groupExpr = `
            DATE_FORMAT(
                COALESCE(
                    tt.ngay_thanh_toan,
                    tt.ngay_tao
                ),
                '%Y'
            )
        `;

    } else if (type === "month") {
        groupExpr = `
            DATE_FORMAT(
                COALESCE(
                    tt.ngay_thanh_toan,
                    tt.ngay_tao
                ),
                '%Y-%m'
            )
        `;

    } else {
        groupExpr = `
            DATE(
                COALESCE(
                    tt.ngay_thanh_toan,
                    tt.ngay_tao
                )
            )
        `;
    }

    const [items] = await db.query(
        `
        SELECT
            ${groupExpr} AS thoi_gian,

            COALESCE(
            v.ten_vaccine,
                'Không rõ'
            ) AS vaccine,

            COUNT(*) AS so_giao_dich,

            COALESCE(
                SUM(
                    CASE
                        WHEN tt.trang_thai IN (
                            'DA_THANH_TOAN',
                            'DA_HOAN_TIEN'
                        )
                        THEN tt.so_tien
                        ELSE 0
                    END
                ),
                0
            ) AS doanh_thu,

            COALESCE(
                SUM(
                    CASE
                        WHEN tt.phuong_thuc = 'VNPAY'
                         AND tt.trang_thai IN (
                            'DA_THANH_TOAN',
                            'DA_HOAN_TIEN'
                        )
                        THEN tt.so_tien
                        ELSE 0
                    END
                ),
                0
            ) AS vnpay,

            COALESCE(
                SUM(
                    CASE
                        WHEN tt.phuong_thuc = 'TIEN_MAT'
                         AND tt.trang_thai IN (
                            'DA_THANH_TOAN',
                            'DA_HOAN_TIEN'
                        )
                        THEN tt.so_tien
                        ELSE 0
                    END
                ),
                0
            ) AS tien_mat

        FROM thanh_toan tt

        LEFT JOIN lich_tiem lt
            ON tt.lich_tiem_id = lt.id
        LEFT JOIN vaccine v
            ON v.id = lt.vaccine_id
        ${where}

        GROUP BY
            thoi_gian,
            v.ten_vaccine

        ORDER BY thoi_gian ASC
        `,
        params
    );

    const [methodRows] = await db.query(
        `
        SELECT
            tt.phuong_thuc,

            COALESCE(
                SUM(tt.so_tien),
                0
            ) AS total

        FROM thanh_toan tt

        LEFT JOIN lich_tiem lt
            ON tt.lich_tiem_id = lt.id

        LEFT JOIN vaccine v
        ON v.id = lt.vaccine_id
        ${where}

        AND tt.trang_thai IN (
            'DA_THANH_TOAN',
            'DA_HOAN_TIEN'
        )

        GROUP BY tt.phuong_thuc
        `,
        params
    );

    const paymentMethodData = {
        VNPAY: 0,
        TIEN_MAT: 0
    };

    methodRows.forEach((row) => {
        if (
            Object.prototype.hasOwnProperty.call(
                paymentMethodData,
                row.phuong_thuc
            )
        ) {
            paymentMethodData[row.phuong_thuc] =
                Number(row.total || 0);
        }
    });

    return {
        overview: {
            totalRevenue,

            netRevenue:
                totalRevenue - refundRevenue,

            refundRevenue,

            totalTransactions: Number(
                paymentOverviewRows[0]
                    ?.totalTransactions || 0
            )
        },

        items,

        paymentMethod: paymentMethodData
    };
}

module.exports = {
    getOverview,
    getVaccines,
    getInjectionReport,
    getStockReport,
    getVaccineReport,
    getRevenueReport
};
