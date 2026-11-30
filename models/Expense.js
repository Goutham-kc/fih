import mongoose, { Schema } from 'mongoose';
import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from '@/lib/expenseCategorizer';

export { EXPENSE_CATEGORIES, PAYMENT_METHODS };

const ExpenseSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  amount: { type: Number, required: true, min: 0.01 },
  currency: { type: String, default: 'INR' },
  category: {
    type: String,
    enum: EXPENSE_CATEGORIES,
    default: 'Other',
    index: true,
  },
  description: { type: String, required: true, trim: true },
  tag: { type: String, default: '', trim: true, index: true },
  date: { type: Date, default: Date.now, index: true },
  paymentMethod: {
    type: String,
    enum: PAYMENT_METHODS,
    default: 'UPI',
  },
  note: { type: String, default: '', trim: true },
  environmentMode: { type: String, enum: ['live', 'development'], default: 'live', index: true },
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.models.Expense || mongoose.model('Expense', ExpenseSchema);
