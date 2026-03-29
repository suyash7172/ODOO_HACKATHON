import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';

const CATEGORY_LABELS = {
  travel: 'Travel', meals: 'Meals', accommodation: 'Accommodation',
  office_supplies: 'Office Supplies', entertainment: 'Entertainment',
  medical: 'Medical', training: 'Training', other: 'Other'
};

function ApprovalTimeline({ expense }) {
  const steps = [];

  // Manager-first step
  if (expense.managerApprovalStatus !== 'skipped') {
    steps.push({
      label: 'Manager Approval',
      name: null,
      status: expense.managerApprovalStatus,
      comment: expense.managerComment,
      actionAt: expense.managerActionAt,
      isManager: true,
    });
  }

  // Chain steps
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
    return <div style={{ color: 'var(--text3)', fontSize: 13 }}>No approval rule assigned — direct approval.</div>;
  }

  return (
    <div className="approval-timeline">
      {steps.map((step, i) => (
        <div key={i} className="timeline-step">
          <div className={`step-dot ${step.status === 'approved' ? 'approved' : step.status === 'rejected' ? 'rejected' : step.isCurrent ? 'active' : 'pending'}`}>
            {step.status === 'approved' ? 'A' : step.status === 'rejected' ? 'R' : i + 1}
          </div>
          <div className="step-info">
            <div className="step-name" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>{step.label}</span>
              {step.role && <span style={{ fontSize: 10, color: 'var(--text3)', textTransform: 'uppercase' }}>({step.role})</span>}
              {step.isCurrent && <span style={{ fontSize: 10, color: 'var(--accent)', fontWeight: 700 }}>Current</span>}
            </div>
            {step.name && step.label !== step.name && (
              <div style={{ fontSize: 11, color: 'var(--text3)' }}>{step.name}</div>
            )}
            <div className="step-meta" style={{ color: step.status === 'approved' ? 'var(--accent3)' : step.status === 'rejected' ? 'var(--accent2)' : 'var(--text3)' }}>
              {step.status === 'pending' ? 'Awaiting action' : step.status === 'approved' ? 'Approved' : 'Rejected'}
              {step.actionAt && ` — ${new Date(step.actionAt).toLocaleString()}`}
            </div>
            {step.comment && (
              <div className="step-comment">"{step.comment}"</div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function ApprovalSummary({ expense }) {
  // Show who finally approved/rejected
  if (expense.status === 'approved') {
    if (expense.overriddenBy) {
      return (
        <div style={{ padding: '10px 14px', background: 'rgba(108,99,255,0.08)', border: '1px solid rgba(108,99,255,0.2)', borderRadius: 8, marginTop: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', marginBottom: 4 }}>ADMIN OVERRIDE — APPROVED</div>
          <div style={{ fontSize: 13 }}>By {expense.overriddenBy?.name} ({expense.overriddenBy?.role})</div>
          {expense.overrideComment && <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 4 }}>"{expense.overrideComment}"</div>}
          {expense.overrideAt && <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>{new Date(expense.overrideAt).toLocaleString()}</div>}
        </div>
      );
    }
    if (expense.finalApprovedBy) {
      return (
        <div style={{ padding: '10px 14px', background: 'rgba(61,139,94,0.08)', border: '1px solid rgba(61,139,94,0.2)', borderRadius: 8, marginTop: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent3)', marginBottom: 4 }}>APPROVED BY</div>
          <div style={{ fontSize: 14, fontWeight: 600 }}>{expense.finalApprovedBy?.name}</div>
          <div style={{ fontSize: 12, color: 'var(--text2)' }}>{expense.finalApprovedBy?.role}</div>
          {expense.finalApprovedAt && <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>{new Date(expense.finalApprovedAt).toLocaleString()}</div>}
        </div>
      );
    }
  }

  if (expense.status === 'rejected') {
    if (expense.overriddenBy) {
      return (
        <div style={{ padding: '10px 14px', background: 'rgba(255,101,132,0.08)', border: '1px solid rgba(255,101,132,0.2)', borderRadius: 8, marginTop: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent2)', marginBottom: 4 }}>ADMIN OVERRIDE — REJECTED</div>
          <div style={{ fontSize: 13 }}>By {expense.overriddenBy?.name} ({expense.overriddenBy?.role})</div>
          {expense.overrideComment && <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 4 }}>"{expense.overrideComment}"</div>}
        </div>
      );
    }
    if (expense.rejectedBy) {
      return (
        <div style={{ padding: '10px 14px', background: 'rgba(255,101,132,0.08)', border: '1px solid rgba(255,101,132,0.2)', borderRadius: 8, marginTop: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent2)', marginBottom: 4 }}>REJECTED BY</div>
          <div style={{ fontSize: 14, fontWeight: 600 }}>{expense.rejectedBy?.name}</div>
          <div style={{ fontSize: 12, color: 'var(--text2)' }}>{expense.rejectedBy?.role}</div>
          {expense.rejectionComment && <div style={{ fontSize: 13, marginTop: 6 }}>Reason: "{expense.rejectionComment}"</div>}
        </div>
      );
    }
  }

  return null;
}

export default function ApprovalPage() {
  const { user } = useAuth();
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [comment, setComment] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [filter, setFilter] = useState('pending');

  const load = () => {
    setLoading(true);
    api.get('/expenses').then(r => {
      setExpenses(r.data);
    }).catch(() => {}).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const isMyTurn = (exp) => {
    if (exp.status !== 'pending') return false;
    if (user.role === 'admin') return true;
    if (exp.managerApprovalStatus === 'pending') return true;
    const step = exp.approvalSteps?.[exp.currentStepIndex || 0];
    return step?.approver?._id === user.id && step?.status === 'pending';
  };

  const filtered = expenses.filter(e => filter === 'pending' ? e.status === 'pending' : e.status !== 'pending');
  const pendingCount = expenses.filter(e => e.status === 'pending' && isMyTurn(e)).length;

  const takeAction = async (expenseId, action) => {
    setActionLoading(true);
    try {
      if (user.role === 'admin') {
        await api.post(`/expenses/${expenseId}/override`, { action, comment });
      } else {
        await api.post(`/expenses/${expenseId}/action`, { action, comment });
      }
      setComment('');
      setSelected(null);
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Action failed');
    } finally {
      setActionLoading(false);
    }
  };

  const currency = user?.company?.currency;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Approvals</h1>
          <p className="page-subtitle">{pendingCount} awaiting your action</p>
        </div>
      </div>

      <div className="tabs">
        <button className={`tab${filter === 'pending' ? ' active' : ''}`} onClick={() => setFilter('pending')}>
          Pending
          {pendingCount > 0 && (
            <span style={{ background: 'var(--accent)', color: 'white', borderRadius: 10, padding: '1px 7px', fontSize: 11, marginLeft: 6 }}>
              {pendingCount}
            </span>
          )}
        </button>
        <button className={`tab${filter === 'history' ? ' active' : ''}`} onClick={() => setFilter('history')}>History</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: selected ? '1fr 420px' : '1fr', gap: 20 }}>
        <div className="card">
          {loading ? (
            <div style={{ textAlign: 'center', padding: 40 }}><div className="spinner" style={{ margin: '0 auto' }} /></div>
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <p>{filter === 'pending' ? 'No pending approvals.' : 'No history yet.'}</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr>
                  <th>Employee</th>
                  <th>Description</th>
                  <th>Amount ({currency})</th>
                  <th>Category</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Your Turn</th>
                  <th></th>
                </tr></thead>
                <tbody>
                  {filtered.map(exp => {
                    const myTurn = isMyTurn(exp);
                    return (
                      <tr key={exp._id} className={selected?._id === exp._id ? 'highlight-row' : ''}>
                        <td>
                          <div style={{ fontWeight: 500, fontSize: 13 }}>{exp.employee?.name}</div>
                          <div style={{ fontSize: 11, color: 'var(--text3)' }}>{exp.employee?.email}</div>
                        </td>
                        <td style={{ maxWidth: 160 }}>
                          <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontSize: 13 }}>{exp.description}</div>
                        </td>
                        <td>
                          <span style={{ fontWeight: 600 }}>{currency} {Number(exp.amountInCompanyCurrency || exp.amount).toFixed(2)}</span>
                          {exp.currency !== currency && <div style={{ fontSize: 11, color: 'var(--text3)' }}>({exp.currency} {exp.amount})</div>}
                        </td>
                        <td style={{ fontSize: 13 }}>{CATEGORY_LABELS[exp.category] || exp.category}</td>
                        <td style={{ fontSize: 12, color: 'var(--text2)' }}>{new Date(exp.date).toLocaleDateString()}</td>
                        <td><span className={`badge badge-${exp.status}`}>{exp.status}</span></td>
                        <td>
                          {myTurn
                            ? <span style={{ color: 'var(--accent)', fontSize: 12, fontWeight: 700 }}>Action needed</span>
                            : <span style={{ color: 'var(--text3)', fontSize: 12 }}>—</span>
                          }
                        </td>
                        <td>
                          <button className="btn btn-ghost btn-sm" onClick={() => { setSelected(exp); setComment(''); }}>
                            {myTurn ? 'Review' : 'View'}
                          </button>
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
          <div className="card" style={{ position: 'sticky', top: 20, alignSelf: 'start' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>Review Expense</h3>
              <button className="modal-close" onClick={() => setSelected(null)}>x</button>
            </div>

            {/* Expense summary */}
            <div style={{ marginBottom: 16, padding: '12px 14px', background: 'var(--bg3)', borderRadius: 8 }}>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>{selected.description}</div>
              <div style={{ fontSize: 13, color: 'var(--text2)' }}>
                {selected.employee?.name}
                {selected.employee?.role && <span style={{ marginLeft: 6, fontSize: 11, color: 'var(--text3)', textTransform: 'uppercase' }}>({selected.employee.role})</span>}
                {' · '}{new Date(selected.date).toLocaleDateString()}
              </div>
              <div style={{ marginTop: 8, fontSize: '1.3rem', fontWeight: 800 }}>
                {currency} {Number(selected.amountInCompanyCurrency || selected.amount).toFixed(2)}
              </div>
              {selected.currency !== currency && (
                <div style={{ fontSize: 12, color: 'var(--text3)' }}>Original: {selected.currency} {selected.amount}</div>
              )}
              <div style={{ marginTop: 8, fontSize: 12, color: 'var(--text2)' }}>
                Category: {CATEGORY_LABELS[selected.category] || selected.category}
              </div>
            </div>

            {/* Approval rule info */}
            {selected.approvalRule && (
              <div style={{ marginBottom: 12, padding: '8px 12px', background: 'var(--bg2)', borderRadius: 6, fontSize: 12 }}>
                <span style={{ fontWeight: 700 }}>Rule:</span> {selected.approvalRule?.name}
                <span style={{ color: 'var(--text3)', marginLeft: 6 }}>({selected.approvalRule?.conditionType}
                  {selected.approvalRule?.percentageThreshold ? ` — ${selected.approvalRule.percentageThreshold}% threshold` : ''})</span>
              </div>
            )}

            {/* Approval timeline */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', marginBottom: 10 }}>
                Approval Progress
              </div>
              <ApprovalTimeline expense={selected} />
              <ApprovalSummary expense={selected} />
            </div>

            {/* Action area */}
            {selected.status === 'pending' && isMyTurn(selected) && (
              <>
                <div className="form-group">
                  <label className="form-label">Comment</label>
                  <textarea className="form-textarea" value={comment} onChange={e => setComment(e.target.value)}
                    placeholder="Add a comment..." style={{ minHeight: 70 }} />
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn btn-success" style={{ flex: 1, justifyContent: 'center' }}
                    onClick={() => takeAction(selected._id, 'approve')} disabled={actionLoading}>
                    {actionLoading ? <span className="spinner" /> : 'Approve'}
                  </button>
                  <button className="btn btn-danger" style={{ flex: 1, justifyContent: 'center' }}
                    onClick={() => takeAction(selected._id, 'reject')} disabled={actionLoading}>
                    {actionLoading ? <span className="spinner" /> : 'Reject'}
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
