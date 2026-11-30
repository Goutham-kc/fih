import { connectDB } from '@/lib/db';
import { withAuth } from '@/lib/auth';
import Expense, { EXPENSE_CATEGORIES, PAYMENT_METHODS } from '@/models/Expense';
import mongoose from 'mongoose';
import { logAudit } from '@/lib/audit';

async function handler(req, res) {
  try {
    await connectDB();
    const { id } = req.query;
    const userId = req.userId;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: { message: 'Invalid ID', code: 'INVALID_ID' } });
    }

    const expense = await Expense.findOne({ _id: id, userId });
    if (!expense) return res.status(404).json({ error: { message: 'Expense not found', code: 'NOT_FOUND' } });

    if (req.method === 'PATCH') {
      const { amount, description, category, date, paymentMethod, note, tag } = req.body || {};

      if (amount !== undefined) {
        const numAmount = parseFloat(amount);
        if (isNaN(numAmount) || numAmount <= 0) {
          return res.status(400).json({ error: { message: 'Valid positive amount required', code: 'INVALID_AMOUNT' } });
        }
        expense.amount = Math.round(numAmount * 100) / 100;
      }

      if (description !== undefined) {
        if (!description.trim()) {
          return res.status(400).json({ error: { message: 'Description cannot be empty', code: 'INVALID_DESCRIPTION' } });
        }
        expense.description = description.trim();
      }

      if (category !== undefined && EXPENSE_CATEGORIES.includes(category)) {
        expense.category = category;
      }

      if (tag !== undefined) {
        expense.tag = String(tag).trim().toLowerCase();
      }

      if (paymentMethod !== undefined && PAYMENT_METHODS.includes(paymentMethod)) {
        expense.paymentMethod = paymentMethod;
      }

      if (date !== undefined) {
        expense.date = new Date(date);
      }

      if (note !== undefined) {
        expense.note = String(note).trim();
      }

      await expense.save();

      await logAudit(userId, {
        action: 'UPDATE',
        module: 'expense',
        description: `Updated expense: ₹${expense.amount} for "${expense.description}" (${expense.category})`,
        environmentMode: expense.environmentMode,
      });

      return res.status(200).json({ expense });
    }

    if (req.method === 'DELETE') {
      await expense.deleteOne();

      await logAudit(userId, {
        action: 'DELETE',
        module: 'expense',
        description: `Deleted expense: ₹${expense.amount} for "${expense.description}" (${expense.category})`,
        environmentMode: expense.environmentMode,
      });

      return res.status(204).end();
    }

    return res.status(405).end();
  } catch (err) {
    console.error('Expense [id] API error:', err);
    return res.status(500).json({ error: { message: err.message || 'Internal server error', code: 'INTERNAL_ERROR' } });
  }
}

export default withAuth(handler);
