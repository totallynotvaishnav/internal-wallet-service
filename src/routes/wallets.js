import { Router } from 'express';
import walletController from '../controllers/walletController.js';

const router = Router();

router.get('/user/:userId', walletController.getUserWallets.bind(walletController));
router.get('/:walletId/balance', walletController.getBalance.bind(walletController));
router.get('/:walletId/history', walletController.getHistory.bind(walletController));

export default router;
