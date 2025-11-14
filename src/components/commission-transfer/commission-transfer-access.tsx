'use client';

import { PublicKey, Transaction, TransactionInstruction, SystemProgram } from '@solana/web3.js';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { useMutation } from '@tanstack/react-query';
import BN from 'bn.js';
import idl from '../../commission_transfer.json';

const PROGRAM_ID = new PublicKey(idl.address);
const LAMPORTS_PER_SOL = 1_000_000_000;

export function useCommissionTransfer() {
  const { connection } = useConnection();
  const { publicKey, sendTransaction } = useWallet();

  const transferWithFee = useMutation({
    mutationKey: ['commission-transfer', 'transfer'],
    mutationFn: async ({
      recipientAddress,
      feeReceiverAddress,
      amountSol,
      feeBps,
    }: {
      recipientAddress: string;
      feeReceiverAddress: string;
      amountSol: number;
      feeBps: number;
    }) => {
      if (!publicKey) throw new Error('Wallet not connected');

      if (feeBps < 0 || feeBps > 10000) {
        throw new Error('Fee must be between 0 and 10000 basis points');
      }

      const recipient = new PublicKey(recipientAddress);
      const feeReceiver = new PublicKey(feeReceiverAddress);
      const amountLamports = new BN(amountSol * LAMPORTS_PER_SOL);

      const discriminator = Buffer.from([140, 41, 159, 221, 159, 13, 211, 126]);
      
      const amountBuffer = Buffer.alloc(8);
      amountBuffer.writeBigUInt64LE(BigInt(amountLamports.toString()));
      
      const feeBpsBuffer = Buffer.alloc(2);
      feeBpsBuffer.writeUInt16LE(feeBps);
      
      const data = Buffer.concat([discriminator, amountBuffer, feeBpsBuffer]);

      const instruction = new TransactionInstruction({
        keys: [
          { pubkey: publicKey, isSigner: true, isWritable: true },
          { pubkey: recipient, isSigner: false, isWritable: true },
          { pubkey: feeReceiver, isSigner: false, isWritable: true },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
        ],
        programId: PROGRAM_ID,
        data,
      });

      const transaction = new Transaction().add(instruction);
      const signature = await sendTransaction(transaction, connection);
      await connection.confirmTransaction(signature, 'confirmed');

      return signature;
    },
    onSuccess: (signature) => {
      console.log('✅ Transfer successful:', signature);
    },
    onError: (error: Error) => {
      console.error('❌ Transfer failed:', error.message);
    },
  });

  return {
    transferWithFee,
    publicKey,
  };
}
