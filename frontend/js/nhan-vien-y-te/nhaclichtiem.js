const API_BASE_URL = "http://localhost:3000/api";


// ======================================================
// 1. KIỂM TRA ĐĂNG NHẬP
// ======================================================

let user = null;

try {
  user = JSON.parse(localStorage.getItem("user"));
} catch (error) {
  user = null;
}

const token = localStorage.getItem("token");

if (!user || !token) {
  alert("Bạn chưa đăng nhập!");
  window.top.location.href = new URL(
    "../common/dangnhap.html",
    window.location.href
  ).href;
  throw new Error("Chưa đăng nhập");
}


// ======================================================
// 2. KIỂM TRA QUYỀN
//
// ADMIN
// NHAN_VIEN_Y_TE
//
// Dự án hiện tại dùng:
// user.vai_tro
//
// KHÔNG dùng:
// user.role
// ======================================================

if (
  user.vai_tro !== "NHAN_VIEN_Y_TE" &&
  user.vai_tro !== "ADMIN"
) {
  alert(
    "Bạn không có quyền truy cập chức năng này!"
  );

  window.top.location.href = "dangnhap.html";

  throw new Error("Sai quyền truy cập");
}


// ======================================================
// 3. ELEMENT
// ======================================================

const filterDate =
  document.getElementById("filterDate");

const filterSmsStatus =
  document.getElementById("filterSmsStatus");

const btnReload =
  document.getElementById("btnReload");

const reminderBody =
  document.getElementById("reminderBody");


// ======================================================
// 4. HEADER API - JWT
// ======================================================

function getHeaders() {
  const token = localStorage.getItem("token");

  return {
    "Content-Type": "application/json",
    "Authorization": `Bearer ${token}`
  };
}
// ======================================================
// 5. FORMAT NGÀY
// ======================================================

function formatDateToDDMMYYYY(value) {
  if (!value) {
    return "-";
  }

  const str =
    String(value).split("T")[0];

  const parts = str.split("-");

  if (parts.length !== 3) {
    return value;
  }

  const [yyyy, mm, dd] = parts;

  if (!yyyy || !mm || !dd) {
    return value;
  }

  return `${dd}/${mm}/${yyyy}`;
}


// ======================================================
// 6. FORMAT THỜI GIAN NHẮC
// ======================================================

function formatDateTime(value) {
  if (!value) {
    return "-";
  }

  const date = new Date(value);

  if (
    Number.isNaN(date.getTime())
  ) {
    return "-";
  }

  const hh =
    String(date.getHours())
      .padStart(2, "0");

  const mm =
    String(date.getMinutes())
      .padStart(2, "0");

  const dd =
    String(date.getDate())
      .padStart(2, "0");

  const MM =
    String(date.getMonth() + 1)
      .padStart(2, "0");

  const yyyy =
    date.getFullYear();

  return `${dd}/${MM}/${yyyy} ${hh}:${mm}`;
}


// ======================================================
// 7. FORMAT GIỜ TIÊM
// ======================================================

function formatTime(value) {
  if (!value) {
    return "-";
  }

  const str = String(value);

  /*
    Backend hiện trả:
    HH:mm

    Nhưng xử lý thêm HH:mm:ss
    để frontend không bị phụ thuộc tuyệt đối.
  */

  const parts = str.split(":");

  if (parts.length >= 2) {
    return `${parts[0]}:${parts[1]}`;
  }

  return str;
}


// ======================================================
// 8. CHUẨN HÓA NGÀY LỌC
// ======================================================

function normalizeFilterDate(value) {
  if (!value) {
    return "";
  }

  const s =
    String(value).trim();


  // yyyy-mm-dd

  if (
    /^\d{4}-\d{2}-\d{2}$/.test(s)
  ) {
    return s;
  }


  // dd/mm/yyyy

  if (
    /^\d{2}\/\d{2}\/\d{4}$/.test(s)
  ) {
    const [dd, mm, yyyy] =
      s.split("/");

    return `${yyyy}-${mm}-${dd}`;
  }


  return s;
}


// ======================================================
// 9. ESCAPE HTML
//
// Tránh dữ liệu từ DB được chèn trực tiếp
// thành HTML không mong muốn.
// ======================================================

function escapeHtml(value) {
  if (
    value === null ||
    value === undefined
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


// ======================================================
// 10. BADGE TRẠNG THÁI NHẮC EMAIL
// ======================================================

function getEmailBadge(status) {

  switch (status) {

    case "DA_GUI":
      return `
        <span class="status-badge st-sent">
          Đã gửi
        </span>
      `;


    case "GUI_LOI":
      return `
        <span class="status-badge st-failed">
          Gửi lỗi
        </span>
      `;


    case "CHUA_GUI":
    default:
      return `
        <span class="status-badge st-none">
          Chưa gửi
        </span>
      `;
  }
}


// ======================================================
// 12. KIỂM TRA CÓ THỂ GỬI NHẮC
//
// Backend vẫn là nơi quyết định cuối cùng.
//
// Frontend chỉ dùng để:
// - hiển thị nút phù hợp
// - UX tốt hơn
// ======================================================

function canSendReminder(item) {

  const emailStatus =
    item.email_trang_thai ||
    "CHUA_GUI";
  const today = new Date();
  const todayString =
    `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

  if (!item.ngay_tiem || item.ngay_tiem <= todayString) {
    return false;
  }

  if (
    item.trang_thai_lich !==
    "DA_DUYET"
  ) {
    return false;
  }

  if (
    emailStatus === "DA_GUI"
  ) {
    return false;
  }


  if (
    !item.email ||
    !String(item.email).trim()
  ) {
    return false;
  }


  return true;
}


// ======================================================
// 13. XÁC ĐỊNH LÝ DO KHÔNG GỬI ĐƯỢC
// ======================================================

function getCannotSendReason(item) {

  const emailStatus =
    item.email_trang_thai ||
    "CHUA_GUI";
  const today = new Date();
  const todayString =
    `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

  if (!item.ngay_tiem || item.ngay_tiem <= todayString) {
    return "Đã đến hoặc qua ngày tiêm";
  }

  if (
    item.trang_thai_lich !==
    "DA_DUYET"
  ) {
    return "Lịch chưa được duyệt";
  }

  if (
    !item.email ||
    !String(item.email).trim()
  ) {
    return "Không có email";
  }


  if (
    emailStatus === "DA_GUI"
  ) {
    return "Đã gửi";
  }


  return "Không thể gửi";
}


// ======================================================
// 14. HIỂN THỊ TRẠNG THÁI LOADING
// ======================================================

function showLoading() {

  if (!reminderBody) {
    return;
  }

  reminderBody.innerHTML = `
    <tr>
      <td
        colspan="9"
        class="empty-row"
      >
        Đang tải dữ liệu...
      </td>
    </tr>
  `;
}


// ======================================================
// 15. HIỂN THỊ TRẠNG THÁI RỖNG
// ======================================================

function showEmpty() {

  if (!reminderBody) {
    return;
  }

  reminderBody.innerHTML = `
    <tr>
      <td
        colspan="9"
        class="empty-row"
      >
        Không có lịch cần nhắc
      </td>
    </tr>
  `;
}


// ======================================================
// 16. HIỂN THỊ LỖI
// ======================================================

function showError(message) {

  if (!reminderBody) {
    return;
  }

  reminderBody.innerHTML = `
    <tr>
      <td
        colspan="9"
        class="empty-row"
      >
        ${escapeHtml(
    message ||
    "Không tải được dữ liệu"
  )}
      </td>
    </tr>
  `;
}


// ======================================================
// 17. LOAD DANH SÁCH NHẮC LỊCH
// ======================================================

async function loadReminders() {

  const params =
    new URLSearchParams();


  // ====================================================
  // LỌC NGÀY
  // ====================================================

  if (
    filterDate &&
    filterDate.value
  ) {

    params.append(
      "date",
      normalizeFilterDate(
        filterDate.value
      )
    );
  }


  // ====================================================
  // LỌC TRẠNG THÁI NHẮC
  //
  // Backend mới dùng:
  // reminderStatus
  //
  // HTML hiện tại vẫn có id:
  // filterSmsStatus
  //
  // ID HTML chưa cần đổi ngay.
  // ====================================================

  if (
    filterSmsStatus &&
    filterSmsStatus.value &&
    filterSmsStatus.value !== "ALL"
  ) {

    params.append(
      "reminderStatus",
      filterSmsStatus.value
    );
  }


  let url =
    `${API_BASE_URL}/nhac-lich/danh-sach`;


  if (params.toString()) {
    url += `?${params.toString()}`;
  }


  try {

    showLoading();


    if (btnReload) {
      btnReload.disabled = true;
    }


    const res = await fetch(
      url,
      {
        method: "GET",
        headers: getHeaders()
      }
    );


    let data = null;


    try {
      data = await res.json();
    } catch {
      data = null;
    }


    if (!res.ok) {

      throw new Error(
        data?.message ||
        "Không tải được danh sách nhắc lịch"
      );
    }


    renderReminderTable(
      Array.isArray(data)
        ? data
        : []
    );

  } catch (error) {

    console.error(
      "Lỗi tải danh sách nhắc lịch:",
      error
    );


    showError(
      error.message ||
      "Không tải được dữ liệu"
    );


    alert(
      error.message ||
      "Lỗi tải dữ liệu"
    );

  } finally {

    if (btnReload) {
      btnReload.disabled = false;
    }
  }
}


// ======================================================
// 18. RENDER DANH SÁCH
// ======================================================

function renderReminderTable(list) {

  if (!reminderBody) {
    return;
  }


  reminderBody.innerHTML = "";


  if (!Array.isArray(list)) {
    showEmpty();
    return;
  }


  if (list.length === 0) {
    showEmpty();
    return;
  }


  list.forEach(
    (item, index) => {

      const tr =
        document.createElement("tr");


      const emailStatus =
        item.email_trang_thai ||
        "CHUA_GUI";

      const canSend =
        canSendReminder(item);


      const cannotReason =
        getCannotSendReason(item);


      const hoTen =
        escapeHtml(
          item.ho_ten || "-"
        );


      const email =
        item.email &&
          String(item.email).trim()

          ? escapeHtml(item.email)

          : "Chưa có email";


      const vaccine =
        escapeHtml(
          item.vaccine || "-"
        );


      const ngayTiem =
        formatDateToDDMMYYYY(
          item.ngay_tiem
        );


      const gioTiem =
        formatTime(
          item.gio_tiem
        );


      const thoiGianNhac =
        emailStatus === "CHUA_GUI"

          ? "-"

          : formatDateTime(
            item.thoi_gian_nhac
          );


      // ==================================================
      // TẠO ROW
      // ==================================================

      tr.innerHTML = `

        <td class="text-center">
          ${index + 1}
        </td>


        <td>
          ${hoTen}
        </td>


        <td class="text-center">
          ${email}
        </td>


        <td>
          ${vaccine}
        </td>


        <td class="text-center">
          ${ngayTiem}
        </td>


        <td class="text-center">
          ${gioTiem}
        </td>


        <td class="text-center">
          ${getEmailBadge(
        emailStatus
      )}
        </td>


        <td class="text-center">
          ${thoiGianNhac}
        </td>


        <td class="text-center">

          ${canSend

          ? `
                <button
                  class="btn btn-success btn-send-reminder"
                  type="button"
                  data-id="${Number(item.id)}"
                >
                  Gửi Gmail
                </button>
              `

          : `
                <button
                  class="btn btn-disabled"
                  type="button"
                  disabled
                  title="${escapeHtml(
            cannotReason
          )}"
                >
                  ${emailStatus === "DA_GUI"
            ? "Đã gửi"
            : "Không gửi"
          }
                </button>
              `
        }

        </td>
      `;


      reminderBody.appendChild(tr);
    }
  );


  // ====================================================
  // EVENT GỬI EMAIL
  // ====================================================

  reminderBody
    .querySelectorAll(
      ".btn-send-reminder[data-id]"
    )
    .forEach((button) => {

      button.addEventListener(
        "click",
        async () => {

          const lichId =
            Number(
              button.dataset.id
            );


          if (
            !Number.isInteger(lichId) ||
            lichId <= 0
          ) {
            alert(
              "Mã lịch tiêm không hợp lệ."
            );

            return;
          }


          await sendReminder(
            lichId,
            button
          );
        }
      );
    });
}


// ======================================================
// 19. GỬI NHẮC LỊCH
// ======================================================

async function sendReminder(
  lichId,
  button = null
) {

  const confirmed =
    confirm(
      "Bạn có chắc muốn gửi email nhắc lịch cho khách hàng này?"
    );


  if (!confirmed) {
    return;
  }


  let oldText = "";


  if (button) {

    oldText =
      button.textContent;

    button.disabled = true;

    button.textContent =
      "Đang gửi...";
  }


  try {

    const res = await fetch(
      `${API_BASE_URL}/nhac-lich/gui/${lichId}`,
      {
        method: "POST",
        headers: getHeaders()
      }
    );

    // Kiểm tra JWT hết hạn bằng file dùng chung
    if (await checkAuthResponse(res)) {
      return;
    }

    let data = null;

    try {
      data = await res.json();
    } catch {
      data = null;
    }


    if (!res.ok) {

      throw new Error(
        data?.message ||
        "Gửi email nhắc lịch thất bại"
      );
    }


    alert(
      data?.message ||
      "Gửi email nhắc lịch thành công"
    );


    /*
      Load lại danh sách để cập nhật:

      CHUA_GUI
          ↓
      DA_GUI

      và cập nhật thoi_gian_nhac.
    */

    await loadReminders();

  } catch (error) {

    console.error(
      "Lỗi gửi email nhắc lịch:",
      error
    );


    alert(
      error.message ||
      "Lỗi gửi email nhắc lịch"
    );


    /*
      Backend có thể đã ghi:
      GUI_LOI

      Vì vậy vẫn tải lại danh sách
      để hiển thị đúng trạng thái.
    */

    await loadReminders();


    if (
      button &&
      document.body.contains(button)
    ) {
      button.disabled = false;

      button.textContent =
        oldText || "Gửi Gmail";
    }
  }
}


// ======================================================
// 20. TẢI LẠI
// ======================================================

if (btnReload) {

  btnReload.addEventListener(
    "click",
    () => {
      loadReminders();
    }
  );
}


// ======================================================
// 21. LỌC THEO NGÀY
// ======================================================

if (filterDate) {

  filterDate.addEventListener(
    "change",
    () => {
      loadReminders();
    }
  );
}


// ======================================================
// 22. LỌC THEO TRẠNG THÁI NHẮC
// ======================================================

if (filterSmsStatus) {

  filterSmsStatus.addEventListener(
    "change",
    () => {
      loadReminders();
    }
  );
}


// ======================================================
// 23. LOAD LẦN ĐẦU
// ======================================================

loadReminders();