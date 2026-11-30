

const API_BASE_URL = "http://localhost:3000/api";

const token = localStorage.getItem("token");

let user = null;

try {
    user = JSON.parse(localStorage.getItem("user"));
} catch (error) {
    user = null;
}

if (!token || !user) {
    alert("Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại!");

    localStorage.removeItem("token");
    localStorage.removeItem("user");

    window.top.location.href = "index.html";

    throw new Error("Chưa đăng nhập");
}

if (user.vai_tro !== "NHAN_VIEN_Y_TE") {
    alert("Bạn không có quyền truy cập chức năng này!");

    window.top.location.href = "index.html";

    throw new Error("Sai quyền truy cập");
}


// ======================================================
// 2. LẤY CÁC PHẦN TỬ HTML
// ======================================================

const fromDate = document.getElementById("fromDate");
const toDate = document.getElementById("toDate");

const reportType = document.getElementById("reportType");
const filterVaccine = document.getElementById("filterVaccine");

const filterMonth = document.getElementById("filterMonth");
const filterToMonth = document.getElementById("filterToMonth");

const filterYear = document.getElementById("filterYear");
const filterToYear = document.getElementById("filterToYear");

const fromDateGroup = document.getElementById("fromDateGroup");
const toDateGroup = document.getElementById("toDateGroup");

const monthGroup = document.getElementById("monthGroup");
const toMonthGroup = document.getElementById("toMonthGroup");

const yearGroup = document.getElementById("yearGroup");
const toYearGroup = document.getElementById("toYearGroup");

const filterYearLabel = document.getElementById("filterYearLabel");

const btnReloadAll = document.getElementById("btnReloadAll");
const btnRefreshData = document.getElementById("btnRefreshData");
const btnResetFilters = document.getElementById("btnResetFilters");

const btnExportVaccineReport =
    document.getElementById("btnExportVaccineReport");

const totalSchedules =
    document.getElementById("totalSchedules");

const pendingSchedules =
    document.getElementById("pendingSchedules");

const totalDosesInjected =
    document.getElementById("totalDosesInjected");

const totalStockDoses =
    document.getElementById("totalStockDoses");

const tblVaccineReport =
    document.getElementById("tblVaccineReport");


// ======================================================
// 3. BIẾN LƯU DỮ LIỆU
// ======================================================

let vaccineRows = [];
let stockRows = [];

let appliedFilter = null;

let chartInjectedByVaccine = null;
let chartStockByVaccine = null;


// ======================================================
// 4. HEADER XÁC THỰC JWT
// ======================================================

function getHeaders() {
    return {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
    };
}


// ======================================================
// 5. HÀM XỬ LÝ NGÀY THÁNG
// ======================================================

function getTodayString() {
    const now = new Date();

    const year = now.getFullYear();

    const month = String(
        now.getMonth() + 1
    ).padStart(2, "0");

    const day = String(
        now.getDate()
    ).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function getFirstDayOfMonth() {
    const now = new Date();

    const year = now.getFullYear();

    const month = String(
        now.getMonth() + 1
    ).padStart(2, "0");

    return `${year}-${month}-01`;
}

function getLastDayOfMonth(year, month) {
    return new Date(year, month, 0).getDate();
}


// ======================================================
// 6. HIỂN THỊ BỘ LỌC THEO LOẠI BÁO CÁO
// ======================================================

function updateFilterVisibility() {
    const type = reportType.value;

    fromDateGroup.hidden = type !== "day";
    toDateGroup.hidden = type !== "day";

    monthGroup.hidden = type !== "month";
    toMonthGroup.hidden = type !== "month";

    yearGroup.hidden = type === "day";
    toYearGroup.hidden = type !== "year";

    filterYearLabel.textContent =
        type === "year" ? "Từ năm" : "Chọn năm";
}


// ======================================================
// 7. THIẾT LẬP BỘ LỌC MẶC ĐỊNH
// ======================================================

function setDefaultFilters() {
    const now = new Date();

    const year = now.getFullYear();
    const month = now.getMonth() + 1;

    reportType.value = "year";

    filterYear.value = String(year);
    filterToYear.value = String(year);

    filterMonth.value = String(month);
    filterToMonth.value = String(month);

    fromDate.value = `${year}-01-01`;
    toDate.value = getTodayString();

    filterVaccine.value = "ALL";

    updateFilterVisibility();
    updateDateLimits();
}
function updateDateLimits() {
    const now = new Date();
    const today = getTodayString();

    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

    fromDate.max = today;
    toDate.max = today;

    filterYear.max = String(currentYear);
    filterToYear.max = String(currentYear);

    const selectedYear = Number(filterYear.value);

    const maxMonth =
        selectedYear === currentYear
            ? currentMonth
            : selectedYear > currentYear
                ? 0
                : 12;

    [filterMonth, filterToMonth].forEach((select) => {
        Array.from(select.options).forEach((option) => {
            option.disabled =
                Number(option.value) > maxMonth;
        });
    });
}
// ======================================================
// 8. LẤY KHOẢNG THỜI GIAN THỐNG KÊ
// ======================================================

function getFilterRange() {
    const type = reportType.value;

    // Thống kê theo ngày
    if (type === "day") {
        return {
            from: fromDate.value,
            to: toDate.value
        };
    }

    const year = Number(filterYear.value);

    if (
        !Number.isInteger(year) ||
        year < 2000 ||
        year > 2100
    ) {
        return null;
    }

    // Thống kê theo năm
    // Thống kê theo năm
    if (type === "year") {
        const toYear = Number(filterToYear.value);
        const currentYear = new Date().getFullYear();

        if (
            !Number.isInteger(toYear) ||
            toYear < year ||
            toYear > currentYear
        ) {
            return null;
        }

        return {
            from: `${year}-01-01`,
            to: `${toYear}-12-31`
        };
    }

    // Thống kê theo tháng
    if (type === "month") {
        const fromMonth = Number(filterMonth.value);
        const toMonth = Number(filterToMonth.value);

        if (
            !Number.isInteger(fromMonth) ||
            !Number.isInteger(toMonth) ||
            fromMonth < 1 ||
            fromMonth > 12 ||
            toMonth < 1 ||
            toMonth > 12 ||
            fromMonth > toMonth
        ) {
            return null;
        }

        const fromMM = String(fromMonth).padStart(2, "0");
        const toMM = String(toMonth).padStart(2, "0");

        const lastDay = String(
            getLastDayOfMonth(year, toMonth)
        ).padStart(2, "0");

        return {
            from: `${year}-${fromMM}-01`,
            to: `${year}-${toMM}-${lastDay}`
        };
    }

    return null;
}


// ======================================================
// 9. KIỂM TRA VÀ LƯU BỘ LỌC
// ======================================================

function validateFilters() {
    updateDateLimits();

    const today = getTodayString();
    const currentYear = new Date().getFullYear();
    const currentMonth = new Date().getMonth() + 1;
    const type = reportType.value;

    // Kiểm tra năm bắt đầu
    if (type !== "day") {
        const year = Number(filterYear.value);

        if (
            !Number.isInteger(year) ||
            year < 2000 ||
            year > currentYear
        ) {
            alert("Năm bắt đầu không được lớn hơn năm hiện tại.");
            filterYear.focus();
            return false;
        }
    }

    // Kiểm tra năm kết thúc
    if (type === "year") {
        const toYear = Number(filterToYear.value);

        if (
            !Number.isInteger(toYear) ||
            toYear > currentYear
        ) {
            alert(`Năm kết thúc không được lớn hơn ${currentYear}.`);
            filterToYear.focus();
            return false;
        }
    }

    // Kiểm tra tháng trong năm hiện tại
    if (type === "month") {
        const year = Number(filterYear.value);
        const fromMonth = Number(filterMonth.value);
        const toMonth = Number(filterToMonth.value);

        if (
            year === currentYear &&
            (fromMonth > currentMonth || toMonth > currentMonth)
        ) {
            alert("Không được chọn tháng trong tương lai.");
            return false;
        }
    }

    const range = getFilterRange();

    if (
        !range ||
        !range.from ||
        !range.to ||
        range.from > range.to
    ) {
        alert("Vui lòng chọn khoảng thời gian hợp lệ.");
        return false;
    }

    if (range.from > today) {
        alert("Không được chọn thời gian bắt đầu trong tương lai.");
        return false;
    }

    if (type === "day" && range.to > today) {
        alert("Không được chọn ngày kết thúc trong tương lai.");
        return false;
    }

    return true;
}

function captureFilter() {
    const range = getFilterRange();
    const today = getTodayString();

    return {
        ...range,
        to: range.to > today ? today : range.to,
        type: reportType.value,
        vaccine: filterVaccine.value
    };
}
function buildQueryParams() {
    const params = new URLSearchParams();

    if (!appliedFilter) {
        return "";
    }

    params.append("fromDate", appliedFilter.from);
    params.append("toDate", appliedFilter.to);
    params.append("type", appliedFilter.type);

    if (appliedFilter.vaccine !== "ALL") {
        params.append("vaccine", appliedFilter.vaccine);
    }

    return params.toString();
}


// ======================================================
// 10. FORMAT DỮ LIỆU
// ======================================================

function formatNumber(value) {
    return Number(value || 0).toLocaleString("vi-VN");
}

function safeText(value) {
    if (value === undefined || value === null) {
        return "";
    }

    return String(value);
}

// Chống chèn HTML khi hiển thị dữ liệu từ API
function escapeHtml(value) {
    return safeText(value).replace(
        /[&<>"']/g,
        (char) => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]
    );
}


// ======================================================
// 11. GỌI API CÓ KIỂM TRA JWT
// ======================================================

async function fetchJson(url) {
    const response = await fetch(url, {
        method: "GET",
        headers: getHeaders()
    });

    // Hàm dùng chung trong dự án
    if (await checkAuthResponse(response)) {
        throw new Error("AUTH_SESSION_EXPIRED");
    }

    if (response.status === 403) {
        throw new Error(
            "Bạn không có quyền truy cập dữ liệu thống kê."
        );
    }

    let data = null;

    try {
        data = await response.json();
    } catch (error) {
        throw new Error(
            "Phản hồi từ server không hợp lệ."
        );
    }

    if (!response.ok) {
        throw new Error(
            data?.message ||
            "Không thể tải dữ liệu thống kê."
        );
    }

    return data;
}


// ======================================================
// 12. LOAD DANH SÁCH VACCINE
// ======================================================

async function loadVaccines() {
    try {
        const currentValue = filterVaccine.value || "ALL";

        const data = await fetchJson(
            `${API_BASE_URL}/stats/vaccines`
        );

        filterVaccine.innerHTML = `
            <option value="ALL">Tất cả vaccine</option>
        `;

        if (!Array.isArray(data)) {
            return;
        }

        data.forEach((item) => {
            const name = item.ten_vaccine;

            if (!name) {
                return;
            }

            const option = document.createElement("option");

            option.value = name;
            option.textContent = name;

            filterVaccine.appendChild(option);
        });

        const exists = Array.from(
            filterVaccine.options
        ).some(
            (option) => option.value === currentValue
        );

        filterVaccine.value = exists
            ? currentValue
            : "ALL";

    } catch (error) {
        if (error.message === "AUTH_SESSION_EXPIRED") {
            throw error;
        }

        console.error("Lỗi tải danh sách vaccine:", error);

        filterVaccine.innerHTML = `
            <option value="ALL">Tất cả vaccine</option>
        `;

        alert(
            error.message ||
            "Không tải được danh sách vaccine."
        );
    }
}


// ======================================================
// 13. LOAD THỐNG KÊ VACCINE
// ======================================================

async function loadVaccineStats() {
    const query = buildQueryParams();

    const url = query
        ? `${API_BASE_URL}/stats/vaccine-report?${query}`
        : `${API_BASE_URL}/stats/vaccine-report`;

    try {
        const data = await fetchJson(url);

        vaccineRows = Array.isArray(data?.vaccineStats)
            ? data.vaccineStats
            : [];

        stockRows = Array.isArray(data?.stockStats)
            ? data.stockStats
            : [];

        // Bốn ô tổng quan
        totalSchedules.textContent = formatNumber(
            data?.overview?.totalSchedules
        );

        pendingSchedules.textContent = formatNumber(
            data?.overview?.pendingSchedules
        );

        totalDosesInjected.textContent = formatNumber(
            data?.overview?.totalDosesInjected
        );

        totalStockDoses.textContent = formatNumber(
            data?.overview?.totalStockDoses
        );

        // Bảng chi tiết và biểu đồ
        renderVaccineTable();
        renderVaccineCharts();

    } catch (error) {
        if (error.message === "AUTH_SESSION_EXPIRED") {
            throw error;
        }

        console.error("Lỗi tải thống kê vaccine:", error);

        vaccineRows = [];
        stockRows = [];

        resetOverview();
        renderEmptyVaccine();
        renderVaccineCharts();

        throw error;
    }
}


// ======================================================
// 14. RESET BỐN Ô TỔNG QUAN
// ======================================================

function resetOverview() {
    totalSchedules.textContent = "0";
    pendingSchedules.textContent = "0";
    totalDosesInjected.textContent = "0";
    totalStockDoses.textContent = "0";
}


// ======================================================
// 15. GỘP THỐNG KÊ TIÊM VÀ TỒN KHO
// ======================================================

function getCombinedVaccineRows() {
    const map = new Map();

    // Dữ liệu lịch tiêm và hồ sơ tiêm
    vaccineRows.forEach((item) => {
        const name = item.ten_vaccine || "";

        if (!name) {
            return;
        }

        map.set(name, {
            ten_vaccine: name,

            so_mui_da_tiem: Number(
                item.so_mui_da_tiem || 0
            ),

            so_lich_cho_tiem: Number(
                item.so_lich_cho_tiem || 0
            ),

            so_lich_da_huy: Number(
                item.so_lich_da_huy || 0
            ),

            tong_lich: Number(
                item.tong_lich || 0
            ),

            so_lieu_con: 0,

            so_lieu_kha_dung: 0,

            trang_thai_kho: null
        });
    });

    // Dữ liệu tồn kho
    stockRows.forEach((item) => {
        const name = item.ten_vaccine || "";

        if (!name) {
            return;
        }

        const current = map.get(name) || {
            ten_vaccine: name,

            so_mui_da_tiem: 0,
            so_lich_cho_tiem: 0,
            so_lich_da_huy: 0,
            tong_lich: 0,

            so_lieu_con: 0,
            so_lieu_kha_dung: 0,

            trang_thai_kho: null
        };

        current.so_lieu_con = Number(
            item.so_lieu_con || 0
        );

        current.so_lieu_kha_dung = Number(
            item.so_lieu_kha_dung || 0
        );

        current.trang_thai_kho =
            item.trang_thai_kho || null;

        map.set(name, current);
    });

    // Sắp xếp theo tên vaccine
    return Array.from(map.values()).sort(
        (a, b) => String(a.ten_vaccine).localeCompare(
            String(b.ten_vaccine),
            "vi"
        )
    );
}

function renderVaccineTable() {
    const rows = getCombinedVaccineRows();

    if (!rows.length) {
        renderEmptyVaccine();
        return;
    }

    tblVaccineReport.innerHTML = rows.map(
        (item, index) => {
            const name = item.ten_vaccine || "";

            const injected = Number(
                item.so_mui_da_tiem || 0
            );

            const pending = Number(
                item.so_lich_cho_tiem || 0
            );

            const cancelled = Number(
                item.so_lich_da_huy || 0
            );

            const total = Number(
                item.tong_lich || 0
            );

            const stock = Number(
                item.so_lieu_con || 0
            );

            return `
                <tr>
                    <td class="text-center">
                        ${index + 1}
                    </td>

                    <td>
                        ${escapeHtml(name)}
                    </td>

                    <td class="text-center">
                        ${formatNumber(injected)}
                    </td>

                    <td class="text-center">
                        ${formatNumber(pending)}
                    </td>

                    <td class="text-center">
                        ${formatNumber(cancelled)}
                    </td>

                    <td class="text-center">
                        ${formatNumber(total)}
                    </td>

                    <td class="text-center">
                        ${formatNumber(stock)}
                    </td>

                    <td class="text-center">
                        ${renderStockStatus(
                item.trang_thai_kho
            )}
                    </td>
                </tr>
            `;
        }
    ).join("");
}


// ======================================================
// 17. HIỂN THỊ BẢNG KHI KHÔNG CÓ DỮ LIỆU
// ======================================================

function renderEmptyVaccine() {
    tblVaccineReport.innerHTML = `
        <tr>
            <td colspan="8" class="text-center">
                Chưa có dữ liệu vaccine
            </td>
        </tr>
    `;
}


// ======================================================
// 18. HIỂN THỊ TRẠNG THÁI VACCINE
// ======================================================

function renderStockStatus(status) {
    switch (status) {
        case "CON_HANG":
            return `
                <span class="status-pill status-ok">
                    Còn hàng
                </span>
            `;

        case "SAP_HET":
            return `
                <span class="status-pill status-low">
                    Sắp hết
                </span>
            `;

        case "KHONG_KHA_DUNG":
            return `
                <span class="status-pill status-empty">
                    Không khả dụng
                </span>
            `;

        default:
            return `
                <span class="status-pill status-empty">
                    Không xác định
                </span>
            `;
    }
}


// ======================================================
// 19. HỦY BIỂU ĐỒ CŨ
// ======================================================

function destroyChart(chart) {
    if (chart) {
        chart.destroy();
    }
}


// ======================================================
// 20. HIỂN THỊ HAI BIỂU ĐỒ
// ======================================================

function renderVaccineCharts() {
    destroyChart(chartInjectedByVaccine);
    destroyChart(chartStockByVaccine);

    chartInjectedByVaccine = null;
    chartStockByVaccine = null;

    const injectedCanvas = document.getElementById(
        "chartInjectedByVaccine"
    );

    const stockCanvas = document.getElementById(
        "chartStockByVaccine"
    );

    if (typeof Chart === "undefined") {
        console.error("Chart.js chưa được tải.");
        return;
    }

    // --------------------------------------------------
    // BIỂU ĐỒ SỐ MŨI ĐÃ TIÊM
    // --------------------------------------------------

    const vaccineLabels = vaccineRows.map(
        (item) => item.ten_vaccine || ""
    );

    const injectedData = vaccineRows.map(
        (item) => Number(item.so_mui_da_tiem || 0)
    );

    if (injectedCanvas) {
        chartInjectedByVaccine = new Chart(
            injectedCanvas,
            {
                type: "bar",

                data: {
                    labels: vaccineLabels,

                    datasets: [
                        {
                            label: "Số mũi đã tiêm",

                            data: injectedData,

                            backgroundColor: "#0288d1",

                            maxBarThickness: 50,

                            barThickness:
                                vaccineLabels.length === 1
                                    ? 42
                                    : undefined
                        }
                    ]
                },

                options: {
                    responsive: true,

                    maintainAspectRatio: false,

                    scales: {
                        y: {
                            beginAtZero: true,

                            ticks: {
                                precision: 0
                            }
                        }
                    }
                }
            }
        );
    }

    // --------------------------------------------------
    // BIỂU ĐỒ TỒN KHO VACCINE
    // --------------------------------------------------

    const stockLabels = stockRows.map(
        (item) => item.ten_vaccine || ""
    );

    const stockData = stockRows.map(
        (item) => Number(item.so_lieu_con || 0)
    );

    if (stockCanvas) {
        chartStockByVaccine = new Chart(
            stockCanvas,
            {
                type: "bar",

                data: {
                    labels: stockLabels,

                    datasets: [
                        {
                            label: "Tồn kho",

                            data: stockData,

                            backgroundColor: "#43a047",

                            maxBarThickness: 50,

                            barThickness:
                                stockLabels.length === 1
                                    ? 42
                                    : undefined
                        }
                    ]
                },

                options: {
                    responsive: true,

                    maintainAspectRatio: false,

                    scales: {
                        y: {
                            beginAtZero: true,

                            ticks: {
                                precision: 0
                            }
                        }
                    }
                }
            }
        );
    }
}


// ======================================================
// 21. TẢI LẠI TOÀN BỘ BÁO CÁO
// ======================================================

async function loadReport() {
    if (!validateFilters()) {
        return;
    }

    const nextFilter = captureFilter();

    if (btnReloadAll) {
        btnReloadAll.disabled = true;
    }

    if (btnResetFilters) {
        btnResetFilters.disabled = true;
    }

    if (btnRefreshData) {
        btnRefreshData.disabled = true;
    }

    try {
        appliedFilter = nextFilter;

        await loadVaccineStats();

    } catch (error) {
        if (error.message === "AUTH_SESSION_EXPIRED") {
            return;
        }

        console.error("Lỗi tải báo cáo:", error);

        alert(
            error.message ||
            "Không thể tải dữ liệu thống kê."
        );

    } finally {
        if (btnReloadAll) {
            btnReloadAll.disabled = false;
        }

        if (btnResetFilters) {
            btnResetFilters.disabled = false;
        }

        if (btnRefreshData) {
            btnRefreshData.disabled = false;
        }
    }
}


// ======================================================
// 22. ESCAPE DỮ LIỆU CSV
// ======================================================

function escapeCsvCell(value) {
    return `"${safeText(value).replace(/"/g, '""')}"`;
}


// ======================================================
// 23. XUẤT FILE CSV
// ======================================================

function exportCsv(filename, rows) {
    const csv = rows.map(
        (row) => row.map(
            escapeCsvCell
        ).join(",")
    ).join("\n");

    const blob = new Blob(
        ["\uFEFF" + csv],
        {
            type: "text/csv;charset=utf-8;"
        }
    );

    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");

    a.href = url;
    a.download = filename;

    document.body.appendChild(a);

    a.click();
    a.remove();

    URL.revokeObjectURL(url);
}


// ======================================================
// 24. XUẤT BÁO CÁO TIÊM CHỦNG
//
// ĐÃ THÊM STT
// ĐÃ XÓA LIỀU XUẤT KHO
// ======================================================

function exportVaccineReport() {
    const rows = getCombinedVaccineRows();

    if (!rows.length) {
        alert("Không có dữ liệu để xuất báo cáo.");
        return;
    }

    const csvRows = [
        [
            "BÁO CÁO TIÊM CHỦNG - NHÂN VIÊN Y TẾ"
        ],

        [
            "Từ ngày",
            appliedFilter?.from || ""
        ],

        [
            "Đến ngày",
            appliedFilter?.to || ""
        ],

        [
            "Vaccine",
            appliedFilter?.vaccine === "ALL"
                ? "Tất cả vaccine"
                : (appliedFilter?.vaccine || "")
        ],

        [],

        [
            "TỔNG QUAN"
        ],

        [
            "Tổng lịch tiêm",
            totalSchedules.textContent
        ],

        [
            "Lịch chờ tiêm",
            pendingSchedules.textContent
        ],

        [
            "Tổng mũi đã tiêm",
            totalDosesInjected.textContent
        ],

        [
            "Tổng liều tồn kho",
            totalStockDoses.textContent
        ],

        [],

        [
            "STT",
            "Vaccine",
            "Số mũi đã tiêm",
            "Số lịch chờ tiêm",
            "Số lịch đã hủy",
            "Tổng lịch",
            "Tồn kho",
            "Trạng thái"
        ]
    ];


    rows.forEach((item, index) => {
        let stockStatus = "Không xác định";

        switch (item.trang_thai_kho) {
            case "CON_HANG":
                stockStatus = "Còn hàng";
                break;

            case "SAP_HET":
                stockStatus = "Sắp hết";
                break;

            case "KHONG_KHA_DUNG":
                stockStatus = "Không khả dụng";
                break;
        }

        csvRows.push([
            index + 1,
            item.ten_vaccine,
            Number(item.so_mui_da_tiem || 0),
            Number(item.so_lich_cho_tiem || 0),
            Number(item.so_lich_da_huy || 0),
            Number(item.tong_lich || 0),
            Number(item.so_lieu_con || 0),
            stockStatus
        ]);
    });


    const from = appliedFilter?.from || "tat-ca";
    const to = appliedFilter?.to || "tat-ca";

    exportCsv(
        `bao-cao-tiem-chung_${from}_${to}.csv`,
        csvRows
    );
}


// ======================================================
// 25. ĐĂNG KÝ SỰ KIỆN
// ======================================================

// Nút tải lại báo cáo
if (btnReloadAll) {
    btnReloadAll.addEventListener(
        "click",
        loadReport
    );
}

// Nút làm mới dữ liệu
if (btnRefreshData) {
    btnRefreshData.addEventListener(
        "click",
        loadReport
    );
}

// Nút xuất báo cáo
if (btnExportVaccineReport) {
    btnExportVaccineReport.addEventListener(
        "click",
        exportVaccineReport
    );
}

// Thay đổi loại báo cáo
if (reportType) {
    reportType.addEventListener(
        "change",
        updateFilterVisibility

    );
}
filterYear.addEventListener("change", updateDateLimits);
// Không cho giữ giá trị năm lớn hơn năm hiện tại
[filterYear, filterToYear].forEach((input) => {
    input.addEventListener("change", () => {
        const currentYear = new Date().getFullYear();
        const year = Number(input.value);

        if (input.value !== "" && year > currentYear) {
            input.value = String(currentYear);
            alert(`Không được chọn năm lớn hơn ${currentYear}.`);
        }

        updateDateLimits();
    });
});
// Đặt lại bộ lọc
if (btnResetFilters) {
    btnResetFilters.addEventListener(
        "click",
        async () => {
            setDefaultFilters();
            await loadReport();
        }
    );
}


// ======================================================
// 26. KHỞI TẠO TRANG THỐNG KÊ
// ======================================================

async function init() {
    // Tạo danh sách tháng 1 đến 12
    filterMonth.innerHTML = Array.from(
        { length: 12 },
        (_, index) => `
            <option value="${index + 1}">
                Tháng ${index + 1}
            </option>
        `
    ).join("");

    filterToMonth.innerHTML = filterMonth.innerHTML;

    // Bộ lọc mặc định
    setDefaultFilters();

    try {
        // Load danh sách vaccine
        await loadVaccines();

        // Load báo cáo thống kê
        await loadReport();

    } catch (error) {
        console.error(
            "Lỗi khởi tạo thống kê:",
            error
        );
    }
}

// Chạy khi mở trang
init();