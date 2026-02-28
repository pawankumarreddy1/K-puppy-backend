"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const agriOrderSchema = new mongoose_1.default.Schema({
    cropId: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: 'Crop',
        required: true,
    },
    farmerId: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    buyerId: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    acceptedOfferId: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: 'BuyerOffer',
        required: true,
    },
    quantity: {
        type: Number,
        required: true,
    },
    farmerRateFinal: {
        type: Number,
        required: true,
    },
    buyerRateFinal: {
        type: Number,
        required: true,
    },
    status: {
        type: String,
        enum: [
            'PENDING_ADMIN_APPROVAL',
            'WAITING_BUYER_ADVANCE',
            'ADVANCE_PAID',
            'CONFIRMED_TO_FARMER',
            'COMPLETED',
            'CANCELLED',
        ],
        default: 'PENDING_ADMIN_APPROVAL',
    },
    deliveryInstructions: {
        type: String,
    },
    advanceAmount: {
        type: Number,
        required: true,
    },
    advancePaid: {
        type: Boolean,
        default: false,
    },
    advancePaymentReference: {
        type: String,
    },
}, {
    timestamps: true,
});
const AgriOrder = mongoose_1.default.model('AgriOrder', agriOrderSchema);
exports.default = AgriOrder;
