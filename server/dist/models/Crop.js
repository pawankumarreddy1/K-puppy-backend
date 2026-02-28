"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const mediaSchema = new mongoose_1.default.Schema({
    url: {
        type: String,
        required: true,
    },
    type: {
        type: String,
        enum: ['IMAGE', 'VIDEO'],
        required: true,
    },
    thumbnailUrl: {
        type: String,
    },
}, { _id: false });
const locationSchema = new mongoose_1.default.Schema({
    addressLine: String,
    village: String,
    taluk: String,
    district: String,
    state: String,
    pincode: String,
    lat: Number,
    lng: Number,
}, { _id: false });
const cropSchema = new mongoose_1.default.Schema({
    farmerId: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    cropName: {
        type: String,
        required: true,
    },
    category: {
        type: String,
        required: true,
    },
    quantity: {
        type: Number,
        required: true,
    },
    unit: {
        type: String,
        default: 'KG',
    },
    localRate: {
        type: Number,
        required: true,
    },
    location: locationSchema,
    media: {
        type: [mediaSchema],
        validate: {
            validator: function (value) {
                return Array.isArray(value) && value.length > 0;
            },
            message: 'At least one media item (photo or video) is required',
        },
        required: true,
    },
    status: {
        type: String,
        enum: ['PENDING_REVIEW', 'APPROVED', 'REJECTED', 'CLOSED'],
        default: 'PENDING_REVIEW',
    },
    adminNotes: {
        type: String,
    },
}, {
    timestamps: true,
});
const Crop = mongoose_1.default.model('Crop', cropSchema);
exports.default = Crop;
