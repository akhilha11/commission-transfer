'use client';

import { CommissionTransferForm } from './commission-transfer-ui';

export default function CommissionTransferFeature() {
  return (
    <div className="max-w-2xl mx-auto">
      <div className="space-y-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold">Commission Transfer</h1>
          <p className="text-gray-500 mt-2">
            Transfer SOL with automatic commission fees
          </p>
        </div>
        
        <CommissionTransferForm />
      </div>
    </div>
  );
}
