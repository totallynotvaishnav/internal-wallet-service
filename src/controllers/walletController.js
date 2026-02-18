import walletService from '../services/walletService.js';


class WalletController {
  
  async getBalance(req, res) {
    const walletId = parseInt(req.params.walletId, 10);
    const result = await walletService.getBalance(walletId);
    res.json({ success: true, data: result });
  }


  async getHistory(req, res) {
    const walletId = parseInt(req.params.walletId, 10);
    const limit = parseInt(req.query.limit, 10) || 20;
    const offset = parseInt(req.query.offset, 10) || 0;

    const result = await walletService.getHistory(walletId, { limit, offset });
    res.json({ success: true, data: result });
  }

 
  async getUserWallets(req, res) {
    const userId = parseInt(req.params.userId, 10);
    const wallets = await walletService.getUserWallets(userId);
    res.json({ success: true, data: wallets });
  }
}

export default new WalletController();
