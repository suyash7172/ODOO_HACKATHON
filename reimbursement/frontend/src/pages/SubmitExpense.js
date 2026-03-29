import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';

const CATEGORIES = ['travel', 'meals', 'accommodation', 'office_supplies', 'entertainment', 'medical', 'training', 'other'];
const CATEGORY_LABELS = {
  travel: 'Travel', meals: 'Meals', accommodation: 'Accommodation',
  office_supplies: 'Office Supplies', entertainment: 'Entertainment',
  medical: 'Medical', training: 'Training', other: 'Other'
};
const COMMON_CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'JPY', 'AUD', 'CAD', 'CHF', 'CNY', 'SGD', 'AED', 'SAR'];

export default function SubmitExpense() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const fileRef = useRef();

  const [form, setForm] = useState({
    amount: '', currency: user?.company?.currency || 'USD',
    category: '', description: '', date: new Date().toISOString().split('T')[0],
    approvalRuleId: ''
  });
  const [receipt, setReceipt] = useState(null);
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [convertedAmount, setConvertedAmount] = useState(null);
  const [currencies, setCurrencies] = useState(COMMON_CURRENCIES);

  useEffect(() => {
    api.get('/approval-rules').then(r => setRules(r.data)).catch(() => {});
    api.get('/auth/countries').then(r => {
      const all = [...new Set(r.data.map(c => c.currency))].sort();
      setCurrencies(all);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (form.amount && form.currency && form.currency !== user?.company?.currency) {
      const timer = setTimeout(async () => {
        try {
          const res = await fetch(`https://api.exchangerate-api.com/v4/latest/${form.currency}`);
          const data = await res.json();
          const rate = data.rates[user?.company?.currency];
          if (rate) setConvertedAmount((parseFloat(form.amount) * rate).toFixed(2));
        } catch (_) {}
      }, 600);
      return () => clearTimeout(timer);
    } else {
      setConvertedAmount(null);
    }
  }, [form.amount, form.currency, user?.company?.currency]);

  const handle = e => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const handleOCR = async (file) => {
    if (!file) return;
    setOcrLoading(true);
    try {
      const fd = new FormData();
      fd.append('receipt', file);
      const res = await api.post('/expenses/ocr', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      const ocr = res.data;
      setForm(f => ({
        ...f,
        amount: ocr.extractedAmount?.toString() || f.amount,
        description: ocr.extractedDescription || f.description,
        date: ocr.extractedDate || f.date,
        category: 'meals'
      }));
      setSuccess(`Receipt scanned. Detected: ${ocr.vendor}`);
    } catch {
      setError('Receipt scan failed. Please fill in manually.');
    } finally {
      setOcrLoading(false);
    }
  };

  const handleFile = e => {
    const file = e.target.files[0];
    if (file) { setReceipt(file); handleOCR(file); }
  };

  const handleDrop = e => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) { setReceipt(file); handleOCR(file); }
  };

  const submit = async e => {
    e.preventDefault();
    setError(''); setSuccess('');
    if (!form.amount || !form.category || !form.description || !form.date)
      return setError('Please fill all required fields');
    setLoading(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => v && fd.append(k, v));
      if (receipt) fd.append('receipt', receipt);
      await api.post('/expenses', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setSuccess('Expense submitted successfully!');
      setTimeout(() => navigate('/expenses'), 1500);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Submit Expense</h1>
          <p className="page-subtitle">Company currency: {user?.company?.currency}</p>
        </div>
        <button className="btn btn-ghost" onClick={() => navigate(-1)}>Back</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: 24 }}>
        <form onSubmit={submit}>
          <div className="card" style={{ marginBottom: 20 }}>
            <h3 style={{ fontFamily: 'var(--font-head)', marginBottom: 18, fontSize: '1rem' }}>Scan Receipt</h3>
            <div
              className="ocr-zone"
              onClick={() => fileRef.current.click()}
              onDrop={handleDrop}
              onDragOver={e => e.preventDefault()}
            >
              {ocrLoading ? (
                <><div className="spinner" style={{ margin: '0 auto 8px' }} /><p>Scanning receipt...</p></>
              ) : receipt ? (
                <><p style={{ color: 'var(--accent3)', fontWeight: 600 }}>{receipt.name}</p><p style={{ fontSize: 12, marginTop: 4 }}>Click to change</p></>
              ) : (
                <><p>Drop receipt image or <span style={{ color: 'var(--accent)' }}>click to upload</span></p><p style={{ fontSize: 12, marginTop: 4, color: 'var(--text3)' }}>Fields auto-filled via OCR</p></>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*,application/pdf" onChange={handleFile} style={{ display: 'none' }} />
          </div>

          <div className="card">
            <h3 style={{ fontFamily: 'var(--font-head)', marginBottom: 18, fontSize: '1rem' }}>Expense Details</h3>

            {error && <div className="error-msg">{error}</div>}
            {success && <div className="success-msg">{success}</div>}

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Amount *</label>
                <input className="form-input" name="amount" type="number" step="0.01" value={form.amount} onChange={handle} placeholder="0.00" required />
                {convertedAmount && (
                  <p style={{ fontSize: 12, color: 'var(--accent)', marginTop: 4 }}>
                    Approx. {user?.company?.currency} {convertedAmount}
                  </p>
                )}
              </div>
              <div className="form-group">
                <label className="form-label">Currency *</label>
                <select className="form-select" name="currency" value={form.currency} onChange={handle}>
                  {currencies.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Category *</label>
                <select className="form-select" name="category" value={form.category} onChange={handle} required>
                  <option value="">Select...</option>
                  {CATEGORIES.map(c => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Date *</label>
                <input className="form-input" name="date" type="date" value={form.date} onChange={handle} required />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Description *</label>
              <textarea className="form-textarea" name="description" value={form.description} onChange={handle} placeholder="Describe the expense..." required />
            </div>

            {rules.length > 0 && (
              <div className="form-group">
                <label className="form-label">Approval Rule</label>
                <select className="form-select" name="approvalRuleId" value={form.approvalRuleId} onChange={handle}>
                  <option value="">None (direct approval)</option>
                  {rules.map(r => <option key={r._id} value={r._id}>{r.name} ({r.conditionType})</option>)}
                </select>
              </div>
            )}

            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 4 }}>
              <button type="button" className="btn btn-ghost" onClick={() => navigate(-1)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? <><span className="spinner" /> Submitting...</> : 'Submit Expense'}
              </button>
            </div>
          </div>
        </form>

        <div>
          <div className="card" style={{ marginBottom: 16 }}>
            <h3 style={{ fontFamily: 'var(--font-head)', marginBottom: 14, fontSize: '0.95rem' }}>How It Works</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {[
                'Upload a receipt to auto-fill fields via OCR',
                'Submit in any currency — converted automatically',
                'Choose an approval rule for multi-level review',
                'Track approval status in My Expenses',
              ].map((text, i) => (
                <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)', minWidth: 20 }}>{i + 1}.</span>
                  <span style={{ fontSize: 13, color: 'var(--text2)', lineHeight: 1.5 }}>{text}</span>
                </div>
              ))}
            </div>
          </div>

          {user?.manager && (
            <div className="card">
              <h3 style={{ fontFamily: 'var(--font-head)', marginBottom: 12, fontSize: '0.95rem' }}>Your Manager</h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className="avatar" style={{ width: 36, height: 36, fontSize: 14 }}>
                  {user.manager?.name?.charAt(0)}
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{user.manager?.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--text2)' }}>{user.manager?.email}</div>
                </div>
              </div>
              {user.isManagerApprover && (
                <div style={{ marginTop: 10, padding: '6px 10px', background: 'rgba(108,99,255,0.1)', borderRadius: 6, fontSize: 12, color: 'var(--accent)' }}>
                  Manager will approve first before the approval chain starts
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
