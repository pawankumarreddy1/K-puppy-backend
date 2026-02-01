"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const orderSchema = new mongoose_1.default.Schema({
    userId: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    locationId: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: 'Location',
        required: true,
    },
    quantity: {
        type: Number,
        required: true,
    },
    totalAmount: {
        type: Number,
        required: true,
    },
    date: {
        type: String, // YYYY-MM-DD
        required: true,
    },
    timeSlot: {
        type: String, // e.g. "10:00 - 10:30"
        required: true,
    },
    status: {
        type: String,
        enum: ['CREATED', 'PAYMENT_CONFIRMED', 'READY_FOR_COLLECTION', 'COLLECTED', 'CANCELLED'],
        default: 'CREATED',
    },
    transactionId: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: 'Transaction',
    },
    paymentStatus: {
        type: String,
        enum: ['PENDING', 'SUCCESS', 'FAILED'],
        default: 'PENDING',
    },
    deliveryPartnerId: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: 'User',
    },
}, {
    timestamps: true,
});
const Order = mongoose_1.default.model('Order', orderSchema);
exports.default = Order;
