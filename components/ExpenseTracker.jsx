import { useState, useEffect, useMemo } from 'react';
import {
  Wallet,
  Plus,
  Trash2,
  Edit3,
  Search,
  ChevronLeft,
  ChevronRight,
  Calendar,
  TrendingUp,
  RefreshCw,
  X,
  CreditCard,
  Utensils,
  ShoppingBag,
  Car,
  Zap,
  ShoppingCart,
  Film,
  Activity,
  Compass,
  BookOpen,
  User,
  Tag,
  Check,
} from 'lucide-react';
import { toast } from 'sonner';
import { fireSuccessBurst } from '@/lib/confetti';
import SkeletonLoader from '@/components/SkeletonLoader';
import ExpensePieChart from '@/components/ExpensePieChart';
import { EXPENSE_CATEGORIES, PAYMENT_METHODS, inferExpenseCategory, extractExpenseTag } from '@/lib/expenseCategorizer';

const CATEGORY_ICONS = {
  'Food & Dining': Utensils,
  'Groceries': ShoppingBag,
  'Transportation': Car,
  'Utilities & Bills': Zap,
  'Shopping': ShoppingCart,
  'Entertainment': Film,
  'Health & Fitness': Activity,
  'Travel': Compass,
  'Education': BookOpen,
  'Personal': User,
  'Other': Tag,
};

const CATEGORY_COLORS = {
  'Food & Dining': { text: '#f59e0b', bg: 'rgba(245, 158, 11, 0.14)', border: 'rgba(245, 158, 11, 0.3)' },
  'Groceries': { text: '#10b981', bg: 'rgba(16, 185, 129, 0.14)', border: 'rgba(16, 185, 129, 0.3)' },
  'Transportation': { text: '#06b6d4', bg: 'rgba(6, 182, 212, 0.14)', border: 'rgba(6, 182, 212, 0.3)' },
  'Utilities & Bills': { text: '#f43f5e', bg: 'rgba(244, 63, 94, 0.14)', border: 'rgba(244, 63, 94, 0.3)' },
  'Shopping': { text: '#8b5cf6', bg: 'rgba(139, 92, 246, 0.14)', border: 'rgba(139, 92, 246, 0.3)' },
  'Entertainment': { text: '#ec4899', bg: 'rgba(236, 72, 153, 0.14)', border: 'rgba(236, 72, 153, 0.3)' },
  'Health & Fitness': { text: '#14b8a6', bg: 'rgba(20, 184, 166, 0.14)', border: 'rgba(20, 184, 166, 0.3)' },
  'Travel': { text: '#3b82f6', bg: 'rgba(59, 130, 246, 0.14)', border: 'rgba(59, 130, 246, 0.3)' },
  'Education': { text: '#eab308', bg: 'rgba(234, 179, 8, 0.14)', border: 'rgba(234, 179, 8, 0.3)' },
  'Personal': { text: '#a855f7', bg: 'rgba(168, 85, 247, 0.14)', border: 'rgba(168, 85, 247, 0.3)' },
  'Other': { text: '#94a3b8', bg: 'rgba(148, 163, 184, 0.14)', border: 'rgba(148, 163, 184, 0.3)' },
};

export default function ExpenseTracker() {
  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState({
    totalMonth: 0,
    totalToday: 0,
    totalAll: 0,
    countMonth: 0,
    dailyAverage: 0,
    topCategory: null,
    categoryBreakdown: [],
  });
  const [loading, setLoading] = useState(true);

  // Month navigation (YYYY-MM)
  const now = new Date();
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr); // 'YYYY-MM' or 'all'

  // Form state
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [tag, setTag] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Filter state
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [tagFilter, setTagFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Edit modal state
  const [editingExpense, setEditingExpense] = useState(null);

  // Fetch expenses
  async function fetchExpenses() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedMonth) params.set('month', selectedMonth);
      if (categoryFilter !== 'all') params.set('category', categoryFilter);
      if (tagFilter !== 'all') params.set('tag', tagFilter);
      if (searchQuery.trim()) params.set('search', searchQuery.trim());

      const res = await fetch(`/api/expenses?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setExpenses(data.expenses || []);
        setSummary(data.summary || {});
      } else {
        toast.error('Failed to load expenses');
      }
    } catch (err) {
      console.error('Fetch expenses error:', err);
      toast.error('Network error loading expenses');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchExpenses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMonth, categoryFilter, tagFilter, searchQuery]);

  // Handle Description Change & Auto-Inference of Category & Tag
  function handleDescriptionChange(val) {
    setDescription(val);
    if (!category || category === 'Other') {
      const inferred = inferExpenseCategory(val);
      if (inferred !== 'Other') {
        setCategory(inferred);
      }
    }
    if (!tag) {
      const inferredTag = extractExpenseTag(val);
      if (inferredTag) {
        setTag(inferredTag);
      }
    }
  }

  // Quick preset amount additions
  function addPresetAmount(val) {
    const cur = parseFloat(amount) || 0;
    setAmount(String(cur + val));
  }

  // Create Expense
  async function handleSubmitExpense(e) {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      toast.error('Please enter a valid amount');
      return;
    }
    if (!description.trim()) {
      toast.error('Description is required');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: numAmount,
          description: description.trim(),
          category: category || inferExpenseCategory(description.trim()),
          tag: tag.trim().toLowerCase(),
          paymentMethod,
          date,
          note: note.trim(),
        }),
      });

      if (res.ok) {
        fireSuccessBurst();
        toast.success(`Logged ₹${numAmount.toLocaleString('en-IN')} for ${description.trim()}`);
        setAmount('');
        setDescription('');
        setCategory('');
        setTag('');
        setNote('');
        setDate(new Date().toISOString().split('T')[0]);
        fetchExpenses();
      } else {
        const data = await res.json();
        toast.error(data.error?.message || 'Failed to save expense');
      }
    } catch {
      toast.error('Network error adding expense');
    } finally {
      setSubmitting(false);
    }
  }

  // Delete Expense
  async function handleDeleteExpense(id, desc) {
    if (!confirm(`Delete expense "${desc}"?`)) return;
    try {
      const res = await fetch(`/api/expenses/${id}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success('Expense deleted');
        fetchExpenses();
      } else {
        toast.error('Failed to delete expense');
      }
    } catch {
      toast.error('Network error deleting expense');
    }
  }

  // Save Edit Expense
  async function handleUpdateExpense(e) {
    e.preventDefault();
    if (!editingExpense) return;
    const numAmount = parseFloat(editingExpense.amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      toast.error('Valid amount required');
      return;
    }

    try {
      const res = await fetch(`/api/expenses/${editingExpense._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: numAmount,
          description: editingExpense.description.trim(),
          category: editingExpense.category,
          tag: (editingExpense.tag || '').trim().toLowerCase(),
          paymentMethod: editingExpense.paymentMethod,
          date: editingExpense.date,
          note: editingExpense.note,
        }),
      });

      if (res.ok) {
        toast.success('Expense updated');
        setEditingExpense(null);
        fetchExpenses();
      } else {
        const data = await res.json();
        toast.error(data.error?.message || 'Failed to update expense');
      }
    } catch {
      toast.error('Network error updating expense');
    }
  }

  // Month navigation helpers
  function changeMonth(delta) {
    if (selectedMonth === 'all') {
      setSelectedMonth(currentMonthStr);
      return;
    }
    const [y, m] = selectedMonth.split('-').map(Number);
    const dateObj = new Date(y, m - 1 + delta, 1);
    const newMonthStr = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}`;
    setSelectedMonth(newMonthStr);
  }

  const formattedMonthLabel = useMemo(() => {
    if (selectedMonth === 'all') return 'All Time';
    const [y, m] = selectedMonth.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }, [selectedMonth]);

  // Group expenses by date (e.g. "Today", "Yesterday", or "12 Nov 2026")
  const groupedExpenses = useMemo(() => {
    const groups = {};
    const todayStr = new Date().toISOString().split('T')[0];
    const yesterdayDate = new Date();
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterdayStr = yesterdayDate.toISOString().split('T')[0];

    expenses.forEach((e) => {
      const dateKey = new Date(e.date).toISOString().split('T')[0];
      let label = dateKey;
      if (dateKey === todayStr) label = 'Today';
      else if (dateKey === yesterdayStr) label = 'Yesterday';
      else {
        label = new Date(e.date).toLocaleDateString('en-IN', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });
      }

      if (!groups[label]) groups[label] = { date: dateKey, items: [], total: 0 };
      groups[label].items.push(e);
      groups[label].total += e.amount;
    });

    return Object.entries(groups);
  }, [expenses]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 1100, margin: '0 auto', width: '100%' }}>
      {/* Top Header & Period Control */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 10,
                background: 'linear-gradient(135deg, rgba(244,63,94,0.2), rgba(245,158,11,0.2))',
                border: '1px solid rgba(244,63,94,0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--accent-rose, #fb7185)',
              }}
            >
              <Wallet size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: 20, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                Expense Tracker
              </h2>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '2px 0 0' }}>
                Personal Cashflow, Daily Spend & Category Budgets
              </p>
            </div>
          </div>
        </div>

        {/* Month Selector Bar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              background: 'var(--bg-sunken)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 10,
              padding: '4px',
            }}
          >
            <button
              className="btn btn-secondary"
              onClick={() => changeMonth(-1)}
              style={{ padding: '4px 8px', minHeight: 28 }}
              title="Previous Month"
            >
              <ChevronLeft size={14} />
            </button>
            <span
              style={{
                fontSize: 13,
                fontWeight: 600,
                padding: '0 14px',
                color: 'var(--text-primary)',
                minWidth: 130,
                textAlign: 'center',
              }}
            >
              {formattedMonthLabel}
            </span>
            <button
              className="btn btn-secondary"
              onClick={() => changeMonth(1)}
              style={{ padding: '4px 8px', minHeight: 28 }}
              title="Next Month"
            >
              <ChevronRight size={14} />
            </button>
          </div>

          <button
            className={`btn ${selectedMonth === 'all' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setSelectedMonth(selectedMonth === 'all' ? currentMonthStr : 'all')}
            style={{ fontSize: 12, padding: '6px 12px', minHeight: 36 }}
          >
            {selectedMonth === 'all' ? 'By Month' : 'All Time'}
          </button>

          <button
            className="btn btn-secondary"
            onClick={fetchExpenses}
            style={{ padding: '6px 10px', minHeight: 36 }}
            title="Refresh expenses"
          >
            <RefreshCw size={14} className={loading ? 'spin' : ''} />
          </button>
        </div>
      </div>

      {/* Metric Overview Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
        <div className="fih-card" style={{ padding: '18px 20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
              {selectedMonth === 'all' ? 'Total Spent (All-Time)' : `${formattedMonthLabel} Spend`}
            </span>
            <span style={{ color: 'var(--accent-rose, #fb7185)' }}>
              <TrendingUp size={16} />
            </span>
          </div>
          <div className="tabular-nums" style={{ fontSize: 24, fontWeight: 800, color: 'var(--accent-rose, #fb7185)' }}>
            ₹{(summary.totalMonth || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
            {summary.countMonth || 0} expense transaction{(summary.countMonth || 0) === 1 ? '' : 's'}
          </div>
        </div>

        <div className="fih-card" style={{ padding: '18px 20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
              Spent Today
            </span>
            <span style={{ color: 'var(--accent-amber, #fbbf24)' }}>
              <Calendar size={16} />
            </span>
          </div>
          <div className="tabular-nums" style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)' }}>
            ₹{(summary.totalToday || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
            Daily cashflow today
          </div>
        </div>

        <div className="fih-card" style={{ padding: '18px 20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
              Daily Average
            </span>
            <span style={{ color: 'var(--accent-cyan, #22d3ee)' }}>
              <CreditCard size={16} />
            </span>
          </div>
          <div className="tabular-nums" style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)' }}>
            ₹{(summary.dailyAverage || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
            Burn rate per day in active period
          </div>
        </div>

        <div className="fih-card" style={{ padding: '18px 20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
              Top Category
            </span>
            <span style={{ color: 'var(--accent-indigo, #a78bfa)' }}>
              <Tag size={16} />
            </span>
          </div>
          <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
            {summary.topCategory ? summary.topCategory.category : 'None yet'}
          </div>
          <div className="tabular-nums" style={{ fontSize: 12, color: 'var(--accent-indigo, #a78bfa)', marginTop: 4, fontWeight: 600 }}>
            {summary.topCategory ? `₹${summary.topCategory.total.toLocaleString('en-IN')} (${summary.topCategory.percentage}%)` : '—'}
          </div>
        </div>
      </div>

      {/* Interactive Pie / Donut Chart */}
      <ExpensePieChart
        categoryBreakdown={summary.categoryBreakdown || []}
        tagBreakdown={summary.tagBreakdown || []}
        total={summary.totalMonth || 0}
        selectedCategory={categoryFilter}
        onSelectCategory={setCategoryFilter}
        selectedTag={tagFilter}
        onSelectTag={setTagFilter}
      />

      {/* Category Breakdown Progress Bar */}
      {summary.categoryBreakdown && summary.categoryBreakdown.length > 0 && (
        <div className="fih-card" style={{ padding: '18px 20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
              Category Distribution
            </span>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              {summary.categoryBreakdown.length} active categories
            </span>
          </div>

          {/* Segmented Bar */}
          <div
            style={{
              height: 10,
              borderRadius: 999,
              overflow: 'hidden',
              display: 'flex',
              background: 'var(--bg-sunken)',
              marginBottom: 16,
            }}
          >
            {summary.categoryBreakdown.map((cat) => {
              const style = CATEGORY_COLORS[cat.category] || CATEGORY_COLORS['Other'];
              return (
                <div
                  key={cat.category}
                  title={`${cat.category}: ₹${cat.total} (${cat.percentage}%)`}
                  style={{
                    width: `${cat.percentage}%`,
                    backgroundColor: style.text,
                    minWidth: cat.percentage > 0 ? 3 : 0,
                  }}
                />
              );
            })}
          </div>

          {/* Category Badges */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {summary.categoryBreakdown.map((cat) => {
              const meta = CATEGORY_COLORS[cat.category] || CATEGORY_COLORS['Other'];
              const Icon = CATEGORY_ICONS[cat.category] || Tag;
              const isSelected = categoryFilter === cat.category;
              return (
                <button
                  key={cat.category}
                  type="button"
                  onClick={() => setCategoryFilter(isSelected ? 'all' : cat.category)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '6px 12px',
                    borderRadius: 8,
                    fontSize: 12,
                    border: `1px solid ${isSelected ? meta.text : meta.border}`,
                    background: isSelected ? meta.bg : 'var(--bg-sunken)',
                    color: meta.text,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <Icon size={13} />
                  <span style={{ fontWeight: 600 }}>{cat.category}</span>
                  <span className="tabular-nums" style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>
                    ₹{cat.total.toLocaleString('en-IN')}
                  </span>
                  <span style={{ opacity: 0.7, fontSize: 10 }}>({cat.percentage}%)</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Action Form: Quick Log Expense */}
      <div className="fih-card" style={{ padding: '22px 24px' }}>
        <h3 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 16px', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 8 }}>
          <Plus size={16} /> Log New Expense
        </h3>

        <form onSubmit={handleSubmitExpense} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 }}>
            {/* Amount */}
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                Amount (₹) *
              </label>
              <div style={{ position: 'relative' }}>
                <span
                  style={{
                    position: 'absolute',
                    left: 12,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    fontWeight: 700,
                    color: 'var(--text-muted)',
                  }}
                >
                  ₹
                </span>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  required
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="input"
                  style={{
                    paddingLeft: 28,
                    fontSize: 16,
                    fontWeight: 700,
                    width: '100%',
                    borderRadius: 10,
                  }}
                />
              </div>

              {/* Quick Presets */}
              <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                {[50, 100, 200, 500].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => addPresetAmount(val)}
                    className="btn btn-secondary"
                    style={{ fontSize: 11, padding: '2px 8px', minHeight: 24 }}
                  >
                    +{val}
                  </button>
                ))}
              </div>
            </div>

            {/* Description */}
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                Description *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Lunch at cafe, Swiggy dinner, Metro card"
                value={description}
                onChange={(e) => handleDescriptionChange(e.target.value)}
                className="input"
                style={{ width: '100%', fontSize: 14, borderRadius: 10, padding: '10px 12px' }}
              />
              <span style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4, display: 'block' }}>
                Tip: Category will auto-detect from description (e.g. &quot;coffee&quot;, &quot;uber&quot;, &quot;rent&quot;)
              </span>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14 }}>
            {/* Category */}
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="input"
                style={{ width: '100%', borderRadius: 10, padding: '9px 12px', fontSize: 13 }}
              >
                <option value="">Auto-infer / Choose...</option>
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {/* Tag / Group */}
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                Tag / Group (e.g. trip)
              </label>
              <input
                type="text"
                placeholder="e.g. trip, goa, office"
                value={tag}
                onChange={(e) => setTag(e.target.value.replace(/^#/, ''))}
                className="input"
                style={{ width: '100%', borderRadius: 10, padding: '9px 12px', fontSize: 13 }}
              />
              {summary.availableTags && summary.availableTags.length > 0 && (
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
                  {summary.availableTags.slice(0, 5).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTag(t)}
                      style={{
                        fontSize: 10,
                        padding: '1px 6px',
                        borderRadius: 12,
                        background: tag === t ? 'var(--accent-primary-glow)' : 'var(--bg-sunken)',
                        border: `1px solid ${tag === t ? 'var(--accent-primary)' : 'var(--border-subtle)'}`,
                        color: tag === t ? 'var(--accent-primary)' : 'var(--text-muted)',
                        cursor: 'pointer',
                      }}
                    >
                      #{t}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Payment Method */}
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="input"
                style={{ width: '100%', borderRadius: 10, padding: '9px 12px', fontSize: 13 }}
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>

            {/* Date */}
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="input"
                style={{ width: '100%', borderRadius: 10, padding: '9px 12px', fontSize: 13 }}
              />
            </div>
          </div>

          {/* Optional Note & Submit Button */}
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 4 }}>
            <input
              type="text"
              placeholder="Additional note (optional, e.g. with Rahul & Priya)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="input"
              style={{ flex: 1, borderRadius: 10, padding: '9px 12px', fontSize: 13 }}
            />
            <button
              type="submit"
              disabled={submitting}
              className="btn btn-primary"
              style={{ padding: '9px 24px', fontSize: 13, minHeight: 40, whiteSpace: 'nowrap' }}
            >
              {submitting ? 'Saving...' : 'Add Expense'}
            </button>
          </div>
        </form>
      </div>

      {/* Filter and Search Bar */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ position: 'relative', minWidth: 260, flex: 1 }}>
          <Search
            size={14}
            style={{
              position: 'absolute',
              left: 12,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)',
            }}
          />
          <input
            type="text"
            placeholder="Search expenses by description..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input"
            style={{ width: '100%', paddingLeft: 34, borderRadius: 10, fontSize: 13 }}
          />
        </div>

        {/* Category Filter Pills */}
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4, maxWidth: '100%' }}>
          <button
            type="button"
            className={`btn ${categoryFilter === 'all' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setCategoryFilter('all')}
            style={{ fontSize: 11, padding: '4px 10px', minHeight: 28, borderRadius: 20 }}
          >
            All Categories
          </button>
          {EXPENSE_CATEGORIES.slice(0, 6).map((cat) => (
            <button
              key={cat}
              type="button"
              className={`btn ${categoryFilter === cat ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setCategoryFilter(categoryFilter === cat ? 'all' : cat)}
              style={{ fontSize: 11, padding: '4px 10px', minHeight: 28, borderRadius: 20, whiteSpace: 'nowrap' }}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Tag / Trip Filter Pills */}
        {summary.availableTags && summary.availableTags.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', width: '100%', padding: '4px 0' }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
              <Tag size={12} /> Trips & Tags:
            </span>
            <button
              type="button"
              className={`btn ${tagFilter === 'all' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setTagFilter('all')}
              style={{ fontSize: 11, padding: '3px 10px', minHeight: 24, borderRadius: 16 }}
            >
              All Tags
            </button>
            {summary.availableTags.map((t) => (
              <button
                key={t}
                type="button"
                className={`btn ${tagFilter === t ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setTagFilter(tagFilter === t ? 'all' : t)}
                style={{ fontSize: 11, padding: '3px 10px', minHeight: 24, borderRadius: 16, whiteSpace: 'nowrap' }}
              >
                #{t}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Expenses List */}
      {loading ? (
        <div className="fih-card" style={{ padding: 24 }}>
          <SkeletonLoader lines={4} />
        </div>
      ) : expenses.length === 0 ? (
        <div className="fih-card" style={{ textAlign: 'center', padding: '48px 24px' }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: '50%',
              background: 'var(--bg-sunken)',
              margin: '0 auto 12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-muted)',
            }}
          >
            <Wallet size={24} />
          </div>
          <h3 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 6px', color: 'var(--text-primary)' }}>
            No expenses found
          </h3>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', maxWidth: 400, margin: '0 auto 16px' }}>
            {searchQuery || categoryFilter !== 'all'
              ? 'No transactions match the selected filters. Try resetting search.'
              : `You haven't logged any expenses for ${formattedMonthLabel}. Use the form above or text via WhatsApp (e.g. "Spent 250 on lunch").`}
          </p>
          {(searchQuery || categoryFilter !== 'all') && (
            <button
              className="btn btn-secondary"
              onClick={() => {
                setSearchQuery('');
                setCategoryFilter('all');
              }}
              style={{ fontSize: 12, padding: '6px 14px' }}
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {groupedExpenses.map(([dateLabel, group]) => (
            <div key={dateLabel}>
              {/* Date Header */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '6px 4px',
                  marginBottom: 8,
                }}
              >
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)' }}>
                  {dateLabel}
                </span>
                <span className="tabular-nums" style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>
                  Subtotal: ₹{group.total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>

              {/* Transactions in group */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {group.items.map((item) => {
                  const Icon = CATEGORY_ICONS[item.category] || Tag;
                  const catStyle = CATEGORY_COLORS[item.category] || CATEGORY_COLORS['Other'];
                  return (
                    <div
                      key={item._id}
                      className="fih-card"
                      style={{
                        padding: '12px 18px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 16,
                        transition: 'transform 0.15s ease',
                      }}
                    >
                      {/* Left: Category Icon + Description + Tags */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            width: 36,
                            height: 36,
                            borderRadius: 10,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            background: catStyle.bg,
                            border: `1px solid ${catStyle.border}`,
                            color: catStyle.text,
                            flexShrink: 0,
                          }}
                        >
                          <Icon size={18} />
                        </div>

                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
                              {item.description}
                            </span>
                            <span
                              style={{
                                fontSize: 10,
                                fontWeight: 700,
                                padding: '2px 8px',
                                borderRadius: 12,
                                background: catStyle.bg,
                                color: catStyle.text,
                                border: `1px solid ${catStyle.border}`,
                              }}
                            >
                              {item.category}
                            </span>
                            {item.tag && (
                              <button
                                type="button"
                                onClick={() => setTagFilter(tagFilter === item.tag ? 'all' : item.tag)}
                                style={{
                                  fontSize: 10,
                                  fontWeight: 700,
                                  padding: '2px 8px',
                                  borderRadius: 12,
                                  background: 'rgba(99, 102, 241, 0.12)',
                                  color: 'var(--accent-primary, #6366f1)',
                                  border: '1px solid rgba(99, 102, 241, 0.25)',
                                  cursor: 'pointer',
                                }}
                                title={`Filter by #${item.tag}`}
                              >
                                #{item.tag}
                              </button>
                            )}
                            <span
                              style={{
                                fontSize: 10,
                                fontWeight: 600,
                                padding: '2px 6px',
                                borderRadius: 4,
                                background: 'var(--bg-sunken)',
                                color: 'var(--text-muted)',
                              }}
                            >
                              {item.paymentMethod || 'UPI'}
                            </span>
                          </div>

                          {item.note && (
                            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                              {item.note}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Right: Amount & Actions */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexShrink: 0 }}>
                        <span
                          className="tabular-nums"
                          style={{
                            fontSize: 16,
                            fontWeight: 800,
                            color: 'var(--accent-rose, #fb7185)',
                          }}
                        >
                          ₹{item.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </span>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                          <button
                            type="button"
                            onClick={() => setEditingExpense({ ...item })}
                            className="btn btn-secondary"
                            style={{ padding: '6px 8px', minHeight: 30 }}
                            title="Edit expense"
                          >
                            <Edit3 size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteExpense(item._id, item.description)}
                            className="btn btn-secondary"
                            style={{ padding: '6px 8px', minHeight: 30, color: 'var(--accent-rose, #fb7185)' }}
                            title="Delete expense"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit Modal */}
      {editingExpense && (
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
            if (e.target === e.currentTarget) setEditingExpense(null);
          }}
        >
          <div
            className="fih-card"
            style={{
              maxWidth: 440,
              width: '100%',
              padding: '24px',
              borderRadius: 16,
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-default)',
              boxShadow: '0 20px 40px rgba(0,0,0,0.4)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                Edit Expense
              </h3>
              <button
                type="button"
                onClick={() => setEditingExpense(null)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 4 }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleUpdateExpense} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  Amount (₹)
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  min="0.01"
                  value={editingExpense.amount}
                  onChange={(e) => setEditingExpense({ ...editingExpense, amount: e.target.value })}
                  className="input"
                  style={{ width: '100%', fontSize: 16, fontWeight: 700, borderRadius: 10, padding: '10px 12px' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  Description
                </label>
                <input
                  type="text"
                  required
                  value={editingExpense.description}
                  onChange={(e) => setEditingExpense({ ...editingExpense, description: e.target.value })}
                  className="input"
                  style={{ width: '100%', fontSize: 13, borderRadius: 10, padding: '10px 12px' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                    Category
                  </label>
                  <select
                    value={editingExpense.category}
                    onChange={(e) => setEditingExpense({ ...editingExpense, category: e.target.value })}
                    className="input"
                    style={{ width: '100%', fontSize: 13, borderRadius: 10, padding: '8px 10px' }}
                  >
                    {EXPENSE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                    Payment Method
                  </label>
                  <select
                    value={editingExpense.paymentMethod || 'UPI'}
                    onChange={(e) => setEditingExpense({ ...editingExpense, paymentMethod: e.target.value })}
                    className="input"
                    style={{ width: '100%', fontSize: 13, borderRadius: 10, padding: '8px 10px' }}
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm} value={pm}>
                        {pm}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  Tag / Group (e.g. trip, office)
                </label>
                <input
                  type="text"
                  placeholder="e.g. trip, goa, office"
                  value={editingExpense.tag || ''}
                  onChange={(e) => setEditingExpense({ ...editingExpense, tag: e.target.value.replace(/^#/, '') })}
                  className="input"
                  style={{ width: '100%', fontSize: 13, borderRadius: 10, padding: '8px 10px' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  Date
                </label>
                <input
                  type="date"
                  value={editingExpense.date ? new Date(editingExpense.date).toISOString().split('T')[0] : ''}
                  onChange={(e) => setEditingExpense({ ...editingExpense, date: e.target.value })}
                  className="input"
                  style={{ width: '100%', fontSize: 13, borderRadius: 10, padding: '8px 10px' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  Note
                </label>
                <input
                  type="text"
                  value={editingExpense.note || ''}
                  onChange={(e) => setEditingExpense({ ...editingExpense, note: e.target.value })}
                  className="input"
                  style={{ width: '100%', fontSize: 13, borderRadius: 10, padding: '8px 10px' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setEditingExpense(null)}
                  style={{ fontSize: 13, padding: '8px 16px' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ fontSize: 13, padding: '8px 16px' }}
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
