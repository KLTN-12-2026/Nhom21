const API_BASE_URL = "http://localhost:3000/api";


// ======================================================
// 1. KIỂM TRA ĐĂNG NHẬP VÀ QUYỀN TRUY CẬP
// ======================================================

const user = JSON.parse(localStorage.getItem("user"));

if (!user || !localStorage.getItem("token")) {
  alert("Bạn chưa đăng nhập!");

  window.top.location.href = new URL(
    "../common/dangnhap.html",
    window.location.href
  ).href;

  throw new Error("Chưa đăng nhập");
} else if (
  user.vai_tro !== "ADMIN" &&
  user.vai_tro !== "NHAN_VIEN_Y_TE"
) {
  alert("Bạn không có quyền truy cập chức năng này!");

  window.top.location.href = new URL(
    "../common/dashboard.html",
    window.location.href
  ).href;

  throw new Error("Không có quyền truy cập");
}

// ======================================================
// 2. BIẾN TRẠNG THÁI
// ======================================================

// Khách hàng đang được xem hồ sơ
let currentCitizen = null;

// Lưu kết quả tìm kiếm gần nhất
// để có thể quay lại mà không phải gọi API lại
let currentSearchResults = [];

// Lưu danh sách hồ sơ tiêm hiện tại
// dùng khi bấm "Chi tiết"
let currentDoseList = [];


// ======================================================
// 3. DOM - TÌM KIẾM
// ======================================================

const txtSearchCitizen =
  document.getElementById("txtSearchCitizen");

const btnSearchCitizen =
  document.getElementById("btnSearchCitizen");

const btnClearSearch =
  document.getElementById("btnClearSearch");


// ======================================================
// 4. DOM - CÁC TRẠNG THÁI GIAO DIỆN
// ======================================================

const initialView =
  document.getElementById("initial-view");

const noResultView =
  document.getElementById("no-result-view");

const searchResultView =
  document.getElementById("search-result-view");

const profileView =
  document.getElementById("profile-view");


// ======================================================
// 5. DOM - KẾT QUẢ TÌM KIẾM
// ======================================================

const citizenList =
  document.getElementById("citizenList");

const searchResultCount =
  document.getElementById("searchResultCount");

const noResultText =
  document.getElementById("noResultText");


// ======================================================
// 6. DOM - HỒ SƠ KHÁCH HÀNG
// ======================================================

const btnBackToResults =
  document.getElementById("btnBackToResults");

const profileName =
  document.getElementById("profileName");

const profileUsername =
  document.getElementById("profileUsername");

const profilePhone =
  document.getElementById("profilePhone");

const profileAddress =
  document.getElementById("profileAddress");

const historyCount =
  document.getElementById("historyCount");

const historyTableWrap =
  document.getElementById("historyTableWrap");

const noHistory =
  document.getElementById("noHistory");

const tblDosesBody =
  document.querySelector("#tblDoses tbody");


// ======================================================
// 7. DOM - MODAL CHI TIẾT MŨI TIÊM
// ======================================================

const doseDetailModal =
  document.getElementById("doseDetailModal");

const btnCloseDoseDetail =
  document.getElementById("btnCloseDoseDetail");

const btnCloseDoseDetailFooter =
  document.getElementById("btnCloseDoseDetailFooter");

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
// THÔNG TIN KHÁM SÀNG LỌC
// ==========================================
const screeningLoading =
  document.getElementById("screeningLoading");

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


// ======================================================
// 8. HÀM PHỤ
// ======================================================

/**
 * Escape HTML trước khi đưa dữ liệu API vào innerHTML.
 * Tránh dữ liệu chứa HTML làm thay đổi giao diện.
 */
function escapeHtml(value) {
  if (
    value === undefined ||
    value === null
  ) {
    return "";
  }

  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}


/**
 * Chuyển giá trị rỗng thành "--"
 */
function displayValue(value) {
  if (
    value === undefined ||
    value === null ||
    String(value).trim() === ""
  ) {
    return "--";
  }

  return String(value).trim();
}


/**
 * Format ngày:
 * YYYY-MM-DD / ISO
 * →
 * DD/MM/YYYY
 */
function formatDate(value) {
  if (!value) {
    return "--";
  }

  const str = String(value);

  const match =
    str.match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "--";
  }

  const day =
    String(date.getDate()).padStart(2, "0");

  const month =
    String(date.getMonth() + 1).padStart(2, "0");

  const year =
    date.getFullYear();

  return `${day}/${month}/${year}`;
}


/**
 * Format giới tính
 */
function formatGender(value) {
  if (!value) {
    return "--";
  }

  const gender =
    String(value).trim().toUpperCase();

  if (gender === "NAM") {
    return "Nam";
  }

  if (gender === "NU" || gender === "NỮ") {
    return "Nữ";
  }

  if (
    gender === "KHAC" ||
    gender === "KHÁC"
  ) {
    return "Khác";
  }

  return value;
}


/**
 * Format mối quan hệ
 */
function formatRelationship(value) {
  if (!value) {
    return "--";
  }

  const relationship =
    String(value).trim();

  const normalized =
    relationship.toUpperCase();

  if (
    normalized === "BAN_THAN" ||
    normalized === "BẢN THÂN"
  ) {
    return "Bản thân";
  }

  if (
    normalized === "CON" ||
    normalized === "CON_CAI"
  ) {
    return "Con";
  }

  if (
    normalized === "VO_CHONG" ||
    normalized === "VỢ_CHỒNG" ||
    normalized === "VỢ/CHỒNG"
  ) {
    return "Vợ/Chồng";
  }

  if (
    normalized === "CHA_ME" ||
    normalized === "CHA_MẸ"
  ) {
    return "Cha/Mẹ";
  }

  if (
    normalized === "NGUOI_THAN" ||
    normalized === "NGƯỜI THÂN"
  ) {
    return "Người thân";
  }

  return relationship;
}


/**
 * Header dùng chung cho các API hồ sơ.
 */
function getAuthHeaders() {
  return {
    Authorization: `Bearer ${localStorage.getItem("token") || ""}`
  };
}

/**
 * Ẩn tất cả màn hình trạng thái.
 */
function hideAllViews() {
  if (initialView) {
    initialView.style.display = "none";
  }

  if (noResultView) {
    noResultView.style.display = "none";
  }

  if (searchResultView) {
    searchResultView.style.display = "none";
  }

  if (profileView) {
    profileView.style.display = "none";
  }
}


/**
 * Hiển thị trạng thái ban đầu.
 */
function showInitialView() {
  hideAllViews();

  if (initialView) {
    initialView.style.display = "block";
  }
}


/**
 * Hiển thị kết quả tìm kiếm.
 */
function showSearchResultView() {
  hideAllViews();

  if (searchResultView) {
    searchResultView.style.display = "block";
  }
}


/**
 * Hiển thị trạng thái không tìm thấy.
 */
function showNoResultView(keyword) {
  hideAllViews();

  if (noResultText) {
    noResultText.textContent =
      `Không có khách hàng phù hợp với từ khóa "${keyword}".`;
  }

  if (noResultView) {
    noResultView.style.display = "block";
  }
}


/**
 * Hiển thị hồ sơ khách hàng.
 */
function showProfileView() {
  hideAllViews();

  if (profileView) {
    profileView.style.display = "block";
  }
}


// ======================================================
// 9. TÌM KIẾM KHÁCH HÀNG
// ======================================================

async function doSearchCitizen() {
  if (!txtSearchCitizen) {
    return;
  }

  const keyword =
    txtSearchCitizen.value.trim();

  if (!keyword) {
    alert(
      "Vui lòng nhập tên, số điện thoại hoặc tài khoản khách hàng."
    );

    txtSearchCitizen.focus();

    return;
  }

  // Đóng modal nếu đang mở
  closeDoseDetailModal();

  try {
    const url =
      `${API_BASE_URL}/hoso?search=${encodeURIComponent(keyword)}`;

    const res = await fetch(
      url,
      {
        method: "GET",
        headers: getAuthHeaders()
      }
    );

    let data = null;

    try {
      data = await res.json();
    } catch (error) {
      data = null;
    }

    if (!res.ok) {
      console.error(
        "Lỗi tìm kiếm khách hàng:",
        res.status,
        data
      );

      alert(
        data?.message ||
        "Không thể tìm kiếm khách hàng."
      );

      return;
    }

    const list =
      Array.isArray(data)
        ? data
        : [];

    currentSearchResults = list;

    currentCitizen = null;

    currentDoseList = [];

    if (list.length === 0) {
      renderCitizenList([]);

      showNoResultView(keyword);

      return;
    }

    renderCitizenList(list);

    showSearchResultView();

  } catch (err) {
    console.error(
      "Lỗi kết nối khi tìm khách hàng:",
      err
    );

    alert(
      "Không thể kết nối đến máy chủ."
    );
  }
}


// ======================================================
// 10. RENDER KẾT QUẢ TÌM KIẾM
// ======================================================

function renderCitizenList(list) {
  if (!citizenList) {
    return;
  }

  citizenList.innerHTML = "";

  const safeList =
    Array.isArray(list)
      ? list
      : [];

  if (searchResultCount) {
    searchResultCount.textContent =
      `${safeList.length} kết quả`;
  }

  if (safeList.length === 0) {
    return;
  }

  safeList.forEach((item) => {
    const nguoiDungId =
      Number(item.nguoi_dung_id);

    const hoTen =
      displayValue(item.ho_ten);

    const tenDangNhap =
      displayValue(item.ten_dang_nhap);

    const soDienThoai =
      displayValue(item.so_dien_thoai);

    const diaChi =
      displayValue(item.dia_chi);

    const citizenItem =
      document.createElement("div");

    citizenItem.className =
      "citizen-item";

    citizenItem.innerHTML = `
      <div class="citizen-info">

        <div class="citizen-name">
          ${escapeHtml(hoTen)}
        </div>

        <div class="citizen-meta">

          <span>
            ${escapeHtml(tenDangNhap)}
          </span>

          <span class="meta-dot">
            •
          </span>

          <span>
            ${escapeHtml(soDienThoai)}
          </span>

        </div>

        <p class="citizen-address">
          ${escapeHtml(diaChi)}
        </p>

      </div>

      <button
        type="button"
        class="btn-view-profile"
      >
        Xem hồ sơ →
      </button>
    `;

    const btnView =
      citizenItem.querySelector(
        ".btn-view-profile"
      );

    if (btnView) {
      btnView.addEventListener(
        "click",
        () => {
          if (
            !Number.isInteger(nguoiDungId) ||
            nguoiDungId <= 0
          ) {
            alert(
              "ID người dùng không hợp lệ."
            );

            return;
          }

          currentCitizen = {
            nguoi_dung_id: nguoiDungId,
            ten_dang_nhap:
              item.ten_dang_nhap || "",
            ho_ten:
              item.ho_ten || "",
            so_dien_thoai:
              item.so_dien_thoai || "",
            dia_chi:
              item.dia_chi || ""
          };

          loadHoSoForUser(
            nguoiDungId
          );
        }
      );
    }

    citizenList.appendChild(
      citizenItem
    );
  });
}


// ======================================================
// 11. LOAD HỒ SƠ TIÊM CHỦNG
// ======================================================

async function loadHoSoForUser(
  nguoiDungId
) {
  if (
    !Number.isInteger(
      Number(nguoiDungId)
    ) ||
    Number(nguoiDungId) <= 0
  ) {
    alert(
      "ID người dùng không hợp lệ."
    );

    return;
  }

  try {
    const res = await fetch(
      `${API_BASE_URL}/hoso/user/${nguoiDungId}`,
      {
        method: "GET",
        headers: getAuthHeaders()
      }
    );

    let data = null;

    try {
      data = await res.json();
    } catch (error) {
      data = null;
    }

    if (!res.ok) {
      console.error(
        "Lỗi lấy hồ sơ tiêm chủng:",
        res.status,
        data
      );

      alert(
        data?.message ||
        "Không lấy được hồ sơ tiêm chủng."
      );

      return;
    }

    const list =
      Array.isArray(data)
        ? data
        : [];

    currentDoseList = list;

    renderCitizenProfile();

    renderDoseList(list);

    showProfileView();

  } catch (err) {
    console.error(
      "Lỗi kết nối khi lấy hồ sơ:",
      err
    );

    alert(
      "Không thể kết nối đến máy chủ."
    );
  }
}


// ======================================================
// 12. HIỂN THỊ THÔNG TIN KHÁCH HÀNG
// ======================================================

function renderCitizenProfile() {
  if (!currentCitizen) {
    return;
  }

  if (profileName) {
    profileName.textContent =
      displayValue(
        currentCitizen.ho_ten
      );
  }

  if (profileUsername) {
    profileUsername.textContent =
      displayValue(
        currentCitizen.ten_dang_nhap
      );
  }

  if (profilePhone) {
    profilePhone.textContent =
      displayValue(
        currentCitizen.so_dien_thoai
      );
  }

  if (profileAddress) {
    profileAddress.textContent =
      displayValue(
        currentCitizen.dia_chi
      );
  }
}


// ======================================================
// 13. RENDER LỊCH SỬ TIÊM CHỦNG
// ======================================================

function renderDoseList(list) {
  if (!tblDosesBody) {
    return;
  }

  tblDosesBody.innerHTML = "";

  const safeList =
    Array.isArray(list)
      ? list
      : [];

  if (historyCount) {
    historyCount.textContent =
      `Tổng: ${safeList.length} mũi`;
  }

  // Không có lịch sử tiêm
  if (safeList.length === 0) {
    if (historyTableWrap) {
      historyTableWrap.style.display =
        "none";
    }

    if (noHistory) {
      noHistory.style.display =
        "block";
    }

    return;
  }

  // Có lịch sử tiêm
  if (historyTableWrap) {
    historyTableWrap.style.display =
      "block";
  }

  if (noHistory) {
    noHistory.style.display =
      "none";
  }

  safeList.forEach(
    (dose, index) => {

      const tr =
        document.createElement("tr");

      const hoTen =
        displayValue(dose.ho_ten);

      const tenVaccine =
        displayValue(
          dose.ten_vaccine
        );

      const muiSo =
        displayValue(
          dose.mui_so
        );

      const ngayTiem =
        formatDate(
          dose.ngay_tiem
        );

      const tenCoSo =
        displayValue(
          dose.ten_co_so
        );

      tr.innerHTML = `
        <td>
          ${index + 1}
        </td>

        <td>
          ${escapeHtml(hoTen)}
        </td>

        <td>
          ${escapeHtml(tenVaccine)}
        </td>

        <td>
          ${escapeHtml(muiSo)}
        </td>

        <td>
          ${escapeHtml(ngayTiem)}
        </td>

        <td>
          ${escapeHtml(tenCoSo)}
        </td>

        <td>
          <button
            type="button"
            class="btn-detail"
          >
            Chi tiết
          </button>
        </td>
      `;

      const btnDetail =
        tr.querySelector(
          ".btn-detail"
        );

      if (btnDetail) {
        btnDetail.addEventListener(
          "click",
          () => {
            openDoseDetailModal(
              dose
            );
          }
        );
      }

      tblDosesBody.appendChild(
        tr
      );
    }
  );
}


// ==========================================
// HIỂN THỊ KẾT QUẢ KHÁM SÀNG LỌC
// ==========================================

function formatScreeningResult(value) {
  const labels = {
    DU_DIEU_KIEN: "Đủ điều kiện tiêm",
    TAM_HOAN: "Tạm hoãn tiêm",
    CHONG_CHI_DINH: "Chống chỉ định tiêm"
  };

  return labels[value] || displayValue(value);
}

function formatScreeningDateTime(value) {
  if (!value) return "--";

  const text = String(value);

  // Dữ liệu DATETIME MySQL
  const match = text.match(
    /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/
  );

  if (match && !text.endsWith("Z")) {
    return `${match[4]}:${match[5]} ${match[3]}/${match[2]}/${match[1]}`;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "--";
  }

  return date.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

async function loadDoseScreening(lichTiemId) {
  const requestId = ++screeningRequestId;

  screeningLoading.style.display = "block";
  screeningLoading.textContent =
    "Đang tải thông tin khám sàng lọc...";

  screeningContent.style.display = "none";

  const id = Number(lichTiemId);

  if (!Number.isSafeInteger(id) || id <= 0) {
    screeningLoading.textContent =
      "Mũi tiêm chưa có mã lịch tiêm để tra cứu kết quả khám.";
    return;
  }

  try {
    const response = await fetch(
      `${API_BASE_URL}/kham-sang-loc/${id}`,
      {
        method: "GET",
        headers: getAuthHeaders()
      }
    );

    const result = await response.json();

    if (requestId !== screeningRequestId) return;

    if (!response.ok) {
      throw new Error(
        result.message || "Không thể tải kết quả khám"
      );
    }

    const screening = result.data;

    if (!screening) {
      screeningLoading.textContent =
        "Chưa có kết quả khám sàng lọc.";
      return;
    }

    screeningKetQua.textContent =
      formatScreeningResult(screening.ket_qua);

    screeningBacSi.textContent =
      displayValue(screening.bac_si_kham);

    screeningThoiGian.textContent =
      formatScreeningDateTime(screening.thoi_gian_kham);

    screeningGhiChu.textContent =
      displayValue(screening.ghi_chu);

    screeningLoading.style.display = "none";
    screeningContent.style.display = "grid";

  } catch (error) {
    if (requestId !== screeningRequestId) return;

    console.error("Lỗi tải khám sàng lọc:", error);

    screeningLoading.textContent =
      "Không thể tải thông tin khám sàng lọc.";
  }
}

// ======================================================
// 14. MODAL CHI TIẾT MŨI TIÊM
// ======================================================

function openDoseDetailModal(dose) {
  if (!dose) {
    return;
  }

  if (detailHoTen) {
    detailHoTen.textContent =
      displayValue(
        dose.ho_ten
      );
  }

  if (detailMoiQuanHe) {
    detailMoiQuanHe.textContent =
      formatRelationship(
        dose.moi_quan_he
      );
  }

  if (detailNgaySinh) {
    detailNgaySinh.textContent =
      formatDate(
        dose.ngay_sinh
      );
  }

  if (detailGioiTinh) {
    detailGioiTinh.textContent =
      formatGender(
        dose.gioi_tinh
      );
  }

  if (detailSoDienThoai) {
    detailSoDienThoai.textContent =
      displayValue(
        dose.so_dien_thoai
      );
  }

  if (detailVaccine) {
    detailVaccine.textContent =
      displayValue(
        dose.ten_vaccine
      );
  }

  if (detailMuiSo) {
    detailMuiSo.textContent =
      displayValue(
        dose.mui_so
      );
  }

  if (detailNgayTiem) {
    detailNgayTiem.textContent =
      formatDate(
        dose.ngay_tiem
      );
  }

  if (detailCoSo) {
    detailCoSo.textContent =
      displayValue(
        dose.ten_co_so
      );
  }

  if (detailGhiChu) {
    detailGhiChu.textContent =
      displayValue(
        dose.ghi_chu
      );
  }

  if (doseDetailModal) {
    doseDetailModal.classList.add(
      "show"
    );

    doseDetailModal.setAttribute(
      "aria-hidden",
      "false"
    );
  }
  document.body.style.overflow = "hidden";
  // Tải kết quả khám sàng lọc theo lịch tiêm
  loadDoseScreening(dose.lich_tiem_id);
}


function closeDoseDetailModal() {
  screeningRequestId++;
  if (doseDetailModal) {
    doseDetailModal.classList.remove(
      "show"
    );

    doseDetailModal.setAttribute(
      "aria-hidden",
      "true"
    );
  }

  document.body.style.overflow = "";
}


// ======================================================
// 15. SỰ KIỆN TÌM KIẾM
// ======================================================

if (btnSearchCitizen) {
  btnSearchCitizen.addEventListener(
    "click",
    doSearchCitizen
  );
}


if (txtSearchCitizen) {
  txtSearchCitizen.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Enter") {
        event.preventDefault();

        doSearchCitizen();
      }
    }
  );
}


// ======================================================
// 16. XÓA TÌM KIẾM
// ======================================================

if (btnClearSearch) {
  btnClearSearch.addEventListener(
    "click",
    () => {
      if (txtSearchCitizen) {
        txtSearchCitizen.value = "";

        txtSearchCitizen.focus();
      }

      currentCitizen = null;

      currentSearchResults = [];

      currentDoseList = [];

      if (citizenList) {
        citizenList.innerHTML = "";
      }

      if (searchResultCount) {
        searchResultCount.textContent =
          "0 kết quả";
      }

      closeDoseDetailModal();

      showInitialView();
    }
  );
}


// ======================================================
// 17. QUAY LẠI KẾT QUẢ TÌM KIẾM
// ======================================================

if (btnBackToResults) {
  btnBackToResults.addEventListener(
    "click",
    () => {
      closeDoseDetailModal();

      currentCitizen = null;

      currentDoseList = [];

      if (
        Array.isArray(
          currentSearchResults
        ) &&
        currentSearchResults.length > 0
      ) {
        renderCitizenList(
          currentSearchResults
        );

        showSearchResultView();

        return;
      }

      showInitialView();
    }
  );
}


// ======================================================
// 18. ĐÓNG MODAL
// ======================================================

if (btnCloseDoseDetail) {
  btnCloseDoseDetail.addEventListener(
    "click",
    closeDoseDetailModal
  );
}


if (btnCloseDoseDetailFooter) {
  btnCloseDoseDetailFooter.addEventListener(
    "click",
    closeDoseDetailModal
  );
}


// Click vùng tối bên ngoài modal
if (doseDetailModal) {
  doseDetailModal.addEventListener(
    "click",
    (event) => {
      if (
        event.target ===
        doseDetailModal
      ) {
        closeDoseDetailModal();
      }
    }
  );
}


// Nhấn ESC để đóng modal
document.addEventListener(
  "keydown",
  (event) => {
    if (
      event.key === "Escape" &&
      doseDetailModal?.classList.contains(
        "show"
      )
    ) {
      closeDoseDetailModal();
    }
  }
);


// ======================================================
// 19. TRẠNG THÁI BAN ĐẦU
// ======================================================

showInitialView();