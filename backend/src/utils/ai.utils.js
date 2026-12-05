function normalizeText(value) {
    return String(value ?? "")
        .normalize("NFC")
        .toLowerCase()
        .trim();
}

function normalizeSearch(value) {
    return normalizeText(value)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/\s+/g, " ");
}

function formatMoney(value) {
    return Number(value).toLocaleString("vi-VN") + "đ";
}

function getVaccineStatus(status) {
    if (status === "CON") return "Còn";
    if (status === "HET") return "Hết";
    return "Chưa xác định";
}

function getVaccineTargetGroup(group) {
    const groups = {
        TRE_EM: "Trẻ em",
        NGUOI_LON: "Người lớn",
        CA_HAI: "Trẻ em và người lớn"
    };

    return groups[group] || "Chưa xác định";
}
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function getErrorStatus(err) {
    return Number(
        err.status ||
        err.code ||
        err.error?.code
    );
}

function getEffectivePrice(vaccine) {
    const normalPrice = Number(vaccine.gia_ban);

    if (
        vaccine.gia_uu_dai !== null &&
        vaccine.gia_uu_dai !== undefined
    ) {
        const discountPrice = Number(vaccine.gia_uu_dai);

        if (
            Number.isFinite(discountPrice) &&
            discountPrice >= 0 &&
            discountPrice < normalPrice
        ) {
            return discountPrice;
        }
    }

    return normalPrice;
}

function hasValidDiscount(vaccine) {
    return (
        vaccine.gia_uu_dai !== null &&
        vaccine.gia_uu_dai !== undefined &&
        Number(vaccine.gia_uu_dai) >= 0 &&
        Number(vaccine.gia_uu_dai) < Number(vaccine.gia_ban)
    );
}

function buildPriceAnswer(vaccine) {
    const lines = [
        `Vaccine: ${vaccine.ten_vaccine}`,
        `Giá bán: ${formatMoney(vaccine.gia_ban)}`
    ];

    if (hasValidDiscount(vaccine)) {
        lines.push(
            `Giá ưu đãi: ${formatMoney(vaccine.gia_uu_dai)}`
        );
    }

    lines.push(
        `Giá áp dụng: ${formatMoney(getEffectivePrice(vaccine))}`
    );

    lines.push(
        `Trạng thái vaccine: ${getVaccineStatus(vaccine.vaccine_trang_thai)}`
    );

    if (vaccine.vaccine_trang_thai === "HET") {
        lines.push(
            "Lưu ý: Vaccine hiện đang hết. Có giá áp dụng không đồng nghĩa với việc có thể đặt tiêm ngay."
        );
    }

    return lines.join("\n");
}

function buildPriceListAnswer(vaccines) {
    if (vaccines.length === 0) {
        return "Hiện hệ thống chưa có vaccine phù hợp với điều kiện giá bạn yêu cầu.";
    }

    return vaccines.map((vaccine, index) => {
        const discount = hasValidDiscount(vaccine)
            ? ` (giá bán: ${formatMoney(vaccine.gia_ban)})`
            : "";

        return (
            `${index + 1}. ${vaccine.ten_vaccine}\n` +
            `Giá áp dụng: ${formatMoney(getEffectivePrice(vaccine))}${discount}\n` +
            `Trạng thái vaccine: ${getVaccineStatus(vaccine.vaccine_trang_thai)}`
        );
    }).join("\n\n");
}

function buildVaccineAnswer(vaccines) {
    return vaccines.map(vaccine => {
        return (
            `Vaccine: ${vaccine.ten_vaccine}\n` +
            `Phòng bệnh: ${vaccine.phong_benh}\n` +
            `Nhóm đối tượng: ${getVaccineTargetGroup(vaccine.loai_doi_tuong)}\n` +
            `Nước sản xuất: ${vaccine.nuoc_sx || "Chưa cập nhật"}\n` +
            `Trạng thái: ${getVaccineStatus(vaccine.trang_thai)}`
        );
    }).join("\n\n");
}

function buildVaccineListAnswer(vaccines) {
    if (vaccines.length === 0) {
        return "Hiện hệ thống VAX AI chưa có dữ liệu vaccine.";
    }

    const list = vaccines.map((vaccine, index) => {
        return (
            `${index + 1}. ${vaccine.ten_vaccine}\n` +
            `Phòng bệnh: ${vaccine.phong_benh}\n` +
            `Trạng thái: ${getVaccineStatus(vaccine.trang_thai)}`
        );
    }).join("\n\n");

    return (
        "Theo dữ liệu hệ thống VAX AI, " +
        "hiện có các vaccine sau:\n\n" +
        list
    );
}

function findMatchedVaccines(message, vaccines) {
    const query = normalizeSearch(message);

    const containsName = (name) => {
        if (!name) return false;

        const escapedName = name.replace(
            /[.*+?^${}()|[\]\\]/g,
            "\\$&"
        );

        return new RegExp(
            `(?:^|[^a-z0-9])${escapedName}(?=$|[^a-z0-9])`,
            "i"
        ).test(query);
    };

    // Ưu tiên nhận diện theo tên vaccine
    const matchedByName = vaccines.filter(vaccine => {
        const fullName = normalizeSearch(
            vaccine.ten_vaccine
        );

        const baseName = fullName
            .replace(/\s*\([^)]*\)/g, "")
            .trim();

        return (
            containsName(fullName) ||
            (baseName.length >= 4 && containsName(baseName))
        );
    });

    if (matchedByName.length > 0) {
        return matchedByName;
    }

    // Nếu không có tên vaccine, tìm theo bệnh phòng ngừa
    return vaccines.filter(vaccine => {
        const disease = normalizeSearch(
            vaccine.phong_benh
        );

        return disease && query.includes(disease);
    });
}

function formatFacilityTime(value) {
    if (value === null || value === undefined) {
        return "Chưa cập nhật";
    }

    const text = String(value);

    return text.length >= 5
        ? text.slice(0, 5)
        : text;
}

function buildFacilityAnswer(facilities) {
    if (facilities.length === 0) {
        return "Hiện hệ thống chưa có dữ liệu cơ sở tiêm.";
    }

    return facilities.map((facility, index) => {
        return (
            `${index + 1}. ${facility.ten_co_so}\n` +
            `Địa chỉ: ${facility.dia_chi || "Chưa cập nhật"}\n` +
            `Số điện thoại: ${facility.so_dien_thoai || "Chưa cập nhật"}\n` +
            `Giờ làm việc theo dữ liệu hệ thống: ` +
            `${formatFacilityTime(facility.gio_mo)} - ` +
            `${formatFacilityTime(facility.gio_dong)}`
        );
    }).join("\n\n");
}

function isFacilityQuestion(message) {
    const query = normalizeSearch(message);

    return /co so|chi nhanh|dia chi|so dien thoai|gio mo|gio dong|gio lam viec|mo cua|dong cua|o dau|duong di|hai chau|thanh khe|son tra|ngu hanh son/.test(query)
        && !/(vaccine nao|vac xin nao|vacxin nao).*(gia|bao nhieu tien)/.test(query);
}

function hasSpecificFacilityLocation(message) {
    const query = normalizeSearch(message);

    return (
        /(?:co so|chi nhanh)\s*(?:so\s*)?\d+/.test(query) ||
        /hai chau|thanh khe|son tra|ngu hanh son/.test(query) ||
        /ha noi|ho chi minh|hue|quang nam|can tho/.test(query)
    );
}

function findMatchedFacilities(message, facilities) {
    const query = normalizeSearch(message);

    const numberMatch = query.match(
        /(?:co so|chi nhanh)\s*(?:so\s*)?(\d+)/
    );

    if (numberMatch) {
        const facilityNumber = Number(numberMatch[1]);

        return facilities.filter(facility => {
            const name = normalizeSearch(facility.ten_co_so);

            return (
                Number(facility.id) === facilityNumber ||
                name.includes(`co so ${facilityNumber}`)
            );
        });
    }

    const areas = [
        "hai chau",
        "thanh khe",
        "son tra",
        "ngu hanh son"
    ];

    const matchedAreas = areas.filter(area =>
        query.includes(area)
    );

    if (matchedAreas.length > 0) {
        return facilities.filter(facility => {
            const facilityName = normalizeSearch(
                facility.ten_co_so
            );

            return matchedAreas.some(area =>
                facilityName.includes(area)
            );
        });
    }

    const matchedByName = facilities.filter(facility => {
        const name = normalizeSearch(facility.ten_co_so);

        return name && query.includes(name);
    });

    if (matchedByName.length > 0) {
        return matchedByName;
    }

    if (query.includes("da nang")) {
        return facilities.filter(facility =>
            normalizeSearch(facility.dia_chi)
                .includes("da nang")
        );
    }

    return [];
}

function isFacilityCountQuestion(message) {
    const query = normalizeSearch(message);

    return /bao nhieu co so|may co so|so luong co so/.test(query);
}

function needsFacilityMedicalExplanation(message) {
    const query = normalizeSearch(message);

    return /truoc khi tiem|sau khi tiem|can chuan bi|can luu y|tac dung phu|phan ung sau tiem|an toan tiem chung|kham sang loc/.test(query);
}


function needsMedicalExplanation(message) {
    const query = normalizeSearch(message);

    return /(tac dung|cong dung|luu y|truoc khi tiem|sau khi tiem|chong chi dinh|phan ung|tac dung phu|an toan|giai thich|tu van|phu hop|do tuoi|bao nhieu tuoi|lich tiem|lieu tiem|may mui|bao nhieu mui|nen tiem|can chuan bi|can biet|nguy co|hieu qua|mang thai|thai ky|thai phu|ba bau|me bau|tuan thai|co thai|co the tiem)/i
        .test(query);
}

function isSystemVaccineQuestion(message) {
    return (
        /(hệ thống|vax ai|website|bên bạn|bên mình)/i.test(message) &&
        /(vaccine|vắc xin|vacxin|tiêm|phòng bệnh)/i.test(message)
    );
}

function isVaccineListQuestion(message) {
    return (
        /(những|các|danh sách|liệt kê|bao nhiêu|tất cả)/i.test(message) &&
        /(vaccine|vắc xin|vacxin)/i.test(message) &&
        /(nào|loại|có|đang|danh sách|liệt kê|bao nhiêu)/i.test(message)
    );
}

function isPriceQuestion(message) {
    return /(giá|bao nhiêu tiền|bao nhiêu đồng|chi phí|đắt nhất|rẻ nhất|giảm giá|ưu đãi|ngân sách|dưới\s*[\d.,]+|trên\s*[\d.,]+)/i.test(message);
}

function isPriceListQuestion(message) {
    return /(những|các|danh sách|liệt kê|loại nào|vaccine nào|vắc xin nào|vacxin nào|giá nào|bảng giá|tất cả|đắt nhất|rẻ nhất|giảm giá|ưu đãi|dưới\s*[\d.,]+|trên\s*[\d.,]+)/i.test(message);
}


function parseMoneyAmount(raw) {
    const text = normalizeText(raw).replace(/\s+/g, " ");

    const hasMillion = /triệu|trieu/.test(text);
    const hasThousand = /nghìn|ngàn|nghin|ngan|\bk\b/.test(text);

    const match = text.match(/\d[\d.,]*/);

    if (!match) return null;

    const numberText = match[0];

    if (hasMillion || hasThousand) {
        const value = Number(numberText.replace(",", "."));

        if (!Number.isFinite(value)) return null;

        return value * (hasMillion ? 1000000 : 1000);
    }

    const value = Number(numberText.replace(/[.,]/g, ""));

    return Number.isFinite(value) ? value : null;
}

function extractPriceCondition(message) {
    const match = message.match(
        /(dưới|nhỏ hơn|không quá|tối đa|trên|lớn hơn|từ)\s*(\d[\d.,]*\s*(?:triệu|trieu|nghìn|ngàn|nghin|ngan|k|đ|đồng)?)/i
    );

    if (!match) return null;

    const amount = parseMoneyAmount(match[2]);

    if (amount === null) return null;

    const operator = normalizeText(match[1]);

    if (["dưới", "nhỏ hơn"].includes(operator)) {
        return { operator: "<", amount };
    }

    if (["không quá", "tối đa"].includes(operator)) {
        return { operator: "<=", amount };
    }

    if (["trên", "lớn hơn"].includes(operator)) {
        return { operator: ">", amount };
    }

    return { operator: ">=", amount };
}

function matchesPriceCondition(vaccine, condition) {
    const price = getEffectivePrice(vaccine);

    if (condition.operator === "<") {
        return price < condition.amount;
    }

    if (condition.operator === "<=") {
        return price <= condition.amount;
    }

    if (condition.operator === ">") {
        return price > condition.amount;
    }

    return price >= condition.amount;
}

module.exports = {
    normalizeText,
    normalizeSearch,
    formatMoney,
    getVaccineStatus,
    getVaccineTargetGroup,
    sleep,
    getErrorStatus,
    getEffectivePrice,
    hasValidDiscount,
    buildPriceAnswer,
    buildPriceListAnswer,
    buildVaccineAnswer,
    buildVaccineListAnswer,
    findMatchedVaccines,
    formatFacilityTime,
    buildFacilityAnswer,
    isFacilityQuestion,
    hasSpecificFacilityLocation,
    findMatchedFacilities,
    isFacilityCountQuestion,
    needsFacilityMedicalExplanation,
    needsMedicalExplanation,
    isSystemVaccineQuestion,
    isVaccineListQuestion,
    isPriceQuestion,
    isPriceListQuestion,
    parseMoneyAmount,
    extractPriceCondition,
    matchesPriceCondition
};
