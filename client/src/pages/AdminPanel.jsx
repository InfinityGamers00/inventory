import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../api';

export default function AdminPanel() {
  const { user } = useAuth();
  const [emails, setEmails] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newIsAdmin, setNewIsAdmin] = useState(false);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState('');
  const [addSuccess, setAddSuccess] = useState('');

  const fetchEmails = async () => {
    try {
      setLoading(true);
      const res = await api.get('/admin/emails');
      setEmails(res.data);
      setError('');
    } catch (err) {
      if (err.response?.status === 403) setError('Anda tidak memiliki akses admin.');
      else setError('Gagal memuat daftar email.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchEmails(); }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    setAddError('');
    setAddSuccess('');
    if (!newEmail.trim()) { setAddError('Email wajib diisi.'); return; }

    setAdding(true);
    try {
      await api.post('/admin/emails', { email: newEmail.trim(), is_admin: newIsAdmin });
      setAddSuccess(`Email "${newEmail.trim()}" berhasil ditambahkan.`);
      setNewEmail('');
      setNewIsAdmin(false);
      fetchEmails();
      setTimeout(() => setAddSuccess(''), 3000);
    } catch (err) {
      setAddError(err.response?.data?.error || 'Gagal menambah email.');
    } finally {
      setAdding(false);
    }
  };

  const handleRemove = async (email) => {
    if (!confirm(`Yakin ingin menghapus akses untuk "${email}"?`)) return;
    try {
      await api.delete(`/admin/emails/${encodeURIComponent(email)}`);
      fetchEmails();
    } catch (err) {
      alert(err.response?.data?.error || 'Gagal menghapus email.');
    }
  };

  if (!user?.is_admin) {
    return (
      <div className="tab-content">
        <div className="tab-header"><h2>⚙️ Admin Panel</h2></div>
        <div className="alert alert-error">Akses ditolak. Hanya admin yang dapat mengakses halaman ini.</div>
      </div>
    );
  }

  return (
    <div className="tab-content">
      <div className="tab-header">
        <h2>⚙️ Admin Panel — Kelola Akses</h2>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {addSuccess && <div className="alert alert-success">{addSuccess}</div>}

      {/* Add email form */}
      <form onSubmit={handleAdd} className="card inline-form">
        <h3>Tambah Email Baru</h3>
        {addError && <div className="alert alert-error">{addError}</div>}
        <div className="form-row">
          <div className="form-group" style={{ flex: 3 }}>
            <label htmlFor="adminEmail">Email Google</label>
            <input
              id="adminEmail"
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="contoh: nama@gmail.com"
              required
            />
          </div>
          <div className="form-group" style={{ flex: 1, justifyContent: 'flex-end', flexDirection: 'row', alignItems: 'center', gap: '0.5rem', paddingTop: '1.3rem' }}>
            <input
              type="checkbox"
              id="adminIsAdmin"
              checked={newIsAdmin}
              onChange={(e) => setNewIsAdmin(e.target.checked)}
            />
            <label htmlFor="adminIsAdmin" style={{ margin: 0, cursor: 'pointer' }}>Admin</label>
          </div>
          <div className="form-group form-group-btn" style={{ flex: 1 }}>
            <label>&nbsp;</label>
            <button type="submit" className="btn btn-primary" disabled={adding}>
              {adding ? '...' : '+ Tambah'}
            </button>
          </div>
        </div>
      </form>

      {/* Email list */}
      <div className="card">
        <h3 style={{ marginBottom: '0.75rem' }}>Daftar Email Terdaftar ({emails.length})</h3>
        {loading ? (
          <p style={{ color: 'var(--text-muted)' }}>Memuat...</p>
        ) : emails.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>Belum ada email terdaftar.</p>
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Ditambah Oleh</th>
                  <th>Tanggal</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {emails.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <strong>{e.email}</strong>
                      {e.email === user.email && ' (Anda)'}
                    </td>
                    <td>
                      <span className={`badge ${e.is_admin ? 'badge-buy' : 'badge-sell'}`}>
                        {e.is_admin ? 'Admin' : 'User'}
                      </span>
                    </td>
                    <td>{e.added_by || '—'}</td>
                    <td>{new Date(e.created_at).toLocaleDateString('id-ID')}</td>
                    <td>
                      {e.email !== user.email && (
                        <button
                          className="btn btn-sm"
                          style={{ background: 'var(--danger)', color: '#fff', border: 'none' }}
                          onClick={() => handleRemove(e.email)}
                        >
                          ✕ Hapus
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card" style={{ background: '#fffbeb', border: '1px solid #fde68a' }}>
        <p style={{ fontSize: '0.8rem', color: '#92400e', margin: 0 }}>
          💡 <strong>Tips:</strong> Pengguna pertama yang login otomatis menjadi admin. Tambahkan email lain untuk memberi akses. Centang "Admin" untuk memberi hak kelola panel ini.
        </p>
      </div>
    </div>
  );
}
