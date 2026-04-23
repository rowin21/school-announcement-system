import { Router } from 'express';
import * as announcementController from '../controllers/announcement.controller';

const router = Router();

router.get('/', announcementController.getAnnouncements);
router.get('/:id', announcementController.getAnnouncementById);
router.post('/', announcementController.createAnnouncement);
router.post('/:id/dispatch', announcementController.dispatchAnnouncementHandler);
router.patch('/:id/cancel', announcementController.cancelAnnouncement);
router.get('/:id/logs', announcementController.getAnnouncementLogs);

export default router;
