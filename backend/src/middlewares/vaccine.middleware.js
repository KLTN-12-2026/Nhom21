const {
    deleteImageFile
} = require("./vaccine-upload.middleware");

const nameRegex =
    /^(?![.,-])[A-Za-zÀ-ỹ0-9\s.,()+-]{2,100}(?<![.,-])$/;

const diseaseRegex =
    /^(?![.,-])[A-Za-zÀ-ỹ0-9\s,()+-]{2,150}(?<![.,-])$/;

const supplierRegex =
    /^(?![.,-])[A-Za-zÀ-ỹ0-9\s.,()-]{2,100}(?<![.,-])$/;

const descriptionRegex =
    /^[A-Za-zÀ-ỹ0-9\s.,:;()*/-]*$/;

const ALLOWED_DOI_TUONG = [
    "TRE_EM",
    "NGUOI_LON",
    "CA_HAI"
];

const countryRegex = /^[\p{L}\p{M}]+(?: [\p{L}\p{M}]+)*$/u;
function isEmpty(value) {
    return (
        value === undefined ||
        value === null ||
        value.toString().trim() === ""
    );
}

function isValidId(id) {
    const value = Number(id);

    return (
        Number.isInteger(value) &&
        value > 0
    );
}

function requireAdmin(req, res, next) {
    const role = req.headers["x-role"];

    if (role !== "ADMIN") {
        return res.status(403).json({
            message: "Bạn không có quyền thực hiện chức năng này"
        });
    }

    next();
}

function validateVaccinePayload(body) {
    let {
        ten_vaccine,
        phong_benh,
        loai_doi_tuong,
        nuoc_sx,
        nha_cung_cap,
        mo_ta,
        noi_dung_chi_tiet,
        nguon_tham_khao
    } = body;

    ten_vaccine =
        (ten_vaccine || "").toString();

    phong_benh =
        (phong_benh || "").toString();

    loai_doi_tuong =
        (loai_doi_tuong || "").toString();

    nuoc_sx =
        (nuoc_sx || "").toString();

    nha_cung_cap =
        (nha_cung_cap || "").toString();

    mo_ta =
        (mo_ta || "").toString();

    noi_dung_chi_tiet =
        (noi_dung_chi_tiet ?? "").toString();

    nguon_tham_khao =
        (nguon_tham_khao ?? "").toString();


    if (isEmpty(ten_vaccine)) {
        return {
            ok: false,
            message: "Tên vaccine là bắt buộc"
        };
    }

    if (ten_vaccine !== ten_vaccine.trim()) {
        return {
            ok: false,
            message:
                "Tên vaccine không được có khoảng trắng ở đầu hoặc cuối"
        };
    }

    if (!nameRegex.test(ten_vaccine.trim())) {
        return {
            ok: false,
            message:
                "Tên vaccine phải từ 2-100 ký tự và không được bắt đầu/kết thúc bằng . , -"
        };
    }

    if (isEmpty(phong_benh)) {
        return {
            ok: false,
            message: "Phòng bệnh là bắt buộc"
        };
    }

    if (phong_benh !== phong_benh.trim()) {
        return {
            ok: false,
            message:
                "Phòng bệnh không được có khoảng trắng ở đầu hoặc cuối"
        };
    }

    if (!diseaseRegex.test(phong_benh.trim())) {
        return {
            ok: false,
            message:
                "Phòng bệnh phải từ 2-150 ký tự và không được bắt đầu/kết thúc bằng . , -"
        };
    }

    if (isEmpty(loai_doi_tuong)) {
        loai_doi_tuong = "CA_HAI";
    }

    if (!ALLOWED_DOI_TUONG.includes(loai_doi_tuong)) {
        return {
            ok: false,
            message: "Đối tượng vaccine không hợp lệ"
        };
    }

    if (isEmpty(nuoc_sx)) {
        return {
            ok: false,
            message: "Vui lòng chọn hoặc nhập nước sản xuất"
        };
    }

    if (nuoc_sx !== nuoc_sx.trim()) {
        return {
            ok: false,
            message:
                "Nước sản xuất không được có khoảng trắng ở đầu hoặc cuối"
        };
    }

    if (nuoc_sx.length > 100) {
        return {
            ok: false,
            message:
                "Nước sản xuất không được vượt quá 100 ký tự"
        };
    }

    if (!countryRegex.test(nuoc_sx)) {
        return {
            ok: false,
            message:
                "Nước sản xuất chỉ được chứa chữ cái và khoảng trắng"
        };
    }

    if (isEmpty(nha_cung_cap)) {
        return {
            ok: false,
            message: "Nhà cung cấp là bắt buộc"
        };
    }

    if (nha_cung_cap !== nha_cung_cap.trim()) {
        return {
            ok: false,
            message:
                "Nhà cung cấp không được có khoảng trắng ở đầu hoặc cuối"
        };
    }

    if (!supplierRegex.test(nha_cung_cap.trim())) {
        return {
            ok: false,
            message:
                "Nhà cung cấp phải từ 2-100 ký tự và không được bắt đầu/kết thúc bằng . , -"
        };
    }

    if (mo_ta !== mo_ta.trim()) {
        return {
            ok: false,
            message:
                "Mô tả không được có khoảng trắng ở đầu hoặc cuối"
        };
    }

    if (mo_ta.trim().length > 500) {
        return {
            ok: false,
            message:
                "Mô tả không được vượt quá 500 ký tự"
        };
    }

    if (mo_ta && !descriptionRegex.test(mo_ta.trim())) {
        return {
            ok: false,
            message:
                "Mô tả chứa ký tự không hợp lệ"
        };
    }

    if (noi_dung_chi_tiet.length > 60000) {
        return {
            ok: false,
            message:
                "Nội dung chi tiết vaccine không được vượt quá 60000 ký tự"
        };
    }

    if (nguon_tham_khao.length > 10000) {
        return {
            ok: false,
            message:
                "Nguồn tham khảo không được vượt quá 10000 ký tự"
        };
    }

    return {
        ok: true,
        data: {
            ten_vaccine: ten_vaccine.trim(),
            phong_benh: phong_benh.trim(),
            loai_doi_tuong,
            nuoc_sx: nuoc_sx.trim(),
            nha_cung_cap: nha_cung_cap.trim(),
            mo_ta: mo_ta.trim(),
            noi_dung_chi_tiet: noi_dung_chi_tiet.trim(),
            nguon_tham_khao: nguon_tham_khao.trim()
        }
    };
}

function validateVaccineId(req, res, next) {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({
            message: "ID vaccine không hợp lệ"
        });
    }

    next();
}

function validateVaccine(req, res, next) {
    const validated = validateVaccinePayload(req.body);

    if (!validated.ok) {

        // Nếu đã upload ảnh nhưng dữ liệu không hợp lệ,
        // xóa ảnh vừa upload để tránh tạo file rác.
        if (req.file) {
            deleteImageFile(
                `uploads/vaccine/${req.file.filename}`
            );
        }

        return res.status(400).json({
            message: validated.message
        });
    }

    // Chuyển dữ liệu đã validate sang Controller
    req.validatedVaccine = validated.data;

    next();
}

module.exports = {
    requireAdmin,
    validateVaccineId,
    validateVaccine,
    validateVaccinePayload,
    isValidId
};
