import express from 'express';
import {
  getTechnologies,
  getTechnologyById,
  createTechnology,
  updateTechnology,
  deleteTechnology,
} from '../controllers/technologyController.js';
import { protect, adminOnly } from '../middleware/authMiddleware.js';

const router = express.Router();

// Read routes — accessible by authenticated users & public
router.get('/', getTechnologies);
router.get('/:id', getTechnologyById);

// Admin-protected mutation routes
router.post('/', protect, adminOnly, createTechnology);
router.put('/:id', protect, adminOnly, updateTechnology);
router.delete('/:id', protect, adminOnly, deleteTechnology);

export default router;
