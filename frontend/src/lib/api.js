import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

const client = axios.create({ baseURL: API });

export const fetchSections = async () => {
  const { data } = await client.get('/sections');
  return data;
};

export const fetchHymns = async ({ q, section } = {}) => {
  const params = {};
  if (q) params.q = q;
  if (section) params.section = section;
  const { data } = await client.get('/hymns', { params });
  return data;
};

export const fetchHymn = async (id) => {
  const { data } = await client.get(`/hymns/${id}`);
  return data;
};

export const updateHymn = async (id, payload) => {
  const { data } = await client.put(`/hymns/${id}`, payload);
  return data;
};
