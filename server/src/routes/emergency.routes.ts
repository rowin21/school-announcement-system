import { Router } from 'express';
import * as emergencyController from '../controllers/emergency.controller';

const router = Router();

router.post('/trigger', emergencyController.triggerEmergency);
router.post('/upload', emergencyController.upload.single('audio'), emergencyController.uploadEmergencyAudio);
router.get('/status', emergencyController.getEmergencyStatus);

export default router;
