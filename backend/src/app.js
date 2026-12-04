require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();
// IMPORT ROUTES
const xacThucRoutes = require("./routes/xac-thuc.routes");
const nguoiDungRoutes = require("./routes/nguoi-dung.routes");
const lichTiemRoutes = require("./routes/lich-tiem.routes");
const hoSoTiemRoutes = require("./routes/ho-so-tiem.routes");
const vaccineRoutes = require("./routes/vaccine.routes");
const thongTinCaNhanRoutes = require("./routes/thong-tin-ca-nhan.routes");
const tongQuanRoutes = require("./routes/tong-quan.routes");
const coSoRoutes = require("./routes/co-so.routes");
const danhGiaRoutes = require("./routes/danh-gia.routes");
const khamSangLocRoutes = require("./routes/kham-sang-loc.routes");
const nhacLichTiemRoutes = require("./routes/nhac-lich-tiem.routes");
const bangGiaVaccineRoutes = require("./routes/bang-gia-vaccine.routes");
const thanhToanRoutes = require("./routes/thanh-toan.routes");
const hoanTienRoutes = require("./routes/hoan-tien.routes");
const loVaccineRoutes = require("./routes/lo-vaccine.routes");
const tongQuanRoutes = require("./routes/tong-quan.routes");
const thongKeRoutes = require("./routes/thong-ke.routes");
const aiRoutes = require("./routes/ai.routes");

// MIDDLEWARE
app.use(cors());
app.use(express.json());

app.use(
    express.static(
        path.join(__dirname, "../../frontend")
    )
);

app.get("/frontend/:page", (req, res) => {
    res.sendFile(
        path.join(
            __dirname,
            "../../frontend",
            req.params.page
        )
    );
});

// MAPPING ROUTES
console.log("KIỂM TRA ROUTER");
app.use("/api/auth", xacThucRoutes);
app.use("/api/users", nguoiDungRoutes);
app.use("/api/tong-quan", tongQuanRoutes);
app.use("/api/lich", lichTiemRoutes);
app.use("/api/hoso", hoSoTiemRoutes);
app.use("/api/profile", thongTinCaNhanRoutes);
app.use("/api/vaccine", vaccineRoutes);
app.use("/api/prices", bangGiaVaccineRoutes);
app.use("/api/lo-vaccine", loVaccineRoutes);
app.use("/api/coso", coSoRoutes);
app.use("/api/danhgia", danhGiaRoutes);
app.use("/api/stats", thongKeRoutes);
app.use("/api/nhac-lich", nhacLichTiemRoutes);
app.use("/api/danhgia", danhGiaRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/thanh-toan", thanhToanRoutes);
app.use("/api/hoan-tien", hoanTienRoutes);
app.use("/api/kham-sang-loc", khamSangLocRoutes);
// File tải lên
app.use(
    "/uploads",
    express.static(path.join(__dirname, "../uploads"))
);

app.get("/", (req, res) => {
    res.send("Backend vaccine-app đang chạy...");
});
module.exports = app;