import { Router } from 'express';
import * as audioController from '../controllers/audio.controller';
import { upload } from '../controllers/audio.controller';

const router = Router();

router.get('/clips', audioController.getClips);
router.get('/clips/:id', audioController.getClipById);
router.post('/upload', upload.single('audio'), audioController.uploadClip);
router.get('/clips/:id/stream', audioController.streamClip);
router.delete('/clips/:id', audioController.deleteClip);

export default router;
