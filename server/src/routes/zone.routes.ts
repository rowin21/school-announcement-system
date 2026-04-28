import { Router } from 'express';
import * as zoneController from '../controllers/zone.controller';

const router = Router();

// Floors
router.get('/floors', zoneController.getFloors);
router.get('/floors/:id', zoneController.getFloor);
router.post('/floors', zoneController.createFloor);
router.put('/floors/:id', zoneController.updateFloor);
router.delete('/floors/:id', zoneController.deleteFloor);

// Grades
router.get('/grades', zoneController.getGrades);
router.get('/grades/:id', zoneController.getGrade);
router.post('/grades', zoneController.createGrade);
router.put('/grades/:id', zoneController.updateGrade);
router.delete('/grades/:id', zoneController.deleteGrade);

// Sections
router.get('/sections', zoneController.getSections);
router.get('/sections/:id', zoneController.getSection);
router.get('/sections/by-floor/:floorId', zoneController.getSectionsByFloor);
router.get('/sections/by-grade/:gradeId', zoneController.getSectionsByGrade);
router.post('/sections', zoneController.createSection);
router.put('/sections/:id', zoneController.updateSection);
router.delete('/sections/:id', zoneController.deleteSection);

// Speakers
router.get('/speakers', zoneController.getSpeakers);
router.get('/speakers/by-section/:sectionId', zoneController.getSpeakersBySection);
router.get('/speakers/by-floor/:floorId', zoneController.getSpeakersByFloor);
router.post('/speakers', zoneController.createSpeaker);
router.put('/speakers/:id', zoneController.updateSpeaker);
router.delete('/speakers/:id', zoneController.deleteSpeaker);
router.patch('/speakers/:id/toggle', zoneController.toggleSpeaker);

export default router;
