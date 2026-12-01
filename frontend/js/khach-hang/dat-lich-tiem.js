const API_BASE_URL = "http://localhost:3000/api";

const user = JSON.parse(localStorage.getItem("user") || "null");
if (!user || !localStorage.getItem("token")) {
  alert("Bạn chưa đăng nhập! Vui lòng đăng nhập để đặt lịch tiêm.");
  window.top.location.href = new URL(
    "../common/dangnhap.html",
    window.location.href
  ).href;
}

const formDatLich = document.getElementById("formDatLich");
const inputHoTen = document.getElementById("hoTen");
const inputSoDienThoai = document.getElementById("soDienThoai");
const inputNgaySinhNguoiTiem = document.getElementById("ngaySinhNguoiTiem");
const selectGioiTinhNguoiTiem = document.getElementById("gioiTinhNguoiTiem");
const inputEmailNguoiTiem = document.getElementById("emailNguoiTiem");
const inputNgayTiem = document.getElementById("ngayTiem");
const inputGioTiem = document.getElementById("gioTiem");
const selectCoSoTiem = document.getElementById("coSoTiem");
const selectLoaiVaccine = document.getElementById("loaiVaccine");
const selectMoiQuanHe = document.getElementById("moiQuanHe");
const inputGhiChu = document.getElementById("ghiChu");

// ===============================
// REGEX / CẤU HÌNH
// ===============================

const fullNameRegex = /^[A-Za-zÀ-ỹ]+(?:\s[A-Za-zÀ-ỹ]+)*$/;
const phoneRegex = /^0\d{9}$/;
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const noteRegex = /^[A-Za-zÀ-ỹ0-9\s,.;:/()\-]*$/;

const MAX_NOTE_LENGTH = 200;

// ===============================
// LƯU THÔNG TIN BẢN THÂN
// ===============================

let thongTinBanThan = {
  ho_ten: "",
  so_dien_thoai: "",
  ngay_sinh: "",
  gioi_tinh: "",
  email: ""
};

// ===============================
// HÀM DÙNG CHUNG
// ===============================

function isEmpty(value) {
  return !value || value.toString().trim() === "";
}

function getTodayString() {
  const now = new Date();

  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(now.getDate()).padStart(2, "0")}`;
}

function getMaxBookingDateString(days = 30) {
  const now = new Date();

  now.setDate(now.getDate() + days);

  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(now.getDate()).padStart(2, "0")}`;
}

function normalizeDate(value) {
  if (!value) return "";

  const str = String(value);

  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.substring(0, 10);
  }

  return "";
}
function isValidRealDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] =
    value.split("-").map(Number);

  if (year < 1) return false;

  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(0, 0, 0, 0);

  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}
// ===============================
// AUTH HEADER
// ===============================

function getAuthHeaders(hasJsonBody = false) {
  const token = localStorage.getItem("token");

  const headers = {
    Authorization: `Bearer ${token || ""}`
  };

  if (hasJsonBody) {
    headers["Content-Type"] = "application/json";
  }

  return headers;
}

// ===============================
// ĐIỀN THÔNG TIN BẢN THÂN
// ===============================

function dienThongTinBanThan() {
  inputHoTen.value = thongTinBanThan.ho_ten || "";
  inputSoDienThoai.value = thongTinBanThan.so_dien_thoai || "";
  inputNgaySinhNguoiTiem.value = thongTinBanThan.ngay_sinh || "";
  selectGioiTinhNguoiTiem.value = thongTinBanThan.gioi_tinh || "";
  inputEmailNguoiTiem.value = thongTinBanThan.email || "";

  clearError(inputHoTen);
  clearError(inputSoDienThoai);
  clearError(inputNgaySinhNguoiTiem);
  clearError(selectGioiTinhNguoiTiem);
  clearError(inputEmailNguoiTiem);
}

// ===============================
// CHUYỂN SANG ĐẶT CHO NGƯỜI THÂN
// ===============================

function dienThongTinNguoiThan() {
  // Thông tin thuộc về người được tiêm phải nhập lại
  inputHoTen.value = "";
  inputNgaySinhNguoiTiem.value = "";
  selectGioiTinhNguoiTiem.value = "";
  inputEmailNguoiTiem.value = "";

  // SĐT là SĐT liên hệ của lịch tiêm
  // Mặc định giữ SĐT của người đang đăng nhập
  inputSoDienThoai.value =
    thongTinBanThan.so_dien_thoai || "";

  clearError(inputHoTen);
  clearError(inputSoDienThoai);
  clearError(inputNgaySinhNguoiTiem);
  clearError(selectGioiTinhNguoiTiem);
  clearError(inputEmailNguoiTiem);
}

// ===============================
// LOAD THÔNG TIN CÁ NHÂN
// ===============================

async function loadThongTinCaNhan() {
  const nguoiDungId = user.id;

  try {
    const res = await fetch(
      `${API_BASE_URL}/profile/${nguoiDungId}`,
      {
        headers: getAuthHeaders()
      }
    );

    if (!res.ok) {
      throw new Error("Không tải được thông tin cá nhân");
    }

    const profile = await res.json();

    thongTinBanThan = {
      ho_ten:
        profile.ho_ten ||
        user.ho_ten ||
        user.ten_dang_nhap ||
        "",

      so_dien_thoai:
        profile.so_dien_thoai ||
        user.so_dien_thoai ||
        "",

      ngay_sinh:
        normalizeDate(profile.ngay_sinh) ||
        normalizeDate(user.ngay_sinh) ||
        "",

      gioi_tinh:
        profile.gioi_tinh ||
        user.gioi_tinh ||
        "",

      email:
        profile.email ||
        user.email ||
        ""
    };

    if (selectMoiQuanHe) {
      selectMoiQuanHe.value = "Bản thân";
    }

    dienThongTinBanThan();

  } catch (err) {
    console.warn(
      "Không lấy được hồ sơ cá nhân, dùng dữ liệu localStorage:",
      err
    );

    thongTinBanThan = {
      ho_ten:
        user.ho_ten ||
        user.ten_dang_nhap ||
        "",

      so_dien_thoai:
        user.so_dien_thoai ||
        "",

      ngay_sinh:
        normalizeDate(user.ngay_sinh),

      gioi_tinh:
        user.gioi_tinh ||
        "",

      email:
        user.email ||
        ""
    };

    if (selectMoiQuanHe) {
      selectMoiQuanHe.value = "Bản thân";
    }

    dienThongTinBanThan();
  }
}

// ===============================
// XỬ LÝ THAY ĐỔI MỐI QUAN HỆ
// ===============================

if (selectMoiQuanHe) {
  selectMoiQuanHe.addEventListener(
    "change",
    () => {
      if (
        selectMoiQuanHe.value === "Bản thân"
      ) {
        dienThongTinBanThan();
      } else {
        dienThongTinNguoiThan();
      }
    }
  );
}

// ===============================
// NGÀY GIỜ
// ===============================

function isValidWorkingHour(timeValue) {
  if (
    typeof timeValue !== "string" ||
    !/^\d{2}:\d{2}$/.test(timeValue)
  ) {
    return false;
  }

  const [hour, minute] = timeValue.split(":").map(Number);

  if (hour > 23 || minute > 59) {
    return false;
  }

  const totalMinutes = hour * 60 + minute;

  const morning =
    totalMinutes >= 7 * 60 &&
    totalMinutes <= 11 * 60;

  const afternoon =
    totalMinutes >= 13 * 60 &&
    totalMinutes <= 16 * 60 + 30;

  return morning || afternoon;
}
// ===============================
// HIỂN THỊ LỖI
// ===============================

function showError(input, message) {
  const formGroup =
    input.closest(".form-group");

  const errorEl =
    formGroup?.querySelector(
      `.error-message[data-for="${input.id}"]`
    );

  if (errorEl) {
    errorEl.textContent = message;
  }

  input.classList.add("input-error");
}

function clearError(input) {
  if (!input) return;

  const formGroup =
    input.closest(".form-group");

  const errorEl =
    formGroup?.querySelector(
      `.error-message[data-for="${input.id}"]`
    );

  if (errorEl) {
    errorEl.textContent = "";
  }

  input.classList.remove("input-error");
}

// ===============================
// GIỚI HẠN NGÀY
// ===============================

if (inputNgayTiem) {
  inputNgayTiem.min = getMaxBookingDateString(1);
  inputNgayTiem.max = getMaxBookingDateString(30);
}

if (inputNgaySinhNguoiTiem) {
  inputNgaySinhNguoiTiem.max =
    getTodayString();
}

// ===============================
// VALIDATE HỌ TÊN
// ===============================

function validateHoTen() {
  const value =
    inputHoTen.value;

  if (isEmpty(value)) {
    showError(
      inputHoTen,
      "Vui lòng nhập họ và tên người được tiêm."
    );

    return false;
  }

  if (value !== value.trim()) {
    showError(
      inputHoTen,
      "Họ và tên không được có khoảng trắng ở đầu hoặc cuối."
    );

    return false;
  }

  if (
    value.trim().length < 2 ||
    value.trim().length > 50
  ) {
    showError(
      inputHoTen,
      "Họ và tên phải từ 2 đến 50 ký tự."
    );

    return false;
  }

  if (
    !fullNameRegex.test(
      value.trim()
    )
  ) {
    showError(
      inputHoTen,
      "Họ và tên không được chứa số hoặc ký tự đặc biệt."
    );

    return false;
  }

  clearError(inputHoTen);

  return true;
}

// ===============================
// VALIDATE SỐ ĐIỆN THOẠI
// ===============================

function validateSoDienThoai() {
  const value =
    inputSoDienThoai.value;

  if (isEmpty(value)) {
    showError(
      inputSoDienThoai,
      "Vui lòng nhập số điện thoại liên hệ."
    );

    return false;
  }

  if (
    !phoneRegex.test(
      value.trim()
    )
  ) {
    showError(
      inputSoDienThoai,
      "Số điện thoại phải gồm 10 chữ số và bắt đầu bằng số 0."
    );

    return false;
  }

  clearError(inputSoDienThoai);

  return true;
}

// ===============================
// VALIDATE NGÀY SINH
// ===============================

function validateNgaySinhNguoiTiem() {
  const value = inputNgaySinhNguoiTiem.value;

  // 1. Bắt buộc nhập
  if (isEmpty(value)) {
    showError(
      inputNgaySinhNguoiTiem,
      "Vui lòng chọn ngày sinh người được tiêm."
    );
    return false;
  }

  // 2. Kiểm tra định dạng, ngày thực tế và năm nhuận
  if (!isValidRealDate(value)) {
    showError(
      inputNgaySinhNguoiTiem,
      "Ngày sinh không hợp lệ."
    );
    return false;
  }

  const today = getTodayString();

  // 3. Không cho chọn ngày trong tương lai
  if (value > today) {
    showError(
      inputNgaySinhNguoiTiem,
      "Ngày sinh không được lớn hơn ngày hiện tại."
    );
    return false;
  }

  // 4. Kiểm tra tuổi từ 0 đến 100
  const [birthYear, birthMonth, birthDay] =
    value.split("-").map(Number);

  const now = new Date();

  let age = now.getFullYear() - birthYear;

  if (
    now.getMonth() + 1 < birthMonth ||
    (
      now.getMonth() + 1 === birthMonth &&
      now.getDate() < birthDay
    )
  ) {
    age--;
  }

  if (age > 100) {
    showError(
      inputNgaySinhNguoiTiem,
      "Tuổi người được tiêm không được vượt quá 100 tuổi."
    );
    return false;
  }

  clearError(inputNgaySinhNguoiTiem);
  return true;
}
// ===============================
// VALIDATE GIỚI TÍNH
// ===============================

function validateGioiTinhNguoiTiem() {
  if (
    isEmpty(
      selectGioiTinhNguoiTiem.value
    )
  ) {
    showError(
      selectGioiTinhNguoiTiem,
      "Vui lòng chọn giới tính người được tiêm."
    );

    return false;
  }

  clearError(
    selectGioiTinhNguoiTiem
  );

  return true;
}

// ===============================
// VALIDATE EMAIL
// ===============================

function validateEmailNguoiTiem() {
  const value =
    inputEmailNguoiTiem.value.trim();

  if (isEmpty(value)) {
    clearError(
      inputEmailNguoiTiem
    );

    return true;
  }

  if (
    !emailRegex.test(value)
  ) {
    showError(
      inputEmailNguoiTiem,
      "Email không đúng định dạng."
    );

    return false;
  }

  clearError(
    inputEmailNguoiTiem
  );

  return true;
}

// ===============================
// VALIDATE NGÀY TIÊM
// ===============================

function validateNgayTiem() {
  const value = inputNgayTiem.value;

  if (isEmpty(value)) {
    showError(inputNgayTiem, "Vui lòng chọn ngày tiêm mong muốn.");
    return false;
  }

  if (!isValidRealDate(value)) {
    showError(inputNgayTiem, "Ngày tiêm không hợp lệ.");
    return false;
  }

  if (value <= getTodayString()) {
    showError(
      inputNgayTiem,
      "Vui lòng đặt lịch tiêm trước ít nhất 1 ngày. Không thể đặt lịch trong ngày hiện tại."
    );

    return false;
  }

  if (value > getMaxBookingDateString(30)) {
    showError(
      inputNgayTiem,
      "Chỉ được đặt lịch trong vòng 30 ngày tới."
    );
    return false;
  }

  clearError(inputNgayTiem);
  return true;
}

// ===============================
// VALIDATE GIỜ TIÊM
// ===============================

function validateGioTiem() {
  const value = inputGioTiem.value;

  if (isEmpty(value)) {
    showError(inputGioTiem, "Vui lòng chọn giờ tiêm mong muốn.");
    return false;
  }

  if (!isValidWorkingHour(value)) {
    showError(
      inputGioTiem,
      "Chỉ nhận lịch từ 07:00–11:00 hoặc 13:00–16:30."
    );
    return false;
  }

  const ngayTiem = inputNgayTiem.value;

  if (!isValidRealDate(ngayTiem)) {
    showError(
      inputGioTiem,
      "Vui lòng chọn ngày tiêm hợp lệ trước."
    );
    return false;
  }

  if (
    ngayTiem <= getTodayString() ||
    ngayTiem > getMaxBookingDateString(30)
  ) {
    showError(
      inputGioTiem,
      "Ngày tiêm nằm ngoài phạm vi đặt lịch."
    );
    return false;
  }

  clearError(inputGioTiem);
  return true;
}
// ===============================
// VALIDATE CƠ SỞ
// ===============================

function validateCoSoTiem() {
  if (
    isEmpty(
      selectCoSoTiem.value
    )
  ) {
    showError(
      selectCoSoTiem,
      "Vui lòng chọn cơ sở tiêm."
    );

    return false;
  }

  clearError(selectCoSoTiem);

  return true;
}

// ===============================
// VALIDATE VACCINE
// ===============================

function validateLoaiVaccine() {
  if (
    isEmpty(
      selectLoaiVaccine.value
    )
  ) {
    showError(
      selectLoaiVaccine,
      "Vui lòng chọn loại vaccine hoặc gói vaccine."
    );

    return false;
  }

  clearError(
    selectLoaiVaccine
  );

  return true;
}

// ===============================
// VALIDATE MỐI QUAN HỆ
// ===============================

function validateMoiQuanHe() {
  if (
    isEmpty(
      selectMoiQuanHe.value
    )
  ) {
    showError(
      selectMoiQuanHe,
      "Vui lòng chọn mối quan hệ."
    );

    return false;
  }

  clearError(
    selectMoiQuanHe
  );

  return true;
}

// ===============================
// VALIDATE GHI CHÚ
// ===============================

function validateGhiChu() {
  const value =
    inputGhiChu.value;

  if (isEmpty(value)) {
    clearError(inputGhiChu);

    return true;
  }

  if (
    value !== value.trim()
  ) {
    showError(
      inputGhiChu,
      "Ghi chú không được có khoảng trắng ở đầu hoặc cuối."
    );

    return false;
  }

  if (
    value.trim().length >
    MAX_NOTE_LENGTH
  ) {
    showError(
      inputGhiChu,
      `Ghi chú không được vượt quá ${MAX_NOTE_LENGTH} ký tự.`
    );

    return false;
  }

  if (
    !noteRegex.test(
      value.trim()
    )
  ) {
    showError(
      inputGhiChu,
      "Ghi chú chứa ký tự không hợp lệ."
    );

    return false;
  }

  clearError(inputGhiChu);

  return true;
}

// ===============================
// VALIDATE TOÀN FORM
// ===============================

function validateForm() {
  return (
    validateHoTen() &&
    validateSoDienThoai() &&
    validateNgaySinhNguoiTiem() &&
    validateGioiTinhNguoiTiem() &&
    validateEmailNguoiTiem() &&
    validateNgayTiem() &&
    validateGioTiem() &&
    validateCoSoTiem() &&
    validateLoaiVaccine() &&
    validateMoiQuanHe() &&
    validateGhiChu()
  );
}

// ===============================
// VALIDATE KHI NHẬP
// ===============================

[
  [
    inputHoTen,
    validateHoTen
  ],

  [
    inputSoDienThoai,
    validateSoDienThoai
  ],

  [
    inputNgaySinhNguoiTiem,
    validateNgaySinhNguoiTiem
  ],

  [
    selectGioiTinhNguoiTiem,
    validateGioiTinhNguoiTiem
  ],

  [
    inputEmailNguoiTiem,
    validateEmailNguoiTiem
  ],

  [
    inputNgayTiem,
    validateNgayTiem
  ],

  [
    inputGioTiem,
    validateGioTiem
  ],

  [
    selectCoSoTiem,
    validateCoSoTiem
  ],

  [
    selectLoaiVaccine,
    validateLoaiVaccine
  ],

  [
    selectMoiQuanHe,
    validateMoiQuanHe
  ],

  [
    inputGhiChu,
    validateGhiChu
  ]

].forEach(
  ([el, fn]) => {

    if (!el) return;

    el.addEventListener(
      "input",
      () => {
        if (
          el.value.trim()
        ) {
          fn();
        } else {
          clearError(el);
        }
      }
    );

    el.addEventListener(
      "change",
      fn
    );

    el.addEventListener(
      "blur",
      fn
    );
  }
);
if (inputNgayTiem && inputGioTiem) {
  inputNgayTiem.addEventListener("change", () => {
    if (inputGioTiem.value) {
      validateGioTiem();
    }
  });
}
// ===============================
// LOAD VACCINE THEO CƠ SỞ
// ===============================

async function loadVaccineOptions(coSoId) {
  // Reset danh sách vaccine
  selectLoaiVaccine.innerHTML =
    `<option value="">-- Chọn loại vaccine / gói --</option>`;

  // Chưa chọn cơ sở thì chưa được chọn vaccine
  if (!coSoId) {
    selectLoaiVaccine.disabled = true;
    return;
  }

  selectLoaiVaccine.disabled = true;

  try {
    const res = await fetch(
      `${API_BASE_URL}/lo-vaccine?co_so_id=${coSoId}`
    );

    if (!res.ok) {
      throw new Error(
        "Không tải được danh sách vaccine của cơ sở"
      );
    }

    const data = await res.json();

    const today = getTodayString();

    // Lọc các lô thực sự còn sử dụng được
    const usableLots = data.filter((lot) => {
      const hanSuDung = normalizeDate(
        lot.han_su_dung
      );

      return (
        lot.trang_thai === "DANG_SU_DUNG" &&
        Number(lot.so_luong_con) > 0 &&
        hanSuDung &&
        hanSuDung >= today
      );
    });

    // Một vaccine có thể có nhiều lô tại cùng cơ sở.
    // Dropdown chỉ hiển thị vaccine 1 lần.
    const vaccineMap = new Map();

    usableLots.forEach((lot) => {
      const vaccineId = Number(
        lot.vaccine_id
      );

      if (!vaccineMap.has(vaccineId)) {
        vaccineMap.set(vaccineId, {
          id: vaccineId,
          ten_vaccine: lot.ten_vaccine
        });
      }
    });

    const vaccines = Array.from(
      vaccineMap.values()
    );

    if (vaccines.length === 0) {
      selectLoaiVaccine.innerHTML =
        `<option value="">-- Cơ sở hiện không có vaccine khả dụng --</option>`;

      selectLoaiVaccine.disabled = true;

      return;
    }

    vaccines.forEach((vaccine) => {
      const option =
        document.createElement("option");

      option.value = vaccine.id;

      option.textContent =
        vaccine.ten_vaccine;

      selectLoaiVaccine.appendChild(
        option
      );
    });

    selectLoaiVaccine.disabled = false;

  } catch (err) {
    console.error(
      "Lỗi load vaccine theo cơ sở:",
      err
    );

    selectLoaiVaccine.innerHTML =
      `<option value="">-- Không tải được vaccine --</option>`;

    selectLoaiVaccine.disabled = true;
  }
}

// ===============================
// ĐỔI CƠ SỞ → LOAD LẠI VACCINE
// ===============================

if (selectCoSoTiem) {
  selectCoSoTiem.addEventListener(
    "change",
    async () => {
      const coSoId =
        selectCoSoTiem.value;

      // Xóa vaccine đã chọn của cơ sở trước
      selectLoaiVaccine.value = "";

      clearError(selectLoaiVaccine);

      await loadVaccineOptions(
        coSoId
      );
    }
  );
}

// ===============================
// GỬI YÊU CẦU ĐẶT LỊCH
// ===============================

async function datLichTiem(payload) {
  const res = await fetch(
    `${API_BASE_URL}/lich`,
    {
      method: "POST",

      headers:
        getAuthHeaders(true),

      body:
        JSON.stringify(payload)
    }
  );

  const data =
    await res
      .json()
      .catch(() => null);

  if (!res.ok) {
    throw new Error(
      data?.message ||
      "Đặt lịch thất bại"
    );
  }

  return data;
}

// ===============================
// SUBMIT FORM ĐẶT LỊCH
// ===============================

if (formDatLich) {
  formDatLich.addEventListener(
    "submit",
    async (e) => {

      e.preventDefault();

      if (
        !validateForm()
      ) {
        return;
      }

      // Ghi chú chỉ lưu đúng nội dung
      // người dùng nhập.
      // SĐT, email, cơ sở, mối quan hệ
      // đã có cột riêng nên không nhét
      // thêm vào ghi_chu.
      const data = {
        nguoi_dung_id:
          user.id,

        ho_ten:
          inputHoTen.value.trim(),

        so_dien_thoai:
          inputSoDienThoai.value.trim(),

        ngay_sinh_nguoi_tiem:
          inputNgaySinhNguoiTiem.value,

        gioi_tinh_nguoi_tiem:
          selectGioiTinhNguoiTiem.value,

        email_nguoi_tiem:
          inputEmailNguoiTiem.value.trim() ||
          null,

        vaccine:
          selectLoaiVaccine.options[
            selectLoaiVaccine.selectedIndex
          ].text,

        vaccine_id:
          Number(
            selectLoaiVaccine.value
          ),

        moi_quan_he:
          selectMoiQuanHe.value,

        ngay_tiem:
          inputNgayTiem.value,

        gio_tiem:
          inputGioTiem.value,

        co_so_id:
          Number(
            selectCoSoTiem.value
          ),

        ghi_chu:
          inputGhiChu.value.trim() ||
          null
      };

      console.log(
        "DỮ LIỆU ĐẶT LỊCH:",
        data
      );

      const submitBtn =
        formDatLich.querySelector(
          "button[type='submit']"
        );

      const oldText =
        submitBtn.innerHTML;

      submitBtn.disabled = true;

      submitBtn.innerHTML =
        `<span class="material-symbols-rounded">hourglass_top</span><span>Đang xử lý...</span>`;

      try {
        const result =
          await datLichTiem(
            data
          );

        alert(
          result.message ||
          "Đặt lịch tiêm thành công! Vui lòng chờ duyệt."
        );

        window.location.href = "lich-tiem.html";

      } catch (err) {

        console.error(
          "Lỗi đặt lịch:",
          err
        );

        alert(
          "Không thể đặt lịch tiêm.\n" +
          err.message
        );

      } finally {

        submitBtn.disabled =
          false;

        submitBtn.innerHTML =
          oldText;
      }
    }
  );
}

// ===============================
// KHỞI TẠO
// ===============================

document.addEventListener(
  "DOMContentLoaded",
  async () => {

    await loadThongTinCaNhan();

    // Chưa chọn cơ sở thì chưa cho chọn vaccine
    selectLoaiVaccine.innerHTML =
      `<option value="">-- Vui lòng chọn cơ sở trước --</option>`;

    selectLoaiVaccine.disabled = true;

    // Nếu HTML đã có sẵn cơ sở được chọn
    // thì load vaccine của cơ sở đó
    if (selectCoSoTiem.value) {
      await loadVaccineOptions(
        selectCoSoTiem.value
      );
    }
  }
);