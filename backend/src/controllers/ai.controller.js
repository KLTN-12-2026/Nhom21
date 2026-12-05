const aiService = require("../services/ai.service");

function checkChat(req, res) {
    return res.json({
        reply: "API Gemini đang chạy. Hãy dùng POST để gửi câu hỏi."
    });
}

async function testVaccine(req, res) {
    try {
        const vaccines = await aiService.getVaccineList();

        return res.json({
            success: true,
            total: Math.min(vaccines.length, 10),
            vaccines: vaccines.slice(0, 10)
        });

    } catch (error) {
        console.error("Lỗi kiểm tra vaccine MySQL:", error);

        return res.status(500).json({
            success: false,
            message: "Không thể truy vấn dữ liệu vaccine."
        });
    }
}

async function chat(req, res) {
    try {
        const {
            message,
            consultation
        } = req.body || {};
        const consultationData =
            consultation &&
                typeof consultation === "object" &&
                !Array.isArray(consultation)
                ? consultation
                : null;
        const result = await aiService.processChat(
            message,
            consultationData
        );
        return res.status(result.status).json(result.body);

    } catch (error) {
        console.error("Lỗi AI Controller:", error);

        return res.status(500).json({
            reply: "Không thể xử lý câu hỏi lúc này. Vui lòng thử lại.",
            sources: []
        });
    }
}

module.exports = {
    checkChat,
    testVaccine,
    chat
};
