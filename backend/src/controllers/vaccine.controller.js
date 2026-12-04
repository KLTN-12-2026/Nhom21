const vaccineService = require("../services/vaccine.service");
const {
    deleteImageFile
} = require("../middlewares/vaccine-upload.middleware");


function getUploadedImagePath(req) {
    if (!req.file) {
        return null;
    }

    return `uploads/vaccine/${req.file.filename}`;
}

// Xóa ảnh mới upload nếu thao tác thất bại
function cleanupUploadedImage(req) {
    if (req.file) {
        deleteImageFile(getUploadedImagePath(req));
    }
}

async function getVaccines(req, res) {
    try {
        const vaccines = await vaccineService.getVaccines();

        return res.json(vaccines);

    } catch (err) {
        console.error("Lỗi lấy danh sách vaccine:", err);

        return res.status(500).json({
            message: "Lỗi server"
        });
    }
}

async function getVaccineById(req, res) {
    try {
        const { id } = req.params;

        const vaccine = await vaccineService.getVaccineById(id);

        if (!vaccine) {
            return res.status(404).json({
                message: "Không tìm thấy vaccine"
            });
        }

        return res.json(vaccine);

    } catch (err) {
        console.error("Lỗi lấy chi tiết vaccine:", err);

        return res.status(500).json({
            message: "Lỗi server"
        });
    }
}

async function createVaccine(req, res) {
    try {
        // Dữ liệu đã được kiểm tra tại Middleware
        const data = {
            ...req.validatedVaccine,
            hinh_anh: getUploadedImagePath(req)
        };

        const result = await vaccineService.createVaccine(data);

        // Kiểm tra trùng tên vaccine
        if (result.status === "DUPLICATE") {
            cleanupUploadedImage(req);

            return res.status(409).json({
                message: "Tên vaccine đã tồn tại"
            });
        }

        return res.status(201).json({
            message:
                "Thêm vaccine thành công. Vaccine hiện chưa có lô nên ở trạng thái hết hàng.",
            id: result.insertId
        });

    } catch (err) {
        cleanupUploadedImage(req);

        console.error("Lỗi thêm vaccine:", err);

        return res.status(500).json({
            message: "Lỗi server"
        });
    }
}

async function updateVaccine(req, res) {
    try {
        const { id } = req.params;

        // Nếu không chọn ảnh mới, hinh_anh = null
        // Service sẽ giữ nguyên ảnh cũ
        const data = {
            ...req.validatedVaccine,
            hinh_anh: getUploadedImagePath(req)
        };

        const result = await vaccineService.updateVaccine(
            id,
            data
        );

        // Vaccine không tồn tại
        if (result.status === "NOT_FOUND") {
            cleanupUploadedImage(req);

            return res.status(404).json({
                message: "Không tìm thấy vaccine"
            });
        }

        // Trùng tên vaccine khác
        if (result.status === "DUPLICATE") {
            cleanupUploadedImage(req);

            return res.status(409).json({
                message: "Tên vaccine đã tồn tại"
            });
        }

        // Chỉ xóa ảnh cũ sau khi cập nhật thành công
        if (
            req.file &&
            result.oldImage &&
            result.oldImage !== data.hinh_anh
        ) {
            deleteImageFile(result.oldImage);
        }

        return res.json({
            message: "Cập nhật thông tin vaccine thành công"
        });

    } catch (err) {
        cleanupUploadedImage(req);

        console.error("Lỗi cập nhật vaccine:", err);

        return res.status(500).json({
            message: "Lỗi server"
        });
    }
}

async function stopVaccine(req, res) {
    try {
        const { id } = req.params;

        const result = await vaccineService.stopVaccine(id);

        if (result.status === "NOT_FOUND") {
            return res.status(404).json({
                message: "Không tìm thấy vaccine"
            });
        }

        if (result.status === "ALREADY_STOPPED") {
            return res.status(400).json({
                message: "Vaccine đã ở trạng thái ngừng sử dụng"
            });
        }

        return res.json({
            message:
                "Đã ngừng sử dụng vaccine và kết thúc bảng giá đang áp dụng"
        });

    } catch (err) {
        console.error("Lỗi ngừng vaccine:", err);

        return res.status(500).json({
            message: "Lỗi server"
        });
    }
}

async function activateVaccine(req, res) {
    try {
        const { id } = req.params;

        const result = await vaccineService.activateVaccine(id);

        if (result.status === "NOT_FOUND") {
            return res.status(404).json({
                message: "Không tìm thấy vaccine"
            });
        }

        if (result.status === "NOT_STOPPED") {
            return res.status(400).json({
                message:
                    "Vaccine hiện không ở trạng thái ngừng sử dụng"
            });
        }

        if (result.trang_thai === "CON") {
            return res.json({
                message:
                    "Kích hoạt lại vaccine thành công. Vaccine hiện còn hàng.",
                trang_thai: "CON"
            });
        }

        return res.json({
            message:
                "Kích hoạt lại vaccine thành công. Vaccine hiện chưa có lô khả dụng nên ở trạng thái hết hàng.",
            trang_thai: "HET"
        });

    } catch (err) {
        console.error("Lỗi kích hoạt vaccine:", err);

        return res.status(500).json({
            message: "Lỗi server"
        });
    }
}

module.exports = {
    getVaccines,
    getVaccineById,
    createVaccine,
    updateVaccine,
    stopVaccine,
    activateVaccine
};
