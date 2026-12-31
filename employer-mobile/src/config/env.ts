import { Platform } from 'react-native';

const DEFAULT_HOST = Platform.OS === 'android' ? 'http://10.0.2.2:5000' : 'http://localhost:5000';

export const ENV = {
  API_BASE_URL: `${DEFAULT_HOST}/api/v1`,
  HEALTH_URL: `${DEFAULT_HOST}/health`,
};
