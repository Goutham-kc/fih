import { connectDB } from '@/lib/db';
import { withAuth } from '@/lib/auth';
import Expense, { EXPENSE_CATEGORIES, PAYMENT_METHODS } from '@/models/Expense';
import User from '@/models/User';
import { logAudit } from '@/lib/audit';
import { inferExpenseCategory, extractExpenseTag } from '@/lib/expenseCategorizer';

async function handler(req, res) {
  try {
    await connectDB();
    const userId = req.userId;
    const user = await User.findById(userId);
    if (!user) return res.status(401).json({ error: { message: 'User not found', code: 'USER_NOT_FOUND' } });

    const mode = user.environmentMode || 'live';
    const baseQuery = mode === 'live'
      ? { userId, $or: [{ environmentMode: 'live' }, { environmentMode: { $exists: false } }] }
      : { userId, environmentMode: 'development' };

    if (req.method === 'GET') {
      const { month, category, paymentMethod, search, tag } = req.query;

      const now = new Date();
      // Default to current month if not specified, unless 'all' is passed
      const targetMonthStr = month && month !== 'all'
        ? month
        : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

      const filter = { ...baseQuery };

      if (month !== 'all') {
        const [year, m] = targetMonthStr.split('-').map(Number);
        const startOfMonth = new Date(year, m - 1, 1);
        const endOfMonth = new Date(year, m, 0, 23, 59, 59, 999);
        filter.date = { $gte: startOfMonth, $lte: endOfMonth };
      }

      if (category && category !== 'all' && EXPENSE_CATEGORIES.includes(category)) {
        filter.category = category;
      }

      if (paymentMethod && paymentMethod !== 'all' && PAYMENT_METHODS.includes(paymentMethod)) {
        filter.paymentMethod = paymentMethod;
      }

      if (tag && tag !== 'all') {
        filter.tag = new RegExp(`^${tag.trim()}$`, 'i');
      }

      if (search && search.trim()) {
        const searchRegex = new RegExp(search.trim(), 'i');
        filter.$or = [{ description: searchRegex }, { note: searchRegex }, { tag: searchRegex }];
      }

      const expenses = await Expense.find(filter).sort({ date: -1, createdAt: -1 });

      // Calculate All-time total & Today's total
      const allExpenses = await Expense.find(baseQuery);
      const totalAll = allExpenses.reduce((sum, e) => sum + e.amount, 0);

      // Distinct non-empty tags for current user
      const rawTags = await Expense.distinct('tag', baseQuery);
      const availableTags = rawTags.filter(t => t && String(t).trim().length > 0).map(t => String(t).trim().toLowerCase()).sort();
      const uniqueTags = Array.from(new Set(availableTags));

      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
      const totalToday = allExpenses
        .filter(e => {
          const d = new Date(e.date);
          return d >= startOfToday && d <= endOfToday;
        })
        .reduce((sum, e) => sum + e.amount, 0);

      // Period stats
      const totalMonth = expenses.reduce((sum, e) => sum + e.amount, 0);

      // Category Breakdown for the current filter
      const categoryMap = {};
      EXPENSE_CATEGORIES.forEach(cat => { categoryMap[cat] = { total: 0, count: 0 }; });
      expenses.forEach(e => {
        const cat = e.category || 'Other';
        if (!categoryMap[cat]) categoryMap[cat] = { total: 0, count: 0 };
        categoryMap[cat].total += e.amount;
        categoryMap[cat].count += 1;
      });

      const categoryBreakdown = Object.entries(categoryMap)
        .map(([cat, data]) => ({
          category: cat,
          total: Math.round(data.total * 100) / 100,
          count: data.count,
          percentage: totalMonth > 0 ? Math.round((data.total / totalMonth) * 1000) / 10 : 0,
        }))
        .filter(c => c.total > 0)
        .sort((a, b) => b.total - a.total);

      // Tag Breakdown (e.g. "trip", "work", "event")
      const tagMap = {};
      expenses.forEach(e => {
        const t = (e.tag || '').trim().toLowerCase();
        if (t) {
          if (!tagMap[t]) tagMap[t] = { tag: t, total: 0, count: 0 };
          tagMap[t].total += e.amount;
          tagMap[t].count += 1;
        }
      });
      const tagBreakdown = Object.values(tagMap)
        .map(d => ({
          tag: d.tag,
          total: Math.round(d.total * 100) / 100,
          count: d.count,
          percentage: totalMonth > 0 ? Math.round((d.total / totalMonth) * 1000) / 10 : 0,
        }))
        .sort((a, b) => b.total - a.total);

      // Daily Average in the active month
      let daysCount = now.getDate();
      if (month && month !== 'all') {
        const [y, m] = targetMonthStr.split('-').map(Number);
        const isCurrentMonth = y === now.getFullYear() && m === (now.getMonth() + 1);
        daysCount = isCurrentMonth ? now.getDate() : new Date(y, m, 0).getDate();
      }
      const dailyAverage = daysCount > 0 ? Math.round((totalMonth / daysCount) * 100) / 100 : 0;

      const topCategory = categoryBreakdown.length > 0 ? categoryBreakdown[0] : null;

      return res.status(200).json({
        expenses,
        summary: {
          totalMonth: Math.round(totalMonth * 100) / 100,
          totalToday: Math.round(totalToday * 100) / 100,
          totalAll: Math.round(totalAll * 100) / 100,
          countMonth: expenses.length,
          dailyAverage,
          topCategory,
          categoryBreakdown,
          tagBreakdown,
          availableTags: uniqueTags,
          activeMonth: targetMonthStr,
        },
      });
    }

    if (req.method === 'POST') {
      const { amount, description, category, date, paymentMethod, note, tag } = req.body || {};
      const numAmount = parseFloat(amount);

      if (isNaN(numAmount) || numAmount <= 0) {
        return res.status(400).json({ error: { message: 'A valid positive amount is required', code: 'INVALID_AMOUNT' } });
      }

      if (!description || !description.trim()) {
        return res.status(400).json({ error: { message: 'Description is required', code: 'MISSING_DESCRIPTION' } });
      }

      const trimmedDesc = description.trim();
      let chosenCategory = category;
      if (!chosenCategory || chosenCategory === 'Other' || !EXPENSE_CATEGORIES.includes(chosenCategory)) {
        chosenCategory = inferExpenseCategory(trimmedDesc);
      }

      const chosenTag = (tag || extractExpenseTag(trimmedDesc) || '').trim().toLowerCase();
      const chosenPayment = PAYMENT_METHODS.includes(paymentMethod) ? paymentMethod : 'UPI';
      const expenseDate = date ? new Date(date) : new Date();

      const expense = await Expense.create({
        userId,
        amount: Math.round(numAmount * 100) / 100,
        description: trimmedDesc,
        category: chosenCategory,
        tag: chosenTag,
        date: expenseDate,
        paymentMethod: chosenPayment,
        note: (note || '').trim(),
        environmentMode: mode,
      });

      await logAudit(userId, {
        action: 'CREATE',
        module: 'expense',
        description: `Logged expense: ₹${expense.amount} for "${expense.description}" (${expense.category}${expense.tag ? ` #${expense.tag}` : ''}) via ${expense.paymentMethod}`,
        environmentMode: mode,
      });

      return res.status(201).json({ expense });
    }

    return res.status(405).end();
  } catch (err) {
    console.error('Expenses API error:', err);
    return res.status(500).json({ error: { message: err.message || 'Internal server error', code: 'INTERNAL_ERROR' } });
  }
}

export default withAuth(handler);
