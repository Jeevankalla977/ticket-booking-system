const mongoose = require('mongoose');

let mongod = null;

const connectDB = async () => {
  const uri = process.env.MONGODB_URI;

  try {
    if (uri) {
      console.log(`Attempting to connect to MongoDB URI: ${uri}...`);
      await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 2500,
      });
      console.log('MongoDB connected successfully via MONGODB_URI.');
      return;
    }
  } catch (err) {
    console.warn(`Could not connect to ${uri} (${err.message}). Falling back to in-memory MongoDB server...`);
  }

  // Fallback to embedded MongoDB memory server for 100% zero-config execution
  try {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    mongod = await MongoMemoryServer.create();
    const memoryUri = mongod.getUri();
    console.log(`Starting embedded MongoMemoryServer at: ${memoryUri}`);
    await mongoose.connect(memoryUri);
    console.log('MongoDB connected successfully using MongoMemoryServer.');
  } catch (memErr) {
    console.error('Fatal: Failed to connect to MongoDB and failed to start MongoMemoryServer:', memErr);
    process.exit(1);
  }
};

const disconnectDB = async () => {
  try {
    await mongoose.disconnect();
    if (mongod) {
      await mongod.stop();
    }
  } catch (err) {
    console.error('Error disconnecting MongoDB:', err);
  }
};

module.exports = { connectDB, disconnectDB };
