import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';

const CATEGORY_LABELS = {
  travel: 'Travel', meals: 'Meals', accommodation: 'Accommodation',
  office_supplies: 'Office Supplies', entertainment: 'Entertainment',
  medical: 'Medical', training: 'Training', other: 'Other'
};

function ApprovalTimeline({ expense }) {
  const steps = [];

  if (expense.managerApprovalStatus !== 'skipped') {
    steps.push({
      label: 'Manager Approval',
      status: expense.managerApprovalStatus,
      comment: expense.managerComment,
      actionAt: expense.managerActionAt,
    });
  }

  (expense.approvalSteps || []).forEach((step, i) => {
    steps.push({
      label: step.label || step.approver?.name,
      name: step.approver?.name,
      role: step.approver?.role,
      status: step.status,
      comment: step.comment,
      actionAt: step.actionAt,
      isCurrent: i === expense.currentStepIndex && step.status === 'pending',
    });
  });

  if (steps.length === 0) {
    return <div style={{ color: 'var(--text3)', fontSize: 13 }}>No approval rule assigned.</div>;
  }

  return (
    <div className="approval-timeline">
      {steps.map((step, i) => (
        <div key={i} className="timeline-step">
          <div className={`step-dot ${step.status === 'approved' ? 'approved' : step.status === 'rejected' ? 'rejected' : step.isCurrent ? 'active' : 'pending'}`}>
            {step.status === 'approved' ? 'A' : step.status === 'rejected' ? 'R' : i + 1}
          </div>
          <div className="step-info">
            <div className="step-name">
              {step.label}
              {step.role && <span style={{ fontSize: 10, color: 'var(--text3)', marginLeft: 6 }}>({step.role})</span>}
              {step.isCurrent && <span style={{ fontSize: 10, color: 'var(--accent)', fontWeight: 700, marginLeft: 6 }}>Current</span>}
            </div>
            {step.name && step.label !== step.name && <div style={{ fontSize: 11, color: 'var(--text3)' }}>{step.name}</div>}
            <div className="step-meta" style={{
              color: step.status === 'approved' ? 'var(--accent3)' : step.status === 'rejected' ? 'var(--accent2)' : 'var(--text3)'
            }}>
              {step.status === 'pending' ? 'Awaiting action' : step.status === 'approved' ? 'Approved' : 'Rejected'}
              {step.actionAt && ` — ${new Date(step.actionAt).toLocaleString()}`}
            </div>
            {step.comment && <div className="step-comment">"{step.comment}"</div>}
          </div>
        </div>
      ))}
    </div>
  );
}

function FinalDecisionBlock({ expense }) {
  if (expense.status === 'approved') {
    if (expense.overriddenBy) {
      return (
        <div style={{ padding: '10px 14px', background: 'rgba(108,99,255,0.08)', border: '1px solid rgba(108,99,255,0.25)', borderRadius: 8, marginBottom: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', marginBottom: 4 }}>ADMIN OVERRIDE — APPROVED</div>
          <div style={{ fontSize: 14, fontWeight: 600 }}>{expense.overriddenBy?.name}</div>
          <div style={{ fontSize: 12, color: 'var(--text2)' }}>Role: {expense.overriddenBy?.role}</div>
          {expense.overrideComment && <div style={{ fontSize: 13, marginTop: 4 }}>"{expense.overrideComment}"</div>}
          {expense.overrideAt && <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>{new Date(expense.overrideAt).toLocaleString()}</div>}
        </div>
      );
    }
    if (expense.finalApprovedBy) {
      return (
        <div style={{ padding: '10px 14px', background: 'rgba(61,139,94,0.1)', border: '1px solid rgba(61,139,94,0.25)', borderRadius: 8, marginBottom: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent3)', marginBottom: 4 }}>APPROVED BY</div>
          <div style={{ fontSize: 14, fontWeight: 600 }}>{expense.finalApprovedBy?.name}</div>
          <div style={{ fontSize: 12, color: 'var(--text2)' }}>Role: {expense.finalApprovedBy?.role}</div>
          {expense.finalApprovedAt && <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>{new Date(expense.finalApprovedAt).toLocaleString()}</div>}
        </div>
      );
    }
  }

  if (expense.status === 'rejected') {
    if (expense.overriddenBy) {
      return (
        <div style={{ padding: '10px 14px', background: 'rgba(255,101,132,0.08)', border: '1px solid rgba(255,101,132,0.25)', borderRadius: 8, marginBottom: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent2)', marginBottom: 4 }}>ADMIN OVERRIDE — REJECTED</div>
          <div style={{ fontSize: 14, fontWeight: 600 }}>{expense.overriddenBy?.name}</div>
          <div style={{ fontSize: 12, color: 'var(--text2)' }}>Role: {expense.overriddenBy?.role}</div>
          {expense.overrideComment && <div style={{ fontSize: 13, marginTop: 4 }}>"{expense.overrideComment}"</div>}
        </div>
      );
    }
    if (expense.rejectedBy) {
      return (
        <div style={{ padding: '10px 14px', background: 'rgba(255,101,132,0.08)', border: '1px solid rgba(255,101,132,0.25)', borderRadius: 8, marginBottom: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent2)', marginBottom: 4 }}>REJECTED BY</div>
          <div style={{ fontSize: 14, fontWeight: 600 }}>{expense.rejectedBy?.name}</div>
          <div style={{ fontSize: 12, color: 'var(--text2)' }}>Role: {expense.rejectedBy?.role}</div>
          {expense.rejectionComment && <div style={{ fontSize: 13, marginTop: 6 }}>Reason: "{expense.rejectionComment}"</div>}
        </div>
      );
    }
  }

  return null;
}

function ExpenseDetailModal({ expense, onClose, onRefresh, currentUser }) {
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);

  const canAct = () => {
    if (expense.status !== 'pending') return false;
    if (currentUser?.role === 'admin') return true;
    if (expense.managerApprovalStatus === 'pending') return true;
    if (expense.approvalSteps?.length > 0) {
      const step = expense.approvalSteps[expense.currentStepIndex || 0];
      if (step && step.approver?._id === currentUser?.id && step.status === 'pending') return true;
    }
    return false;
  };

  const takeAction = async (action) => {
    setLoading(true);
    try {
      await api.post(`/expenses/${expense._id}/action`, { action, comment });
      onRefresh();
      onClose();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed');
    } finally {
      setLoading(false);
    }
  };

  const override = async (action) => {
    setLoading(true);
    try {
      await api.post(`/expenses/${expense._id}/override`, { action, comment });
      onRefresh();
      onClose();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed');
    } finally {
      setLoading(false);
    }
  };

  const companyCurrency = currentUser?.company?.currency;

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 660 }}>
        <div className="modal-header">
          <h2 className="modal-title">Expense Details</h2>
          <button className="modal-close" onClick={onClose}>x</button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>
          <div>
            <div style={{ fontSize: 11, color: 'var(--text3)', fontWeight: 700, textTransform: 'uppercase', marginBottom: 4 }}>Employee</div>
            <div style={{ fontWeight: 600 }}>{expense.employee?.name}</div>
            <div style={{ fontSize: 12, color: 'var(--text2)' }}>{expense.employee?.email}</div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: 'var(--text3)', fontWeight: 700, textTransform: 'uppercase', marginBottom: 4 }}>Amount</div>
            <div style={{ fontWeight: 700, fontSize: 18 }}>{expense.currency} {Number(expense.amount).toLocaleString()}</div>
            {expense.currency !== companyCurrency && (
              <div style={{ fontSize: 13, color: 'var(--text2)' }}>{companyCurrency} {Number(expense.amountInCompanyCurrency).toFixed(2)} (rate: {expense.exchangeRate?.toFixed(4)})</div>
            )}
          </div>
          <div>
            <div style={{ fontSize: 11, color: 'var(--text3)', fontWeight: 700, textTransform: 'uppercase', marginBottom: 4 }}>Category</div>
            <div>{CATEGORY_LABELS[expense.category] || expense.category}</div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: 'var(--text3)', fontWeight: 700, textTransform: 'uppercase', marginBottom: 4 }}>Date</div>
            <div>{new Date(expense.date).toLocaleDateString()}</div>
          </div>
          <div style={{ gridColumn: '1/-1' }}>
            <div style={{ fontSize: 11, color: 'var(--text3)', fontWeight: 700, textTransform: 'uppercase', marginBottom: 4 }}>Description</div>
            <div style={{ color: 'var(--text2)', fontSize: 14 }}>{expense.description}</div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: 'var(--text3)', fontWeight: 700, textTransform: 'uppercase', marginBottom: 4 }}>Status</div>
            <span className={`badge badge-${expense.status}`}>{expense.status}</span>
          </div>
          {expense.approvalRule && (
            <div>
              <div style={{ fontSize: 11, color: 'var(--text3)', fontWeight: 700, textTransform: 'uppercase', marginBottom: 4 }}>Approval Rule</div>
              <div style={{ fontSize: 13 }}>{expense.approvalRule?.name}
                <span style={{ color: 'var(--text3)', marginLeft: 4 }}>({expense.approvalRule?.conditionType})</span>
              </div>
            </div>
          )}
        </div>

        {/* Final decision */}
        <FinalDecisionBlock expense={expense} />

        {/* Approval flow */}
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text2)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 }}>Approval Flow</div>
          <ApprovalTimeline expense={expense} />
        </div>

        {expense.receiptUrl && (
          <div style={{ marginBottom: 20 }}>
            <a href={expense.receiptUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">View Receipt</a>
          </div>
        )}

        {expense.status === 'pending' && canAct() && (
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 20 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text2)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10 }}>Take Action</div>
            <textarea
              className="form-textarea"
              placeholder="Add a comment (optional for approval, recommended for rejection)"
              value={comment}
              onChange={e => setComment(e.target.value)}
              style={{ marginBottom: 12 }}
            />
            <div style={{ display: 'flex', gap: 10 }}>
              {currentUser?.role === 'admin' ? (
                <>
                  <button className="btn btn-success" onClick={() => override('approve')} disabled={loading}>Override Approve</button>
                  <button className="btn btn-danger" onClick={() => override('reject')} disabled={loading}>Override Reject</button>
                </>
              ) : (
                <>
                  <button className="btn btn-success" onClick={() => takeAction('approve')} disabled={loading}>Approve</button>
                  <button className="btn btn-danger" onClick={() => takeAction('reject')} disabled={loading}>Reject</button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ExpensesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  const load = () => {
    setLoading(true);
    api.get('/expenses').then(r => setExpenses(r.data)).catch(() => {}).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const filtered = expenses.filter(e => {
    if (filter !== 'all' && e.status !== filter) return false;
    if (search && !e.description.toLowerCase().includes(search.toLowerCase()) &&
      !e.employee?.name?.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const currency = user?.company?.currency;
  const isEmployee = user?.role === 'employee';

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{isEmployee ? 'My Expenses' : 'All Expenses'}</h1>
          <p className="page-subtitle">{filtered.length} expense{filtered.length !== 1 ? 's' : ''}</p>
        </div>
        {(user?.role === 'employee' || user?.role === 'admin') && (
          <button className="btn btn-primary" onClick={() => navigate('/submit')}>+ New Expense</button>
        )}
      </div>

      <div className="filter-bar">
        <input className="search-input" placeholder="Search expenses..." value={search} onChange={e => setSearch(e.target.value)} />
        <div className="tabs" style={{ margin: 0 }}>
          {['all', 'pending', 'approved', 'rejected'].map(s => (
            <button key={s} className={`tab${filter === s ? ' active' : ''}`} onClick={() => setFilter(s)}>
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        {loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}><div className="spinner" style={{ margin: '0 auto' }} /></div>
        ) : filtered.length === 0 ? (
          <div className="empty-state"><p>No expenses found</p></div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr>
                {!isEmployee && <th>Employee</th>}
                <th>Description</th>
                <th>Amount</th>
                <th>Category</th>
                <th>Date</th>
                <th>Status</th>
                <th>Approved / Rejected By</th>
                <th>Rule</th>
                <th></th>
              </tr></thead>
              <tbody>
                {filtered.map(exp => {
                  const decisionPerson = exp.status === 'approved'
                    ? (exp.finalApprovedBy || exp.overriddenBy)
                    : exp.status === 'rejected'
                    ? (exp.rejectedBy || exp.overriddenBy)
                    : null;

                  return (
                    <tr key={exp._id}>
                      {!isEmployee && (
                        <td>
                          <div style={{ fontWeight: 500, fontSize: 13 }}>{exp.employee?.name}</div>
                          <div style={{ fontSize: 11, color: 'var(--text3)' }}>{exp.employee?.email}</div>
                        </td>
                      )}
                      <td style={{ maxWidth: 180 }}>
                        <div style={{ fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{exp.description}</div>
                      </td>
                      <td>
                        <span style={{ fontWeight: 600 }}>{exp.currency} {Number(exp.amount).toLocaleString()}</span>
                        {exp.currency !== currency && (
                          <div style={{ fontSize: 11, color: 'var(--text3)' }}>{currency} {Number(exp.amountInCompanyCurrency).toFixed(2)}</div>
                        )}
                      </td>
                      <td style={{ fontSize: 13 }}>{CATEGORY_LABELS[exp.category] || exp.category}</td>
                      <td style={{ fontSize: 13, color: 'var(--text2)', whiteSpace: 'nowrap' }}>{new Date(exp.date).toLocaleDateString()}</td>
                      <td><span className={`badge badge-${exp.status}`}>{exp.status}</span></td>
                      <td>
                        {decisionPerson ? (
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 500 }}>{decisionPerson.name}</div>
                            <div style={{ fontSize: 11, color: 'var(--text3)', textTransform: 'capitalize' }}>
                              {decisionPerson.role}
                              {exp.overriddenBy?._id === decisionPerson._id ? ' (override)' : ''}
                            </div>
                          </div>
                        ) : (
                          <span style={{ color: 'var(--text3)', fontSize: 12 }}>—</span>
                        )}
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--text3)' }}>{exp.approvalRule?.name || '—'}</td>
                      <td>
                        <button className="btn btn-ghost btn-sm" onClick={() => setSelected(exp)}>View</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected && (
        <ExpenseDetailModal
          expense={selected}
          onClose={() => setSelected(null)}
          onRefresh={load}
          currentUser={user}
        />
      )}
    </div>
  );
}
