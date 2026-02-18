import { Router } from 'express';
import transactionController from '../controllers/transactionController.js';
import idempotency from '../middleware/idempotency.js';
import validateRequest from '../middleware/validateRequest.js';

const router = Router();

const txnValidation = validateRequest(['userId', 'assetTypeId', 'amount']);

router.post(
  '/topup',
  idempotency,
  txnValidation,
  transactionController.topUp.bind(transactionController)
);

router.post(
  '/bonus',
  idempotency,
  txnValidation,
  transactionController.bonus.bind(transactionController)
);

router.post(
  '/spend',
  idempotency,
  txnValidation,
  transactionController.spend.bind(transactionController)
);

export default router;
