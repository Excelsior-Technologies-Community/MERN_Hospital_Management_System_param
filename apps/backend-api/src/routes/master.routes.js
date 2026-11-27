import { Router } from 'express';
import { getCountries, getStates, getCities } from '../controllers/master.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = Router();

// Location masters (protected by authentication)
router.get('/countries', authenticate, getCountries);
router.get('/states', authenticate, getStates);
router.get('/cities', authenticate, getCities);

export default router;
