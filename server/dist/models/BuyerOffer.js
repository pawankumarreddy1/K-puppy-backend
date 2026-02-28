"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const buyerOfferSchema = new mongoose_1.default.Schema({
    cropId: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: 'Crop',
        required: true,
    },
    buyerId: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    offeredRate: {
        type: Number,
        required: true,
    },
    requestedQuantity: {
        type: Number,
        required: true,
    },
    status: {
        type: String,
        enum: ['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED'],
        default: 'PENDING',
    },
}, {
    timestamps: true,
});
const BuyerOffer = mongoose_1.default.model('BuyerOffer', buyerOfferSchema);
exports.default = BuyerOffer;
