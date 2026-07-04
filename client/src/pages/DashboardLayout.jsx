import { Routes, Route, NavLink, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import InventoryTab from './InventoryTab';
import BuyTab from './BuyTab';
import SellTab from './SellTab';
import HistoryTab from './HistoryTab';
import AdminPanel from './AdminPanel';

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const displayName = user?.name || user?.email || 'Pengguna';
  const isAdmin = user?.is_admin || false;

  return (
    <div className="dashboard">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <h2>📦 Inventory</h2>
          <span className="sidebar-user">👤 {displayName}</span>
        </div>

        <nav className="sidebar-nav">
          <NavLink to="/dashboard/inventory" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
            📋 Inventaris
          </NavLink>
          <NavLink to="/dashboard/buy" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
            🛒 Pembelian
          </NavLink>
          <NavLink to="/dashboard/sell" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
            💰 Penjualan
          </NavLink>
          <NavLink to="/dashboard/history" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
            📜 Riwayat
          </NavLink>
          {isAdmin && (
            <NavLink to="/dashboard/admin" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
              ⚙️ Admin Panel
            </NavLink>
          )}
        </nav>

        <div className="sidebar-footer">
          <button className="btn btn-outline btn-full" onClick={logout}>
            🚪 Keluar
          </button>
        </div>
      </aside>

      <main className="main-content">
        <Routes>
          <Route path="/" element={<Navigate to="inventory" replace />} />
          <Route path="inventory" element={<InventoryTab />} />
          <Route path="buy" element={<BuyTab />} />
          <Route path="sell" element={<SellTab />} />
          <Route path="history" element={<HistoryTab />} />
          <Route path="admin" element={<AdminPanel />} />
        </Routes>
      </main>
    </div>
  );
}
