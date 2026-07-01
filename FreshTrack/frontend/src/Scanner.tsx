import React, { useState, useEffect, useCallback } from 'react';
import { scanItem, getInvoiceLines } from './api';

interface InvoiceItem {
  id: number;
  sku: string;
  item_name: string;
  expected_qty: number;
  received_qty: number;
  invoice_id: string;
}

type ScanStatus = 'idle' | 'success' | 'error';

export const ScannerView = ({
  invoiceId,
}: {
  invoiceId: string;
}) => {
  const [items, setItems] = useState<InvoiceItem[]>([]);
  const [lastScanned, setLastScanned] = useState('');
  const [scanStatus, setScanStatus] = useState<ScanStatus>('idle');
  const [loading, setLoading] = useState(true);

  const fetchInvoiceData = useCallback(async () => {
    try {
      const res = await getInvoiceLines(invoiceId);
      setItems(res.data);
    } catch {
      console.error('Failed to fetch invoice lines');
    } finally {
      setLoading(false);
    }
  }, [invoiceId]);

  useEffect(() => {
    fetchInvoiceData();
  }, [fetchInvoiceData]);

  // High-performance barcode listener (hardware scanners emit Enter after barcode)
  useEffect(() => {
    let buffer = '';
    const handleKeyPress = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        const sku = buffer.trim();
        if (sku) processScan(sku);
        buffer = '';
      } else {
        buffer += e.key;
      }
    };
    window.addEventListener('keypress', handleKeyPress);
    return () => window.removeEventListener('keypress', handleKeyPress);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoiceId]);

  const processScan = async (sku: string) => {
    try {
      await scanItem(sku, invoiceId);
      setLastScanned(sku);
      setScanStatus('success');
      fetchInvoiceData();
    } catch {
      setLastScanned(sku);
      setScanStatus('error');
    } finally {
      setTimeout(() => setScanStatus('idle'), 2000);
    }
  };

  const complete = items.filter((i) => i.received_qty >= i.expected_qty).length;
  const pctDone = items.length ? Math.round((complete / items.length) * 100) : 0;

  const statusBg =
    scanStatus === 'success'
      ? 'bg-green-800 border border-green-500'
      : scanStatus === 'error'
      ? 'bg-red-800 border border-red-500'
      : 'bg-zinc-800';

  return (
    <div className="p-8 bg-zinc-900 text-white min-h-screen">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-4xl font-bold text-yellow-500">FRESH-TRACK DOCK</h1>
          <p className="text-zinc-400 mt-1">
            Invoice:{' '}
            <span className="text-white font-mono">{invoiceId}</span>
          </p>
        </div>
        <div className="text-right">
          <p className="text-3xl font-bold text-yellow-400">{pctDone}%</p>
          <p className="text-sm text-zinc-400">
            {complete} / {items.length} lines complete
          </p>
        </div>
      </div>

      {/* Scan feedback */}
      <div className={`mt-6 p-4 rounded transition-all duration-200 ${statusBg}`}>
        <p className="text-xl">
          Last Scanned:{' '}
          <span className="font-mono text-green-400">{lastScanned || '—'}</span>
        </p>
        {scanStatus === 'success' && (
          <p className="text-green-300 text-sm mt-1">✓ Recorded successfully</p>
        )}
        {scanStatus === 'error' && (
          <p className="text-red-300 text-sm mt-1">✗ SKU not found in this invoice</p>
        )}
        {scanStatus === 'idle' && !lastScanned && (
          <p className="text-zinc-500 text-sm mt-1">Scan a barcode or type a SKU and press Enter</p>
        )}
      </div>

      {/* Manual SKU input */}
      <div className="mt-4 flex gap-2">
        <input
          id="manualSku"
          type="text"
          placeholder="Type SKU manually and press Enter…"
          className="flex-1 p-3 bg-zinc-800 border border-zinc-600 rounded font-mono text-sm focus:outline-none focus:border-yellow-500"
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              const val = (e.target as HTMLInputElement).value.trim();
              if (val) {
                processScan(val);
                (e.target as HTMLInputElement).value = '';
              }
            }
          }}
        />
      </div>

      {/* Item list */}
      {loading ? (
        <div className="mt-8 text-zinc-400 animate-pulse">Loading invoice items…</div>
      ) : (
        <div className="grid mt-8 gap-3">
          {items.map((item) => {
            const isDone = item.received_qty >= item.expected_qty;
            const isOver = item.received_qty > item.expected_qty;
            const fraction =
              item.expected_qty > 0 ? item.received_qty / item.expected_qty : 0;

            return (
              <div
                key={item.id}
                className={`p-4 border-l-4 bg-zinc-800 flex justify-between items-center rounded-r ${
                  isOver
                    ? 'border-red-500'
                    : isDone
                    ? 'border-green-500'
                    : 'border-yellow-500'
                }`}
              >
                <div>
                  <p className="text-lg font-bold">{item.item_name}</p>
                  <p className="text-sm text-zinc-400 font-mono">{item.sku}</p>
                </div>
                <div className="text-right min-w-[120px]">
                  <p
                    className={`text-2xl font-mono ${
                      isOver
                        ? 'text-red-400'
                        : isDone
                        ? 'text-green-400'
                        : 'text-white'
                    }`}
                  >
                    {item.received_qty} / {item.expected_qty}
                  </p>
                  <progress
                    value={Math.min(fraction, 1)}
                    max={1}
                    className="w-28 mt-1 accent-yellow-500"
                  />
                </div>
              </div>
            );
          })}
          {items.length === 0 && (
            <p className="text-zinc-500 mt-4">No items found for this invoice.</p>
          )}
        </div>
      )}
    </div>
  );
};
