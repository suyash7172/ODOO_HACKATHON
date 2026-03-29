import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';

const CATEGORY_LABELS = {
  travel: 'Travel', meals: 'Meals', accommodation: 'Accommodation',
  office_supplies: 'Office Supplies', entertainment: 'Entertainment',
  medical: 'Medical', training: 'Training', other: 'Other'
};

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/expenses').then(r => setExpenses(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const stats = {
    total: expenses.length,
    pending: expenses.filter(e => e.status === 'pending').length,
    approved: expenses.filter(e => e.status === 'approved').length,
    rejected: expenses.filter(e => e.status === 'rejected').length,
    totalAmount: expenses.filter(e => e.status === 'approved').reduce((s, e) => s + (e.amountInCompanyCurrency || e.amount), 0),
  };

  const recent = expenses.slice(0, 6);
  const currency = user?.company?.currency || 'USD';

  if (loading) return <div className="loading-page"><div className="spinner" /></div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome back, {user?.name?.split(' ')[0]}</h1>
          <p className="page-subtitle">{user?.company?.name} · {currency} · {user?.role}</p>
        </div>
        {(user?.role === 'employee' || user?.role === 'admin') && (
          <button className="btn btn-primary" onClick={() => navigate('/submit')}>+ New Expense</button>
        )}
      </div>

      <div className="stats-grid">
        <div className="stat-card accent">
          <div className="stat-value">{stats.total}</div>
          <div className="stat-label">Total Expenses</div>
        </div>
        <div className="stat-card yellow">
          <div className="stat-value">{stats.pending}</div>
          <div className="stat-label">Pending</div>
        </div>
        <div className="stat-card green">
          <div className="stat-value">{stats.approved}</div>
          <div className="stat-label">Approved</div>
        </div>
        <div className="stat-card red">
          <div className="stat-value">{stats.rejected}</div>
          <div className="stat-label">Rejected</div>
        </div>
        <div className="stat-card green">
          <div className="stat-value">{currency} {stats.totalAmount.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
          <div className="stat-label">Total Reimbursed</div>
        </div>
      </div>

      {expenses.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 28 }}>
          <div className="card">
            <h3 style={{ fontFamily: 'var(--font-head)', marginBottom: 16, fontSize: '1rem' }}>By Category</h3>
            {Object.entries(
              expenses.reduce((acc, e) => { acc[e.category] = (acc[e.category] || 0) + 1; return acc; }, {})
            ).map(([cat, count]) => (
              <div key={cat} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <span style={{ fontSize: 13, minWidth: 110, color: 'var(--text2)' }}>{CATEGORY_LABELS[cat] || cat}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <div style={{ height: 4, background: 'var(--bg3)', borderRadius: 2, flex: 1, marginRight: 8 }}>
                      <div style={{ height: '100%', width: `${(count / expenses.length) * 100}%`, background: 'var(--accent)', borderRadius: 2 }} />
                    </div>
                    <span style={{ fontSize: 12, color: 'var(--text3)', flexShrink: 0 }}>{count}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="card">
            <h3 style={{ fontFamily: 'var(--font-head)', marginBottom: 16, fontSize: '1rem' }}>Status Overview</h3>
            {[
              { label: 'Approved', count: stats.approved, color: 'var(--accent3)' },
              { label: 'Pending', count: stats.pending, color: '#ffb340' },
              { label: 'Rejected', count: stats.rejected, color: 'var(--accent2)' },
            ].map(item => (
              <div key={item.label} style={{ marginBottom: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ fontSize: 13 }}>{item.label}</span>
                  <span style={{ fontSize: 13, color: 'var(--text2)' }}>{stats.total ? Math.round((item.count / stats.total) * 100) : 0}%</span>
                </div>
                <div style={{ height: 6, background: 'var(--bg3)', borderRadius: 3 }}>
                  <div style={{ height: '100%', width: `${stats.total ? (item.count / stats.total) * 100 : 0}%`, background: item.color, borderRadius: 3, transition: 'width 0.5s' }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <h3 style={{ fontFamily: 'var(--font-head)', fontSize: '1rem' }}>Recent Expenses</h3>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('/expenses')}>View all</button>
        </div>
        {recent.length === 0 ? (
          <div className="empty-state"><p>No expenses yet</p></div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr>
                <th>Description</th>
                <th>Amount</th>
                <th>Category</th>
                <th>Date</th>
                <th>Status</th>
                <th>Approved / Rejected By</th>
              </tr></thead>
              <tbody>
                {recent.map(exp => {
                  const decisionPerson = exp.status === 'approved'
                    ? (exp.finalApprovedBy || exp.overriddenBy)
                    : exp.status === 'rejected'
                    ? (exp.rejectedBy || exp.overriddenBy)
                    : null;

                  return (
                    <tr key={exp._id}>
                      <td style={{ maxWidth: 200 }}>
                        <div style={{ fontWeight: 500 }}>{exp.description}</div>
                        {user?.role !== 'employee' && <div style={{ fontSize: 12, color: 'var(--text2)' }}>{exp.employee?.name}</div>}
                      </td>
                      <td>
                        <span style={{ fontWeight: 600 }}>{exp.currency} {Number(exp.amount).toLocaleString()}</span>
                        {exp.currency !== currency && <div style={{ fontSize: 11, color: 'var(--text3)' }}>{currency} {Number(exp.amountInCompanyCurrency || exp.amount).toFixed(2)}</div>}
                      </td>
                      <td style={{ fontSize: 13 }}>{CATEGORY_LABELS[exp.category] || exp.category}</td>
                      <td style={{ color: 'var(--text2)', fontSize: 13 }}>{new Date(exp.date).toLocaleDateString()}</td>
                      <td><span className={`badge badge-${exp.status}`}>{exp.status}</span></td>
                      <td>
                        {decisionPerson ? (
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 500 }}>{decisionPerson.name}</div>
                            <div style={{ fontSize: 11, color: 'var(--text3)', textTransform: 'capitalize' }}>{decisionPerson.role}</div>
                          </div>
                        ) : (
                          <span style={{ color: 'var(--text3)', fontSize: 12 }}>—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
