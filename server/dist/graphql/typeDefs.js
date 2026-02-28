"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const apollo_server_express_1 = require("apollo-server-express");
const typeDefs = (0, apollo_server_express_1.gql) `
  type User {
    id: ID!
    fullName: String!
    mobileNumber: String!
    email: String
    role: String!
    activeOrdersCount: Int
    createdAt: String
    updatedAt: String
  }

  type AuthPayload {
    token: String!
    user: User!
  }

  type Query {
    hello: String
    me: User
    locations(status: String): [Location!]!
    location(id: ID!): Location
    orders(status: String): [Order!]!
    order(id: ID!): Order
    dashboardStats: DashboardStats
    customers: [User!]!
    myOrders: [Order!]!
    assignedOrders: [User!]! 
    deliveryOrders: [Order!]!
    timeSlots(locationId: ID): [TimeSlot!]!
    transactions: [Transaction!]!
    auditLogs: [AuditLog!]!
    analytics: Analytics!
  }

  type Mutation {
    register(
      fullName: String!
      mobileNumber: String!
      email: String
      password: String!
      role: String
    ): AuthPayload!

    login(
      mobileNumber: String
      email: String
      password: String!
    ): AuthPayload!

    updateProfile(
      fullName: String
      email: String
      defaultLocationId: ID
    ): User!

    # Location Management
    addLocation(
      name: String!
      area: String!
      latitude: Float!
      longitude: Float!
      status: String
    ): Location!

    updateLocation(
      id: ID!
      name: String
      area: String
      latitude: Float
      longitude: Float
      status: String
    ): Location!

    toggleLocationStatus(id: ID!): Location!

    # Time Slot Management (Section 9)
    createTimeSlot(locationId: ID!, startTime: String!, endTime: String!, capacity: Int!): TimeSlot!
    updateTimeSlot(id: ID!, status: String, capacity: Int): TimeSlot!

    # Order Management
    createOrder(
      locationId: ID!
      quantity: Int!
      totalAmount: Float!
      date: String!
      timeSlot: String!
    ): Order!

    updateOrderStatus(
      id: ID!
      status: String!
    ): Order!

    # Payment Module (Section 4.8)
    processPayment(orderId: ID!, paymentMethod: String!, amount: Float!, transactionReference: String): Transaction!

    assignOrderToDelivery(
      orderId: ID!
      deliveryPartnerId: ID!
    ): Order!
    
    # Customer Management (Section 10)
    toggleUserBlockStatus(id: ID!): User!
    updateFCMToken(token: String!): User!
  }

  type Location {
    id: ID!
    name: String!
    area: String!
    latitude: Float!
    longitude: Float!
    status: String!
    createdAt: String
    updatedAt: String
  }

  type Order {
    id: ID!
    user: User!
    location: Location!
    quantity: Int!
    totalAmount: Float!
    date: String!
    timeSlot: String!
    status: String!
    paymentStatus: String!
    createdAt: String
    updatedAt: String
  }

  type DashboardStats {
    totalOrders: Int!
    totalRevenue: Float!
    activeLocations: Int!
    pendingOrders: Int!
  }

  type TimeSlot {
    id: ID!
    location: Location!
    startTime: String!
    endTime: String!
    capacity: Int!
    availableCapacity: Int!
    status: String!
  }

  type Transaction {
    id: ID!
    order: Order!
    user: User!
    paymentMethod: String!
    paymentStatus: String!
    amount: Float!
    transactionReference: String
    createdAt: String
  }

  type AuditLog {
    id: ID!
    admin: User!
    action: String!
    module: String!
    details: String
    createdAt: String
  }

  type RevenuePoint {
    date: String!
    amount: Float!
  }

  type HubStat {
    name: String!
    value: Float!
  }

  type PeakTime {
    time: String!
    orders: Int!
  }

  type Analytics {
    revenueTrend: [RevenuePoint!]!
    hubDistribution: [HubStat!]!
    peakTimes: [PeakTime!]!
  }

  """
  Media item (photo or video) attached to a crop listing
  """
  type CropMedia {
    url: String!
    type: String! # IMAGE | VIDEO
    thumbnailUrl: String
  }

  """
  Location details for a crop. Visible only to Admins at the API level.
  """
  type CropLocation {
    addressLine: String
    village: String
    taluk: String
    district: String
    state: String
    pincode: String
    lat: Float
    lng: Float
  }

  """
  Farmer crop listing with local rate and media.
  """
  type Crop {
    id: ID!
    cropName: String!
    category: String!
    quantity: Float!
    unit: String!
    media: [CropMedia!]!
    status: String!
    createdAt: String
    updatedAt: String

    # Admin-only
    localRate: Float
    location: CropLocation
    farmer: User
  }

  """
  Professional buyer offer/bid on a crop.
  """
  type BuyerOffer {
    id: ID!
    crop: Crop!
    offeredRate: Float!
    requestedQuantity: Float!
    status: String!
    createdAt: String
    updatedAt: String
  }

  """
  Marketplace order connecting one farmer and one buyer.
  """
  type AgriOrder {
    id: ID!
    crop: Crop!
    quantity: Float!
    farmerRateFinal: Float!
    buyerRateFinal: Float!
    status: String!
    deliveryInstructions: String
    advanceAmount: Float!
    advancePaid: Boolean!
    createdAt: String
    updatedAt: String
  }

  extend type Query {
    myCrops: [Crop!]!
    adminCrops(status: String): [Crop!]!
    publicCrops: [Crop!]!
    crop(id: ID!): Crop

    myBuyerOffers: [BuyerOffer!]!
    adminOffers(cropId: ID!): [BuyerOffer!]!

    myFarmerOrders: [AgriOrder!]!
    myBuyerOrders: [AgriOrder!]!
    adminAgriOrders(status: String): [AgriOrder!]!
  }

  extend type Mutation {
    # Auth / Role helpers
    grantAdminAccess(userId: ID!): User!

    # Farmer flows
    createCrop(
      cropName: String!
      category: String!
      quantity: Float!
      unit: String
      localRate: Float!
      media: [String!]!
      mediaTypes: [String!]!
      addressLine: String
      village: String
      taluk: String
      district: String
      state: String
      pincode: String
      lat: Float
      lng: Float
    ): Crop!

    updateCropLocalRate(cropId: ID!, localRate: Float!): Crop!

    # Buyer flows
    createBuyerOffer(
      cropId: ID!
      offeredRate: Float!
      requestedQuantity: Float!
    ): BuyerOffer!

    # Admin flows
    reviewCrop(
      cropId: ID!
      approve: Boolean!
      adminNotes: String
    ): Crop!

    createAgriOrderFromOffer(
      offerId: ID!
      quantity: Float!
      farmerRateFinal: Float!
      buyerRateFinal: Float!
      advanceAmount: Float!
      deliveryInstructions: String
    ): AgriOrder!

    markAgriOrderAdvancePaid(
      orderId: ID!
      paymentReference: String
    ): AgriOrder!
  }
`;
exports.default = typeDefs;
