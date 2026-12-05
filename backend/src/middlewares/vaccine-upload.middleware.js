const multer = require("multer");
const path = require("path");
const fs = require("fs");

const uploadDir = path.join(
    __dirname,
    "../../uploads/vaccine"
);

if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, uploadDir);
    },

    filename: function (req, file, cb) {
        const ext = path.extname(file.originalname).toLowerCase();

        const fileName =
            "vaccine-" +
            Date.now() +
            "-" +
            Math.round(Math.random() * 1e9) +
            ext;

        cb(null, fileName);
    }
});

const allowedMimeTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
];

const upload = multer({
    storage,

    limits: {
        fileSize: 5 * 1024 * 1024
    },

    fileFilter: function (req, file, cb) {
        const ext = path.extname(file.originalname).toLowerCase();

        const allowedExtensions = [".jpg", ".jpeg", ".png", ".webp"];

        if (
            !allowedMimeTypes.includes(file.mimetype) ||
            !allowedExtensions.includes(ext)
        ) {
            return cb(
                new Error(
                    "Ảnh vaccine chỉ chấp nhận định dạng JPG, PNG hoặc WEBP."
                )
            );
        }

        cb(null, true);
    }
});

function uploadSingleImage(req, res, next) {
    upload.single("hinh_anh")(req, res, function (err) {
        if (!err) {
            return next();
        }

        if (
            err instanceof multer.MulterError &&
            err.code === "LIMIT_FILE_SIZE"
        ) {
            return res.status(400).json({
                message: "Ảnh vaccine không được vượt quá 5 MB."
            });
        }

        return res.status(400).json({
            message: err.message || "Ảnh vaccine không hợp lệ."
        });
    });
}

function deleteImageFile(imagePath) {
    if (!imagePath) {
        return;
    }

    const normalizedPath = String(imagePath)
        .replace(/\\/g, "/")
        .replace(/^\/+/, "");

    if (!normalizedPath.startsWith("uploads/vaccine/")) {
        return;
    }

    const fileName = path.basename(normalizedPath);

    const fullPath = path.join(uploadDir, fileName);

    try {
        if (fs.existsSync(fullPath)) {
            fs.unlinkSync(fullPath);
        }
    } catch (error) {
        console.error("Lỗi xóa ảnh vaccine:", error);
    }
}

module.exports = {
    uploadSingleImage,
    deleteImageFile
};