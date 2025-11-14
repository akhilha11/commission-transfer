import * as anchor from "@coral-xyz/anchor";
import { Program, AnchorProvider, web3 } from "@coral-xyz/anchor";
import { PublicKey, SystemProgram, Keypair, LAMPORTS_PER_SOL, Connection } from "@solana/web3.js";
import fs from "fs";
import BN from "bn.js";

// Import the IDL
import idl from "../target/idl/commission_transfer.json";

// HARDCODED FEE RECEIVER - Must match your smart contract!
const FEE_RECEIVER_ADDRESS = new PublicKey("B1zAV51zSoK481e6Y5Zim8dXYr9aL7e4Ns69FSqNzw5U");

// --- Setup localnet connection and wallet ---
// const connection = new Connection("http://127.0.0.1:8899", "confirmed");
const connection = new Connection("https://api.devnet.solana.com", "confirmed");

const wallet = new anchor.Wallet(
  Keypair.fromSecretKey(
    Uint8Array.from(JSON.parse(fs.readFileSync("/home/akhil/.config/solana/id.json", "utf-8")))
  )
);

const provider = new AnchorProvider(connection, wallet, { commitment: "confirmed" });
anchor.setProvider(provider);

// --- Program setup ---
const programId = new PublicKey(idl.address);
const program = new Program(idl as any, programId, provider);

console.log("Using program ID from IDL:", programId.toBase58());

// --- Helper to load or create keypair ---
function loadOrCreateKeypair(filepath: string): Keypair {
  if (fs.existsSync(filepath)) {
    console.log(`Loading existing keypair from ${filepath}`);
    const secret = Uint8Array.from(JSON.parse(fs.readFileSync(filepath, "utf-8")));
    return Keypair.fromSecretKey(secret);
  } else {
    console.log(`Creating new keypair at ${filepath}`);
    const keypair = Keypair.generate();
    fs.writeFileSync(filepath, JSON.stringify(Array.from(keypair.secretKey)));
    return keypair;
  }
}

// --- Helper to wait for airdrop ---
async function airdrop(pubkey: PublicKey, amountSol: number) {
  console.log(`Airdropping ${amountSol} SOL to ${pubkey.toBase58()}...`);
  const sig = await connection.requestAirdrop(pubkey, amountSol * LAMPORTS_PER_SOL);
  await connection.confirmTransaction(sig, "confirmed");
  await new Promise(r => setTimeout(r, 1000));
}

// --- Transfer function ---
async function transferWithFee(
  fromKeypair: Keypair,
  toPubkey: PublicKey,
  amountSol: number,
  feeBps: number
) {
  console.log("\n=== Transfer Function Called ===");
  console.log("\n=== Transfer Details ===");
  console.log(`From (Sender): ${fromKeypair.publicKey.toBase58()}`);
  console.log(`To (Recipient): ${toPubkey.toBase58()}`);
  console.log(`Fee Receiver (Hardcoded): ${FEE_RECEIVER_ADDRESS.toBase58()}`);
  console.log(`Amount: ${amountSol} SOL`);
  console.log(`Fee: ${feeBps / 100}% (${feeBps} basis points)`);
  console.log(`Expected fee amount: ${amountSol * (feeBps / 10000)} SOL`);
  console.log(`Total cost: ${amountSol + (amountSol * (feeBps / 10000))} SOL (+ tx fees)`);
  
  const amountLamports = new BN(amountSol * LAMPORTS_PER_SOL);

  try {
    // Manually create instruction data
    const discriminator = Buffer.from([140, 41, 159, 221, 159, 13, 211, 126]);
    
    // Encode amount as u64 (8 bytes, little-endian)
    const amountBuffer = Buffer.alloc(8);
    amountBuffer.writeBigUInt64LE(BigInt(amountLamports.toString()));
    
    // Encode fee_bps as u16 (2 bytes, little-endian)
    const feeBpsBuffer = Buffer.alloc(2);
    feeBpsBuffer.writeUInt16LE(feeBps);
    
    const data = Buffer.concat([discriminator, amountBuffer, feeBpsBuffer]);
    
    console.log("\n=== Manual Instruction Data ===");
    console.log("Instruction data (hex):", data.toString('hex'));
    console.log("Last 2 bytes (fee_bps):", data.slice(16, 18).toString('hex'));
    console.log("Decoded fee_bps:", data.readUInt16LE(16));

    // Create instruction manually - NO fee_receiver in keys!
    const instruction = new web3.TransactionInstruction({
      keys: [
        { pubkey: fromKeypair.publicKey, isSigner: true, isWritable: true },
        { pubkey: toPubkey, isSigner: false, isWritable: true },
        { pubkey: FEE_RECEIVER_ADDRESS, isSigner: false, isWritable: true },
        { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      ],
      programId: programId,
      data: data,
    });

    console.log("\n=== Account Keys ===");
    instruction.keys.forEach((key, idx) => {
      console.log(`${idx}: ${key.pubkey.toBase58()} - writable: ${key.isWritable}, signer: ${key.isSigner}`);
    });

    // Create transaction
    console.log("\n=== Sending Transaction ===");
    const tx = new web3.Transaction().add(instruction);
    const txSig = await provider.sendAndConfirm(tx);

    console.log("✅ Transaction signature:", txSig);
    //console.log(`   View on explorer: https://explorer.solana.com/tx/${txSig}?cluster=custom&customUrl=http://localhost:8899`);
    console.log(`   View on explorer: https://explorer.solana.com/tx/${txSig}?cluster=devnet`);


    // Get transaction logs
    const txDetails = await connection.getTransaction(txSig, {
      commitment: "confirmed",
      maxSupportedTransactionVersion: 0
    });

    console.log("\n=== Transaction Logs ===");
    if (txDetails?.meta?.logMessages) {
      txDetails.meta.logMessages.forEach(log => console.log(log));
    }

    return txSig;
  } catch (err) {
    console.error("❌ Error executing transfer:", err);
    throw err;
  }
}

// --- Main execution ---
(async () => {
  try {
    const from = wallet.payer;
    
    // Load or create recipient keypair
    const to = loadOrCreateKeypair("./recipient-keypair.json");

    console.log("\n=== Account Setup ===");
    console.log("Sender (from id.json):", from.publicKey.toBase58());
    console.log("Recipient:", to.publicKey.toBase58());
    console.log("Fee Receiver (Hardcoded in Contract):", FEE_RECEIVER_ADDRESS.toBase58());

    // Only airdrop if recipient balance is low
    const recipientBalance = await connection.getBalance(to.publicKey);
    
    // if (recipientBalance === 0) {
    //   await airdrop(to.publicKey, 0.1);
    // }

//     if (recipientBalance === 0) {
//   console.log("\n⚠️  Recipient has 0 balance! Get SOL from: https://faucet.solana.com/");
//   console.log("Recipient address:", to.publicKey.toBase58());
//   process.exit(1);
// }

    console.log("\n=== Initial Balances ===");
    let senderBalance = await connection.getBalance(from.publicKey);
    let recipientBalanceCurrent = await connection.getBalance(to.publicKey);
    let feeBalance = await connection.getBalance(FEE_RECEIVER_ADDRESS);

    console.log(`Sender (${from.publicKey.toBase58().slice(0, 8)}...):`, (senderBalance / LAMPORTS_PER_SOL).toFixed(4), "SOL");
    console.log(`Recipient (${to.publicKey.toBase58().slice(0, 8)}...):`, (recipientBalanceCurrent / LAMPORTS_PER_SOL).toFixed(4), "SOL");
    console.log(`Fee Receiver (${FEE_RECEIVER_ADDRESS.toBase58().slice(0, 8)}...):`, (feeBalance / LAMPORTS_PER_SOL).toFixed(4), "SOL");

    // Perform transfer with 2.5% fee (250 basis points)
    const transferAmount = 0.1;
    const feeBps = 250;
    
    await transferWithFee(from, to.publicKey, transferAmount, feeBps);

    console.log("\n=== Final Balances ===");
    const senderBalanceAfter = await connection.getBalance(from.publicKey);
    const recipientBalanceAfter = await connection.getBalance(to.publicKey);
    const feeBalanceAfter = await connection.getBalance(FEE_RECEIVER_ADDRESS);

    console.log(`Sender (${from.publicKey.toBase58().slice(0, 8)}...):`, (senderBalanceAfter / LAMPORTS_PER_SOL).toFixed(4), "SOL");
    console.log(`Recipient (${to.publicKey.toBase58().slice(0, 8)}...):`, (recipientBalanceAfter / LAMPORTS_PER_SOL).toFixed(4), "SOL");
    console.log(`Fee Receiver (${FEE_RECEIVER_ADDRESS.toBase58().slice(0, 8)}...):`, (feeBalanceAfter / LAMPORTS_PER_SOL).toFixed(4), "SOL");

    console.log("\n=== Balance Changes ===");
    console.log(`Sender: -${((senderBalance - senderBalanceAfter) / LAMPORTS_PER_SOL).toFixed(6)} SOL`);
    console.log(`Recipient: +${((recipientBalanceAfter - recipientBalanceCurrent) / LAMPORTS_PER_SOL).toFixed(6)} SOL`);
    console.log(`Fee Receiver: +${((feeBalanceAfter - feeBalance) / LAMPORTS_PER_SOL).toFixed(6)} SOL`);

    // Calculate expected values
    const feeAmount = transferAmount * (feeBps / 10000);
    const totalCost = transferAmount + feeAmount;

    console.log("\n=== Expected vs Actual ===");
    console.log(`✓ Recipient should receive: ${transferAmount} SOL`);
    console.log(`✓ Fee receiver should get: ${feeAmount} SOL`);
    console.log(`✓ Total cost to sender: ${totalCost} SOL (+ tx fees)`);
    console.log(`✓ Actual tx fee: ${((senderBalance - senderBalanceAfter) / LAMPORTS_PER_SOL - totalCost).toFixed(6)} SOL`);
    
  } catch (error) {
    console.error("Script failed:", error);
    process.exit(1);
  }
})();
