const express = require("express");
const router = express.Router();
const aiController = require("../controllers/ai.controller");

const {
    validateChatMessage
} = require("../middlewares/ai.middleware");

// Kiểm tra API chatbot
router.get("/chat", aiController.checkChat);

// Gửi câu hỏi đến chatbot
router.post(
    "/chat",
    validateChatMessage,
    aiController.chat
);

module.exports = router;