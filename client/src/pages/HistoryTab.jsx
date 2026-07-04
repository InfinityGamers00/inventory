import { useState, useEffect } from 'react';
import api from '../api';
import { formatRupiah } from '../utils/format';

export default function HistoryTab() {
  const [transactions, setTransactions] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [filterType, setFilterType] = useState('');
  const [filterItemCode, setFilterItemCode] = useState('');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [items, setItems] = useState([]);

  const fetchTransactions = async () => {
    try {
      setLoading(true);
      const params = { limit: 200, offset: 0 };
      if (filterType) params.type = filterType;
      if (filterItemCode) params.item_code = filterItemCode;
      if (filterStartDate) params.start_date = filterStartDate;
      if (filterEndDate) params.end_date = filterEndDate;

      const res = await api.get('/transactions', { params });
      setTransactions(res.data.transactions);
      setTotal(res.data.total);
      setError('');
    } catch (err) {
      setError('Gagal memuat riwayat transaksi.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    api.get('/items').then(res => setItems(res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    fetchTransactions();
  }, [filterType, filterItemCode, filterStartDate, filterEndDate]);

  const clearFilters = () => {
    setFilterType('');
    setFilterItemCode('');
    setFilterStartDate('');
    setFilterEndDate('');
  };

  const buyTotal = transactions
    .filter(t => t.type === 'buy')
    .reduce((sum, t) => sum + t.total_price, 0);
  const sellTotal = transactions
    .filter(t => t.type === 'sell')
    .reduce((sum, t) => sum + t.total_price, 0);

  const hasFilters = filterType || filterItemCode || filterStartDate || filterEndDate;

  return (
    <div className="tab-content">
      <div className="tab-header">
        <h2>📜 Riwayat Transaksi</h2>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {/* Filters */}
      <div className="card filter-card">
        <div className="form-row form-row-4">
          <div className="form-group">
            <label>Tipe</label>
            <select value={filterType} onChange={(e) => setFilterType(e.target.value)}>
              <option value="">Semua Tipe</option>
              <option value="buy">🛒 Beli</option>
              <option value="sell">💰 Jual</option>
            </select>
          </div>
          <div className="form-group">
            <label>Kode Barang</label>
            <select value={filterItemCode} onChange={(e) => setFilterItemCode(e.target.value)}>
              <option value="">Semua Barang</option>
              {items.map(item => (
                <option key={item.code} value={item.code}>{item.code}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>Dari Tanggal</label>
            <input type="date" value={filterStartDate} onChange={(e) => setFilterStartDate(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Sampai Tanggal</label>
            <input type="date" value={filterEndDate} onChange={(e) => setFilterEndDate(e.target.value)} />
          </div>
        </div>
        {hasFilters && (
          <button className="btn btn-outline btn-sm" onClick={clearFilters}>
            ✕ Hapus Filter
          </button>
        )}
      </div>

      {/* Summary */}
      <div className="stats-row">
        <div className="stat-card">
          <span className="stat-value">{total}</span>
          <span className="stat-label">Transaksi</span>
        </div>
        <div className="stat-card stat-buy">
          <span className="stat-value">{formatRupiah(buyTotal)}</span>
          <span className="stat-label">Total Pembelian</span>
        </div>
        <div className="stat-card stat-sell">
          <span className="stat-value">{formatRupiah(sellTotal)}</span>
          <span className="stat-label">Total Penjualan</span>
        </div>
      </div>

      {loading ? (
        <div className="tab-loading">Memuat riwayat...</div>
      ) : transactions.length === 0 ? (
        <div className="empty-state">
          <p>Tidak ada transaksi{hasFilters ? ' dengan filter saat ini' : ''}.</p>
        </div>
      ) : (
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Tipe</th>
                <th>Kode Barang</th>
                <th>Nama Barang</th>
                <th>Jml</th>
                <th>Harga Satuan</th>
                <th>Total</th>
                <th>Dicatat Oleh</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((txn) => (
                <tr key={txn.id} className={txn.type === 'buy' ? 'row-buy' : 'row-sell'}>
                  <td>{txn.transaction_date?.toString().split('T')[0]}</td>
                  <td>
                    <span className={`badge ${txn.type === 'buy' ? 'badge-buy' : 'badge-sell'}`}>
                      {txn.type === 'buy' ? '🛒 Beli' : '💰 Jual'}
                    </span>
                  </td>
                  <td><span className="code-badge">{txn.item_code}</span></td>
                  <td>{txn.item_name || '—'}</td>
                  <td>{txn.quantity}</td>
                  <td>{formatRupiah(txn.price_per_unit)}</td>
                  <td className="text-bold">{formatRupiah(txn.total_price)}</td>
                  <td>{txn.created_by}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
