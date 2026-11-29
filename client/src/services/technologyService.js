import api from './api.js';

export const technologyService = {
  getTechnologies: (params = {}) => api.get('/technologies', { params }),
  getTechnologyById: (id) => api.get(`/technologies/${id}`),
  createTechnology: (data) => api.post('/technologies', data),
  updateTechnology: (id, data) => api.put(`/technologies/${id}`, data),
  deleteTechnology: (id) => api.delete(`/technologies/${id}`),
};
