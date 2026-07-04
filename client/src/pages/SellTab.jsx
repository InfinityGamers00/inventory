import { useState, useEffect } from 'react';
import api from '../api';
import { formatRupiah } from '../utils/format';

export default function SellTab() {
  const [items, setItems] = useState([]);
  const [itemCode, setItemCode] = useState('');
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
  const codeEntered = itemCode.trim();
  const itemNotFound = codeEntered && !selectedItem;
  const totalPrice = quantity && pricePerUnit ? parseInt(quantity) * parseFloat(pricePerUnit) : 0;
  const wouldOverSell = selectedItem && quantity && parseInt(quantity) > selectedItem.quantity;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!itemCode.trim() || !quantity || !pricePerUnit || !transactionDate) {
      setError('Semua kolom wajib diisi.');
      return;
    }

    if (itemNotFound) {
      setError(`Barang "${itemCode.trim().toUpperCase()}" tidak ditemukan. Buat dulu di Inventaris atau melalui Pembelian.`);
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

    if (selectedItem && qty > selectedItem.quantity) {
      setError(`Tidak bisa menjual ${qty} unit. Hanya tersedia ${selectedItem.quantity} unit.`);
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/transactions/sell', {
        item_code: itemCode.trim(),
        quantity: qty,
        price_per_unit: price,
        transaction_date: transactionDate,
      });
      const totalStr = formatRupiah(qty * price);
      setSuccess(
        `💰 Terjual ${qty} × ${itemCode.trim().toUpperCase()} seharga ${formatRupiah(price)}/unit. Total: ${totalStr}. Stok tersisa: ${res.data.updated_stock}`
      );
      setItemCode('');
      setQuantity('');
      setPricePerUnit('');
      setTransactionDate(new Date().toISOString().split('T')[0]);
      refreshItems();
    } catch (err) {
      setError(err.response?.data?.error || 'Gagal mencatat penjualan.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="tab-content">
      <div className="tab-header">
        <h2>💰 Penjualan</h2>
      </div>

      {success && <div className="alert alert-success">{success}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <form onSubmit={handleSubmit} className="card transaction-form">
        <div className="form-group">
          <label htmlFor="sellItemCode">Kode Barang</label>
          <input
            id="sellItemCode"
            type="text"
            list="item-code-list-sell"
            value={itemCode}
            onChange={(e) => { setItemCode(e.target.value.toUpperCase()); setError(''); }}
            placeholder="Ketik kode barang (contoh: LAP-001)"
            required
            autoFocus
            autoComplete="off"
          />
          <datalist id="item-code-list-sell">
            {items.map(item => (
              <option key={item.code} value={item.code}>{item.code} — {item.name} (Stok: {item.quantity})</option>
            ))}
          </datalist>
        </div>

        {selectedItem && (
          <div className={`form-info ${selectedItem.quantity === 0 ? 'form-info-danger' : selectedItem.quantity < 5 ? 'form-info-warning' : ''}`}>
            Stok saat ini: <strong>{selectedItem.quantity}</strong> unit — {selectedItem.name}
            {selectedItem.quantity === 0 && ' — ⚠️ STOK HABIS'}
            {selectedItem.quantity > 0 && selectedItem.quantity < 5 && ' — ⚠️ STOK MENIPIS'}
          </div>
        )}

        {itemNotFound && (
          <div className="form-info form-info-danger">
            ⚠️ Kode "{itemCode.trim().toUpperCase()}" belum terdaftar. Buat barang dulu di tab <strong>Inventaris</strong> atau melalui <strong>Pembelian</strong>.
          </div>
        )}

        <div className="form-row form-row-3">
          <div className="form-group">
            <label htmlFor="sellQty">Jumlah Dijual</label>
            <input
              id="sellQty"
              type="number"
              min="1"
              max={selectedItem?.quantity || 1}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="Berapa banyak?"
              required
            />
            {wouldOverSell && (
              <span className="field-error">⚠️ Hanya tersedia {selectedItem.quantity} unit!</span>
            )}
          </div>
          <div className="form-group">
            <label htmlFor="sellPrice">Harga Jual per Unit (Rp)</label>
            <input
              id="sellPrice"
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
            <label htmlFor="sellDate">Tanggal Transaksi</label>
            <input
              id="sellDate"
              type="date"
              value={transactionDate}
              onChange={(e) => setTransactionDate(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="total-display">
          Total Penjualan: <span className="total-amount">{formatRupiah(totalPrice)}</span>
        </div>

        <button
          type="submit"
          className="btn btn-danger btn-full"
          disabled={loading || wouldOverSell || (selectedItem && selectedItem.quantity === 0) || itemNotFound}
        >
          {loading ? 'Mencatat...' : '💰 Catat Penjualan'}
        </button>
      </form>
    </div>
  );
}
