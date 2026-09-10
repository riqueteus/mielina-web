import { Router } from 'express';
import { criarFeedback } from '../controllers/feedback.controller';

const router = Router();

router.post('/feedback', criarFeedback);

export default router;