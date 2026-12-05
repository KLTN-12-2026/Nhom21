function validateChatMessage(req, res, next) {

    const { message, consultation } = req.body || {};


    if (
        typeof message !== "string" ||
        !message.trim()
    ) {
        return res.status(400).json({
            reply: "Bạn chưa nhập câu hỏi.",
            sources: []
        });
    }

    if (message.length > 2000) {
        return res.status(400).json({
            reply: "Câu hỏi quá dài. Vui lòng nhập tối đa 2000 ký tự.",
            sources: []
        });
    }

    if (consultation === undefined || consultation === null) {
        req.consultation = null;
        return next();
    }

    if (
        typeof consultation !== "object" ||
        Array.isArray(consultation)
    ) {
        return res.status(400).json({
            reply: "Dữ liệu tư vấn không hợp lệ.",
            sources: []
        });
    }

    const validGroups = [
        "TRE_EM",
        "NGUOI_LON",
        "MANG_THAI"
    ];

    const group = consultation.group ?? null;

    if (
        group !== null &&
        !validGroups.includes(group)
    ) {
        return res.status(400).json({
            reply: "Nhóm đối tượng tư vấn không hợp lệ.",
            sources: []
        });
    }

    let age = null;

    if (consultation.age !== undefined &&
        consultation.age !== null) {

        const inputAge = consultation.age;

        if (
            !inputAge ||
            typeof inputAge !== "object" ||
            Array.isArray(inputAge)
        ) {
            return res.status(400).json({
                reply: "Dữ liệu độ tuổi không hợp lệ.",
                sources: []
            });
        }

        const value = inputAge.value;
        const unit = inputAge.unit;
        const months = inputAge.months;

        const validUnits = [
            "tháng",
            "tháng tuổi",
            "tuổi",
            "năm",
            "năm tuổi"
        ];

        if (
            typeof value !== "number" ||
            !Number.isFinite(value) ||
            value <= 0 ||
            !validUnits.includes(unit) ||
            typeof months !== "number" ||
            !Number.isFinite(months) ||
            months <= 0 ||
            months > 1440
        ) {
            return res.status(400).json({
                reply: "Độ tuổi không hợp lệ.",
                sources: []
            });
        }

        const calculatedMonths =
            unit.startsWith("tháng")
                ? value
                : value * 12;

        if (Math.abs(calculatedMonths - months) > 0.001) {
            return res.status(400).json({
                reply: "Thông tin độ tuổi không thống nhất.",
                sources: []
            });
        }

        if (group === "TRE_EM" && months >= 216) {
            return res.status(400).json({
                reply: "Nhóm trẻ em cần có độ tuổi dưới 18 tuổi.",
                sources: []
            });
        }

        if (group === "NGUOI_LON" && months < 216) {
            return res.status(400).json({
                reply: "Nhóm người lớn cần có độ tuổi từ 18 tuổi.",
                sources: []
            });
        }
        age = {
            value,
            unit,
            months
        };
    }

    let pregnancyWeeks = null;

    if (
        consultation.pregnancyWeeks !== undefined &&
        consultation.pregnancyWeeks !== null
    ) {
        const weeks = consultation.pregnancyWeeks;

        if (
            typeof weeks !== "number" ||
            !Number.isFinite(weeks) ||
            weeks < 0 ||
            weeks > 45
        ) {
            return res.status(400).json({
                reply: "Thông tin tuần thai không hợp lệ.",
                sources: []
            });
        }

        if (group !== "MANG_THAI") {
            return res.status(400).json({
                reply: "Thông tin tuần thai không phù hợp với nhóm tư vấn.",
                sources: []
            });
        }

        pregnancyWeeks = weeks;
    }

    const vaccine = consultation.vaccine ?? null;
    const intent = consultation.intent ?? null;

    if (
        (vaccine !== null &&
            (typeof vaccine !== "string" ||
                vaccine.length > 150)) ||
        (intent !== null &&
            (typeof intent !== "string" ||
                intent.length > 100))
    ) {
        return res.status(400).json({
            reply: "Thông tin ngữ cảnh tư vấn không hợp lệ.",
            sources: []
        });
    }

    req.consultation = {
        group,
        age,
        pregnancyWeeks,
        vaccine: vaccine ? vaccine.trim() : null,
        intent: intent ? intent.trim() : null
    };

    next();
}

module.exports = {
    validateChatMessage
};
