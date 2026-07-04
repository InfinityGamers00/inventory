import { useState, useEffect } from 'react';
import api from '../api';
import { formatNumber } from '../utils/format';

export default function InventoryTab() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  const fetchItems = async () => {
    try {
      setLoading(true);
      const res = await api.get('/items');
      setItems(res.data);
      setError('');
    } catch (err) {
      setError('Gagal memuat inventaris.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchItems(); }, []);

  const handleAddItem = async (e) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    if (!newCode.trim() || !newName.trim()) {
      setFormError('Kode dan nama barang wajib diisi.');
      return;
    }

    try {
      await api.post('/items', { code: newCode.trim(), name: newName.trim() });
      setNewCode('');
      setNewName('');
      setShowForm(false);
      setFormSuccess(`Barang "${newCode.trim().toUpperCase()}" berhasil ditambahkan!`);
      fetchItems();
      setTimeout(() => setFormSuccess(''), 3000);
    } catch (err) {
      setFormError(err.response?.data?.error || 'Gagal menambah barang.');
    }
  };

  const totalItems = items.length;
  const totalQuantity = items.reduce((sum, i) => sum + i.quantity, 0);

  if (loading) return <div className="tab-loading">Memuat inventaris...</div>;

  return (
    <div className="tab-content">
      <div className="tab-header">
        <h2>📋 Inventaris</h2>
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? '✕ Batal' : '+ Tambah Barang'}
        </button>
      </div>

      {formSuccess && <div className="alert alert-success">{formSuccess}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {showForm && (
        <form onSubmit={handleAddItem} className="inline-form card">
          <h3>Tambah Barang Baru</h3>
          {formError && <div className="alert alert-error">{formError}</div>}
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="itemCode">Kode Barang</label>
              <input
                id="itemCode"
                type="text"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                placeholder="contoh: LAP-001"
                required
                autoFocus
              />
            </div>
            <div className="form-group">
              <label htmlFor="itemName">Nama Barang</label>
              <input
                id="itemName"
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="contoh: Laptop Dell Latitude"
                required
              />
            </div>
            <div className="form-group form-group-btn">
              <label>&nbsp;</label>
              <button type="submit" className="btn btn-primary">Simpan Barang</button>
            </div>
          </div>
        </form>
      )}

      <div className="stats-row">
        <div className="stat-card">
          <span className="stat-value">{formatNumber(totalItems)}</span>
          <span className="stat-label">Jenis Barang</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{formatNumber(totalQuantity)}</span>
          <span className="stat-label">Total Unit</span>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="empty-state">
          <p>Belum ada barang di inventaris. Klik "+ Tambah Barang" untuk memulai.</p>
        </div>
      ) : (
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Kode</th>
                <th>Nama</th>
                <th>Jumlah</th>
                <th>Status</th>
                <th>Terakhir Diperbarui</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.code}>
                  <td><span className="code-badge">{item.code}</span></td>
                  <td>{item.name}</td>
                  <td className={item.quantity === 0 ? 'text-danger' : item.quantity < 5 ? 'text-warning' : ''}>
                    {formatNumber(item.quantity)}
                  </td>
                  <td>
                    {item.quantity === 0 ? (
                      <span className="badge badge-danger">Stok Habis</span>
                    ) : item.quantity < 5 ? (
                      <span className="badge badge-warning">Stok Menipis</span>
                    ) : (
                      <span className="badge badge-success">Tersedia</span>
                    )}
                  </td>
                  <td>{new Date(item.updated_at).toLocaleDateString('id-ID')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
