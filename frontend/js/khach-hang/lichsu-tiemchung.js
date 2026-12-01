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

    window.top.location.href = new URL(
        "../common/dangnhap.html",
        window.location.href
    ).href;

    throw new Error("Chưa đăng nhập");
}

// =====================================================
// 2. KIỂM TRA QUYỀN KHÁCH HÀNG
// =====================================================

if (user.vai_tro !== "KHACH_HANG") {
    alert("Bạn không có quyền truy cập chức năng này!");

    throw new Error("Không có quyền truy cập");
}


// =====================================================
// 3. KIỂM TRA ID NGƯỜI DÙNG
// =====================================================

const nguoiDungId = Number(user.id);

if (
    !Number.isInteger(nguoiDungId) ||
    nguoiDungId <= 0
) {
    alert("Thông tin tài khoản không hợp lệ!");

    throw new Error("nguoi_dung_id không hợp lệ");
}


// =====================================================
// 4. LẤY CÁC PHẦN TỬ HTML
// =====================================================

const historyTableBody =
    document.getElementById("historyTableBody");

const filterPerson =
    document.getElementById("filterPerson");

const filterDate =
    document.getElementById("filterDate");


// Modal chi tiết
const detailModal =
    document.getElementById("detailModal");

const btnCloseDetailX =
    document.getElementById("btnCloseDetailX");

const btnCloseDetail =
    document.getElementById("btnCloseDetail");


// Nội dung modal
const detailHoTen =
    document.getElementById("detailHoTen");

const detailMoiQuanHe =
    document.getElementById("detailMoiQuanHe");

const detailNgaySinh =
    document.getElementById("detailNgaySinh");

const detailGioiTinh =
    document.getElementById("detailGioiTinh");

const detailSoDienThoai =
    document.getElementById("detailSoDienThoai");

const detailVaccine =
    document.getElementById("detailVaccine");

const detailMuiSo =
    document.getElementById("detailMuiSo");

const detailNgayTiem =
    document.getElementById("detailNgayTiem");

const detailCoSo =
    document.getElementById("detailCoSo");

const detailGhiChu =
    document.getElementById("detailGhiChu");


// ==========================================
// THÔNG TIN KHÁM SÀNG LỌC - KHÁCH HÀNG
// ==========================================

const screeningMessage =
    document.getElementById("screeningMessage");

const screeningContent =
    document.getElementById("screeningContent");

const screeningKetQua =
    document.getElementById("screeningKetQua");

const screeningBacSi =
    document.getElementById("screeningBacSi");

const screeningThoiGian =
    document.getElementById("screeningThoiGian");

const screeningGhiChu =
    document.getElementById("screeningGhiChu");

let screeningRequestId = 0;

// =====================================================
// 5. BIẾN DỮ LIỆU
// =====================================================

let lichSuTiem = [];


// =====================================================
// 6. HÀM HIỂN THỊ TEXT
// =====================================================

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


// =====================================================
// 7. ESCAPE HTML
// =====================================================

function escapeHtml(value) {
    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}


// =====================================================
// 8. FORMAT NGÀY
// =====================================================

function formatDate(dateValue) {
    if (!dateValue) {
        return "—";
    }

    const raw =
        String(dateValue).split("T")[0];

    const parts = raw.split("-");

    if (parts.length !== 3) {
        return displayText(dateValue);
    }

    const [year, month, day] = parts;

    return `${day}/${month}/${year}`;
}


// =====================================================
// 9. FORMAT MỐI QUAN HỆ
// =====================================================

function formatRelationship(value) {
    if (
        value === null ||
        value === undefined ||
        String(value).trim() === ""
    ) {
        return "—";
    }

    return String(value).trim();
}

// =====================================================
// CHUẨN HÓA NGƯỜI ĐƯỢC TIÊM CHO BỘ LỌC
// =====================================================

function getPersonFilterInfo(item) {
    const hoTen = String(item.ho_ten || "").trim();

    let moiQuanHe = String(
        item.moi_quan_he || ""
    ).trim();

    const ngaySinh = item.ngay_sinh
        ? String(item.ngay_sinh).split("T")[0]
        : "";

    /*
     * Dữ liệu lịch sử cũ có thể chưa lưu moi_quan_he.
     *
     * Nếu cùng họ tên với chủ tài khoản và quan hệ đang rỗng,
     * coi đây là "Bản thân".
     *
     * Tìm một hồ sơ khác của cùng người đã có
     * moi_quan_he = "Bản thân" để xác định.
     */
    if (!moiQuanHe) {
        const hasSelfRecord = lichSuTiem.some((history) => {
            const historyName =
                String(history.ho_ten || "").trim();

            const historyRelationship =
                String(history.moi_quan_he || "").trim();

            return (
                historyName === hoTen &&
                historyRelationship === "Bản thân"
            );
        });

        if (hasSelfRecord) {
            moiQuanHe = "Bản thân";
        }
    }

    /*
     * Key dùng để nhận diện người được tiêm.
     *
     * Có ngày sinh để hạn chế trường hợp
     * hai người trùng họ tên.
     */
    const key =
        `${hoTen}|${moiQuanHe}|${ngaySinh}`;

    return {
        key,
        ho_ten: hoTen,
        moi_quan_he: moiQuanHe,
        ngay_sinh: ngaySinh
    };
}

// =====================================================
// 10. HIỂN THỊ TRẠNG THÁI
// =====================================================

function renderStatus() {
    return `
        <span class="history-status history-status-completed">
            <span class="material-symbols-rounded">verified</span>
            <span>Đã tiêm</span>
        </span>
    `;
}

// =====================================================
// 11. HIỂN THỊ ĐANG TẢI
// =====================================================

function showLoading() {
    historyTableBody.innerHTML = `
    <tr>
      <td
        colspan="9"
        class="empty-row"
      >
        Đang tải lịch sử tiêm...
      </td>
    </tr>
  `;
}


// =====================================================
// 12. HIỂN THỊ KHI KHÔNG CÓ DỮ LIỆU
// =====================================================

function showEmpty() {
    historyTableBody.innerHTML = `
    <tr>
      <td
        colspan="9"
        class="empty-row"
      >
        Chưa có lịch sử tiêm.
      </td>
    </tr>
  `;
}


// =====================================================
// 13. HIỂN THỊ LỖI
// =====================================================

function showError(message) {
    historyTableBody.innerHTML = `
    <tr>
      <td
        colspan="9"
        class="empty-row"
      >
        ${escapeHtml(message)}
      </td>
    </tr>
  `;
}


// =====================================================
// 14. LẤY LỊCH SỬ TIÊM TỪ BACKEND
// =====================================================

async function loadVaccinationHistory() {
    showLoading();

    try {
        const response = await fetch(
            `${API_BASE_URL}/hoso/user/${nguoiDungId}`,
            {
                method: "GET",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                }
            }
        );

        // Kiểm tra JWT hết hạn bằng file dùng chung
        if (await checkAuthResponse(response)) {
            return;
        }

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message ||
                "Không thể tải lịch sử tiêm"
            );
        }

        if (!Array.isArray(data)) {
            throw new Error(
                "Dữ liệu lịch sử tiêm không hợp lệ"
            );
        }

        lichSuTiem = data;

        createPersonFilter();

        applyFilters();

    } catch (error) {
        console.error(
            "Lỗi tải lịch sử tiêm:",
            error
        );

        lichSuTiem = [];

        showError(
            error.message ||
            "Không thể tải lịch sử tiêm"
        );
    }
}


// =====================================================
// 15. TẠO DANH SÁCH NGƯỜI ĐƯỢC TIÊM
// =====================================================

function createPersonFilter() {
    filterPerson.innerHTML = `
        <option value="">
            Tất cả
        </option>
    `;

    const persons = new Map();

    lichSuTiem.forEach((item) => {
        const person =
            getPersonFilterInfo(item);

        if (!person.ho_ten) {
            return;
        }

        if (!persons.has(person.key)) {
            persons.set(
                person.key,
                person
            );
        }
    });

    persons.forEach((person) => {
        const option =
            document.createElement("option");

        option.value =
            person.key;

        if (person.moi_quan_he) {
            option.textContent =
                `${person.ho_ten} (${person.moi_quan_he})`;
        } else {
            option.textContent =
                person.ho_ten;
        }

        filterPerson.appendChild(option);
    });
}


// =====================================================
// 16. LỌC DỮ LIỆU
// =====================================================

function applyFilters() {
    const selectedPerson =
        filterPerson.value;

    const selectedDate =
        filterDate.value;

    const filtered =
        lichSuTiem.filter((item) => {

            // -------------------------
            // Lọc người được tiêm
            // -------------------------

            if (selectedPerson) {
                const person =
                    getPersonFilterInfo(item);

                if (
                    person.key !== selectedPerson
                ) {
                    return false;
                }
            }


            // -------------------------
            // Lọc ngày tiêm
            // -------------------------

            if (selectedDate) {
                const ngayTiem =
                    item.ngay_tiem
                        ? String(item.ngay_tiem)
                            .split("T")[0]
                        : "";

                if (
                    ngayTiem !== selectedDate
                ) {
                    return false;
                }
            }

            return true;
        });

    renderTable(filtered);
}


// =====================================================
// 17. RENDER BẢNG
// =====================================================

function renderTable(data) {
    if (!Array.isArray(data) || data.length === 0) {
        showEmpty();
        return;
    }

    historyTableBody.innerHTML =
        data.map((item, index) => {

            return `
        <tr>

          <td class="text-center">
            ${index + 1}
          </td>

          <td>
            ${escapeHtml(
                displayText(item.ho_ten)
            )}
          </td>

          <td>
            ${escapeHtml(
                formatRelationship(
                    item.moi_quan_he
                )
            )}
          </td>

          <td>
            ${escapeHtml(
                displayText(
                    item.ten_vaccine
                )
            )}
          </td>

          <td class="text-center">
            ${escapeHtml(
                displayText(item.mui_so)
            )}
          </td>

          <td class="text-center">
            ${escapeHtml(
                formatDate(item.ngay_tiem)
            )}
          </td>

          <td>
            ${escapeHtml(
                displayText(item.ten_co_so)
            )}
          </td>

          <td class="text-center">
            ${renderStatus()}
          </td>

          <td class="text-center">

            <button
              type="button"
              class="btn-detail"
              data-history-id="${escapeHtml(item.id)}"
            >
              Chi tiết
            </button>

          </td>

        </tr>
      `;
        })
            .join("");
}


// ==========================================
// HIỂN THỊ KHÁM SÀNG LỌC - KHÁCH HÀNG
// ==========================================

function formatScreeningResult(value) {
    const labels = {
        DU_DIEU_KIEN: "Đủ điều kiện tiêm",
        TAM_HOAN: "Tạm hoãn tiêm",
        CHONG_CHI_DINH: "Chống chỉ định tiêm"
    };

    return labels[value] || displayText(value);
}

function formatScreeningDateTime(value) {
    if (!value) return "—";

    const raw = String(value);

    const match = raw.match(
        /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/
    );

    if (match && !/[zZ]$|[+-]\d{2}:\d{2}$/.test(raw)) {
        return `${match[4]}:${match[5]} ${match[3]}/${match[2]}/${match[1]}`;
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "—";
    }

    return date.toLocaleString("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

async function loadCustomerScreening(lichTiemId) {
    const requestId = ++screeningRequestId;

    screeningContent.hidden = true;
    screeningMessage.hidden = false;
    screeningMessage.textContent =
        "Đang tải thông tin khám sàng lọc...";

    const id = Number(lichTiemId);

    if (!Number.isSafeInteger(id) || id <= 0) {
        screeningMessage.textContent =
            "Chưa có thông tin khám sàng lọc cho lần tiêm này.";
        return;
    }

    try {
        const response = await fetch(
            `${API_BASE_URL}/kham-sang-loc/${id}`,
            {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        if (await checkAuthResponse(response)) {
            return;
        }

        const result = await response.json();

        if (requestId !== screeningRequestId) {
            return;
        }

        if (!response.ok) {
            throw new Error(
                result.message ||
                "Không thể tải thông tin khám sàng lọc"
            );
        }

        const screening = result.data;

        if (!screening) {
            screeningMessage.textContent =
                "Chưa có kết quả khám sàng lọc.";
            return;
        }

        screeningKetQua.textContent =
            formatScreeningResult(screening.ket_qua);

        screeningBacSi.textContent =
            displayText(screening.bac_si_kham);

        screeningThoiGian.textContent =
            formatScreeningDateTime(screening.thoi_gian_kham);

        screeningGhiChu.textContent =
            displayText(screening.ghi_chu);

        screeningMessage.hidden = true;
        screeningContent.hidden = false;

    } catch (error) {
        if (requestId !== screeningRequestId) {
            return;
        }

        console.error(
            "Lỗi tải thông tin khám sàng lọc:",
            error
        );

        screeningMessage.textContent =
            "Không thể tải thông tin khám sàng lọc.";
    }
}

// =====================================================
// 18. MỞ MODAL CHI TIẾT
// =====================================================

function openDetailModal(item) {
    if (!item) {
        return;
    }

    detailHoTen.textContent =
        displayText(item.ho_ten);

    detailMoiQuanHe.textContent =
        formatRelationship(
            item.moi_quan_he
        );

    detailNgaySinh.textContent =
        formatDate(
            item.ngay_sinh
        );

    detailGioiTinh.textContent =
        displayText(
            item.gioi_tinh
        );

    detailSoDienThoai.textContent =
        displayText(
            item.so_dien_thoai
        );

    detailVaccine.textContent =
        displayText(
            item.ten_vaccine
        );

    detailMuiSo.textContent =
        displayText(
            item.mui_so
        );

    detailNgayTiem.textContent =
        formatDate(
            item.ngay_tiem
        );

    detailCoSo.textContent =
        displayText(
            item.ten_co_so
        );

    detailGhiChu.textContent =
        displayText(
            item.ghi_chu
        );

    detailModal.classList.add("show");
    document.body.style.overflow = "hidden";
    loadCustomerScreening(item.lich_tiem_id);
}


// =====================================================
// 19. ĐÓNG MODAL
// =====================================================

function closeDetailModal() {
    screeningRequestId++;

    detailModal.classList.remove("show");

    document.body.style.overflow = "";
}


// =====================================================
// 20. CLICK NÚT CHI TIẾT
// =====================================================

historyTableBody.addEventListener(
    "click",
    (event) => {

        const button =
            event.target.closest(
                ".btn-detail"
            );

        if (!button) {
            return;
        }

        const historyId =
            Number(
                button.dataset.historyId
            );

        if (
            !Number.isInteger(historyId) ||
            historyId <= 0
        ) {
            return;
        }

        const item =
            lichSuTiem.find(
                (history) =>
                    Number(history.id) ===
                    historyId
            );

        if (!item) {
            return;
        }

        openDetailModal(item);
    }
);


// =====================================================
// 21. SỰ KIỆN BỘ LỌC
// =====================================================

filterPerson.addEventListener(
    "change",
    applyFilters
);

filterDate.addEventListener(
    "change",
    applyFilters
);


// =====================================================
// 22. SỰ KIỆN ĐÓNG MODAL
// =====================================================

btnCloseDetailX.addEventListener(
    "click",
    closeDetailModal
);

btnCloseDetail.addEventListener(
    "click",
    closeDetailModal
);


// Click vùng tối bên ngoài modal
detailModal.addEventListener(
    "click",
    (event) => {

        if (
            event.target === detailModal
        ) {
            closeDetailModal();
        }
    }
);


// Nhấn ESC để đóng modal
document.addEventListener(
    "keydown",
    (event) => {

        if (
            event.key === "Escape" &&
            detailModal.classList.contains("show")
        ) {
            closeDetailModal();
        }
    }
);


// =====================================================
// 23. LOAD TRANG
// =====================================================

document.addEventListener(
    "DOMContentLoaded",
    () => {
        loadVaccinationHistory();
    }
);