import { useState, useMemo } from 'react';
import { PieChart as PieChartIcon, Tag, Layers } from 'lucide-react';
import { CATEGORY_COLORS } from '@/lib/expenseCategorizer';

const DEFAULT_COLORS = [
  '#F59E0B', '#10B981', '#06B6D4', '#F43F5E', '#8B5CF6',
  '#EC4899', '#14B8A6', '#3B82F6', '#EAB308', '#A855F7', '#64748B',
];

/**
 * Interactive SVG Donut / Pie Chart for Expense Breakdown
 */
export default function ExpensePieChart({
  categoryBreakdown = [],
  tagBreakdown = [],
  total = 0,
  selectedCategory = 'all',
  onSelectCategory,
  selectedTag = 'all',
  onSelectTag,
}) {
  const [viewMode, setViewMode] = useState('category'); // 'category' | 'tag'
  const [hoveredIndex, setHoveredIndex] = useState(null);

  const activeData = useMemo(() => {
    if (viewMode === 'tag') {
      return (tagBreakdown || []).map((t, i) => ({
        label: `#${t.tag}`,
        rawKey: t.tag,
        total: t.total,
        percentage: t.percentage,
        color: DEFAULT_COLORS[i % DEFAULT_COLORS.length],
      }));
    }
    return (categoryBreakdown || []).map((c) => ({
      label: c.category,
      rawKey: c.category,
      total: c.total,
      percentage: c.percentage,
      color: CATEGORY_COLORS[c.category] || '#94A3B8',
    }));
  }, [viewMode, categoryBreakdown, tagBreakdown]);

  const activeTotal = useMemo(() => {
    return activeData.reduce((sum, d) => sum + d.total, 0);
  }, [activeData]);

  // Generate SVG donut slices
  const slices = useMemo(() => {
    if (!activeTotal || activeData.length === 0) return [];

    let currentAngle = -Math.PI / 2; // start from top (12 o'clock)
    const cx = 110;
    const cy = 110;
    const innerRadius = 58;
    const outerRadius = 88;
    const hoveredOuterRadius = 96;

    return activeData.map((item, index) => {
      const sliceAngle = (item.total / activeTotal) * (2 * Math.PI);
      const isHovered = hoveredIndex === index;
      const rOuter = isHovered ? hoveredOuterRadius : outerRadius;

      const startAngle = currentAngle;
      const endAngle = currentAngle + sliceAngle;
      currentAngle = endAngle;

      // Handle single slice 100% full circle
      if (sliceAngle >= 2 * Math.PI - 0.001) {
        return {
          ...item,
          path: `M ${cx} ${cy - rOuter} A ${rOuter} ${rOuter} 0 1 1 ${cx - 0.01} ${cy - rOuter} L ${cx - 0.01} ${cy - innerRadius} A ${innerRadius} ${innerRadius} 0 1 0 ${cx} ${cy - innerRadius} Z`,
          isHovered,
          index,
        };
      }

      const x1 = cx + rOuter * Math.cos(startAngle);
      const y1 = cy + rOuter * Math.sin(startAngle);
      const x2 = cx + rOuter * Math.cos(endAngle);
      const y2 = cy + rOuter * Math.sin(endAngle);

      const x3 = cx + innerRadius * Math.cos(endAngle);
      const y3 = cy + innerRadius * Math.sin(endAngle);
      const x4 = cx + innerRadius * Math.cos(startAngle);
      const y4 = cy + innerRadius * Math.sin(startAngle);

      const largeArc = sliceAngle > Math.PI ? 1 : 0;

      const path = [
        `M ${x1} ${y1}`,
        `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${x2} ${y2}`,
        `L ${x3} ${y3}`,
        `A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${x4} ${y4}`,
        'Z',
      ].join(' ');

      return {
        ...item,
        path,
        isHovered,
        index,
      };
    });
  }, [activeData, activeTotal, hoveredIndex]);

  const activeHoverItem = hoveredIndex !== null ? activeData[hoveredIndex] : null;

  return (
    <div className="fih-card" style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header & Toggle */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <PieChartIcon size={16} style={{ color: 'var(--accent-primary, #6366f1)' }} />
          <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
            Expense Distribution
          </h3>
        </div>

        {/* View Mode Toggle: Category vs Tag */}
        {tagBreakdown && tagBreakdown.length > 0 && (
          <div style={{ display: 'flex', gap: 4, background: 'var(--bg-sunken)', padding: 3, borderRadius: 8 }}>
            <button
              type="button"
              onClick={() => { setViewMode('category'); setHoveredIndex(null); }}
              className={`btn ${viewMode === 'category' ? 'btn-primary' : 'btn-ghost'}`}
              style={{ fontSize: 11, padding: '4px 10px', minHeight: 26, borderRadius: 6 }}
            >
              <Layers size={12} style={{ marginRight: 4 }} />
              Categories
            </button>
            <button
              type="button"
              onClick={() => { setViewMode('tag'); setHoveredIndex(null); }}
              className={`btn ${viewMode === 'tag' ? 'btn-primary' : 'btn-ghost'}`}
              style={{ fontSize: 11, padding: '4px 10px', minHeight: 26, borderRadius: 6 }}
            >
              <Tag size={12} style={{ marginRight: 4 }} />
              Trips & Tags ({tagBreakdown.length})
            </button>
          </div>
        )}
      </div>

      {activeData.length === 0 ? (
        <div style={{ padding: '36px 16px', textAlign: 'center', color: 'var(--text-muted)' }}>
          <PieChartIcon size={32} style={{ opacity: 0.35, margin: '0 auto 8px', display: 'block' }} />
          <p style={{ fontSize: 13, margin: 0 }}>
            {viewMode === 'tag'
              ? 'No tagged expenses (e.g. #trip) recorded in this period'
              : 'No expenses recorded in this period'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-around', gap: 24 }}>
          {/* Interactive Donut SVG */}
          <div style={{ position: 'relative', width: 220, height: 220, flexShrink: 0, margin: '0 auto' }}>
            <svg
              width="220"
              height="220"
              viewBox="0 0 220 220"
              style={{ overflow: 'visible', filter: 'drop-shadow(0 2px 8px rgba(0,0,0,0.06))' }}
            >
              {slices.map((slice) => {
                const isSelected = viewMode === 'category'
                  ? selectedCategory === slice.rawKey
                  : selectedTag === slice.rawKey;

                return (
                  <path
                    key={slice.label}
                    d={slice.path}
                    fill={slice.color}
                    opacity={hoveredIndex === null || slice.isHovered || isSelected ? 1 : 0.45}
                    stroke="var(--bg-elevated, #18181b)"
                    strokeWidth={slice.isHovered ? 2.5 : 1.5}
                    style={{
                      cursor: 'pointer',
                      transition: 'all 0.18s cubic-bezier(0.16, 1, 0.3, 1)',
                    }}
                    onMouseEnter={() => setHoveredIndex(slice.index)}
                    onMouseLeave={() => setHoveredIndex(null)}
                    onClick={() => {
                      if (viewMode === 'category' && onSelectCategory) {
                        onSelectCategory(isSelected ? 'all' : slice.rawKey);
                      } else if (viewMode === 'tag' && onSelectTag) {
                        onSelectTag(isSelected ? 'all' : slice.rawKey);
                      }
                    }}
                  />
                );
              })}
            </svg>

            {/* Donut Center Label */}
            <div
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                textAlign: 'center',
                pointerEvents: 'none',
                maxWidth: 104,
                padding: '0 4px',
              }}
            >
              <div
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  color: 'var(--text-muted)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {activeHoverItem ? activeHoverItem.label : (viewMode === 'tag' ? 'Tagged Total' : 'Period Total')}
              </div>
              <div
                className="tabular-nums"
                style={{
                  fontSize: 15,
                  fontWeight: 800,
                  color: activeHoverItem ? activeHoverItem.color : 'var(--text-primary)',
                  lineHeight: 1.25,
                  marginTop: 2,
                }}
              >
                ₹{(activeHoverItem ? activeHoverItem.total : activeTotal).toLocaleString('en-IN', {
                  maximumFractionDigits: 0,
                })}
              </div>
              {activeHoverItem ? (
                <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-secondary)', marginTop: 2 }}>
                  {activeHoverItem.percentage}%
                </div>
              ) : (
                <div style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 2 }}>
                  {slices.length} {viewMode === 'tag' ? 'tags' : 'categories'}
                </div>
              )}
            </div>
          </div>

          {/* Legend Grid */}
          <div
            style={{
              flex: 1,
              minWidth: 240,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
              gap: 8,
              maxHeight: 220,
              overflowY: 'auto',
              paddingRight: 4,
            }}
          >
            {activeData.map((item, idx) => {
              const isHovered = hoveredIndex === idx;
              const isSelected = viewMode === 'category'
                ? selectedCategory === item.rawKey
                : selectedTag === item.rawKey;

              return (
                <button
                  key={item.label}
                  type="button"
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  onClick={() => {
                    if (viewMode === 'category' && onSelectCategory) {
                      onSelectCategory(isSelected ? 'all' : item.rawKey);
                    } else if (viewMode === 'tag' && onSelectTag) {
                      onSelectTag(isSelected ? 'all' : item.rawKey);
                    }
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '6px 10px',
                    borderRadius: 8,
                    border: `1px solid ${isSelected ? item.color : isHovered ? 'var(--border-subtle)' : 'transparent'}`,
                    background: isSelected ? 'var(--bg-sunken)' : isHovered ? 'var(--bg-subtle)' : 'transparent',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        backgroundColor: item.color,
                        flexShrink: 0,
                      }}
                    />
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: isSelected || isHovered ? 700 : 500,
                        color: 'var(--text-primary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {item.label}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                    <span className="tabular-nums" style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)' }}>
                      ₹{item.total.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                    </span>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        padding: '1px 4px',
                        borderRadius: 4,
                        background: 'var(--bg-sunken)',
                        color: item.color,
                      }}
                    >
                      {item.percentage}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
