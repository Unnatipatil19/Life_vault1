import mongoose from 'mongoose';
import { config } from './env.ts';
import { logger } from './logger.ts';

export async function connectDatabase(uri: string = config.mongodbUri): Promise<typeof mongoose> {
  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
    maxPoolSize: 10,
  });
  logger.info('db_connected', { host: conn.connection.host, name: conn.connection.name });
  return conn;
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    logger.info('db_disconnected');
  }
}

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === 1;
}
