import mongoose from 'mongoose';
import { env } from '../../config/env.js';

export async function connectDatabase(): Promise<void> {
  if (!env.MONGODB_URI) {
    throw new Error('MONGODB_URI is required in backend/.env');
  }
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.MONGODB_URI);
  console.log('Connected to MongoDB');
}
