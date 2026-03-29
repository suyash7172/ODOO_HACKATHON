import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';

export default function AuthPage() {
  const [tab, setTab] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '', companyName: '', country: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [countries, setCountries] = useState([]);
  const { login, signup } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/auth/countries').then(r => setCountries(r.data)).catch(() => {});
  }, []);

  const handle = e => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const submit = async e => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      if (tab === 'login') {
        await login(form.email, form.password);
      } else {
        if (!form.name || !form.email || !form.password || !form.companyName || !form.country)
          return setError('All fields are required');
        await signup(form);
      }
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo">
          <h1>ReimburseFlow</h1>
          <p>Smarter expense reimbursement</p>
        </div>

        <div className="auth-tabs">
          <button className={`auth-tab${tab === 'login' ? ' active' : ''}`} onClick={() => { setTab('login'); setError(''); }}>Sign In</button>
          <button className={`auth-tab${tab === 'signup' ? ' active' : ''}`} onClick={() => { setTab('signup'); setError(''); }}>Create Company</button>
        </div>

        {error && <div className="error-msg">{error}</div>}

        <form onSubmit={submit}>
          {tab === 'signup' && (
            <>
              <div className="form-group">
                <label className="form-label">Your Full Name</label>
                <input className="form-input" name="name" value={form.name} onChange={handle} placeholder="Jane Doe" required />
              </div>
              <div className="form-group">
                <label className="form-label">Company Name</label>
                <input className="form-input" name="companyName" value={form.companyName} onChange={handle} placeholder="Acme Corp" required />
              </div>
              <div className="form-group">
                <label className="form-label">Country</label>
                <select className="form-select" name="country" value={form.country} onChange={handle} required>
                  <option value="">Select country…</option>
                  {countries.map(c => (
                    <option key={c.name} value={c.name}>{c.name} ({c.currency})</option>
                  ))}
                </select>
              </div>
            </>
          )}

          <div className="form-group">
            <label className="form-label">Email</label>
            <input className="form-input" name="email" type="email" value={form.email} onChange={handle} placeholder="you@company.com" required />
          </div>
          <div className="form-group">
            <label className="form-label">Password</label>
            <input className="form-input" name="password" type="password" value={form.password} onChange={handle} placeholder="••••••••" required />
          </div>

          <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '12px' }} disabled={loading}>
            {loading ? <span className="spinner" /> : tab === 'login' ? 'Sign In' : 'Create Company & Sign Up'}
          </button>
        </form>

        {tab === 'login' && (
          <p style={{ textAlign: 'center', marginTop: 16, fontSize: 13, color: 'var(--text2)' }}>
            Don't have an account?{' '}
            <span style={{ color: 'var(--accent)', cursor: 'pointer' }} onClick={() => setTab('signup')}>Create one</span>
          </p>
        )}
      </div>
    </div>
  );
}
