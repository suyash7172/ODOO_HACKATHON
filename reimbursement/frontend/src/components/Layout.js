import React from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const navItems = {
  all: [{ to: '/', label: 'Dashboard' }],
  employee: [
    { to: '/submit', label: 'Submit Expense' },
    { to: '/expenses', label: 'My Expenses' }
  ],
  manager: [
    { to: '/approvals', label: 'Approvals' },
    { to: '/expenses', label: 'Team Expenses' }
  ],
  finance: [
    { to: '/approvals', label: 'Approvals' },
    { to: '/expenses', label: 'Expenses' }
  ],
  cfo: [
    { to: '/approvals', label: 'Approvals' },
    { to: '/expenses', label: 'Expenses' }
  ],
  director: [
    { to: '/approvals', label: 'Approvals' },
    { to: '/expenses', label: 'Expenses' }
  ],
  admin: [
    { to: '/submit', label: 'Submit Expense' },
    { to: '/expenses', label: 'All Expenses' },
    { to: '/approvals', label: 'Approvals' },
    { to: '/users', label: 'User Management' },
    { to: '/rules', label: 'Approval Rules' },
  ],
};

const ROLE_COLORS = {
  admin: '#6c63ff',
  manager: '#2e75b6',
  employee: '#3d8b5e',
  finance: '#c47f00',
  cfo: '#9b3cc2',
  director: '#c0392b',
};

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => { logout(); navigate('/login'); };
  const items = [...navItems.all, ...(navItems[user?.role] || [])];
  const initials = user?.name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  const roleColor = ROLE_COLORS[user?.role] || '#6c63ff';

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <h2>ReimburseFlow</h2>
          <p>{user?.company?.name}</p>
        </div>
        <nav className="sidebar-nav">
          <div className="nav-section-label">Navigation</div>
          {items.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="user-card">
            <div className="avatar">{initials}</div>
            <div className="user-card-info">
              <div className="name">{user?.name}</div>
              <div className="role" style={{ color: roleColor, fontWeight: 600 }}>{user?.role}</div>
            </div>
            <button className="logout-btn" onClick={handleLogout} title="Logout">Log out</button>
          </div>
        </div>
      </aside>
      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}
