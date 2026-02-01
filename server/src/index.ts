import express from 'express';
import { ApolloServer, gql } from 'apollo-server-express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import connectDB from './config/db';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

// Connect to Database
connectDB();

import typeDefs from './graphql/typeDefs';
import resolvers from './graphql/resolvers';

import jwt from 'jsonwebtoken';

const getUser = (token: string) => {
  if (token) {
    try {
      return jwt.verify(token, process.env.JWT_SECRET || 'secret');
    } catch (err) {
      return null;
    }
  }
  return null;
};

const startServer = async () => {
  const app = express();
  app.use(cors());

  const server = new ApolloServer({
    typeDefs,
    resolvers,
    context: ({ req }) => {
      // Check database connection
      if (mongoose.connection.readyState !== 1) {
        throw new Error('Database is still connecting or disconnected. Please try again in a moment.');
      }

      const token = req.headers.authorization || '';
      // Remove 'Bearer ' if present
      const tokenValue = token.replace('Bearer ', '');
      const user = getUser(tokenValue);
      return { user };
    }
  });
  await server.start();
  server.applyMiddleware({ app: app as any });

  const PORT = process.env.PORT || 4000;

  app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`Server is running on http://0.0.0.0:${PORT}${server.graphqlPath}`);
  });
};

startServer();
