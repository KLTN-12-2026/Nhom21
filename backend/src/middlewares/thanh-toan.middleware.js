function getClientIp(req) {

    let ip =
        req.headers["x-forwarded-for"] ||
        req.connection?.remoteAddress ||
        req.socket?.remoteAddress ||
        "127.0.0.1";

    if (
        typeof ip === "string" &&
        ip.includes(",")
    ) {
        ip = ip.split(",")[0].trim();
    }

    if (ip === "::1") {
        ip = "127.0.0.1";
    }

    if (
        typeof ip === "string" &&
        ip.startsWith("::ffff:")
    ) {
        ip = ip.substring(7);
    }

    return ip || "127.0.0.1";
}

function getNguoiDungId(req) {

    const nguoiDungId = Number(
        req.user?.id
    );

    if (
        !Number.isInteger(nguoiDungId) ||
        nguoiDungId <= 0
    ) {
        return null;
    }

    return nguoiDungId;
}

function taoMaThamChieuVnpay(lichTiemId) {

    const now = Date.now();

    const randomPart = Math.floor(
        100000 + Math.random() * 900000
    );

    return `LT${lichTiemId}${now}${randomPart}`;
}

module.exports = {
    getClientIp,
    getNguoiDungId,
    taoMaThamChieuVnpay
};
