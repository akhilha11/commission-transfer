'use client';

import { PublicKey, Transaction, TransactionInstruction, SystemProgram } from '@solana/web3.js';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { useMutation } from '@tanstack/react-query';
import BN from 'bn.js';
import idl from '../../commission_transfer.json';

const PROGRAM_ID = new PublicKey(idl.address);
const FEE_RECEIVER_ADDRESS = new PublicKey("B1zAV51zSoK481e6Y5Zim8dXYr9aL7e4Ns69FSqNzw5U");
const LAMPORTS_PER_SOL = 1_000_000_000;
const DEFAULT_FEE_BPS = 250; // 2.5%

// Browser-compatible function to write u64 little-endian
function writeBigUInt64LE(value: bigint): Buffer {
  const buffer = Buffer.alloc(8);
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  view.setBigUint64(0, value, true); // true = little-endian
  return buffer;
}

// Browser-compatible function to write u16 little-endian
function writeUInt16LE(value: number): Buffer {
  const buffer = Buffer.alloc(2);
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  view.setUint16(0, value, true); // true = little-endian
  return buffer;
}

export function useCommissionTransfer() {
  const { connection } = useConnection();
  const { publicKey, sendTransaction } = useWallet();

  const transferWithFee = useMutation({
    mutationKey: ['commission-transfer', 'transfer'],
    mutationFn: async ({
      recipientAddress,
      amountSol,
    }: {
      recipientAddress: string;
      amountSol: number;
    }) => {
      if (!publicKey) throw new Error('Wallet not connected');

      const recipient = new PublicKey(recipientAddress);
      const amountLamports = new BN(amountSol * LAMPORTS_PER_SOL);

      // Build instruction data (browser-compatible)
      const discriminator = Buffer.from([140, 41, 159, 221, 159, 13, 211, 126]);
      const amountBuffer = writeBigUInt64LE(BigInt(amountLamports.toString()));
      const feeBpsBuffer = writeUInt16LE(DEFAULT_FEE_BPS);
      
      const data = Buffer.concat([discriminator, amountBuffer, feeBpsBuffer]);

      // Create instruction with fee_receiver
      const instruction = new TransactionInstruction({
        keys: [
          { pubkey: publicKey, isSigner: true, isWritable: true },
          { pubkey: recipient, isSigner: false, isWritable: true },
          { pubkey: FEE_RECEIVER_ADDRESS, isSigner: false, isWritable: true },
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
