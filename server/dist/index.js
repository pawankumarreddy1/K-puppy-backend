"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const apollo_server_express_1 = require("apollo-server-express");
const cors_1 = __importDefault(require("cors"));
const dotenv_1 = __importDefault(require("dotenv"));
const db_1 = __importDefault(require("./config/db"));
dotenv_1.default.config();
// Connect to Database
(0, db_1.default)();
const typeDefs_1 = __importDefault(require("./graphql/typeDefs"));
const resolvers_1 = __importDefault(require("./graphql/resolvers"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const getUser = (token) => {
    if (token) {
        try {
            return jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET || 'secret');
        }
        catch (err) {
            return null;
        }
    }
    return null;
};
const startServer = async () => {
    const app = (0, express_1.default)();
    app.use((0, cors_1.default)());
    const server = new apollo_server_express_1.ApolloServer({
        typeDefs: typeDefs_1.default,
        resolvers: resolvers_1.default,
        context: ({ req }) => {
            const token = req.headers.authorization || '';
            // Remove 'Bearer ' if present
            const tokenValue = token.replace('Bearer ', '');
            const user = getUser(tokenValue);
            return { user };
        }
    });
    await server.start();
    server.applyMiddleware({ app: app });
    const PORT = process.env.PORT || 4000;
    app.listen(Number(PORT), '0.0.0.0', () => {
        console.log(`Server is running on http://0.0.0.0:${PORT}${server.graphqlPath}`);
    });
};
startServer();
