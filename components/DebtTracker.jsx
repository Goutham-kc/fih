import { useState, useEffect } from 'react';
import { fireSuccessBurst, fireBigCelebration } from '@/lib/confetti';
import { toast } from 'sonner';
import { Plus, Check, RefreshCw, ArrowUpRight, ArrowDownLeft, CheckCircle2, Coins, X } from 'lucide-react';
import SkeletonLoader from '@/components/SkeletonLoader';

function cleanNote(note, personName) {
  if (!note) return '';
  const stopWords = ['i', 'me', 'you', 'my', 'rs', 'inr', 'rupees', 'owes', 'owe', 'owed', 'give', 'pay', 'paid'];
  const lowerName = personName ? personName.toLowerCase() : '';
  const words = note.trim().split(/\s+/).filter((w) => {
    const lw = w.toLowerCase();
    return lw !== lowerName && !stopWords.includes(lw);
  });
  return words.join(' ');
}

export default function DebtTracker() {
  const [debts, setDebts] = useState([]);
  const [summary, setSummary] = useState({ totalOwe: 0, totalOwed: 0, net: 0 });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('balances'); // 'balances' | 'journal'
  const [journalFilter, setJournalFilter] = useState('all'); // 'all' | 'settled' | 'active'
  const [person, setPerson] = useState('');
  const [amount, setAmount] = useState('');
  const [direction, setDirection] = useState('i_owe');
  const [note, setNote] = useState('');
  const [adding, setAdding] = useState(false);
  const [settleModal, setSettleModal] = useState(null);
  const [partialAmount, setPartialAmount] = useState('');
  const [partialNote, setPartialNote] = useState('');
  const [submittingSettle, setSubmittingSettle] = useState(false);

  function openSettleModal(modalData) {
    setSettleModal(modalData);
    setPartialAmount('');
    setPartialNote('');
  }

  function closeSettleModal() {
    setSettleModal(null);
    setPartialAmount('');
    setPartialNote('');
    setSubmittingSettle(false);
  }

  async function handlePartialSettleSubmit(e) {
    e.preventDefault();
    if (!settleModal || !partialAmount) return;
    const amt = parseFloat(partialAmount);
    if (isNaN(amt) || amt <= 0) {
      toast.error('Please enter a valid positive amount');
      return;
    }

    setSubmittingSettle(true);
    try {
      if (settleModal.debtId) {
        // Specific debt settlement
        const res = await fetch(`/api/debts/${settleModal.debtId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ settleAmount: amt, note: partialNote }),
        });
        if (res.ok) {
          fireSuccessBurst();
          toast.success(`Settled ₹${amt} on debt record`);
          closeSettleModal();
          fetchDebts();
        } else {
          const data = await res.json();
          toast.error(data.error?.message || 'Failed to settle debt');
        }
      } else if (settleModal.person) {
        // Person-level partial settlement
        const res = await fetch('/api/debts/settle', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ person: settleModal.person, amount: amt, note: partialNote }),
        });
        if (res.ok) {
          fireSuccessBurst();
          toast.success(`Settled ₹${amt} with ${settleModal.person}`);
          closeSettleModal();
          fetchDebts();
        } else {
          const data = await res.json();
          toast.error(data.error?.message || 'Failed to settle debt');
        }
      }
    } catch {
      toast.error('Network error while settling');
    } finally {
      setSubmittingSettle(false);
    }
  }

  async function fetchDebts() {
    const res = await fetch('/api/debts');
    if (res.ok) {
      const data = await res.json();
      setDebts(data.debts || []);
      setSummary(data.summary || { totalOwe: 0, totalOwed: 0, net: 0 });
    }
    setLoading(false);
  }

  useEffect(() => {
    fetchDebts();
  }, []);

  async function addDebt(e) {
    e.preventDefault();
    if (!person.trim() || !amount) return;
    setAdding(true);
    const parsedAmount = parseFloat(amount);
    const res = await fetch('/api/debts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ person: person.trim(), amount: parsedAmount, direction, note: note.trim() }),
    });

    if (res.ok) {
      setPerson('');
      setAmount('');
      setNote('');
      setDirection('i_owe');
      toast.success('Record saved to ledger');
      await fetchDebts();
    } else {
      toast.error('Failed to save record');
    }
    setAdding(false);
  }

  async function settleSingleDebt(debtId) {
    fireSuccessBurst();
    await fetch(`/api/debts/${debtId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ settled: true }),
    });
    toast.success('Debt marked as settled');
    fetchDebts();
  }

  async function settleAll(personName) {
    fireBigCelebration();
    const toSettle = debts.filter((d) => d.person === personName && !d.settled);
    await Promise.all(
      toSettle.map((d) =>
        fetch(`/api/debts/${d._id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ settled: true }),
        })
      )
    );
    toast.success(`Settled all balances with ${personName}`);
    fetchDebts();
  }

  const activeDebts = debts.filter((d) => !d.settled);

  // Group active debts by person
  const byPerson = {};
  activeDebts.forEach((d) => {
    if (!byPerson[d.person]) byPerson[d.person] = [];
    byPerson[d.person].push(d);
  });

  function getPersonNet(ds) {
    let owe = 0;
    let owed = 0;
    ds.filter((d) => !d.settled).forEach((d) => {
      if (d.direction === 'i_owe') owe += d.amount;
      else owed += d.amount;
    });
    return owed - owe;
  }

  function formatDate(dateStr) {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  const filteredJournal = debts.filter((d) => {
    if (journalFilter === 'settled') return d.settled;
    if (journalFilter === 'active') return !d.settled;
    return true;
  });

  if (loading) {
    return (
      <div className="animate-fade">
        <div className="grid-summary" style={{ marginBottom: 24 }}>
          <div className="summary-card skeleton-loading" style={{ height: 96 }} />
          <div className="summary-card skeleton-loading" style={{ height: 96 }} />
          <div className="summary-card skeleton-loading" style={{ height: 96 }} />
        </div>
        <SkeletonLoader count={3} height={80} />
      </div>
    );
  }

  return (
    <div className="animate-fade">
      {/* Hero Summary Cards */}
      <div className="grid-summary" style={{ marginBottom: 24 }}>
        <div className="summary-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <span className="label">You Owe</span>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--accent-rose)' }} />
          </div>
          <div className="amount tabular-nums" style={{ color: 'var(--accent-rose)' }}>
            ₹{summary.totalOwe.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Unsettled payable</div>
        </div>

        <div className="summary-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <span className="label">Owed to You</span>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--accent-emerald)' }} />
          </div>
          <div className="amount tabular-nums" style={{ color: 'var(--accent-emerald)' }}>
            ₹{summary.totalOwed.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Unsettled receivable</div>
        </div>

        <div className="summary-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <span className="label">Net Position</span>
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: summary.net >= 0 ? 'var(--accent-emerald)' : 'var(--accent-rose)',
              }}
            />
          </div>
          <div
            className="amount tabular-nums"
            style={{ color: summary.net >= 0 ? 'var(--accent-emerald)' : 'var(--accent-rose)' }}
          >
            {summary.net >= 0 ? '+' : ''}₹{summary.net.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Overall balance</div>
        </div>
      </div>

      {/* Add Debt Form Card */}
      <div className="fih-card" style={{ marginBottom: 24 }}>
        <h3 style={{ fontSize: 14, fontWeight: 700, letterSpacing: '-0.01em', marginBottom: 14 }}>
          Record New Debt / Credit
        </h3>
        <form onSubmit={addDebt}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))',
              gap: 12,
              alignItems: 'end',
            }}
          >
            <div>
              <label
                style={{
                  fontSize: 11,
                  color: 'var(--text-muted)',
                  fontWeight: 600,
                  display: 'block',
                  marginBottom: 6,
                  letterSpacing: '0.04em',
                }}
              >
                PERSON
              </label>
              <input
                className="fih-input"
                value={person}
                onChange={(e) => setPerson(e.target.value)}
                placeholder="e.g. Alex"
                required
              />
            </div>

            <div>
              <label
                style={{
                  fontSize: 11,
                  color: 'var(--text-muted)',
                  fontWeight: 600,
                  display: 'block',
                  marginBottom: 6,
                  letterSpacing: '0.04em',
                }}
              >
                AMOUNT (₹)
              </label>
              <input
                className="fih-input tabular-nums"
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                required
              />
            </div>

            <div>
              <label
                style={{
                  fontSize: 11,
                  color: 'var(--text-muted)',
                  fontWeight: 600,
                  display: 'block',
                  marginBottom: 6,
                  letterSpacing: '0.04em',
                }}
              >
                TYPE
              </label>
              <select
                className="fih-input"
                value={direction}
                onChange={(e) => setDirection(e.target.value)}
              >
                <option value="i_owe">I owe them</option>
                <option value="owed_to_me">They owe me</option>
              </select>
            </div>

            <div>
              <label
                style={{
                  fontSize: 11,
                  color: 'var(--text-muted)',
                  fontWeight: 600,
                  display: 'block',
                  marginBottom: 6,
                  letterSpacing: '0.04em',
                }}
              >
                NOTE (OPTIONAL)
              </label>
              <input
                className="fih-input"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Dinner split"
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={adding}
              style={{ minHeight: 42, padding: '0 20px' }}
            >
              <Plus size={16} />
              <span>{adding ? 'Saving...' : 'Save Record'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* View Switcher Controls */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          marginBottom: 16,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <div
            style={{
              display: 'flex',
              gap: 4,
              background: 'var(--bg-sunken)',
              padding: 3,
              borderRadius: 10,
              border: '1px solid var(--border-subtle)',
            }}
          >
            <button
              className={`btn ${activeTab === 'balances' ? 'btn-secondary' : 'btn-ghost'}`}
              onClick={() => setActiveTab('balances')}
              style={{ fontSize: 12, padding: '6px 12px', minHeight: 32 }}
            >
              Active Balances ({activeDebts.length})
            </button>
            <button
              className={`btn ${activeTab === 'journal' ? 'btn-secondary' : 'btn-ghost'}`}
              onClick={() => setActiveTab('journal')}
              style={{ fontSize: 12, padding: '6px 12px', minHeight: 32 }}
            >
              Transaction Journal ({debts.length})
            </button>
          </div>

          <button
            className="btn btn-secondary"
            onClick={fetchDebts}
            style={{ fontSize: 12, padding: '6px 12px', minHeight: 32 }}
            title="Refresh ledger"
          >
            <RefreshCw size={13} />
            <span>Refresh</span>
          </button>
        </div>

        {activeTab === 'journal' && (
          <div style={{ display: 'flex', gap: 6 }}>
            {['all', 'settled', 'active'].map((f) => (
              <button
                key={f}
                className={`btn ${journalFilter === f ? 'btn-secondary' : 'btn-ghost'}`}
                onClick={() => setJournalFilter(f)}
                style={{
                  fontSize: 12,
                  padding: '4px 10px',
                  minHeight: 32,
                  textTransform: 'capitalize',
                  fontWeight: journalFilter === f ? 600 : 500,
                }}
              >
                {f}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* View 1: Active Balances by Person */}
      {activeTab === 'balances' &&
        (Object.keys(byPerson).length === 0 ? (
          <div className="fih-card" style={{ textAlign: 'center', padding: '48px 24px' }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>No active debts</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
              All balances are settled! Check the Transaction Journal for full history.
            </p>
          </div>
        ) : (
          Object.entries(byPerson).map(([name, ds]) => {
            const net = getPersonNet(ds);

            return (
              <div key={name} className="fih-card stagger-item" style={{ marginBottom: 16, padding: '20px' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 14,
                    flexWrap: 'wrap',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 10,
                        background: 'rgba(99, 102, 241, 0.12)',
                        border: '1px solid rgba(99, 102, 241, 0.2)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 700,
                        fontSize: 15,
                        color: 'var(--accent-indigo)',
                      }}
                    >
                      {name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3 style={{ fontSize: 15, fontWeight: 700 }}>{name}</h3>
                      <div
                        className="tabular-nums"
                        style={{
                          fontSize: 13,
                          fontWeight: 700,
                          color:
                            net > 0
                              ? 'var(--accent-emerald)'
                              : net < 0
                              ? 'var(--accent-rose)'
                              : 'var(--text-muted)',
                          marginTop: 2,
                        }}
                      >
                        {net > 0
                          ? `owes you ₹${net.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
                          : net < 0
                          ? `you owe ₹${Math.abs(net).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
                          : 'All settled'}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      className="btn btn-secondary"
                      onClick={() => openSettleModal({ person: name, maxAmount: Math.abs(net), currentNet: net })}
                      style={{ fontSize: 12, padding: '6px 12px', minHeight: 34 }}
                      title="Settle a partial amount or payment"
                    >
                      <Coins size={14} />
                      <span>Settle Amount</span>
                    </button>
                    <button
                      className="btn btn-secondary"
                      onClick={() => settleAll(name)}
                      style={{ fontSize: 12, padding: '6px 14px', minHeight: 34 }}
                    >
                      <CheckCircle2 size={14} />
                      <span>Settle All</span>
                    </button>
                  </div>
                </div>

                {/* Debt Entries */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
                  {ds.map((d) => (
                    <div
                      key={d._id}
                      style={{
                        fontSize: 13,
                        background: 'var(--bg-sunken)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 10,
                        padding: '10px 14px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 16,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          flexWrap: 'wrap',
                          minWidth: 0,
                          flex: 1,
                        }}
                      >
                        <span
                          style={{
                            color: d.direction === 'i_owe' ? 'var(--accent-rose)' : 'var(--accent-emerald)',
                            fontWeight: 700,
                            fontSize: 11,
                            letterSpacing: '0.04em',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 3,
                          }}
                        >
                          {d.direction === 'i_owe' ? (
                            <>
                              <ArrowUpRight size={12} /> YOU OWE
                            </>
                          ) : (
                            <>
                              <ArrowDownLeft size={12} /> OWES YOU
                            </>
                          )}
                        </span>
                        <span className="tabular-nums" style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                          ₹{d.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </span>
                        {cleanNote(d.note, name) && (
                          <span
                            style={{
                              color: 'var(--text-secondary)',
                              fontSize: 12,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              maxWidth: 220,
                            }}
                          >
                            · {cleanNote(d.note, name)}
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                        <span className="tabular-nums" style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                          {formatDate(d.createdAt)}
                        </span>
                        <button
                          className="btn btn-secondary"
                          onClick={() => openSettleModal({ debtId: d._id, person: name, maxAmount: d.amount, note: d.note })}
                          style={{ fontSize: 11, padding: '4px 8px', minHeight: 30 }}
                          title="Settle partial amount of this specific record"
                        >
                          <Coins size={12} />
                          <span>Partial</span>
                        </button>
                        <button
                          className="btn btn-secondary"
                          onClick={() => settleSingleDebt(d._id)}
                          style={{ fontSize: 11, padding: '4px 10px', minHeight: 30 }}
                          title="Settle this specific record"
                        >
                          <Check size={12} />
                          <span>Settle</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })
        ))}

      {/* View 2: Transaction Journal & History */}
      {activeTab === 'journal' &&
        (filteredJournal.length === 0 ? (
          <div className="fih-card" style={{ textAlign: 'center', padding: '48px 24px' }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>No transactions in journal</h3>
          </div>
        ) : (
          <div className="fih-card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
              <table style={{ width: '100%', minWidth: 540, borderCollapse: 'collapse', fontSize: 13, textAlign: 'left' }}>
                <thead>
                  <tr
                    style={{
                      background: 'var(--bg-sunken)',
                      borderBottom: '1px solid var(--border-subtle)',
                      color: 'var(--text-muted)',
                      fontSize: 11,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                    }}
                  >
                    <th style={{ padding: '14px 20px' }}>Date</th>
                    <th style={{ padding: '14px 20px' }}>Person</th>
                    <th style={{ padding: '14px 20px' }}>Direction</th>
                    <th style={{ padding: '14px 20px' }}>Amount</th>
                    <th style={{ padding: '14px 20px' }}>Note</th>
                    <th style={{ padding: '14px 20px' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredJournal.map((d) => (
                    <tr
                      key={d._id}
                      style={{
                        borderBottom: '1px solid var(--border-subtle)',
                        opacity: d.settled ? 0.6 : 1,
                      }}
                    >
                      <td className="tabular-nums" style={{ padding: '14px 20px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                        {formatDate(d.createdAt)}
                      </td>
                      <td style={{ padding: '14px 20px', fontWeight: 600, color: 'var(--text-primary)' }}>
                        {d.person}
                      </td>
                      <td style={{ padding: '14px 20px' }}>
                        <span className={`badge ${d.direction === 'i_owe' ? 'badge-high' : 'badge-done'}`}>
                          {d.direction === 'i_owe' ? 'YOU OWE' : 'OWES YOU'}
                        </span>
                      </td>
                      <td
                        className="tabular-nums"
                        style={{
                          padding: '14px 20px',
                          fontWeight: 700,
                          color: d.direction === 'i_owe' ? 'var(--accent-rose)' : 'var(--accent-emerald)',
                        }}
                      >
                        ₹{d.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td style={{ padding: '14px 20px', color: 'var(--text-muted)' }}>
                        {d.note || '—'}
                      </td>
                      <td style={{ padding: '14px 20px' }}>
                        {d.settled ? (
                          <span className="badge badge-done" style={{ fontSize: 11 }}>
                            Settled{' '}
                            {d.settledDate
                              ? `(${new Date(d.settledDate).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })})`
                              : ''}
                          </span>
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span className="badge badge-medium" style={{ fontSize: 11 }}>
                              Active
                            </span>
                            <button
                              className="btn btn-secondary"
                              onClick={() => openSettleModal({ debtId: d._id, person: d.person, maxAmount: d.amount, note: d.note })}
                              style={{ fontSize: 11, padding: '3px 8px', minHeight: 28 }}
                              title="Settle partial amount"
                            >
                              <Coins size={11} />
                              <span>Partial</span>
                            </button>
                            <button
                              className="btn btn-secondary"
                              onClick={() => settleSingleDebt(d._id)}
                              style={{ fontSize: 11, padding: '3px 8px', minHeight: 28 }}
                              title="Settle this specific transaction"
                            >
                              <Check size={11} />
                              <span>Settle</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}

      {/* Partial Settle Modal */}
      {settleModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            background: 'rgba(0, 0, 0, 0.65)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeSettleModal();
          }}
        >
          <div
            className="fih-card"
            style={{
              maxWidth: 420,
              width: '100%',
              padding: '24px',
              borderRadius: 16,
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-default)',
              boxShadow: '0 20px 40px rgba(0,0,0,0.4)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                  Settle Amount · {settleModal.person}
                </h3>
                <p style={{ fontSize: 12, color: 'var(--text-secondary)', margin: '4px 0 0' }}>
                  {settleModal.debtId
                    ? `Item amount: ₹${settleModal.maxAmount.toLocaleString('en-IN')}`
                    : `Active balance: ₹${settleModal.maxAmount.toLocaleString('en-IN')}`}
                </p>
              </div>
              <button
                type="button"
                onClick={closeSettleModal}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: 4,
                }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handlePartialSettleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  Amount Paid / Settled (₹)
                </label>
                <input
                  type="number"
                  step="any"
                  autoFocus
                  required
                  min="0.01"
                  max={settleModal.maxAmount}
                  value={partialAmount}
                  onChange={(e) => setPartialAmount(e.target.value)}
                  placeholder={`e.g. 107`}
                  className="input"
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    fontSize: 15,
                    fontWeight: 700,
                    borderRadius: 10,
                  }}
                />
              </div>

              {/* Quick shortcut pills */}
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {[100, 500, 1000]
                  .filter((p) => p < settleModal.maxAmount)
                  .map((p) => (
                    <button
                      key={p}
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setPartialAmount(String(p))}
                      style={{ fontSize: 11, padding: '3px 8px', minHeight: 26 }}
                    >
                      ₹{p}
                    </button>
                  ))}
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setPartialAmount(String(settleModal.maxAmount))}
                  style={{ fontSize: 11, padding: '3px 8px', minHeight: 26 }}
                >
                  Full (₹{settleModal.maxAmount})
                </button>
              </div>

              {/* Calculation preview */}
              {partialAmount && !isNaN(parseFloat(partialAmount)) && (
                <div
                  style={{
                    fontSize: 12,
                    padding: '8px 12px',
                    borderRadius: 8,
                    background: 'var(--bg-sunken)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    justifyContent: 'space-between',
                  }}
                >
                  <span style={{ color: 'var(--text-secondary)' }}>Remaining after payment:</span>
                  <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                    ₹{Math.max(0, Math.round((settleModal.maxAmount - parseFloat(partialAmount)) * 100) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              )}

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  Note (optional)
                </label>
                <input
                  type="text"
                  value={partialNote}
                  onChange={(e) => setPartialNote(e.target.value)}
                  placeholder="e.g. UPI, cash, partial payment"
                  className="input"
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    fontSize: 13,
                    borderRadius: 10,
                  }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={closeSettleModal}
                  style={{ fontSize: 13, padding: '8px 16px' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingSettle || !partialAmount}
                  className="btn btn-primary"
                  style={{ fontSize: 13, padding: '8px 16px' }}
                >
                  {submittingSettle ? 'Settling...' : 'Confirm Settlement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
