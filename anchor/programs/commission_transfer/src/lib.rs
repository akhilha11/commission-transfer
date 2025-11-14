use anchor_lang::prelude::*;
use anchor_lang::system_program::{self, Transfer};

declare_id!("5yBQdDCbHFX4tDvUvtEihTfrquDkDv37teGcsYAgg8bV");

const FEE_RECEIVER: &str = "B1zAV51zSoK481e6Y5Zim8dXYr9aL7e4Ns69FSqNzw5U";

#[program]
pub mod commission_transfer {
    use super::*;

    /// Transfer SOL from one wallet to another, taking a commission fee.
    /// `amount` = total lamports being sent
    /// `fee_bps` = fee in basis points (e.g., 250 = 2.5%)
    pub fn transfer_with_fee(ctx: Context<TransferWithFee>, amount: u64, fee_bps: u16) -> Result<()> {
        require!(fee_bps <= 10_000, MyError::InvalidFeeBps);

        // VALIDATE: Ensure provided fee_receiver matches hardcoded address
        let expected_fee_receiver = FEE_RECEIVER.parse::<Pubkey>()
            .map_err(|_| MyError::InvalidFeeReceiver)?;
        
        require!(
            ctx.accounts.fee_receiver.key() == expected_fee_receiver,
            MyError::InvalidFeeReceiver
        );

        let fee = (amount as u128)
            .checked_mul(fee_bps as u128)
            .ok_or(MyError::Overflow)?
            .checked_div(10_000)
            .ok_or(MyError::Overflow)? as u64;

        msg!("Amount: {}, Fee BPS: {}, Calculated Fee: {}", amount, fee_bps, fee);

        let total_cost = amount.checked_add(fee).ok_or(MyError::Overflow)?;
        msg!("Total cost: {}", total_cost);

        let from_lamports = ctx.accounts.from.lamports();
        require!(from_lamports >= total_cost, MyError::InsufficientFunds);

        // Transfer fee to validated fee receiver
        if fee > 0 {
            msg!("Transferring fee: {} to platform", fee);
            
            system_program::transfer(
                CpiContext::new(
                    ctx.accounts.system_program.to_account_info(),
                    Transfer {
                        from: ctx.accounts.from.to_account_info(),
                        to: ctx.accounts.fee_receiver.to_account_info(),
                    },
                ),
                fee,
            )?;
            
            msg!("Fee transfer complete");
        }

        // Transfer amount to recipient
        msg!("Transferring amount: {} to recipient", amount);
        
        system_program::transfer(
            CpiContext::new(
                ctx.accounts.system_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.from.to_account_info(),
                    to: ctx.accounts.to.to_account_info(),
                },
            ),
            amount,
        )?;
        
        msg!("Amount transfer complete");

        Ok(())
    }
}

#[derive(Accounts)]
pub struct TransferWithFee<'info> {
    #[account(mut)]
    pub from: Signer<'info>,

    #[account(mut)]
    /// CHECK: Recipient account for SOL transfer
    pub to: SystemAccount<'info>,

    #[account(mut)]
    /// CHECK: Fee receiver - validated against hardcoded address
    pub fee_receiver: SystemAccount<'info>,

    pub system_program: Program<'info, System>,
}

#[error_code]
pub enum MyError {
    #[msg("Invalid fee basis points (> 10,000)")]
    InvalidFeeBps,
    #[msg("Math overflow")]
    Overflow,
    #[msg("Insufficient funds")]
    InsufficientFunds,
    #[msg("Invalid fee receiver address - must match B1zAV51zSoK481e6Y5Zim8dXYr9aL7e4Ns69FSqNzw5U")]
    InvalidFeeReceiver,
}
