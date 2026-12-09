import { NextFunction, Request, Response, Router } from 'express';
import multer from 'multer';
import { autenticar } from '../middlewares/auth.middleware';
import { rateLimitRessonancia } from '../middlewares/rate-limit.middleware';
import { listarHistorico, obterVolumes, segmentar, statusSegmentacao } from '../controllers/ressonancia.controller';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
});

function uploadUnico(campo: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    upload.single(campo)(req, res, (err: unknown) => {
      if (err) {
        const ehLimite = (err as { code?: string })?.code === 'LIMIT_FILE_SIZE';
        const status = ehLimite ? 413 : 400;
        return res.status(status).json({
          erro: ehLimite
            ? 'Arquivo muito grande. O limite é de 50 MB.'
            : 'Falha ao ler o arquivo enviado.',
        });
      }
      next();
    });
  };
}

router.post('/ressonancia/segmentar', autenticar, rateLimitRessonancia, uploadUnico('arquivo'), segmentar);
router.get('/ressonancia/segmentar/:jobId', autenticar, statusSegmentacao);
router.get('/ressonancia/historico', listarHistorico);
router.get('/ressonancia/historico/:id/volumes', obterVolumes);

export default router;
