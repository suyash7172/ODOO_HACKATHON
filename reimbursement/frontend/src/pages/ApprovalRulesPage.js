import React, { useState, useEffect } from 'react';
import api from '../utils/api';

const CONDITION_INFO = {
  sequential: 'Each approver must approve in order before moving to the next step.',
  percentage: 'Expense is approved when the set percentage of approvers have approved.',
  specific: 'Expense is auto-approved when the designated key approver approves.',
  hybrid: 'Expense is approved if the percentage threshold is met OR the key approver approves — whichever comes first.',
};

const CONDITION_COLORS = {
  sequential: 'var(--accent)',
  percentage: '#c47f00',
  specific: 'var(--accent3)',
  hybrid: 'var(--accent2)',
};

function RuleModal({ rule, users, onClose, onSave }) {
  const [form, setForm] = useState(
    rule ? {
      name: rule.name,
      conditionType: rule.conditionType,
      percentageThreshold: rule.percentageThreshold || '',
      specificApproverId: rule.specificApproverId?._id || '',
      approverSteps: rule.approverSteps.map(s => ({ order: s.order, approver: s.approver?._id || s.approver, label: s.label || '' }))
    } : {
      name: '',
      conditionType: 'sequential',
      percentageThreshold: '',
      specificApproverId: '',
      approverSteps: [{ order: 1, approver: '', label: '' }]
    }
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handle = e => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const addStep = () => setForm(f => ({
    ...f,
    approverSteps: [...f.approverSteps, { order: f.approverSteps.length + 1, approver: '', label: '' }]
  }));

  const removeStep = i => setForm(f => ({
    ...f,
    approverSteps: f.approverSteps.filter((_, idx) => idx !== i).map((s, idx) => ({ ...s, order: idx + 1 }))
  }));

  const updateStep = (i, field, value) => setForm(f => ({
    ...f,
    approverSteps: f.approverSteps.map((s, idx) => idx === i ? { ...s, [field]: value } : s)
  }));

  const submit = async e => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const payload = {
        ...form,
        percentageThreshold: form.percentageThreshold ? Number(form.percentageThreshold) : null,
        specificApproverId: form.specificApproverId || null,
        approverSteps: form.approverSteps.filter(s => s.approver)
      };
      if (rule) {
        await api.put(`/approval-rules/${rule._id}`, payload);
      } else {
        await api.post('/approval-rules', payload);
      }
      onSave();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 640 }}>
        <div className="modal-header">
          <h2 className="modal-title">{rule ? 'Edit Rule' : 'Create Approval Rule'}</h2>
          <button className="modal-close" onClick={onClose}>x</button>
        </div>

        {error && <div className="error-msg">{error}</div>}

        <form onSubmit={submit}>
          <div className="form-group">
            <label className="form-label">Rule Name *</label>
            <input className="form-input" name="name" value={form.name} onChange={handle}
              placeholder="e.g. Standard Flow (Manager > Finance > Director)" required />
          </div>

          <div className="form-group">
            <label className="form-label">Condition Type *</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 6 }}>
              {Object.entries(CONDITION_INFO).map(([type, desc]) => (
                <label key={type} style={{
                  display: 'flex', alignItems: 'flex-start', gap: 10, padding: '10px 12px',
                  border: `2px solid ${form.conditionType === type ? CONDITION_COLORS[type] : 'var(--border)'}`,
                  borderRadius: 8, cursor: 'pointer',
                  background: form.conditionType === type ? `${CONDITION_COLORS[type]}10` : 'var(--bg3)'
                }}>
                  <input type="radio" name="conditionType" value={type}
                    checked={form.conditionType === type} onChange={handle} style={{ marginTop: 2 }} />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13, textTransform: 'capitalize', color: form.conditionType === type ? CONDITION_COLORS[type] : 'var(--text1)' }}>{type}</div>
                    <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 2, lineHeight: 1.4 }}>{desc}</div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {(form.conditionType === 'percentage' || form.conditionType === 'hybrid') && (
            <div className="form-group">
              <label className="form-label">Approval Threshold (%)</label>
              <input className="form-input" name="percentageThreshold" type="number" min="1" max="100"
                value={form.percentageThreshold} onChange={handle} placeholder="e.g. 60" />
              <p style={{ fontSize: 12, color: 'var(--text2)', marginTop: 4 }}>
                If {form.percentageThreshold || 'X'}% of approvers approve, the expense is approved.
              </p>
            </div>
          )}

          {(form.conditionType === 'specific' || form.conditionType === 'hybrid') && (
            <div className="form-group">
              <label className="form-label">Key Approver (auto-approves if they approve)</label>
              <select className="form-select" name="specificApproverId" value={form.specificApproverId} onChange={handle}>
                <option value="">Select key approver...</option>
                {users.map(u => <option key={u._id} value={u._id}>{u.name} ({u.role})</option>)}
              </select>
              <p style={{ fontSize: 12, color: 'var(--text2)', marginTop: 4 }}>
                If this person approves, the expense is immediately approved — regardless of other approvers.
              </p>
            </div>
          )}

          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <label className="form-label" style={{ margin: 0 }}>Approver Chain</label>
              <button type="button" className="btn btn-ghost btn-sm" onClick={addStep}>+ Add Step</button>
            </div>

            {form.approverSteps.map((step, i) => (
              <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 10 }}>
                <div style={{
                  width: 28, height: 28, background: 'var(--accent)', borderRadius: '50%',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: 'white', fontSize: 12, fontWeight: 700, flexShrink: 0, marginTop: 6
                }}>
                  {step.order}
                </div>
                <select
                  className="form-select"
                  value={step.approver}
                  onChange={e => updateStep(i, 'approver', e.target.value)}
                  style={{ flex: 2 }}
                >
                  <option value="">Select approver...</option>
                  {users.map(u => <option key={u._id} value={u._id}>{u.name} ({u.role})</option>)}
                </select>
                <input
                  className="form-input"
                  placeholder="Label (e.g. Finance, Director)"
                  value={step.label}
                  onChange={e => updateStep(i, 'label', e.target.value)}
                  style={{ flex: 1.5 }}
                />
                {form.approverSteps.length > 1 && (
                  <button type="button" className="btn btn-danger btn-sm"
                    onClick={() => removeStep(i)} style={{ flexShrink: 0, marginTop: 2 }}>x</button>
                )}
              </div>
            ))}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? <span className="spinner" /> : rule ? 'Save Changes' : 'Create Rule'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function ApprovalRulesPage() {
  const [rules, setRules] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);

  const load = () => {
    setLoading(true);
    Promise.all([api.get('/approval-rules'), api.get('/users/approvers')])
      .then(([r, u]) => { setRules(r.data); setUsers(u.data); })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const deleteRule = async (id, name) => {
    if (!window.confirm(`Delete rule "${name}"?`)) return;
    try { await api.delete(`/approval-rules/${id}`); load(); }
    catch { alert('Failed to delete'); }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Approval Rules</h1>
          <p className="page-subtitle">Configure multi-level and conditional approval workflows</p>
        </div>
        <button className="btn btn-primary" onClick={() => setModal('create')}>+ New Rule</button>
      </div>

      {/* Condition type reference cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 28 }}>
        {[
          { type: 'sequential', title: 'Sequential', desc: 'All must approve in order — e.g. Manager, Finance, Director' },
          { type: 'percentage', title: 'Percentage', desc: 'e.g. 60% of approvers must agree' },
          { type: 'specific', title: 'Specific', desc: 'e.g. If CFO approves, expense is auto-approved' },
          { type: 'hybrid', title: 'Hybrid', desc: 'e.g. 60% threshold OR CFO approves' },
        ].map(item => (
          <div key={item.type} style={{
            background: 'var(--card)', border: '1px solid var(--border)',
            borderRadius: 10, padding: '14px 16px',
            borderTop: `3px solid ${CONDITION_COLORS[item.type]}`
          }}>
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: CONDITION_COLORS[item.type] }}>{item.title}</div>
            <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 4, lineHeight: 1.5 }}>{item.desc}</div>
          </div>
        ))}
      </div>

      <div className="card">
        {loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}><div className="spinner" style={{ margin: '0 auto' }} /></div>
        ) : rules.length === 0 ? (
          <div className="empty-state">
            <p>No approval rules yet. Create one to configure multi-level approvals.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {rules.map(rule => (
              <div key={rule._id} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: '16px 20px', background: 'var(--bg3)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '1rem' }}>{rule.name}</div>
                    <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
                      <span style={{
                        fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 4,
                        background: `${CONDITION_COLORS[rule.conditionType]}20`,
                        color: CONDITION_COLORS[rule.conditionType]
                      }}>
                        {rule.conditionType.toUpperCase()}
                      </span>
                      {rule.percentageThreshold && (
                        <span style={{ fontSize: 11, color: 'var(--text2)', padding: '2px 8px', background: 'var(--bg2)', borderRadius: 4 }}>
                          {rule.percentageThreshold}% threshold
                        </span>
                      )}
                      {rule.specificApproverId && (
                        <span style={{ fontSize: 11, color: 'var(--text2)', padding: '2px 8px', background: 'var(--bg2)', borderRadius: 4 }}>
                          Key approver: {rule.specificApproverId?.name} ({rule.specificApproverId?.role || ''})
                        </span>
                      )}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn btn-ghost btn-sm" onClick={() => setModal(rule)}>Edit</button>
                    <button className="btn btn-danger btn-sm" onClick={() => deleteRule(rule._id, rule.name)}>Delete</button>
                  </div>
                </div>

                {/* Chain visualization */}
                {rule.approverSteps?.length > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    {rule.approverSteps.sort((a, b) => a.order - b.order).map((step, i) => (
                      <React.Fragment key={i}>
                        <div style={{
                          display: 'flex', alignItems: 'center', gap: 6,
                          background: 'var(--bg2)', border: '1px solid var(--border)',
                          borderRadius: 8, padding: '6px 12px'
                        }}>
                          <div style={{
                            width: 20, height: 20, borderRadius: '50%', background: 'var(--accent)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: 11, color: 'white', fontWeight: 700
                          }}>
                            {step.order}
                          </div>
                          <div>
                            <div style={{ fontSize: 12, fontWeight: 600 }}>{step.label || step.approver?.name}</div>
                            {step.label && <div style={{ fontSize: 11, color: 'var(--text3)' }}>{step.approver?.name}</div>}
                          </div>
                        </div>
                        {i < rule.approverSteps.length - 1 && (
                          <span style={{ color: 'var(--text3)', fontSize: 18, fontWeight: 300 }}>-&gt;</span>
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {(modal === 'create' || (modal && typeof modal === 'object')) && (
        <RuleModal
          rule={modal === 'create' ? null : modal}
          users={users}
          onClose={() => setModal(null)}
          onSave={() => { setModal(null); load(); }}
        />
      )}
    </div>
  );
}
