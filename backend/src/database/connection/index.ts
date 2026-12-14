import mongoose from 'mongoose';
import { env } from '../../config/env.js';

export async function connectDatabase(): Promise<void> {
  mongoose.set('strictQuery', true);

  if (process.env.USE_IN_MEMORY_DB === 'true') {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    console.log('Connected to local in-memory MongoDB (development)');
    return;
  }

  try {
    await mongoose.connect(env.MONGODB_URI);
    console.log('Connected to MongoDB');
  } catch (err) {
    if (env.NODE_ENV === 'development' && env.MONGODB_URI.includes('127.0.0.1:27017')) {
      console.warn('Local MongoDB not running on 127.0.0.1:27017; starting mongodb-memory-server for development...');
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      const mongod = await MongoMemoryServer.create();
      await mongoose.connect(mongod.getUri());
      console.log('Connected to local in-memory MongoDB (development)');
      return;
    }
    throw err;
  }
}
