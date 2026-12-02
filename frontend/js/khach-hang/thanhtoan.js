



const user = JSON.parse(
    localStorage.getItem("user") || "null"
);

const token = localStorage.getItem("token");

if (!user || !token) {
    alert("Bạn chưa đăng nhập! Vui lòng đăng nhập để xem thanh toán.");
    window.top.location.href = new URL(
        "../common/dangnhap.html",
        window.location.href
    ).href;
    throw new Error("Chưa đăng nhập");
}

if (user.vai_tro !== "KHACH_HANG") {
    alert("Bạn không có quyền truy cập chức năng này!");
    throw new Error("Không có quyền truy cập");
}

const API_BASE_URL = "http://localhost:3000/api";



const tbody = document.getElementById("thanhToanTableBody");

const emptyState = document.getElementById("thanhToanEmptyState");

const filterTrangThai = document.getElementById(
    "filterTrangThaiThanhToan"
);

const filterPhuongThuc = document.getElementById(
    "filterPhuongThuc"
);



const detailModal = document.getElementById("detailModal");

const btnCloseDetailModal = document.getElementById(
    "btnCloseDetailModal"
);

const btnCloseDetail = document.getElementById(
    "btnCloseDetail"
);



const paymentModal = document.getElementById("paymentModal");

const btnClosePaymentModal = document.getElementById(
    "btnClosePaymentModal"
);

const btnCancelPayment = document.getElementById(
    "btnCancelPayment"
);

const btnContinuePayment = document.getElementById(
    "btnContinuePayment"
);



let thanhToanData = [];



function getAuthHeaders(withJson = false) {
    const headers = {
        Authorization: `Bearer ${localStorage.getItem("token") || ""}`
    };

    if (withJson) {
        headers["Content-Type"] = "application/json";
    }

    return headers;
}

async function checkAuthResponse(res) {
    if (res.status === 401) {
        alert("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");

        localStorage.removeItem("user");
        localStorage.removeItem("token");

        window.top.location.href = new URL(
            "../common/dangnhap.html",
            window.location.href
        ).href;
        return true;
    }

    if (res.status === 403) {
        alert("Bạn không có quyền thực hiện chức năng này.");
        return true;
    }

    return false;
}

function displayText(value) {
    if (
        value === null ||
        value === undefined ||
        String(value).trim() === ""
    ) {
        return "—";
    }

    return String(value).trim();
}


function escapeHtml(value) {
    return String(value ?? "—")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function formatDate(input) {
    if (!input) {
        return "—";
    }

    const date = new Date(input);

    if (Number.isNaN(date.getTime())) {
        return "—";
    }

    return date.toLocaleDateString("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh"
    });
}

function formatDateTime(input) {
    if (!input) {
        return "—";
    }

    const date = new Date(input);

    if (Number.isNaN(date.getTime())) {
        return "—";
    }

    return date.toLocaleString("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh",
        hour12: false
    });
}

function formatTime(value) {
    if (!value) {
        return "—";
    }

    return String(value).trim().slice(0, 5);
}

function formatCurrency(amount) {
    if (
        amount === null ||
        amount === undefined ||
        amount === ""
    ) {
        return "—";
    }

    const number = Number(amount);

    if (!Number.isFinite(number)) {
        return "—";
    }

    return number.toLocaleString("vi-VN") + " đ";
}

function formatStatusText(status) {
    switch (status) {
        case "CHO_DUYET":
            return "Chờ duyệt";

        case "DA_DUYET":
            return "Đã duyệt";

        case "DA_TIEM":
            return "Đã tiêm";

        case "DA_HUY":
            return "Đã hủy";

        default:
            return displayText(status);
    }
}

function formatPaymentMethod(method) {
    switch (method) {
        case "VNPAY":
            return "VNPAY";

        case "TIEN_MAT":
            return "Tiền mặt";

        default:
            return "Chưa chọn";
    }
}

function formatPaymentStatus(status) {
    switch (status) {
        case "DA_THANH_TOAN":
            return "Đã thanh toán";

        case "THAT_BAI":
            return "Thanh toán thất bại";

        case "DA_HOAN_TIEN":
            return "Đã hoàn tiền";

        default:
            return "Chưa thanh toán";
    }
}



function renderPaymentBadge(item) {
    const status = item.trang_thai_thanh_toan || "CHUA_THANH_TOAN";

    const method = item.phuong_thuc || "";

    if (status === "DA_THANH_TOAN") {
        return `
            <span class="payment-badge payment-paid">
                ${method === "VNPAY"
                ? "Đã thanh toán · VNPAY"
                : method === "TIEN_MAT"
                    ? "Tiền mặt · Đã thanh toán"
                    : "Đã thanh toán"}
            </span>
        `;
    }

    if (status === "DA_HOAN_TIEN") {
        return `
            <span class="payment-badge payment-refund">
                Đã hoàn tiền
            </span>
        `;
    }

    if (status === "THAT_BAI") {
        return `
            <span class="payment-badge payment-failed">
                Thanh toán thất bại
            </span>
        `;
    }

    if (method === "TIEN_MAT") {
        return `
            <span class="payment-badge payment-cash">
                Tiền mặt tại cơ sở
            </span>
        `;
    }

    if (method === "VNPAY") {
        return `
            <span class="payment-badge payment-cash">
                Đang chờ kết quả VNPAY
            </span>
        `;
    }

    if (item.trang_thai_lich === "CHO_DUYET") {
        return `
            <span class="payment-badge payment-unpaid">
                Chờ duyệt lịch
            </span>
        `;
    }

    return `
        <span class="payment-badge payment-unpaid">
            Chưa thanh toán
        </span>
    `;
}

function renderRefundStatus(item) {
    const status = item.trang_thai_hoan_tien;


    if (
        item.trang_thai_thanh_toan === "DA_HOAN_TIEN" ||
        status === "DA_HOAN_TIEN"
    ) {
        return "";
    }

    if (status === "CHO_XU_LY") {
        return `
            <div class="refund-status refund-pending">
                <span class="material-symbols-rounded">schedule</span>
                <span>Chờ xử lý hoàn tiền</span>
            </div>
        `;
    }

    if (status === "TU_CHOI" || status === "DA_TU_CHOI") {
        return `
            <div class="refund-status refund-danger">
                <span class="material-symbols-rounded">error</span>
                <span>Yêu cầu hoàn tiền bị từ chối</span>
            </div>
        `;
    }

    return "";
}


function canPayVnpay(item) {
    if (item.trang_thai_hoan_tien) {
        return false;
    }
    if (item.trang_thai_lich !== "DA_DUYET") {
        return false;
    }

    const status = item.trang_thai_thanh_toan || "CHUA_THANH_TOAN";
    const method = item.phuong_thuc || "";

    if (
        status === "DA_THANH_TOAN" ||
        status === "DA_HOAN_TIEN"
    ) {
        return false;
    }

    if (status === "THAT_BAI") {
        return true;
    }

   
    if (
        status === "CHUA_THANH_TOAN" &&
        method === "VNPAY"
    ) {
        return false;
    }

   
    if (
        status === "CHUA_THANH_TOAN" &&
        method === "TIEN_MAT"
    ) {
        return false;
    }

    return status === "CHUA_THANH_TOAN";
}



function renderActions(item) {
    const lichId = Number(item.lich_tiem_id);

    if (!Number.isSafeInteger(lichId) || lichId <= 0) {
        return "";
    }

    const detailButton = `
        <button
            type="button"
            class="btn btn-detail"
            onclick="openDetailModal(${lichId})"
        >
            Chi tiết
        </button>
    `;

    let paymentButton = "";

    if (canPayVnpay(item)) {
        const isRetry = item.trang_thai_thanh_toan === "THAT_BAI";

        paymentButton = `
            <button
                type="button"
                class="btn ${isRetry ? "btn-retry" : "btn-payment"}"
                onclick="openPaymentModal(${lichId})"
            >
                ${isRetry ? "Thử lại" : "Thanh toán"}
            </button>
        `;
    }

    return `
        <div class="action-group">
            ${paymentButton}
            ${detailButton}
        </div>
    `;
}



function renderTable() {
    if (!tbody) {
        return;
    }

    const statusValue = filterTrangThai?.value || "";
    const methodValue = filterPhuongThuc?.value || "";

    const filtered = thanhToanData.filter((item) => {
        const status = item.trang_thai_thanh_toan || "CHUA_THANH_TOAN";
        const method = item.phuong_thuc || "";

        const matchStatus = !statusValue || status === statusValue;

        const matchMethod =
            !methodValue ||
            (methodValue === "CHUA_CHON" && !method) ||
            method === methodValue;

        return matchStatus && matchMethod;
    });

    tbody.innerHTML = "";

    if (filtered.length === 0) {
        if (emptyState) {
            emptyState.style.display = "block";
        }

        return;
    }

    if (emptyState) {
        emptyState.style.display = "none";
    }

    filtered.forEach((item, index) => {
        const row = document.createElement("tr");

        const lichId = Number(item.lich_tiem_id);

        row.innerHTML = `
            <td class="text-center">
                ${index + 1}
            </td>
            <td>
                ${escapeHtml(displayText(item.ho_ten))}
            </td>

            <td>
                ${escapeHtml(displayText(item.vaccine))}
            </td>

            <td class="text-center">
                ${formatDate(item.ngay_tiem)}
            </td>

            <td class="text-center">
                ${formatCurrency(item.so_tien)}
            </td>

            <td class="text-center">
                ${escapeHtml(formatPaymentMethod(item.phuong_thuc))}
            </td>

            <td class="text-center">
            ${renderPaymentBadge(item)}
            ${renderRefundStatus(item)}
            </td>

            <td class="text-center">
                ${renderActions(item)}
            </td>
        `;

        tbody.appendChild(row);
    });
}



async function fetchThanhToan() {
    try {
        const res = await fetch(
            `${API_BASE_URL}/thanh-toan/khach-hang`,
            {
                headers: getAuthHeaders()
            }
        );

        if (await checkAuthResponse(res)) {
            return;
        }

        const result = await res.json();

        if (!res.ok) {
            throw new Error(
                result.message ||
                "Không thể tải danh sách thanh toán."
            );
        }

        thanhToanData = Array.isArray(result.data)
            ? result.data
            : [];

        renderTable();

    } catch (error) {
        console.error("Lỗi tải danh sách thanh toán:", error);

        thanhToanData = [];
        renderTable();

        alert(
            error.message ||
            "Có lỗi xảy ra khi tải danh sách thanh toán."
        );
    }
}



function findPaymentItem(lichId) {
    return thanhToanData.find(
        (item) =>
            Number(item.lich_tiem_id) === Number(lichId)
    );
}



function setDetailText(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.textContent = displayText(value);
    }
}

function openDetailModal(lichId) {
    const item = findPaymentItem(lichId);

    if (!item) {
        alert("Không tìm thấy thông tin thanh toán.");
        return;
    }

    setDetailText("detailLichTiemId", item.lich_tiem_id);

    setDetailText("detailThanhToanId", item.thanh_toan_id);

    setDetailText("detailHoTen", item.ho_ten);

    setDetailText("detailVaccine", item.vaccine);

    setDetailText("detailCoSo", item.ten_co_so);

    setDetailText("detailNgayTiem", formatDate(item.ngay_tiem));

    setDetailText("detailGioTiem", formatTime(item.gio_tiem));

    setDetailText(
        "detailTrangThaiLich",
        formatStatusText(item.trang_thai_lich)
    );

    setDetailText("detailSoTien", formatCurrency(item.so_tien));

    setDetailText(
        "detailPhuongThuc",
        formatPaymentMethod(item.phuong_thuc)
    );

    setDetailText(
        "detailTrangThaiThanhToan",
        formatPaymentStatus(item.trang_thai_thanh_toan)
    );

    setDetailText("detailMaGiaoDich", item.ma_giao_dich);

    setDetailText(
        "detailNgayThanhToan",
        formatDateTime(item.ngay_thanh_toan)
    );
    const refundGroup = document.getElementById("detailRefundGroup");
    const refundStatus = item.trang_thai_hoan_tien;

    if (refundGroup) {
        refundGroup.style.display = refundStatus ? "flex" : "none";
    }

    if (refundStatus) {
        const refundLabels = {
            CHO_XU_LY: "Chờ xử lý hoàn tiền",
            DA_HOAN_TIEN: "Đã hoàn tiền",
            TU_CHOI: "Yêu cầu hoàn tiền bị từ chối",
            DA_TU_CHOI: "Yêu cầu hoàn tiền bị từ chối"
        };

        setDetailText(
            "detailRefundStatus",
            refundLabels[refundStatus] || refundStatus
        );

        setDetailText(
            "detailRefundReason",
            item.ly_do_hoan_tien
        );
    }
    detailModal?.classList.add("show");
}

function closeDetailModal() {
    detailModal?.classList.remove("show");
}



function resetPaymentButton() {
    if (!btnContinuePayment) {
        return;
    }

    btnContinuePayment.disabled = false;

    btnContinuePayment.textContent = "Thanh toán VNPAY";
}



async function openPaymentModal(lichId) {
    const item = findPaymentItem(lichId);

    if (!item) {
        alert("Không tìm thấy lịch tiêm.");
        return;
    }

    if (!canPayVnpay(item)) {
        alert("Lịch tiêm hiện tại không thể tạo thanh toán VNPAY.");
        return;
    }

    try {
        resetPaymentButton();

        const res = await fetch(
            `${API_BASE_URL}/thanh-toan/thong-tin/${lichId}`,
            {
                headers: getAuthHeaders()
            }
        );

        if (await checkAuthResponse(res)) {
            return;
        }

        const data = await res.json();

        if (!res.ok) {
            throw new Error(
                data.message ||
                "Không thể lấy thông tin thanh toán."
            );
        }

        document.getElementById("paymentLichTiemId").value = lichId;

        document.getElementById("paymentMaLich").textContent = lichId;

        document.getElementById("paymentVaccine").textContent =
            displayText(data.vaccine || item.vaccine);

        document.getElementById("paymentCoSo").textContent =
            displayText(data.ten_co_so || item.ten_co_so);

        document.getElementById("paymentNgayGio").textContent =
            `${formatDate(data.ngay_tiem || item.ngay_tiem)} - ` +
            `${formatTime(data.gio_tiem || item.gio_tiem)}`;

        const amount =
            data.so_tien ??
            data.gia ??
            data.gia_thanh_toan ??
            item.so_tien;

        document.getElementById("paymentAmount").textContent =
            formatCurrency(amount);

        const vnpayRadio = document.querySelector(
            'input[name="paymentMethod"][value="VNPAY"]'
        );

        if (vnpayRadio) {
            vnpayRadio.checked = true;
        }

        paymentModal?.classList.add("show");

    } catch (error) {
        console.error("Lỗi mở thanh toán:", error);

        alert(
            error.message ||
            "Không thể lấy thông tin thanh toán."
        );
    }
}

function closePaymentModal() {
    paymentModal?.classList.remove("show");

    const idInput = document.getElementById("paymentLichTiemId");

    if (idInput) {
        idInput.value = "";
    }

    resetPaymentButton();
}



async function createVnpayPayment(lichTiemId) {
    if (!Number.isSafeInteger(lichTiemId) || lichTiemId <= 0) {
        alert("Mã lịch tiêm không hợp lệ.");
        return;
    }

    const item = findPaymentItem(lichTiemId);

    if (!item || !canPayVnpay(item)) {
        alert("Lịch tiêm hiện tại không đủ điều kiện thanh toán.");
        return;
    }

    try {
        if (btnContinuePayment) {
            btnContinuePayment.disabled = true;

            btnContinuePayment.textContent =
                "Đang chuyển đến VNPAY...";
        }

        const res = await fetch(
            `${API_BASE_URL}/thanh-toan/vnpay/create`,
            {
                method: "POST",
                headers: getAuthHeaders(true),
                body: JSON.stringify({
                    lich_tiem_id: lichTiemId
                })
            }
        );

        if (await checkAuthResponse(res)) {
            return;
        }

        const data = await res.json();

        if (!res.ok) {
            throw new Error(
                data.message ||
                "Không thể tạo giao dịch VNPAY."
            );
        }

        const paymentUrl =
            data.paymentUrl ||
            data.payment_url ||
            data.url;

        if (!paymentUrl) {
            throw new Error(
                "Backend không trả về URL thanh toán VNPAY."
            );
        }

        const parsedUrl = new URL(paymentUrl);

        if (parsedUrl.protocol !== "https:") {
            throw new Error("Đường dẫn thanh toán không hợp lệ.");
        }

       
        window.top.location.href = parsedUrl.href;

    } catch (error) {
        console.error("Lỗi tạo thanh toán VNPAY:", error);

        alert(
            error.message ||
            "Không thể tạo giao dịch VNPAY."
        );

        resetPaymentButton();
    }
}



async function handleContinuePayment() {
    const lichTiemId = Number(
        document.getElementById("paymentLichTiemId")?.value
    );

    if (!Number.isSafeInteger(lichTiemId) || lichTiemId <= 0) {
        alert("Không xác định được lịch tiêm.");
        return;
    }

    await createVnpayPayment(lichTiemId);
}



filterTrangThai?.addEventListener(
    "change",
    renderTable
);

filterPhuongThuc?.addEventListener(
    "change",
    renderTable
);



btnCloseDetailModal?.addEventListener(
    "click",
    closeDetailModal
);

btnCloseDetail?.addEventListener(
    "click",
    closeDetailModal
);

detailModal?.addEventListener("click", (event) => {
    if (event.target === detailModal) {
        closeDetailModal();
    }
});



btnClosePaymentModal?.addEventListener(
    "click",
    closePaymentModal
);

btnCancelPayment?.addEventListener(
    "click",
    closePaymentModal
);

btnContinuePayment?.addEventListener(
    "click",
    handleContinuePayment
);

paymentModal?.addEventListener("click", (event) => {
    if (event.target === paymentModal) {
        closePaymentModal();
    }
});



document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") {
        return;
    }

    if (paymentModal?.classList.contains("show")) {
        closePaymentModal();
        return;
    }

    if (detailModal?.classList.contains("show")) {
        closeDetailModal();
    }
});


fetchThanhToan();
