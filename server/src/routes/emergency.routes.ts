import { Router } from 'express';
import * as emergencyController from '../controllers/emergency.controller';

const router = Router();

router.get('/', emergencyController.getEmergencies);
router.post('/', emergencyController.upload.single('audio'), emergencyController.createEmergency);
router.post('/trigger/:id', emergencyController.triggerEmergency);
router.delete('/:id', emergencyController.deleteEmergency);

// Keep legacy trigger for live if needed, or handle live differently
router.post('/trigger-live', (req, res) => {
    res.json({ status: 'ok', wsUrl: '/ws/emergency' });
});

export default router;
