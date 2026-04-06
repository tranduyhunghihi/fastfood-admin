import { useState, useEffect } from 'react';
import { PageHeader, Table, Button, Modal, Field, useToast, Toast } from '../../components/Shared/Shared';
import axiosInstance from '../../axios/axiosInstance';
import styles from './StockImport.module.css';

const fmtPrice = (v) => new Intl.NumberFormat('vi-VN').format(v ?? 0) + ' đ';

export default function StockImport() {
    const [imports, setImports] = useState([]);
    const [ingredients, setIngredients] = useState([]);
    const [loading, setLoading] = useState(true);
    const [modalOpen, setModalOpen] = useState(false);
    const [items, setItems] = useState([{ ingredient: '', quantity: '', costPerUnit: '', expiryDate: '' }]);
    const [supplier, setSupplier] = useState('');
    const [note, setNote] = useState('');
    const [saving, setSaving] = useState(false);
    const [detailOpen, setDetailOpen] = useState(null);
    const { toast, showToast } = useToast();

    const fetch = async () => {
        setLoading(true);
        try {
            const [r1, r2] = await Promise.all([
                axiosInstance.get('/inventory/stock-imports'),
                axiosInstance.get('/inventory/ingredients'),
            ]);
            setImports(r1.data.data || []);
            setIngredients(r2.data.data || []);
        } catch { showToast('Lỗi tải dữ liệu', 'error'); }
        finally { setLoading(false); }
    };

    useEffect(() => { fetch(); }, []);

    const addItem = () => setItems([...items, { ingredient: '', quantity: '', costPerUnit: '', expiryDate: '' }]);
    const removeItem = (i) => setItems(items.filter((_, idx) => idx !== i));
    const updateItem = (i, field, val) => {
        const updated = [...items];
        updated[i] = { ...updated[i], [field]: val };
        // Auto fill giá từ nguyên liệu
        if (field === 'ingredient') {
            const ing = ingredients.find(x => x._id === val);
            if (ing) updated[i].costPerUnit = ing.costPerUnit || '';
        }
        setItems(updated);
    };

    const totalCost = items.reduce((s, it) => s + (Number(it.quantity) * Number(it.costPerUnit) || 0), 0);

    const handleSave = async () => {
        const valid = items.filter(it => it.ingredient && it.quantity > 0 && it.costPerUnit >= 0);
        if (!valid.length) return showToast('Vui lòng thêm ít nhất 1 nguyên liệu', 'error');
        setSaving(true);
        try {
            await axiosInstance.post('/inventory/stock-imports', { items: valid, supplier, note });
            showToast('Nhập kho thành công!');
            setModalOpen(false);
            setItems([{ ingredient: '', quantity: '', costPerUnit: '', expiryDate: '' }]);
            setSupplier(''); setNote('');
            fetch();
        } catch (e) { showToast(e.response?.data?.message || 'Lỗi', 'error'); }
        finally { setSaving(false); }
    };

    const columns = [
        { key: 'importCode', label: 'Mã phiếu', render: (v) => <code style={{ fontSize: 12, background: '#f3f4f6', padding: '2px 6px', borderRadius: 4 }}>{v}</code> },
        { key: 'items', label: 'Số mặt hàng', render: (v) => `${v.length} loại` },
        { key: 'totalCost', label: 'Tổng chi phí', render: (v) => <span style={{ fontWeight: 700, color: '#c8102e' }}>{fmtPrice(v)}</span> },
        { key: 'supplier', label: 'Nhà cung cấp', render: (v) => v || '—' },
        { key: 'importedBy', label: 'Người nhập', render: (v) => v?.name || '—' },
        { key: 'createdAt', label: 'Ngày nhập', render: (v) => new Date(v).toLocaleString('vi-VN') },
        { key: '_id', label: 'Chi tiết', width: 100, render: (_, row) => (
            <Button size="sm" variant="outline" onClick={() => setDetailOpen(row)}>Xem</Button>
        )},
    ];

    return (
        <div>
            <PageHeader title="Nhập kho nguyên liệu" action={<Button onClick={() => setModalOpen(true)}>+ Tạo phiếu nhập</Button>} />
            <Table columns={columns} data={imports} loading={loading} />

            {/* Modal tạo phiếu nhập */}
            <Modal title="Tạo phiếu nhập kho" open={modalOpen} onClose={() => setModalOpen(false)} width={640}>
                <div className={styles.row2}>
                    <Field label="Nhà cung cấp"><input className={styles.input} value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="Tên nhà cung cấp..." /></Field>
                    <Field label="Ghi chú"><input className={styles.input} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ghi chú..." /></Field>
                </div>

                <Field label="Danh sách nguyên liệu nhập">
                    <div className={styles.itemsTable}>
                        <div className={styles.tableHeader}>
                            <span>Nguyên liệu</span>
                            <span>Số lượng</span>
                            <span>Giá nhập/đvt</span>
                            <span>Thành tiền</span>
                            <span>Hạn SD</span>
                            <span></span>
                        </div>
                        {items.map((item, i) => {
                            const ing = ingredients.find(x => x._id === item.ingredient);
                            const subtotal = Number(item.quantity) * Number(item.costPerUnit) || 0;
                            return (
                                <div key={i} className={styles.tableRow}>
                                    <select className={styles.ingSelect} value={item.ingredient} onChange={(e) => updateItem(i, 'ingredient', e.target.value)}>
                                        <option value="">-- Chọn --</option>
                                        {ingredients.map(x => <option key={x._id} value={x._id}>{x.name} ({x.unit})</option>)}
                                    </select>
                                    <div className={styles.qtyWrap}>
                                        <input type="number" min="0" className={styles.numInput} value={item.quantity} onChange={(e) => updateItem(i, 'quantity', e.target.value)} placeholder="0" />
                                        <span className={styles.unit}>{ing?.unit || ''}</span>
                                    </div>
                                    <input type="number" min="0" className={styles.numInput} value={item.costPerUnit} onChange={(e) => updateItem(i, 'costPerUnit', e.target.value)} placeholder="0" />
                                    <span className={styles.subtotal}>{fmtPrice(subtotal)}</span>
                                    <input type="date" className={styles.dateInput} value={item.expiryDate} onChange={(e) => updateItem(i, 'expiryDate', e.target.value)} />
                                    {items.length > 1 && <button className={styles.removeBtn} onClick={() => removeItem(i)}>✕</button>}
                                </div>
                            );
                        })}
                        <button className={styles.addBtn} onClick={addItem}>+ Thêm dòng</button>
                    </div>
                </Field>

                <div className={styles.totalRow}>
                    <span>Tổng chi phí nhập:</span>
                    <span className={styles.totalVal}>{fmtPrice(totalCost)}</span>
                </div>

                <div className={styles.footer}>
                    <Button variant="ghost" onClick={() => setModalOpen(false)}>Huỷ</Button>
                    <Button onClick={handleSave} disabled={saving}>{saving ? 'Đang lưu...' : 'Xác nhận nhập kho'}</Button>
                </div>
            </Modal>

            {/* Modal chi tiết phiếu */}
            <Modal title={`Chi tiết phiếu: ${detailOpen?.importCode}`} open={!!detailOpen} onClose={() => setDetailOpen(null)} width={540}>
                {detailOpen && (
                    <div>
                        <div className={styles.detailMeta}>
                            <div><span className={styles.metaLabel}>Nhà cung cấp</span><p>{detailOpen.supplier || '—'}</p></div>
                            <div><span className={styles.metaLabel}>Người nhập</span><p>{detailOpen.importedBy?.name || '—'}</p></div>
                            <div><span className={styles.metaLabel}>Ngày nhập</span><p>{new Date(detailOpen.createdAt).toLocaleString('vi-VN')}</p></div>
                            <div><span className={styles.metaLabel}>Ghi chú</span><p>{detailOpen.note || '—'}</p></div>
                        </div>
                        <table className={styles.detailTable}>
                            <thead><tr><th>Nguyên liệu</th><th>Số lượng</th><th>Giá/đvt</th><th>Thành tiền</th><th>Hạn SD</th></tr></thead>
                            <tbody>
                                {detailOpen.items.map((it, i) => (
                                    <tr key={i}>
                                        <td>{it.ingredientName}</td>
                                        <td>{it.quantity} {it.unit}</td>
                                        <td>{fmtPrice(it.costPerUnit)}</td>
                                        <td>{fmtPrice(it.subtotal)}</td>
                                        <td>{it.expiryDate ? new Date(it.expiryDate).toLocaleDateString('vi-VN') : '—'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        <div className={styles.totalRow}>
                            <span>Tổng chi phí:</span>
                            <span className={styles.totalVal}>{fmtPrice(detailOpen.totalCost)}</span>
                        </div>
                    </div>
                )}
            </Modal>

            {toast && <Toast message={toast.message} type={toast.type} onClose={() => {}} />}
        </div>
    );
}
