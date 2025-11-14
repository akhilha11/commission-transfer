'use client';

import { useState } from 'react';
import { useCommissionTransfer } from './commission-transfer-data-access';
import { PublicKey } from '@solana/web3.js';

const DEFAULT_FEE_BPS = 250; // 2.5%

export function CommissionTransferForm() {
  const { transferWithFee, publicKey } = useCommissionTransfer();
  
  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!publicKey) {
      alert('Please connect your wallet');
      return;
    }

    try {
      new PublicKey(recipient);
    } catch {
      alert('Invalid recipient wallet address');
      return;
    }

    const amountNum = parseFloat(amount);
    if (isNaN(amountNum) || amountNum <= 0) {
      alert('Invalid amount');
      return;
    }

    transferWithFee.mutate({
      recipientAddress: recipient,
      amountSol: amountNum,
    });
  };

  const feeAmount = amount && !isNaN(parseFloat(amount)) 
    ? parseFloat(amount) * (DEFAULT_FEE_BPS / 10000) 
    : 0;
  const totalCost = parseFloat(amount || '0') + feeAmount;

  if (!publicKey) {
    return (
      <div className="alert alert-info">
        <span>Connect your wallet to use the transfer feature</span>
      </div>
    );
  }

  return (
    <div className="card bg-base-200 shadow-xl max-w-lg mx-auto">
      <div className="card-body">
        <h2 className="card-title">Transfer SOL with Fee</h2>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="form-control">
            <label className="label">
              <span className="label-text">Recipient Address</span>
            </label>
            <input
              type="text"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder="Enter recipient wallet address"
              className="input input-bordered w-full"
              required
            />
          </div>

          <div className="form-control">
            <label className="label">
              <span className="label-text">Amount (SOL)</span>
            </label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.0"
              step="0.01"
              min="0.001"
              className="input input-bordered w-full"
              required
            />
          </div>

          {amount && parseFloat(amount) > 0 && (
            <div className="alert">
              <div className="w-full">
                <div className="text-sm space-y-1">
                  <div className="flex justify-between">
                    <span>Recipient receives:</span>
                    <span className="font-bold">{amount} SOL</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Platform fee ({(DEFAULT_FEE_BPS / 100).toFixed(2)}%):</span>
                    <span className="font-bold">{feeAmount.toFixed(4)} SOL</span>
                  </div>
                  <div className="flex justify-between border-t pt-1">
                    <span>Total cost:</span>
                    <span className="font-bold">{totalCost.toFixed(4)} SOL</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          <button 
            type="submit" 
            className="btn btn-primary w-full"
            disabled={transferWithFee.isPending}
          >
            {transferWithFee.isPending ? (
              <>
                <span className="loading loading-spinner"></span>
                Processing...
              </>
            ) : (
              'Send Transfer'
            )}
          </button>
        </form>

        {transferWithFee.isSuccess && transferWithFee.data && (
          <div className="alert alert-success mt-4">
            <div className="flex flex-col items-start w-full">
              <span className="font-bold">✅ Transaction Successful!</span>
              <a
                href={`https://explorer.solana.com/tx/${transferWithFee.data}?cluster=devnet`}
                target="_blank"
                rel="noopener noreferrer"
                className="link link-primary text-sm break-all"
              >
                View on Solana Explorer →
              </a>
            </div>
          </div>
        )}

        {transferWithFee.isError && (
          <div className="alert alert-error mt-4">
            <span>❌ Transfer failed. Check console for details.</span>
          </div>
        )}
      </div>
    </div>
  );
}
