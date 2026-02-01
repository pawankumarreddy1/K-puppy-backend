import admin from 'firebase-admin';

// Note: In a real environment, you would download the service account JSON 
// and point to it using GOOGLE_APPLICATION_CREDENTIALS or initialize with cert()
if (!admin.apps.length) {
    try {
        admin.initializeApp({
            credential: admin.credential.applicationDefault(), // Fallback for dev
        });
        console.log("Firebase Admin Initialized");
    } catch (error) {
        console.error("Firebase Admin Initialization Error:", error);
    }
}

export const sendNotification = async (tokens: string[], title: string, body: string, data?: any) => {
    if (!tokens.length) return;

    const message = {
        notification: { title, body },
        data: data || {},
        tokens: tokens,
    };

    try {
        const response = await admin.messaging().sendEachForMulticast(message);
        console.log(`Successfully sent ${response.successCount} notifications`);

        // Handle failed tokens if necessary (e.g. remove invalid tokens)
        if (response.failureCount > 0) {
            response.responses.forEach((resp, idx) => {
                if (!resp.success) {
                    console.error(`Token ${tokens[idx]} failed with error:`, resp.error);
                }
            });
        }
    } catch (error) {
        console.error("Error sending notification:", error);
    }
};

export const notifyOrderReady = async (user: any, orderId: string) => {
    if (!user.fcmTokens || !user.fcmTokens.length) return;

    await sendNotification(
        user.fcmTokens,
        "Order Ready For Collection! 🐾",
        `Order #${orderId.slice(-4)} is waiting for you at the hub.`,
        { orderId, type: "ORDER_READY" }
    );
};
