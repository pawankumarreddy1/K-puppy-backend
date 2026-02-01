import { gql } from 'apollo-server-express';

const typeDefs = gql`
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
`;

export default typeDefs;
