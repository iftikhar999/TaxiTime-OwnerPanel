import axios from "axios";

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:3000/api";

export const v2Client = axios.create({
  baseURL: `${API_BASE}/v2`,
  timeout: 15000,
});

export const v1Client = axios.create({
  baseURL: API_BASE,
  timeout: 15000,
});

[v1Client, v2Client].forEach((c) => {
  c.interceptors.request.use((config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });
});

export const checkV2Availability = async () => {
  try {
    const res = await v2Client.get("/health");
    return res.status === 200;
  } catch (e) {
    return false;
  }
};

export const withFallback = async <T>(fn: () => Promise<T>, fb: () => Promise<T>): Promise<T> => {
  try {
    return await fn();
  } catch (e) {
    return fb();
  }
};

export default { v1Client, v2Client, withFallback, checkV2Availability };
