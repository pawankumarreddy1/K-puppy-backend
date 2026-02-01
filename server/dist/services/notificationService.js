"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.notifyOrderReady = exports.sendNotification = void 0;
const firebase_admin_1 = __importDefault(require("firebase-admin"));
// Note: In a real environment, you would download the service account JSON 
// and point to it using GOOGLE_APPLICATION_CREDENTIALS or initialize with cert()
if (!firebase_admin_1.default.apps.length) {
    try {
        firebase_admin_1.default.initializeApp({
            credential: firebase_admin_1.default.credential.applicationDefault(), // Fallback for dev
        });
        console.log("Firebase Admin Initialized");
    }
    catch (error) {
        console.error("Firebase Admin Initialization Error:", error);
    }
}
const sendNotification = async (tokens, title, body, data) => {
    if (!tokens.length)
        return;
    const message = {
        notification: { title, body },
        data: data || {},
        tokens: tokens,
    };
    try {
        const response = await firebase_admin_1.default.messaging().sendEachForMulticast(message);
        console.log(`Successfully sent ${response.successCount} notifications`);
        // Handle failed tokens if necessary (e.g. remove invalid tokens)
        if (response.failureCount > 0) {
            response.responses.forEach((resp, idx) => {
                if (!resp.success) {
                    console.error(`Token ${tokens[idx]} failed with error:`, resp.error);
                }
            });
        }
    }
    catch (error) {
        console.error("Error sending notification:", error);
    }
};
exports.sendNotification = sendNotification;
const notifyOrderReady = async (user, orderId) => {
    if (!user.fcmTokens || !user.fcmTokens.length)
        return;
    await (0, exports.sendNotification)(user.fcmTokens, "Order Ready For Collection! 🐾", `Order #${orderId.slice(-4)} is waiting for you at the hub.`, { orderId, type: "ORDER_READY" });
};
exports.notifyOrderReady = notifyOrderReady;
