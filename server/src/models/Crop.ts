import mongoose from 'mongoose';

const mediaSchema = new mongoose.Schema(
  {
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
  },
  { _id: false }
);

const locationSchema = new mongoose.Schema(
  {
    addressLine: String,
    village: String,
    taluk: String,
    district: String,
    state: String,
    pincode: String,
    lat: Number,
    lng: Number,
  },
  { _id: false }
);

const cropSchema = new mongoose.Schema(
  {
    farmerId: {
      type: mongoose.Schema.Types.ObjectId,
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
        validator: function (value: unknown[]) {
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
  },
  {
    timestamps: true,
  }
);

const Crop = mongoose.model('Crop', cropSchema);

export default Crop;

