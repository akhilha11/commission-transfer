/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/commission_transfer.json`.
 */
export type CommissionTransfer = {
  "address": "5yBQdDCbHFX4tDvUvtEihTfrquDkDv37teGcsYAgg8bV",
  "metadata": {
    "name": "commissionTransfer",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "Created with Anchor"
  },
  "instructions": [
    {
      "name": "transferWithFee",
      "docs": [
        "Transfer SOL from one wallet to another, taking a commission fee.",
        "`amount` = total lamports being sent",
        "`fee_bps` = fee in basis points (e.g., 250 = 2.5%)"
      ],
      "discriminator": [
        140,
        41,
        159,
        221,
        159,
        13,
        211,
        126
      ],
      "accounts": [
        {
          "name": "from",
          "writable": true,
          "signer": true
        },
        {
          "name": "to",
          "writable": true
        },
        {
          "name": "feeReceiver",
          "writable": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "amount",
          "type": "u64"
        },
        {
          "name": "feeBps",
          "type": "u16"
        }
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "invalidFeeBps",
      "msg": "Invalid fee basis points (> 10,000)"
    },
    {
      "code": 6001,
      "name": "overflow",
      "msg": "Math overflow"
    },
    {
      "code": 6002,
      "name": "insufficientFunds",
      "msg": "Insufficient funds"
    },
    {
      "code": 6003,
      "name": "invalidFeeReceiver",
      "msg": "Invalid fee receiver address - must match B1zAV51zSoK481e6Y5Zim8dXYr9aL7e4Ns69FSqNzw5U"
    }
  ]
};
