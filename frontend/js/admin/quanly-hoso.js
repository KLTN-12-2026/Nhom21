const API_BASE_URL = "http://localhost:3000/api";

const user = JSON.parse(localStorage.getItem("user"));
const token = localStorage.getItem("token");

if (!user || !token) {
  alert("Vui lòng đăng nhập để tiếp tục!");

  window.top.location.href = new URL(
    "../khach-hang/dangnhap.html",
    window.location.href
  ).href;

} else if (user.vai_tro !== "ADMIN") {
  alert("Bạn không có quyền truy cập trang này!");

  window.top.location.href = new URL(
    "../common/trangchu.html",
    window.location.href
  ).href;
}

const profileBody = document.getElementById("profileBody");
const keywordProfile = document.getElementById("keywordProfile");

const detailModal = document.getElementById("detailModal");
const detailModalTitle = document.getElementById("detailModalTitle");
const detailBody = document.getElementById("detailBody");

const historyModal = document.getElementById("historyModal");
const historyBody = document.getElementById("historyBody");
const historyCustomerName = document.getElementById("historyCustomerName");

let profiles = [];
let detailRequestId = 0;
let currentVaccines = [];
let doseDetailRequestId = 0;
const doseDetailModal = document.getElementById("doseDetailModal");
const doseDetailContent = document.getElementById("doseDetailContent");



function getHeaders() {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${localStorage.getItem("token") || ""}`
  };
}




function formatDate(value) {
  if (!value) return "Chưa cập nhật";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString("vi-VN");
}

function showValue(value) {
  if (value === null || value === undefined || value === "") {
    return "Chưa cập nhật";
  }

  return value;
}




async function loadProfiles() {
  try {
    const response = await fetch(`${API_BASE_URL}/profile`, {
      method: "GET",
      headers: getHeaders()
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || "Không thể tải danh sách hồ sơ");
    }

    profiles = Array.isArray(data) ? data : data.data || [];

    renderProfiles(profiles);
  } catch (error) {
    console.error("Lỗi load hồ sơ:", error);

    profileBody.innerHTML = `
      <tr>
        <td colspan="8" style="text-align:center;color:#d32f2f;">
          Không thể tải danh sách hồ sơ
        </td>
      </tr>
    `;
  }
}





function renderProfiles(list) {
  profileBody.innerHTML = "";

  if (!list || list.length === 0) {
    profileBody.innerHTML = `
      <tr>
        <td colspan="8" style="text-align:center;">
          Không có hồ sơ khách hàng
        </td>
      </tr>
    `;
    return;
  }

  list.forEach((item, index) => {
    const row = document.createElement("tr");

    row.innerHTML = `
      <td data-label="STT" style="text-align:center;">
        ${index + 1}
      </td>

      <td data-label="Tên đăng nhập">
        ${showValue(item.ten_dang_nhap)}
      </td>

      <td data-label="Họ tên">
        ${showValue(item.ho_ten)}
      </td>

      <td data-label="Ngày sinh" style="text-align:center;">
        ${formatDate(item.ngay_sinh)}
      </td>

      <td data-label="Giới tính" style="text-align:center;">
        ${showValue(item.gioi_tinh)}
      </td>

      <td data-label="SĐT" style="text-align:center;">
        ${showValue(item.so_dien_thoai)}
      </td>

      <td data-label="Địa chỉ">
        ${showValue(item.dia_chi)}
      </td>

      <td data-label="Thao tác">
  <div class="action-wrap">
    <button
      type="button"
      class="btn btn-outline"
      onclick="viewDetail(${item.id})"
    >
      <span class="material-symbols-rounded">visibility</span>
      <span>Xem hồ sơ</span>
    </button>

    <button
      type="button"
      class="btn btn-history"
      onclick="openHistory(${item.id})"
    >
      <span class="material-symbols-rounded">history</span>
      <span>Lịch sử đặt lịch</span>
    </button>
  </div>
</td>
    `;

    profileBody.appendChild(row);
  });
}





function filterProfiles() {
  const keyword = keywordProfile.value.trim().toLowerCase();

  if (!keyword) {
    renderProfiles(profiles);
    return;
  }

  const filtered = profiles.filter(item => {
    const hoTen = String(item.ho_ten || "").toLowerCase();

    const soDienThoai = String(
      item.so_dien_thoai || ""
    ).toLowerCase();

    return (
      hoTen.includes(keyword) ||
      soDienThoai.includes(keyword)
    );
  });

  renderProfiles(filtered);
}

keywordProfile.addEventListener("input", filterProfiles);




async function viewDetail(nguoiDungId) {
  if (!nguoiDungId) {
    alert("Không xác định được người dùng!");
    return;
  }
  const requestId = ++detailRequestId;
  closeDoseDetail();
  currentVaccines = [];
  detailModal.classList.add("show");
  detailModalTitle.textContent = "Chi tiết hồ sơ tiêm chủng";

  detailBody.innerHTML = `
    <tr>
      <td colspan="9" class="empty-detail">
        Đang tải dữ liệu...
      </td>
    </tr>
  `;

  try {
    const response = await fetch(
      `${API_BASE_URL}/hoso/user/${nguoiDungId}`,
      {
        method: "GET",
        headers: getHeaders()
      }
    );

    const data = await response.json();
    if (requestId !== detailRequestId) return;
    if (!response.ok) {
      throw new Error(
        data.message || "Không thể tải hồ sơ tiêm chủng"
      );
    }

    const vaccines = Array.isArray(data)
      ? data
      : data.data || [];

    renderDetail(vaccines);
  } catch (error) {
    if (requestId !== detailRequestId) return;

    console.error("Lỗi xem hồ sơ:", error);
    detailBody.innerHTML = `
      <tr>
        <td colspan="9" class="empty-detail" style="color:#d32f2f;">
          Không thể tải hồ sơ tiêm chủng
        </td>
      </tr>
    `;
  }
}




function renderDetail(vaccines) {
  detailBody.innerHTML = "";

  currentVaccines = Array.isArray(vaccines)
    ? vaccines
    : [];

  if (currentVaccines.length === 0) {
    detailBody.innerHTML = `
            <tr>
                <td colspan="9" class="empty-detail">
                    Người dùng chưa có lịch sử tiêm chủng
                </td>
            </tr>
        `;
    return;
  }

  currentVaccines.forEach((item, index) => {
    const row = document.createElement("tr");

    const lichTiemId = Number(item.lich_tiem_id);
    const hasLichTiemId =
      Number.isSafeInteger(lichTiemId) &&
      lichTiemId > 0;

    row.innerHTML = `
            <td data-label="Người được tiêm">
                ${escapeHistoryHtml(item.ho_ten)}
            </td>

            <td data-label="Mối quan hệ">
                ${escapeHistoryHtml(item.moi_quan_he)}
            </td>

            <td data-label="Ngày sinh">
                ${escapeHistoryHtml(formatDate(item.ngay_sinh))}
            </td>

            <td data-label="Giới tính">
                ${escapeHistoryHtml(item.gioi_tinh)}
            </td>

            <td data-label="Vaccine">
                ${escapeHistoryHtml(item.ten_vaccine)}
            </td>

            <td data-label="Mũi số">
                ${escapeHistoryHtml(item.mui_so)}
            </td>

            <td data-label="Ngày tiêm">
                ${escapeHistoryHtml(formatDate(item.ngay_tiem))}
            </td>

            <td data-label="Cơ sở tiêm">
                ${escapeHistoryHtml(item.ten_co_so)}
            </td>

            <td data-label="Thao tác">
                <button
                    type="button"
                    class="btn btn-outline"
                    data-dose-index="${index}"
                    ${hasLichTiemId ? "" : "disabled"}
                    title="${hasLichTiemId
        ? "Xem chi tiết mũi tiêm"
        : "Chưa có mã lịch tiêm để xem chi tiết"}">
                    Chi tiết
                </button>
            </td>
        `;

    detailBody.appendChild(row);
  });
}




function doseInfoRow(label, value) {
  return `
        <div class="dose-info-row">
            <div class="dose-info-label">
                ${escapeHistoryHtml(label)}
            </div>
            <div class="dose-info-value">
                ${escapeHistoryHtml(value)}
            </div>
        </div>
    `;
}

function screeningResultText(value) {
  const labels = {
    DU_DIEU_KIEN: "Đủ điều kiện tiêm",
    TAM_HOAN: "Tạm hoãn tiêm",
    CHONG_CHI_DINH: "Chống chỉ định tiêm"
  };

  return labels[value] || value || "—";
}

function renderScreeningHistory(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return "<p>Chưa có lần chỉnh sửa nào.</p>";
  }

  return items.map((item, index) => `
        <div class="dose-history-entry">
            <strong>Lần chỉnh sửa ${items.length - index}</strong>

            ${doseInfoRow(
    "Thời gian chỉnh sửa",
    formatHistoryDateTime(item.thoi_gian_chinh_sua)
  )}

          ${doseInfoRow(
    "Người chỉnh sửa",
    item.nguoi_chinh_sua_ten ||
    "Không xác định được tài khoản"
  )}

            ${doseInfoRow(
    "Lý do chỉnh sửa",
    item.ly_do_chinh_sua
  )}

            ${doseInfoRow(
    "Kết quả trước",
    screeningResultText(item.ket_qua_cu)
  )}

            ${doseInfoRow(
    "Kết quả sau",
    screeningResultText(item.ket_qua_moi)
  )}

            ${doseInfoRow(
    "Bác sĩ trước",
    item.bac_si_kham_cu
  )}

            ${doseInfoRow(
    "Bác sĩ sau",
    item.bac_si_kham_moi
  )}

            ${doseInfoRow(
    "Thời gian khám trước",
    formatHistoryDateTime(item.thoi_gian_kham_cu)
  )}

            ${doseInfoRow(
    "Thời gian khám sau",
    formatHistoryDateTime(item.thoi_gian_kham_moi)
  )}

            ${doseInfoRow(
    "Ghi chú trước",
    item.ghi_chu_cu
  )}

            ${doseInfoRow(
    "Ghi chú sau",
    item.ghi_chu_moi
  )}
        </div>
    `).join("");
}

async function fetchDoseData(url) {
  const response = await fetch(url, {
    method: "GET",
    headers: getHeaders()
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.message || "Không thể tải dữ liệu"
    );
  }

  return result.data;
}

async function openDoseDetail(index) {
  const item = currentVaccines[index];

  if (!item) return;

  const lichTiemId = Number(item.lich_tiem_id);

  if (!Number.isSafeInteger(lichTiemId) || lichTiemId <= 0) {
    alert("Hồ sơ chưa có mã lịch tiêm hợp lệ.");
    return;
  }

  const requestId = ++doseDetailRequestId;

  doseDetailModal.classList.add("show");

  doseDetailContent.innerHTML = `
        <p>Đang tải thông tin khám sàng lọc...</p>
    `;

  try {
    const [screeningResult, historyResult] =
      await Promise.allSettled([
        fetchDoseData(
          `${API_BASE_URL}/kham-sang-loc/${lichTiemId}`
        ),
        fetchDoseData(
          `${API_BASE_URL}/kham-sang-loc/${lichTiemId}/lich-su`
        )
      ]);

    if (
      requestId !== doseDetailRequestId ||
      !doseDetailModal.classList.contains("show")
    ) {
      return;
    }

    const screening = screeningResult.status === "fulfilled"
      ? screeningResult.value
      : null;

    const history = historyResult.status === "fulfilled"
      ? historyResult.value
      : null;

    let screeningHtml;

    if (screeningResult.status === "rejected") {
      screeningHtml = `
                <p>Không thể tải thông tin khám sàng lọc.</p>
            `;
    } else if (!screening) {
      screeningHtml = "<p>Chưa có kết quả khám sàng lọc.</p>";
    } else {
      screeningHtml = `
                ${doseInfoRow(
        "Kết quả khám",
        screeningResultText(screening.ket_qua)
      )}
                ${doseInfoRow(
        "Bác sĩ khám",
        screening.bac_si_kham
      )}
                ${doseInfoRow(
        "Thời gian khám",
        formatHistoryDateTime(screening.thoi_gian_kham)
      )}
                ${doseInfoRow(
        "Ghi chú",
        screening.ghi_chu
      )}
            `;
    }

    let historyHtml;

    if (historyResult.status === "rejected") {
      historyHtml = `
                <p>Không thể tải lịch sử chỉnh sửa.</p>
            `;
    } else {
      historyHtml = renderScreeningHistory(history);
    }

    doseDetailContent.innerHTML = `
            <section class="dose-section">
                <h4>Thông tin mũi tiêm</h4>

                ${doseInfoRow("Người được tiêm", item.ho_ten)}
                ${doseInfoRow("Vaccine", item.ten_vaccine)}
                ${doseInfoRow("Mũi số", item.mui_so)}
                ${doseInfoRow(
      "Ngày tiêm",
      formatDate(item.ngay_tiem)
    )}
                ${doseInfoRow("Cơ sở tiêm", item.ten_co_so)}
            </section>

            <section class="dose-section">
                <h4>Thông tin khám sàng lọc</h4>
                ${screeningHtml}

                <details style="margin-top:16px;">
                    <summary class="dose-history-toggle">
                        Lịch sử chỉnh sửa
                    </summary>
                    ${historyHtml}
                </details>
            </section>
        `;

  } catch (error) {
    console.error("Lỗi chi tiết mũi tiêm:", error);
    doseDetailContent.textContent =
      "Không thể tải chi tiết mũi tiêm.";
  }
}

function closeDoseDetail() {
  doseDetailRequestId++;
  doseDetailModal.classList.remove("show");
  doseDetailContent.innerHTML = "";
}

detailBody.addEventListener("click", (event) => {
  const button = event.target.closest(
    "button[data-dose-index]"
  );

  if (!button || button.disabled) return;

  openDoseDetail(Number(button.dataset.doseIndex));
});

document.getElementById("btnCloseDoseDetail")
  .addEventListener("click", closeDoseDetail);

document.getElementById("btnCloseDoseDetailBottom")
  .addEventListener("click", closeDoseDetail);


function escapeHistoryHtml(value) {
  const text = String(
    value === null || value === undefined || value === ""
      ? "—"
      : value
  );

  return text.replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}

function formatHistoryDateTime(value, time) {
  if (!value) return "—";

  const dateText = formatDate(value);

  if (time) {
    return `${dateText} ${String(time).slice(0, 5)}`;
  }

  const date = new Date(value);

  if (!Number.isNaN(date.getTime()) &&
    String(value).includes("T")) {
    return date.toLocaleString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  return dateText;
}

function historyStatus(code, type) {
  const statuses = {
    schedule: {
      CHO_DUYET: ["Chờ duyệt", "pending"],
      DA_DUYET: ["Đã duyệt", "approved"],
      DA_TIEM: ["Đã tiêm", "completed"],
      DA_HUY: ["Đã hủy", "cancelled"]
    },
    payment: {
      CHUA_THANH_TOAN: ["Chưa thanh toán", "neutral"],
      CHO_THANH_TOAN: ["Chờ thanh toán", "pending"],
      DA_THANH_TOAN: ["Đã thanh toán", "completed"],
      DA_HOAN_TIEN: ["Đã hoàn tiền", "neutral"],
      THAT_BAI: ["Thanh toán thất bại", "cancelled"]
    },
    refund: {
      CHO_XU_LY: ["Chờ xử lý hoàn tiền", "pending"],
      DA_HOAN_TIEN: ["Đã hoàn tiền", "completed"],
      HOAN_THANH: ["Đã hoàn tiền", "completed"],
      TU_CHOI: ["Đã từ chối", "cancelled"]
    }
  };

  if (!code) {
    if (type === "refund") {
      return "—";
    }

    if (type === "payment") {
      return `<span class="history-status neutral">
      Chưa thanh toán
    </span>`;
    }

    return "Chưa cập nhật";
  }

  const [label, cssClass] =
    statuses[type]?.[code] || [String(code), "neutral"];

  return `<span class="history-status ${cssClass}">
    ${escapeHistoryHtml(label)}
  </span>`;
}



function renderHistoryPayment(item) {
  const paymentStatus = item.trang_thai_thanh_toan;
  const refundStatus = item.trang_thai_hoan_tien;

  if (
    paymentStatus === "DA_HOAN_TIEN" ||
    refundStatus === "DA_HOAN_TIEN"
  ) {
    return historyStatus("DA_HOAN_TIEN", "payment");
  }

  if (refundStatus === "CHO_XU_LY") {
    return `
      <div class="history-payment-detail">
        ${historyStatus(paymentStatus || "DA_THANH_TOAN", "payment")}
        <span class="history-status pending">
          Chờ xử lý hoàn tiền
        </span>
      </div>
    `;
  }

  return historyStatus(
    paymentStatus || "CHUA_THANH_TOAN",
    "payment"
  );
}

function renderHistory(items) {
  if (!Array.isArray(items) || items.length === 0) {
    historyBody.innerHTML = `
      <tr>
        <td colspan="7" class="empty-detail">
          Khách hàng chưa có lịch sử đặt lịch
        </td>
      </tr>
    `;
    return;
  }

  historyBody.innerHTML = items.map(item => `
    <tr>
     <td>${escapeHistoryHtml(item.ho_ten)}</td>

    <td>${escapeHistoryHtml(item.moi_quan_he)}</td>

    <td>${escapeHistoryHtml(item.ten_vaccine)}</td>

      <td>${escapeHistoryHtml(
    formatHistoryDateTime(item.ngay_tiem, item.gio_tiem)
  )}</td>

      <td>${escapeHistoryHtml(item.ten_co_so)}</td>

     <td>${historyStatus(item.trang_thai, "schedule")}</td>

<td>
  ${renderHistoryPayment(item)}
</td>
    </tr>
  `).join("");
}

let historyRequestId = 0;

async function openHistory(nguoiDungId) {
  const id = Number(nguoiDungId);

  if (!Number.isSafeInteger(id) || id <= 0) {
    alert("Không xác định được khách hàng!");
    return;
  }

  const customer = profiles.find(
    item => Number(item.id) === id
  );

  historyRequestId++;
  const currentRequest = historyRequestId;

  historyCustomerName.textContent =
    customer?.ho_ten ||
    customer?.ten_dang_nhap ||
    "Chưa cập nhật";

  historyModal.classList.add("show");

  historyBody.innerHTML = `
    <tr>
      <td colspan="7" class="empty-detail">
        Đang tải lịch sử đặt lịch...
      </td>
    </tr>
  `;

  try {
    const response = await fetch(
      `${API_BASE_URL}/lich/admin/customer/${id}/history`,
      {
        method: "GET",
        headers: getHeaders()
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || "Không thể tải lịch sử đặt lịch"
      );
    }

    if (currentRequest !== historyRequestId) return;

    const items = Array.isArray(data)
      ? data
      : Array.isArray(data.data)
        ? data.data
        : [];

    renderHistory(items);

  } catch (error) {
    if (currentRequest !== historyRequestId) return;

    console.error("Lỗi xem lịch sử đặt lịch:", error);

    historyBody.innerHTML = `
      <tr>
        <td colspan="7"
            class="empty-detail"
            style="color:#d32f2f;">
          Không thể tải lịch sử đặt lịch.
          Vui lòng kiểm tra API backend.
        </td>
      </tr>
    `;
  }
}

function closeHistory() {
  historyRequestId++;
  historyModal.classList.remove("show");

  historyCustomerName.textContent = "—";

  historyBody.innerHTML = `
    <tr>
      <td colspan="7" class="empty-detail">
        Chưa có dữ liệu lịch sử đặt lịch
      </td>
    </tr>
  `;
}


function closeDetail() {
  detailRequestId++;

  closeDoseDetail();

  detailModal.classList.remove("show");

  currentVaccines = [];

  detailBody.innerHTML = `
    <tr>
      <td colspan="9" class="empty-detail">
        Chưa có dữ liệu hồ sơ tiêm chủng
      </td>
    </tr>
  `;
}




window.addEventListener("click", event => {
  if (event.target === doseDetailModal) {
    closeDoseDetail();
    return;
  }

  if (event.target === detailModal) {
    closeDetail();
    return;
  }

  if (event.target === historyModal) {
    closeHistory();
  }
});




document.addEventListener("keydown", event => {
  if (event.key !== "Escape") return;

  if (doseDetailModal.classList.contains("show")) {
    closeDoseDetail();
    return;
  }

  if (historyModal.classList.contains("show")) {
    closeHistory();
  }

  if (detailModal.classList.contains("show")) {
    closeDetail();
  }
});



loadProfiles();