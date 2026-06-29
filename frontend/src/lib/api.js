import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

const client = axios.create({ baseURL: API, withCredentials: true });

// ---- Site ----
export const fetchSite = async () => (await client.get('/site')).data;
export const updateSite = async (payload) => (await client.put('/admin/site', payload)).data;
export const updateColors = async (payload) => (await client.put('/admin/colors', payload)).data;

// ---- Auth ----
export const authSession = async (sessionId) =>
  (await client.post('/auth/session', null, { headers: { 'X-Session-ID': sessionId } })).data;
export const authMe = async () => (await client.get('/auth/me')).data;
export const authLogout = async () => (await client.post('/auth/logout')).data;

// ---- Articles ----
export const fetchArticles = async (includeDrafts = false) =>
  (await client.get('/articles', { params: { include_drafts: includeDrafts } })).data;
export const fetchArticle = async (slug) => (await client.get(`/articles/${slug}`)).data;
export const createArticle = async (payload) => (await client.post('/admin/articles', payload)).data;
export const updateArticle = async (id, payload) => (await client.put(`/admin/articles/${id}`, payload)).data;
export const deleteArticle = async (id) => (await client.delete(`/admin/articles/${id}`)).data;

// ---- Courses ----
export const fetchCourses = async () => (await client.get('/courses')).data;
export const fetchCourse = async (id) => (await client.get(`/courses/${id}`)).data;
export const createCourse = async (payload) => (await client.post('/admin/courses', payload)).data;
export const updateCourse = async (id, payload) => (await client.put(`/admin/courses/${id}`, payload)).data;
export const deleteCourse = async (id) => (await client.delete(`/admin/courses/${id}`)).data;

// ---- Admin: users ----
export const fetchAdminUsers = async () => (await client.get('/admin/users')).data;
export const inviteAdmin = async (email) => (await client.post('/admin/invite-admin', { email })).data;
export const setUserRole = async (userId, role) =>
  (await client.post(`/admin/users/${userId}/role?role=${role}`)).data;

// ---- Hymnal ----
export const fetchSections = async () => (await client.get('/hymns/sections')).data;
export const fetchHymns = async ({ q, section } = {}) => {
  const params = {};
  if (q) params.q = q;
  if (section) params.section = section;
  return (await client.get('/hymns', { params })).data;
};
export const fetchHymn = async (id) => (await client.get(`/hymns/${id}`)).data;
export const updateHymn = async (id, payload) =>
  (await client.put(`/admin/hymns/${id}`, payload)).data;

// ---- Sermons ----
export const fetchSermons = async () => (await client.get('/sermons')).data;

// ---- Bookstore ----
export const fetchBooks = async (category) =>
  (await client.get('/books', { params: category ? { category } : {} })).data;
export const fetchBook = async (id) => (await client.get(`/books/${id}`)).data;
export const fetchBookCategories = async () => (await client.get('/books/categories')).data;
export const createBook = async (payload) => (await client.post('/admin/books', payload)).data;
export const updateBook = async (id, payload) => (await client.put(`/admin/books/${id}`, payload)).data;
export const deleteBook = async (id) => (await client.delete(`/admin/books/${id}`)).data;

export const submitOrder = async (payload) => (await client.post('/orders', payload)).data;
export const fetchOrders = async () => (await client.get('/admin/orders')).data;
export const updateOrderStatus = async (id, status) =>
  (await client.put(`/admin/orders/${id}/status?status=${status}`)).data;
