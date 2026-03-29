import React, { useState, useEffect } from 'react';
import api from '../utils/api';

const ALL_ROLES = ['employee', 'manager', 'finance', 'cfo', 'director', 'admin'];

const ROLE_LABELS = {
  employee: 'Employee',
  manager: 'Manager',
  finance: 'Finance',
  cfo: 'CFO',
  director: 'Director',
  admin: 'Admin',
};

const ROLE_DESCRIPTIONS = {
  employee: 'Can submit expenses',
  manager: 'Approves team expenses, can be first in chain',
  finance: 'Finance department approver',
  cfo: 'CFO — can auto-approve as specific approver',
  director: 'Director level approver',
  admin: 'Full access — manage users, rules, override expenses',
};

function UserModal({ user, managers, onClose, onSave }) {
  const [form, setForm] = useState(
    user
      ? { name: user.name, email: user.email, role: user.role, managerId: user.manager?._id || '', isManagerApprover: user.isManagerApprover || false, password: '' }
      : { name: '', email: '', password: '', role: 'employee', managerId: '', isManagerApprover: false }
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handle = e => {
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm(f => ({ ...f, [e.target.name]: val }));
  };

  const submit = async e => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      if (user) {
        await api.put(`/users/${user._id}`, form);
      } else {
        await api.post('/users', form);
      }
      onSave();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed');
    } finally {
      setLoading(false);
    }
  };

  const showManagerApprover = ['employee', 'finance', 'cfo', 'director'].includes(form.role);

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h2 className="modal-title">{user ? 'Edit User' : 'Create User'}</h2>
          <button className="modal-close" onClick={onClose}>x</button>
        </div>

        {error && <div className="error-msg">{error}</div>}

        <form onSubmit={submit}>
          <div className="form-group">
            <label className="form-label">Full Name *</label>
            <input className="form-input" name="name" value={form.name} onChange={handle} required />
          </div>
          <div className="form-group">
            <label className="form-label">Email *</label>
            <input className="form-input" name="email" type="email" value={form.email} onChange={handle} required disabled={!!user} />
          </div>
          <div className="form-group">
            <label className="form-label">Password {user ? '(leave blank to keep)' : '*'}</label>
            <input className="form-input" name="password" type="password" value={form.password} onChange={handle} required={!user} placeholder={user ? 'Leave blank to keep' : ''} />
          </div>

          <div className="form-group">
            <label className="form-label">Role *</label>
            <select className="form-select" name="role" value={form.role} onChange={handle}>
              {ALL_ROLES.map(r => (
                <option key={r} value={r}>{ROLE_LABELS[r]} — {ROLE_DESCRIPTIONS[r]}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Reports To (Manager)</label>
            <select className="form-select" name="managerId" value={form.managerId} onChange={handle}>
              <option value="">None</option>
              {managers.filter(m => !user || m._id !== user._id).map(m => (
                <option key={m._id} value={m._id}>{m.name} ({m.role})</option>
              ))}
            </select>
          </div>

          {showManagerApprover && (
            <div className="form-group">
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                <input type="checkbox" name="isManagerApprover" checked={form.isManagerApprover} onChange={handle} style={{ width: 16, height: 16 }} />
                <span>
                  <span className="form-label" style={{ display: 'inline', margin: 0 }}>Manager approves first</span>
                  <span style={{ display: 'block', fontSize: 12, color: 'var(--text2)', marginTop: 2 }}>Manager must approve before approval chain starts</span>
                </span>
              </label>
            </div>
          )}

          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? <span className="spinner" /> : user ? 'Save Changes' : 'Create User'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  const load = () => {
    setLoading(true);
    api.get('/users').then(r => setUsers(r.data)).catch(() => {}).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const deleteUser = async (id, name) => {
    if (!window.confirm(`Delete ${name}?`)) return;
    try {
      await api.delete(`/users/${id}`);
      load();
    } catch {
      alert('Failed to delete');
    }
  };

  const managers = users.filter(u => ['manager', 'admin', 'director'].includes(u.role));

  const filtered = users.filter(u => {
    if (roleFilter !== 'all' && u.role !== roleFilter) return false;
    if (search && !u.name.toLowerCase().includes(search.toLowerCase()) && !u.email.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const ROLE_COLORS = {
    admin: '#6c63ff', manager: '#2e75b6', employee: '#3d8b5e',
    finance: '#c47f00', cfo: '#9b3cc2', director: '#c0392b',
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">User Management</h1>
          <p className="page-subtitle">{users.length} users in your company</p>
        </div>
        <button className="btn btn-primary" onClick={() => setModal('create')}>+ Add User</button>
      </div>

      <div className="filter-bar">
        <input className="search-input" placeholder="Search users..." value={search} onChange={e => setSearch(e.target.value)} />
        <div className="tabs" style={{ margin: 0 }}>
          {['all', ...ALL_ROLES].map(r => (
            <button key={r} className={`tab${roleFilter === r ? ' active' : ''}`} onClick={() => setRoleFilter(r)}>
              {r === 'all' ? 'All' : ROLE_LABELS[r]}
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        {loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}><div className="spinner" style={{ margin: '0 auto' }} /></div>
        ) : filtered.length === 0 ? (
          <div className="empty-state"><p>No users found</p></div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr>
                <th>User</th>
                <th>Role</th>
                <th>Reports To</th>
                <th>Manager Approves First</th>
                <th>Actions</th>
              </tr></thead>
              <tbody>
                {filtered.map(u => (
                  <tr key={u._id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div className="avatar" style={{ width: 32, height: 32, fontSize: 12 }}>
                          {u.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
                        </div>
                        <div>
                          <div style={{ fontWeight: 500 }}>{u.name}</div>
                          <div style={{ fontSize: 12, color: 'var(--text2)' }}>{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span style={{
                        display: 'inline-block', padding: '3px 10px', borderRadius: 20,
                        fontSize: 12, fontWeight: 700, textTransform: 'uppercase',
                        background: `${ROLE_COLORS[u.role]}18`,
                        color: ROLE_COLORS[u.role],
                        border: `1px solid ${ROLE_COLORS[u.role]}40`
                      }}>
                        {ROLE_LABELS[u.role] || u.role}
                      </span>
                    </td>
                    <td style={{ fontSize: 13, color: 'var(--text2)' }}>{u.manager?.name || '—'}</td>
                    <td>
                      {u.isManagerApprover
                        ? <span style={{ color: 'var(--accent3)', fontSize: 13, fontWeight: 600 }}>Yes</span>
                        : <span style={{ color: 'var(--text3)', fontSize: 13 }}>—</span>
                      }
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => setModal(u)}>Edit</button>
                        <button className="btn btn-danger btn-sm" onClick={() => deleteUser(u._id, u.name)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {(modal === 'create' || (modal && typeof modal === 'object')) && (
        <UserModal
          user={modal === 'create' ? null : modal}
          managers={managers}
          onClose={() => setModal(null)}
          onSave={() => { setModal(null); load(); }}
        />
      )}
    </div>
  );
}
