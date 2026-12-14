import { createApp } from './app.js';
import { connectDatabase } from './database/connection/index.js';
import { env } from './config/env.js';

async function bootstrap() {
  await connectDatabase();
  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`ESSPROUT API listening on port ${env.PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start ESSPROUT API:', err);
  process.exit(1);
});
