import { Router } from 'express';
import * as settingsController from '../controllers/settings.controller';

const router = Router();

router.get('/', settingsController.getSettings);
router.put('/:key', settingsController.updateSetting);

export default router;
