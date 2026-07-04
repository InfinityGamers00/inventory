import { useState, useEffect } from 'react';
import api from '../api';
import { formatRupiah } from '../utils/format';

export default function BuyTab() {
  const [items, setItems] = useState([]);
  const [itemCode, setItemCode] = useState('');
  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [pricePerUnit, setPricePerUnit] = useState('');
  const [transactionDate, setTransactionDate] = useState(new Date().toISOString().split('T')[0]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const refreshItems = () => {
    api.get('/items').then(res => setItems(res.data)).catch(() => {});
  };

  useEffect(() => { refreshItems(); }, []);

  const selectedItem = items.find(i => i.code === itemCode.trim().toUpperCase());
  const isNewItem = itemCode.trim() && !selectedItem;
  const totalPrice = quantity && pricePerUnit ? parseInt(quantity) * parseFloat(pricePerUnit) : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!itemCode.trim() || !quantity || !pricePerUnit || !transactionDate) {
      setError('Semua kolom wajib diisi.');
      return;
    }

    if (isNewItem && !itemName.trim()) {
      setError('Kode barang baru ditemukan. Silakan isi nama barang.');
      return;
    }

    const qty = parseInt(quantity, 10);
    if (isNaN(qty) || qty <= 0) {
      setError('Jumlah harus angka positif.');
      return;
    }

    const price = parseFloat(pricePerUnit);
    if (isNaN(price) || price < 0) {
      setError('Harga harus angka valid.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/transactions/buy', {
        item_code: itemCode.trim(),
        item_name: itemName.trim() || undefined,
        quantity: qty,
        price_per_unit: price,
        transaction_date: transactionDate,
      });
      const totalStr = formatRupiah(qty * price);
      setSuccess(
        `✅ Membeli ${qty} × ${itemCode.trim().toUpperCase()} seharga ${formatRupiah(price)}/unit. Total: ${totalStr}. Stok sekarang: ${res.data.updated_stock}`
      );
      setItemCode('');
      setItemName('');
      setQuantity('');
      setPricePerUnit('');
      setTransactionDate(new Date().toISOString().split('T')[0]);
      refreshItems();
    } catch (err) {
      setError(err.response?.data?.error || 'Gagal mencatat pembelian.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="tab-content">
      <div className="tab-header">
        <h2>🛒 Pembelian Stok</h2>
      </div>

      {success && <div className="alert alert-success">{success}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <form onSubmit={handleSubmit} className="card transaction-form">
        <div className="form-group">
          <label htmlFor="buyItemCode">Kode Barang</label>
          <input
            id="buyItemCode"
            type="text"
            list="item-code-list-buy"
            value={itemCode}
            onChange={(e) => { setItemCode(e.target.value.toUpperCase()); setError(''); }}
            placeholder="Ketik kode barang (contoh: LAP-001)"
            required
            autoFocus
            autoComplete="off"
          />
          <datalist id="item-code-list-buy">
            {items.map(item => (
              <option key={item.code} value={item.code}>{item.code} — {item.name} (Stok: {item.quantity})</option>
            ))}
          </datalist>
        </div>

        {selectedItem && (
          <div className="form-info">
            Stok saat ini: <strong>{selectedItem.quantity}</strong> unit — {selectedItem.name}
          </div>
        )}

        {isNewItem && (
          <div className="form-group" style={{ marginBottom: '0.75rem' }}>
            <label htmlFor="buyItemName">
              Nama Barang Baru <span style={{color:'var(--danger)'}}>*</span>
            </label>
            <input
              id="buyItemName"
              type="text"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="Masukkan nama untuk barang baru ini"
              required={isNewItem}
            />
            <span className="form-hint">Barang dengan kode "{itemCode.trim().toUpperCase()}" belum ada. Isi nama untuk membuatnya.</span>
          </div>
        )}

        <div className="form-row form-row-3">
          <div className="form-group">
            <label htmlFor="buyQty">Jumlah</label>
            <input
              id="buyQty"
              type="number"
              min="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="Berapa banyak?"
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="buyPrice">Harga per Unit (Rp)</label>
            <input
              id="buyPrice"
              type="number"
              min="0"
              step="1"
              value={pricePerUnit}
              onChange={(e) => setPricePerUnit(e.target.value)}
              placeholder="0"
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="buyDate">Tanggal Transaksi</label>
            <input
              id="buyDate"
              type="date"
              value={transactionDate}
              onChange={(e) => setTransactionDate(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="total-display">
          Total Pembelian: <span className="total-amount">{formatRupiah(totalPrice)}</span>
        </div>

        <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
          {loading ? 'Mencatat...' : '✅ Catat Pembelian'}
        </button>
      </form>
    </div>
  );
}
