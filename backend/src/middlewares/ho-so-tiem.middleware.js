const emailRegex =
    /^[A-Za-z0-9][A-Za-z0-9._%+-]*@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

const fullNameRegex =
    /^[A-Za-zÀ-ỹ]+(?:\s[A-Za-zÀ-ỹ]+)*$/;

const phoneRegex =
    /^0\d{9}$/;

const addressRegex =
    /^[A-Za-zÀ-ỹ0-9](?:[A-Za-zÀ-ỹ0-9\s,./-]{3,98})[A-Za-zÀ-ỹ0-9]$/;

// 1. Kiểm tra giá trị rỗng
function isEmpty(value) {
    return (
        value === undefined ||
        value === null ||
        value.toString().trim() === ""
    );
}

// 2. Kiểm tra định dạng YYYY-MM-DD
function isValidDateFormat(dateStr) {
    if (
        typeof dateStr !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)
    ) {
        return false;
    }

    const [year, month, day] =
        dateStr.split("-").map(Number);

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

// 3. Lấy ngày hiện tại YYYY-MM-DD
function getTodayString() {
    const now = new Date();

    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");

    return `${y}-${m}-${d}`;
}

// 4. Chuẩn hóa chuỗi có thể NULL
function normalizeNullableString(value) {
    if (
        value === undefined ||
        value === null
    ) {
        return null;
    }

    const trimmed = value.toString().trim();

    return trimmed === "" ? null : trimmed;
}

// 5. Chuẩn hóa ngày tháng
function normalizeDateOnly(value) {
    if (!value) {
        return null;
    }

    if (value instanceof Date) {
        if (isNaN(value.getTime())) {
            return null;
        }

        const year = value.getFullYear();
        const month = String(
            value.getMonth() + 1
        ).padStart(2, "0");

        const day = String(
            value.getDate()
        ).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }

    const str = String(value).trim();

    // YYYY-MM-DD hoặc datetime bắt đầu bằng YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
        return str.substring(0, 10);
    }

    // DD/MM/YYYY
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(str)) {
        const [dd, mm, yyyy] = str.split("/");
        return `${yyyy}-${mm}-${dd}`;
    }

    const d = new Date(str);

    if (!isNaN(d.getTime())) {
        const year = d.getFullYear();
        const month = String(
            d.getMonth() + 1
        ).padStart(2, "0");

        const day = String(
            d.getDate()
        ).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }

    return null;
}

function getAuthInfo(req) {
    const role = String(
        req.user?.vai_tro || ""
    ).trim();

    const currentUserId = Number(
        req.user?.id
    );

    return {
        role,
        currentUserId
    };
}
function canAccessOwnProfileOrAdmin(
    req,
    targetUserId
) {
    const {
        role,
        currentUserId
    } = getAuthInfo(req);

    if (role === "ADMIN") {
        return true;
    }

    if (role !== "KHACH_HANG") {
        return false;
    }

    if (
        !Number.isInteger(currentUserId) ||
        currentUserId <= 0
    ) {
        return false;
    }

    return (
        currentUserId === Number(targetUserId)
    );
}

// 3. Kiểm tra nhân viên y tế
function isMedicalStaff(req) {
    const {
        role,
        currentUserId
    } = getAuthInfo(req);

    return (
        role === "NHAN_VIEN_Y_TE" &&
        Number.isInteger(currentUserId) &&
        currentUserId > 0
    );
}

// 4. Phân quyền xem lịch sử tiêm
function canViewVaccinationHistory(
    req,
    targetUserId
) {
    const {
        role,
        currentUserId
    } = getAuthInfo(req);

    if (
        !Number.isInteger(currentUserId) ||
        currentUserId <= 0
    ) {
        return false;
    }

    const targetId = Number(targetUserId);

    if (
        !Number.isInteger(targetId) ||
        targetId <= 0
    ) {
        return false;
    }

    if (role === "ADMIN") {
        return true;
    }

    if (role === "NHAN_VIEN_Y_TE") {
        return true;
    }

    if (role === "KHACH_HANG") {
        return currentUserId === targetId;
    }

    return false;
}

function validateProfilePayload(payload) {
    const hoTen = normalizeNullableString(
        payload.ho_ten
    );

    const ngaySinh =
        typeof payload.ngay_sinh === "string"
            ? payload.ngay_sinh
            : null;
    const gioiTinh = normalizeNullableString(
        payload.gioi_tinh
    );

    const soDienThoai = normalizeNullableString(
        payload.so_dien_thoai
    );

    const emailRaw =
        payload.email === undefined ||
            payload.email === null
            ? ""
            : payload.email.toString();

    const email = emailRaw.trim();

    const diaChi = normalizeNullableString(
        payload.dia_chi
    );
    // 1. HỌ TÊN

    if (isEmpty(hoTen)) {
        return {
            ok: false,
            message: "Vui lòng nhập họ tên"
        };
    }

    if (hoTen !== hoTen.trim()) {
        return {
            ok: false,
            message:
                "Họ tên không được có khoảng trắng ở đầu hoặc cuối"
        };
    }

    if (
        hoTen.length < 2 ||
        hoTen.length > 50
    ) {
        return {
            ok: false,
            message: "Họ tên phải từ 2 đến 50 ký tự"
        };
    }

    if (!fullNameRegex.test(hoTen)) {
        return {
            ok: false,
            message:
                "Họ tên không được chứa số hoặc ký tự đặc biệt"
        };
    }
    // 2. NGÀY SINH

    if (
        !ngaySinh ||
        !isValidDateFormat(ngaySinh)
    ) {
        return {
            ok: false,
            message: "Ngày sinh không hợp lệ"
        };
    }

    if (ngaySinh > getTodayString()) {
        return {
            ok: false,
            message:
                "Ngày sinh không được lớn hơn ngày hiện tại"
        };
    }
    // KIỂM TRA ĐỘ TUỔI TỪ ĐỦ 18 ĐẾN 100

    const [birthYear, birthMonth, birthDay] =
        ngaySinh.split("-").map(Number);

    const [todayYear, todayMonth, todayDay] =
        getTodayString().split("-").map(Number);

    let age = todayYear - birthYear;

    if (
        todayMonth < birthMonth ||
        (todayMonth === birthMonth && todayDay < birthDay)
    ) {
        age--;
    }

    if (age < 18) {
        return {
            ok: false,
            message: "Bạn phải đủ 18 tuổi để cập nhật thông tin cá nhân"
        };
    }

    if (age > 100) {
        return {
            ok: false,
            message: "Tuổi không được vượt quá 100"
        };
    }
    // 3. GIỚI TÍNH
    if (isEmpty(gioiTinh)) {
        return {
            ok: false,
            message: "Vui lòng chọn giới tính"
        };
    }

    if (
        !["Nam", "Nữ"].includes(gioiTinh)
    ) {
        return {
            ok: false,
            message: "Giới tính không hợp lệ"
        };
    }
    // 4. SỐ ĐIỆN THOẠI

    if (isEmpty(soDienThoai)) {
        return {
            ok: false,
            message: "Vui lòng nhập số điện thoại"
        };
    }

    if (soDienThoai !== soDienThoai.trim()) {
        return {
            ok: false,
            message:
                "Số điện thoại không được có khoảng trắng ở đầu hoặc cuối"
        };
    }

    if (!phoneRegex.test(soDienThoai)) {
        return {
            ok: false,
            message:
                "Số điện thoại phải gồm 10 chữ số và bắt đầu bằng số 0"
        };
    }
    // 5. EMAIL

    if (isEmpty(email)) {
        return {
            ok: false,
            message: "Vui lòng nhập email"
        };
    }

    if (emailRaw !== emailRaw.trim()) {
        return {
            ok: false,
            message:
                "Email không được có khoảng trắng ở đầu hoặc cuối"
        };
    }

    if (email.length > 100) {
        return {
            ok: false,
            message:
                "Email không được vượt quá 100 ký tự"
        };
    }

    if (
        /^[^A-Za-z0-9]/.test(email) ||
        /[^A-Za-z0-9]$/.test(email)
    ) {
        return {
            ok: false,
            message:
                "Email không được bắt đầu hoặc kết thúc bằng ký tự đặc biệt"
        };
    }

    if (!emailRegex.test(email)) {
        return {
            ok: false,
            message: "Email không hợp lệ"
        };
    }
    // 6. ĐỊA CHỈ
    if (isEmpty(diaChi)) {
        return {
            ok: false,
            message: "Vui lòng nhập địa chỉ"
        };
    }

    if (diaChi !== diaChi.trim()) {
        return {
            ok: false,
            message:
                "Địa chỉ không được có khoảng trắng ở đầu hoặc cuối"
        };
    }

    if (
        diaChi.length < 5 ||
        diaChi.length > 100
    ) {
        return {
            ok: false,
            message:
                "Địa chỉ phải từ 5 đến 100 ký tự"
        };
    }

    if (!addressRegex.test(diaChi)) {
        return {
            ok: false,
            message:
                "Địa chỉ chỉ được chứa chữ, số và các dấu , . / -; không được ở đầu hoặc cuối"
        };
    }
    // KHÔNG CHO ĐỊA CHỈ CHỈ TOÀN CHỮ SỐ

    if (/^\d+$/.test(diaChi)) {
        return {
            ok: false,
            message: "Địa chỉ không được chỉ chứa toàn chữ số"
        };
    }
    return {
        ok: true,
        data: {
            ho_ten: hoTen,
            ngay_sinh: ngaySinh,
            gioi_tinh: gioiTinh,
            so_dien_thoai: soDienThoai,
            email,
            dia_chi: diaChi
        }
    };
}

module.exports = {
    emailRegex,
    fullNameRegex,
    phoneRegex,
    addressRegex,
    isEmpty,
    isValidDateFormat,
    getTodayString,
    normalizeNullableString,
    normalizeDateOnly,
    getAuthInfo,
    canAccessOwnProfileOrAdmin,
    isMedicalStaff,
    canViewVaccinationHistory,
    validateProfilePayload
};
