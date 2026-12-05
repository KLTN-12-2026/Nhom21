const multer = require("multer");
const path = require("path");
const fs = require("fs");


const uploadDir = path.join(
    __dirname,
    "../../uploads/coso"
);

// Tạo thư mục nếu chưa tồn tại
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(
        uploadDir,
        { recursive: true }
    );
}

const storage = multer.diskStorage({

    destination: function (req, file, cb) {
        cb(null, uploadDir);
    },

    filename: function (req, file, cb) {

        const ext = path
            .extname(file.originalname)
            .toLowerCase();

        const fileName =
            "coso-" +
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

        if (!allowedMimeTypes.includes(file.mimetype)) {

            return cb(
                new Error(
                    "Ảnh cơ sở chỉ chấp nhận định dạng JPG, PNG hoặc WEBP."
                )
            );

        }

        cb(null, true);
    }

});

function uploadSingleImage(req, res, next) {

    upload.single("hinh_anh")(
        req,
        res,
        function (err) {

            if (!err) {
                return next();
            }

            if (
                err instanceof multer.MulterError &&
                err.code === "LIMIT_FILE_SIZE"
            ) {

                return res.status(400).json({
                    message:
                        "Ảnh cơ sở không được vượt quá 5 MB."
                });

            }

            return res.status(400).json({
                message:
                    err.message ||
                    "Ảnh cơ sở không hợp lệ."
            });

        }
    );
}

function deleteImageFile(imagePath) {

    if (!imagePath) {
        return;
    }

    const normalizedPath = String(imagePath)
        .replace(/\\/g, "/")
        .replace(/^\/+/, "");

    if (
        !normalizedPath.startsWith(
            "uploads/coso/"
        )
    ) {
        return;
    }

    const fileName = path.basename(
        normalizedPath
    );

    const fullPath = path.join(
        uploadDir,
        fileName
    );

    if (fs.existsSync(fullPath)) {

        try {

            fs.unlinkSync(fullPath);

        } catch (error) {

            console.error(
                "Lỗi xóa ảnh cơ sở cũ:",
                error
            );

        }

    }
}

module.exports = {
    uploadSingleImage,
    deleteImageFile
};
