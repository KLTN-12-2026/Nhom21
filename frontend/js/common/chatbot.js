


const aiChatToggle = document.getElementById("aiChatToggle");
const aiChatBox = document.getElementById("aiChatBox");
const aiChatClose = document.getElementById("aiChatClose");
const aiChatBody = document.getElementById("aiChatBody");
const aiChatInput = document.getElementById("aiChatInput");
const aiChatSend = document.getElementById("aiChatSend");

const AI_CHAT_API = "http://localhost:3000/api/ai/chat";

let aiIsSending = false;



const aiConsultation = {
    group: null,
    age: null,
    pregnancyWeeks: null,
    vaccine: null,
    intent: null,
    stage: "idle"
};

function startAiConsultation(group) {

    aiConsultation.group = group;
    aiConsultation.age = null;
    aiConsultation.pregnancyWeeks = null;
    aiConsultation.vaccine = null;
    aiConsultation.intent = null;

    if (group === "TRE_EM") {
        aiConsultation.stage = "waiting_age";

        return "Chào bạn! 👶 Bé hiện bao nhiêu tháng hoặc bao nhiêu tuổi?";
    }

    if (group === "NGUOI_LON") {
        aiConsultation.stage = "waiting_age";

        return "Chào bạn! Bạn hiện bao nhiêu tuổi?";
    }

    if (group === "MANG_THAI") {
        aiConsultation.stage = "waiting_need";

        return (
            "Chào bạn! 🤰 Bạn muốn tìm hiểu vaccine nào, " +
            "bệnh cần phòng ngừa hay thông tin tiêm chủng trong thai kỳ?"
        );
    }

    return null;
}

function handleAiConsultation(message) {

    const text = message.trim().toLowerCase();

    const childAgeConsultation =
        /(trẻ em|trẻ nhỏ|em bé|con tôi|bé)/i.test(text) &&
        /(nên tiêm|cần tiêm|tiêm vaccine gì|tiêm vắc xin gì|lịch tiêm|tiêm chủng gì)/i.test(text);

    if (
        childAgeConsultation &&
        aiConsultation.group === null
    ) {
        return startAiConsultation("TRE_EM");
    }


    const normalizedGroupQuestion = text
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d");

    const isCatalogGroupQuestion =
        /(vaccine|vac xin|vacxin)/.test(normalizedGroupQuestion) &&
        /(danh cho|cho|thuoc nhom)/.test(normalizedGroupQuestion) &&
        /(tre em|nguoi lon)/.test(normalizedGroupQuestion) &&
        /(nhung|danh sach|loai nao|vaccine nao|co nhung)/.test(normalizedGroupQuestion);

    if (isCatalogGroupQuestion) {
        const newGroup = /tre em/.test(normalizedGroupQuestion)
            ? "TRE_EM"
            : "NGUOI_LON";

        aiConsultation.group = newGroup;
        aiConsultation.age = null;
        aiConsultation.pregnancyWeeks = null;
        aiConsultation.vaccine = null;
        aiConsultation.intent = "DANH_MUC_VACCINE";
        aiConsultation.stage = "waiting_need";

    }
    if (text === "trẻ em") {
        return startAiConsultation("TRE_EM");
    }

    if (text === "người lớn") {
        return startAiConsultation("NGUOI_LON");
    }

    if (text === "mang thai" || text === "phụ nữ mang thai") {
        return startAiConsultation("MANG_THAI");
    }

    if (
        aiConsultation.stage === "waiting_age" &&
        (text === "bỏ qua" || text === "không muốn cung cấp")
    ) {
        aiConsultation.stage = "waiting_need";

        return "Bạn muốn tìm hiểu nội dung tiêm chủng nào?";
    }

    const isIndependentQuestion =
        /(gia|bao nhieu tien|bang gia|uu dai|giam gia|co so|dia chi|gio lam viec|so dien thoai|con hang|het hang|ton kho|trang thai kho|co san|mang thai|thai ky|thai phu|ba bau|me bau|co thai)/i
            .test(normalizedGroupQuestion);

    if (
        aiConsultation.stage === "waiting_age" &&
        isIndependentQuestion
    ) {
        aiConsultation.stage = "waiting_need";

        return null;
    }
    if (aiConsultation.stage === "waiting_age") {

        const ageMatch = text.match(
            /(\d+(?:[.,]\d+)?)\s*(tháng tuổi|tháng|tuổi|năm tuổi|năm)\b/
        );

        if (!ageMatch) {
            return (
                "Bạn vui lòng cho biết độ tuổi, " +
                "ví dụ: 6 tháng tuổi hoặc 2 tuổi."
            );
        }

        const age = Number(ageMatch[1].replace(",", "."));
        const unit = ageMatch[2];

        const ageMonths =
            unit.startsWith("tháng")
                ? age
                : age * 12;

        if (
            !Number.isFinite(ageMonths) ||
            ageMonths <= 0 ||
            ageMonths > 1440
        ) {
            return "Độ tuổi chưa hợp lệ. Bạn vui lòng kiểm tra lại.";
        }

        aiConsultation.age = {
            value: age,
            unit: unit,
            months: ageMonths
        };

        aiConsultation.stage = "waiting_need";

        if (aiConsultation.group === "TRE_EM") {
            return (
                `Cảm ơn bạn! Tôi đã ghi nhận bé ${ageMatch[0]}.\n\n` +
                "Bạn muốn:\n" +
                "1. Xem vaccine theo độ tuổi\n" +
                "2. Tìm vaccine phòng bệnh cụ thể\n" +
                "3. Tìm hiểu lịch tiêm\n" +
                "4. Hỏi về một vaccine cụ thể\n\n" +
                "Bạn có thể nhập trực tiếp nhu cầu của mình."
            );
        }

        return (
            `Cảm ơn bạn! Tôi đã ghi nhận độ tuổi ${ageMatch[0]}.\n\n` +
            "Bạn muốn xem vaccine theo độ tuổi, " +
            "tìm vaccine phòng bệnh cụ thể, " +
            "hỏi về lịch tiêm hay một loại vaccine?"
        );
    }

    return null;
}


if (aiChatToggle && aiChatBox) {
    aiChatToggle.addEventListener("click", function () {
        aiChatBox.classList.toggle("show");

        if (aiChatBox.classList.contains("show") && aiChatInput) {
            aiChatInput.focus();
        }
    });
}



if (aiChatClose && aiChatBox) {
    aiChatClose.addEventListener("click", function () {
        aiChatBox.classList.remove("show");
    });
}



if (aiChatSend) {
    aiChatSend.addEventListener("click", sendAiMessage);
}


function resizeAiChatInput() {
    if (!aiChatInput) return;

    aiChatInput.style.height = "42px";

    const newHeight = Math.min(
        aiChatInput.scrollHeight,
        90
    );

    aiChatInput.style.height = newHeight + "px";
}

if (aiChatInput) {
    aiChatInput.addEventListener("input", resizeAiChatInput);
}

if (aiChatInput) {
    aiChatInput.addEventListener("keydown", function (e) {

        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            sendAiMessage();
        }

    });
}



function isValidAiSourceUrl(value) {

    if (typeof value !== "string") {
        return false;
    }

    try {
        const url = new URL(value);

        return (
            url.protocol === "https:" ||
            url.protocol === "http:"
        );

    } catch (error) {
        return false;
    }
}



function createAiSources(sources) {

    if (!Array.isArray(sources) || sources.length === 0) {
        return null;
    }

    const sourceBox = document.createElement("div");
    sourceBox.className = "ai-message-sources";

    const heading = document.createElement("div");
    heading.className = "ai-sources-heading";
    heading.textContent = "Nguồn tham khảo:";

    sourceBox.appendChild(heading);

    const usedUrls = new Set();
    let sourceNumber = 0;

    sources.forEach(function (source) {

        if (!source || !isValidAiSourceUrl(source.url)) {
            return;
        }

        if (usedUrls.has(source.url)) {
            return;
        }

        usedUrls.add(source.url);
        sourceNumber++;

        const link = document.createElement("a");

        link.className = "ai-source-link";
        link.href = source.url;

        link.target = "_blank";
        link.rel = "noopener noreferrer";

        const hostname = new URL(source.url).hostname;

        link.textContent =
            sourceNumber + ". " + (source.title || hostname);

        sourceBox.appendChild(link);
    });

    if (sourceNumber === 0) {
        return null;
    }

    return sourceBox;
}



function appendAiMessage(text, sender = "bot", isLoading = false) {

    if (!aiChatBody) {
        return null;
    }

    const messageRow = document.createElement("div");

    messageRow.className =
        sender === "user"
            ? "ai-message-row ai-message-row-user"
            : "ai-message-row ai-message-row-bot";

    if (sender === "bot") {

        const avatar = document.createElement("div");

        avatar.className = "ai-message-avatar";

        const headerAvatar = document.querySelector(
            ".ai-chat-header .ai-avatar"
        );

        if (headerAvatar) {

            const logo = headerAvatar.cloneNode(true);

            logo.className = "ai-message-avatar-icon";

            avatar.appendChild(logo);

        } else {

            avatar.textContent = "AI";
        }

        messageRow.appendChild(avatar);
    }

    const messageWrapper = document.createElement("div");

    messageWrapper.className = "ai-message-wrapper";

    if (sender === "bot") {

        const senderName = document.createElement("div");

        senderName.className = "ai-message-name";

        senderName.textContent = "VAX AI";

        messageWrapper.appendChild(senderName);
    }

    const messageDiv = document.createElement("div");

    messageDiv.className =
        sender === "user"
            ? "ai-message ai-message-user"
            : "ai-message ai-message-bot";

    const contentDiv = document.createElement("div");

    contentDiv.className = "ai-message-content";

    contentDiv.textContent = String(text ?? "");

    contentDiv.style.whiteSpace = "pre-wrap";
    contentDiv.style.overflowWrap = "anywhere";

    messageDiv.appendChild(contentDiv);

    if (isLoading) {

        messageDiv.classList.add("ai-message-loading");

        const typingDots = document.createElement("div");

        typingDots.className = "ai-typing-dots";

        typingDots.setAttribute("aria-hidden", "true");

        for (let i = 0; i < 3; i++) {

            const dot = document.createElement("span");

            typingDots.appendChild(dot);
        }

        messageDiv.appendChild(typingDots);
    }

    messageWrapper.appendChild(messageDiv);

    messageRow.appendChild(messageWrapper);

    aiChatBody.appendChild(messageRow);

    aiChatBody.scrollTop = aiChatBody.scrollHeight;

    return messageRow;
}


function setAiSendingState(isSending) {

    aiIsSending = isSending;

    if (aiChatSend) {
        aiChatSend.disabled = isSending;
    }

    if (aiChatInput) {
        aiChatInput.disabled = isSending;
    }
}



async function sendAiMessage() {

    if (!aiChatInput || !aiChatBody) {
        return;
    }

    if (aiIsSending) {
        return;
    }

    const message = aiChatInput.value.trim();

    if (!message) {
        return;
    }

    if (message.length > 2000) {

        appendAiMessage(
            "Câu hỏi quá dài. Vui lòng nhập tối đa 2000 ký tự.",
            "bot"
        );

        return;
    }

    appendAiMessage(message, "user");

    aiChatInput.value = "";
    resizeAiChatInput();

    const guidedReply = handleAiConsultation(message);

    if (guidedReply !== null) {

        appendAiMessage(guidedReply, "bot");

        aiChatInput.focus();

        return;
    }


    setAiSendingState(true);

    const loadingMessage = appendAiMessage(
        "VAX AI đang xử lý câu hỏi...",
        "bot",
        true
    );

    try {


        const response = await fetch(AI_CHAT_API, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                message: message,

                consultation: {
                    group: aiConsultation.group,
                    age: aiConsultation.age,
                    pregnancyWeeks: aiConsultation.pregnancyWeeks,
                    vaccine: aiConsultation.vaccine,
                    intent: aiConsultation.intent
                }
            })

        });


        const data = await response.json();

        if (loadingMessage) {
            loadingMessage.remove();
        }

        const reply =
            typeof data.reply === "string" && data.reply.trim()
                ? data.reply
                : "AI chưa có phản hồi.";


        if (!response.ok) {

            console.error(
                "Chatbot API error:",
                response.status,
                data
            );

            appendAiMessage(reply, "bot");

            return;
        }


        if (Object.prototype.hasOwnProperty.call(data, "activeVaccine")) {

            if (
                typeof data.activeVaccine === "string" &&
                data.activeVaccine.trim().length > 0
            ) {
                aiConsultation.vaccine = data.activeVaccine.trim();
            } else {
                aiConsultation.vaccine = null;
            }

            console.log(
                "Vaccine đang được tư vấn:",
                aiConsultation.vaccine
            );
        }


        appendAiMessage(reply, "bot");
    } catch (error) {

        console.error("Lỗi kết nối chatbot:", error);

        if (loadingMessage) {
            loadingMessage.remove();
        }

        appendAiMessage(
            "Không kết nối được AI. Vui lòng thử lại sau.",
            "bot"
        );

    } finally {

        setAiSendingState(false);

        if (aiChatInput) {
            aiChatInput.focus();
        }
    }
}





window.fillSuggestion = function (text) {

    if (!aiChatInput || aiIsSending) {
        return;
    }

    aiChatInput.value = String(text ?? "");
    resizeAiChatInput();
    const value = aiChatInput.value.trim().toLowerCase();

    if (
        value === "trẻ em" ||
        value === "người lớn" ||
        value === "mang thai" ||
        value === "phụ nữ mang thai"
    ) {
        sendAiMessage();
        return;
    }

    aiChatInput.focus();
};



function escapeHtml(text) {

    const div = document.createElement("div");

    div.textContent = String(text ?? "");

    return div.innerHTML;
}
