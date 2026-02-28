import mongoose from 'mongoose';

const buyerOfferSchema = new mongoose.Schema(
  {
    cropId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Crop',
      required: true,
    },
    buyerId: {
      type: mongoose.Schema.Types.ObjectId,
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
  },
  {
    timestamps: true,
  }
);

const BuyerOffer = mongoose.model('BuyerOffer', buyerOfferSchema);

export default BuyerOffer;

