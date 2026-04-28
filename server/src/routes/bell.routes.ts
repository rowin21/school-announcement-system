import { Router } from 'express';
import * as bellController from '../controllers/bell.controller';

const router = Router();

router.get('/', bellController.getBells);
router.get('/:id', bellController.getBellById);
router.post('/', bellController.createBell);
router.put('/:id', bellController.updateBell);
router.delete('/:id', bellController.deleteBell);
router.patch('/:id/toggle', bellController.toggleBell);

export default router;
