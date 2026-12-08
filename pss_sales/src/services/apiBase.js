// The Sales API (FastAPI in ../backend, a drop-in for the old json-server on the same port).
export const API_URL = import.meta.env.VITE_SALES_API_URL || 'http://localhost:3000';
