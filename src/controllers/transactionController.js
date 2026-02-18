import walletService from '../services/walletService.js';


class TransactionController {
  
  async topUp(req, res) {
    const { userId, assetTypeId, amount, metadata } = req.body;
    const idempotencyKey = req.headers['idempotency-key'] || null;

    const result = await walletService.topUp({
      userId,
      assetTypeId,
      amount,
      idempotencyKey,
      metadata,
    });

    res.status(201).json({ success: true, data: result });
  }


  async bonus(req, res) {
    const { userId, assetTypeId, amount, metadata } = req.body;
    const idempotencyKey = req.headers['idempotency-key'] || null;

    const result = await walletService.bonus({
      userId,
      assetTypeId,
      amount,
      idempotencyKey,
      metadata,
    });

    res.status(201).json({ success: true, data: result });
  }

 
  async spend(req, res) {
    const { userId, assetTypeId, amount, metadata } = req.body;
    const idempotencyKey = req.headers['idempotency-key'] || null;

    const result = await walletService.spend({
      userId,
      assetTypeId,
      amount,
      idempotencyKey,
      metadata,
    });

    res.status(201).json({ success: true, data: result });
  }
}

export default new TransactionController();
