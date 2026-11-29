import Technology from '../models/Technology.js';
import { logger } from '../utils/logger.js';

// ─── GET /api/technologies ─────────────────────────────────────────────────
export const getTechnologies = async (req, res, next) => {
  try {
    const { category, search } = req.query;
    const filter = {};

    if (category && category !== 'All') {
      filter.category = category;
    }

    if (search) {
      filter.$text = { $search: search };
    }

    const technologies = await Technology.find(filter).sort({ category: 1, popularityScore: -1 });
    res.status(200).json({ success: true, count: technologies.length, technologies: technologies.map((t) => t.toJSON()) });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/technologies/:id ─────────────────────────────────────────────
export const getTechnologyById = async (req, res, next) => {
  try {
    const tech = await Technology.findById(req.params.id);
    if (!tech) {
      res.status(404);
      throw new Error('Technology not found.');
    }
    res.status(200).json({ success: true, technology: tech.toJSON() });
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/technologies (Admin) ────────────────────────────────────────
export const createTechnology = async (req, res, next) => {
  try {
    const {
      name,
      category,
      description,
      strengths,
      weaknesses,
      useCases,
      limitations,
      scalabilityScore,
      performanceScore,
      costScore,
      complexityScore,
      securityScore,
      popularityScore,
      compatibility,
      recommendedFor,
      notRecommendedFor,
      logoUrl,
    } = req.body;

    if (!name || !category || !description) {
      res.status(400);
      throw new Error('Name, category, and description are required fields.');
    }

    const existing = await Technology.findOne({
      name: { $regex: new RegExp(`^${name.trim()}$`, 'i') },
    });
    if (existing) {
      res.status(409);
      throw new Error(`A technology named "${name}" already exists.`);
    }

    const tech = new Technology({
      name: name.trim(),
      category: category.trim(),
      description: description.trim(),
      strengths: Array.isArray(strengths) ? strengths : [],
      weaknesses: Array.isArray(weaknesses) ? weaknesses : [],
      useCases: Array.isArray(useCases) ? useCases : [],
      limitations: Array.isArray(limitations) ? limitations : [],
      scalabilityScore: Number(scalabilityScore) || 5,
      performanceScore: Number(performanceScore) || 5,
      costScore: Number(costScore) || 5,
      complexityScore: Number(complexityScore) || 5,
      securityScore: Number(securityScore) || 5,
      popularityScore: Number(popularityScore) || 5,
      compatibility: Array.isArray(compatibility) ? compatibility : [],
      recommendedFor: Array.isArray(recommendedFor) ? recommendedFor : [],
      notRecommendedFor: Array.isArray(notRecommendedFor) ? notRecommendedFor : [],
      logoUrl: logoUrl?.trim() || '',
    });

    await tech.save();
    logger.info(`[Admin] Technology created: ${tech.name} (${tech.category}) by user ${req.user?.email || 'admin'}`);

    res.status(201).json({
      success: true,
      message: `Technology "${tech.name}" created successfully.`,
      technology: tech.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

// ─── PUT /api/technologies/:id (Admin) ─────────────────────────────────────
export const updateTechnology = async (req, res, next) => {
  try {
    const tech = await Technology.findById(req.params.id);
    if (!tech) {
      res.status(404);
      throw new Error('Technology not found.');
    }

    const {
      name,
      category,
      description,
      strengths,
      weaknesses,
      useCases,
      limitations,
      scalabilityScore,
      performanceScore,
      costScore,
      complexityScore,
      securityScore,
      popularityScore,
      compatibility,
      recommendedFor,
      notRecommendedFor,
      logoUrl,
    } = req.body;

    if (name && name.trim() !== tech.name) {
      const duplicate = await Technology.findOne({
        name: { $regex: new RegExp(`^${name.trim()}$`, 'i') },
        _id: { $ne: tech._id },
      });
      if (duplicate) {
        res.status(409);
        throw new Error(`Another technology named "${name}" already exists.`);
      }
      tech.name = name.trim();
    }

    if (category) tech.category = category.trim();
    if (description !== undefined) tech.description = description.trim();
    if (strengths !== undefined) tech.strengths = Array.isArray(strengths) ? strengths : [];
    if (weaknesses !== undefined) tech.weaknesses = Array.isArray(weaknesses) ? weaknesses : [];
    if (useCases !== undefined) tech.useCases = Array.isArray(useCases) ? useCases : [];
    if (limitations !== undefined) tech.limitations = Array.isArray(limitations) ? limitations : [];

    if (scalabilityScore !== undefined) tech.scalabilityScore = Math.min(10, Math.max(1, Number(scalabilityScore) || 5));
    if (performanceScore !== undefined) tech.performanceScore = Math.min(10, Math.max(1, Number(performanceScore) || 5));
    if (costScore !== undefined) tech.costScore = Math.min(10, Math.max(1, Number(costScore) || 5));
    if (complexityScore !== undefined) tech.complexityScore = Math.min(10, Math.max(1, Number(complexityScore) || 5));
    if (securityScore !== undefined) tech.securityScore = Math.min(10, Math.max(1, Number(securityScore) || 5));
    if (popularityScore !== undefined) tech.popularityScore = Math.min(10, Math.max(1, Number(popularityScore) || 5));

    if (compatibility !== undefined) tech.compatibility = Array.isArray(compatibility) ? compatibility : [];
    if (recommendedFor !== undefined) tech.recommendedFor = Array.isArray(recommendedFor) ? recommendedFor : [];
    if (notRecommendedFor !== undefined) tech.notRecommendedFor = Array.isArray(notRecommendedFor) ? notRecommendedFor : [];
    if (logoUrl !== undefined) tech.logoUrl = logoUrl.trim();

    await tech.save();
    logger.info(`[Admin] Technology updated: ${tech.name} (${tech.category}) by user ${req.user?.email || 'admin'}`);

    res.status(200).json({
      success: true,
      message: `Technology "${tech.name}" updated successfully.`,
      technology: tech.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

// ─── DELETE /api/technologies/:id (Admin) ──────────────────────────────────
export const deleteTechnology = async (req, res, next) => {
  try {
    const tech = await Technology.findById(req.params.id);
    if (!tech) {
      res.status(404);
      throw new Error('Technology not found.');
    }

    const techName = tech.name;
    await tech.deleteOne();
    logger.info(`[Admin] Technology deleted: ${techName} by user ${req.user?.email || 'admin'}`);

    res.status(200).json({
      success: true,
      message: `Technology "${techName}" was permanently removed from knowledge base.`,
    });
  } catch (err) {
    next(err);
  }
};
