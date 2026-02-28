import mongoose from 'mongoose';

const agriOrderSchema = new mongoose.Schema(
  {
    cropId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Crop',
      required: true,
    },
    farmerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    buyerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    acceptedOfferId: {
      type: mongoose.Schema.Types.ObjectId,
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
  },
  {
    timestamps: true,
  }
);

const AgriOrder = mongoose.model('AgriOrder', agriOrderSchema);

export default AgriOrder;

