import axios, { type AxiosInstance } from 'axios';

import {
  errorInterceptor,
  requestInterceptor,
  successInterceptor,
} from './interceptors';

const baseURL =
  import.meta.env.VITE_API_ENDPOINT?.trim() || 'http://localhost:4000/v1';

const api: AxiosInstance = axios.create({
  baseURL: baseURL.replace(/\/+$/, ''),
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(requestInterceptor);
api.interceptors.response.use(successInterceptor, errorInterceptor);

export { api };
