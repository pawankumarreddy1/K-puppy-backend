import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema({
    orderId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Order',
        required: true,
    },
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    paymentMethod: {
        type: String,
        enum: ['CASH', 'UPI', 'CARD'],
        required: true,
    },
    paymentStatus: {
        type: String,
        enum: ['INITIATED', 'SUCCESS', 'FAILED', 'REFUNDED'],
        default: 'INITIATED',
    },
    amount: {
        type: Number,
        required: true,
    },
    transactionReference: {
        type: String,
    },
}, {
    timestamps: true,
});

const Transaction = mongoose.model('Transaction', transactionSchema);

export default Transaction;
