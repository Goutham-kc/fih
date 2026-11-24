import { connectDB } from '@/lib/db';
import { withAuth } from '@/lib/auth';
import Debt from '@/models/Debt';
import User from '@/models/User';
import { logAudit } from '@/lib/audit';

async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  try {
    await connectDB();
    const userId = req.userId;
    const user = await User.findById(userId);
    if (!user) return res.status(401).json({ error: { message: 'User not found', code: 'USER_NOT_FOUND' } });

    const mode = user.environmentMode || 'live';
    const envQuery = mode === 'live'
      ? { userId, $or: [{ environmentMode: 'live' }, { environmentMode: { $exists: false } }] }
      : { userId, environmentMode: 'development' };

    const { person, amount, note } = req.body || {};
    const settleAmt = parseFloat(amount);

    if (!person || isNaN(settleAmt) || settleAmt <= 0) {
      return res.status(400).json({ error: { message: 'Valid person and positive amount required', code: 'INVALID_FIELDS' } });
    }

    const trimmedPerson = String(person).trim();
    const exactDebts = await Debt.find({ ...envQuery, person: new RegExp(`^${trimmedPerson}$`, 'i'), settled: false }).sort({ createdAt: 1 });
    const debts = exactDebts.length ? exactDebts : await Debt.find({ ...envQuery, person: new RegExp(trimmedPerson, 'i'), settled: false }).sort({ createdAt: 1 });

    if (!debts.length) {
      return res.status(404).json({ error: { message: `No active debts found for "${trimmedPerson}"`, code: 'NO_ACTIVE_DEBTS' } });
    }

    const targetPerson = debts[0].person;
    let remainingToSettle = settleAmt;
    const settledDetails = [];

    // Check for exact amount match first
    const exactMatch = debts.find(d => Math.abs(d.amount - settleAmt) < 0.001);
    if (exactMatch) {
      exactMatch.settled = true;
      exactMatch.settledDate = new Date();
      if (note) exactMatch.note = exactMatch.note ? `${exactMatch.note} (${note})` : note;
      await exactMatch.save();
      remainingToSettle = 0;
      settledDetails.push({ id: exactMatch._id, amount: exactMatch.amount, fullySettled: true });
    } else {
      // FIFO settlement across debts
      for (const d of debts) {
        if (remainingToSettle <= 0.001) break;

        if (d.amount <= remainingToSettle + 0.001) {
          // Entire item covered
          d.settled = true;
          d.settledDate = new Date();
          await d.save();
          settledDetails.push({ id: d._id, amount: d.amount, fullySettled: true });
          remainingToSettle = Math.round((remainingToSettle - d.amount) * 100) / 100;
        } else {
          // Partial coverage of this item
          const paidPortion = remainingToSettle;
          const remainingPortion = Math.round((d.amount - paidPortion) * 100) / 100;
          d.amount = remainingPortion;
          await d.save();

          const settledRecord = await Debt.create({
            userId,
            person: targetPerson,
            amount: paidPortion,
            currency: d.currency || 'INR',
            direction: d.direction,
            note: note || (d.note ? `Partial payment for ${d.note}` : 'Partial payment'),
            settled: true,
            settledDate: new Date(),
            environmentMode: mode,
          });

          settledDetails.push({ id: d._id, amount: paidPortion, fullySettled: false, remainingPortion, settledRecordId: settledRecord._id });
          remainingToSettle = 0;
        }
      }
    }

    // Fetch updated balance for this person
    const updatedDebts = await Debt.find({ ...envQuery, person: new RegExp(`^${targetPerson}$`, 'i'), settled: false });
    let owe = 0, owed = 0;
    updatedDebts.forEach(d => {
      if (d.direction === 'i_owe') owe += d.amount;
      else owed += d.amount;
    });
    const net = Math.round((owed - owe) * 100) / 100;

    await logAudit(userId, {
      action: 'UPDATE',
      module: 'debt',
      description: `Settled ₹${settleAmt} with ${targetPerson}. Remaining net: ₹${net}`,
      environmentMode: mode,
    });

    return res.status(200).json({
      success: true,
      person: targetPerson,
      settledAmount: settleAmt,
      remainingToSettle,
      net,
      activeCount: updatedDebts.length,
      details: settledDetails,
    });
  } catch (err) {
    console.error('Debt settle API error:', err);
    return res.status(500).json({ error: { message: err.message || 'Internal server error', code: 'INTERNAL_ERROR' } });
  }
}

export default withAuth(handler);
