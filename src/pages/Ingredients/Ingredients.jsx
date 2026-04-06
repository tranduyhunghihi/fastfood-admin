import { useState, useEffect } from 'react';
import {
    PageHeader, Table, Button, Badge, Modal, Field, Input, Select,
    ConfirmDialog, useToast, Toast, fmtDateTime,
} from '../../components/Shared/Shared';
import axiosInstance from '../../axios/axiosInstance';
import styles from './Ingredients.module.css';

const UNITS = ['g', 'kg', 'ml', 'l', 'cái', 'quả', 'lát', 'muỗng', 'gói'];
const CATEGORIES = [
    { value: 'meat', label: '🥩 Thịt' },
    { value: 'vegetable', label: '🥦 Rau củ' },
    { value: 'dairy', label: '🧀 Sữa/Phô mai' },
    { value: 'spice', label: '🧂 Gia vị' },
    { value: 'sauce', label: '🍯 Nước sốt' },
    { value: 'dough', label: '🌾 Bột/Tinh bột' },
    { value: 'other', label: '📦 Khác' },
];
const EMPTY = { name: '', unit: 'g', quantity: 0, minQuantity: 0, costPerUnit: 0, expiryDate: '', category: 'other', description: '' };

const fmtPrice = (v) => new Intl.NumberFormat('vi-VN').format(v ?? 0) + ' đ';
const fmtDate = (d) => d ? new Date(d).toLocaleDateString('vi-VN') : '—';

function StockStatus({ ing }) {
    const now = new Date();
    const expired = ing.expiryDate && new Date(ing.expiryDate) < now;
    const expiringSoon = ing.expiryDate && !expired && (new Date(ing.expiryDate) - now) < 3 * 86400000;
    const low = ing.quantity <= ing.minQuantity && ing.minQuantity > 0;

    if (expired) return <Badge value="cancelled" label="Hết hạn" />;
    if (expiringSoon) return <Badge value="pending" label="Sắp hết hạn" />;
    if (low) return <Badge value="pending" label="Sắp hết" />;
    return <Badge value="active" label="Bình thường" />;
}

export default function Ingredients() {
    const [list, setList] = useState([]);
    const [loading, setLoading] = useState(true);
    const [alerts, setAlerts] = useState({ lowStock: [], expiringSoon: [], expired: [] });
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(EMPTY);
    const [saving, setSaving] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const { toast, showToast } = useToast();

    const fetchData = async () => {
        setLoading(true);
        try {
            const [r1, r2] = await Promise.all([
                axiosInstance.get('/inventory/ingredients'),
                axiosInstance.get('/inventory/ingredients/alerts'),
            ]);
            setList(r1.data.data || []);
            setAlerts(r2.data.data || { lowStock: [], expiringSoon: [], expired: [] });
        } catch { showToast('Lỗi tải nguyên liệu', 'error'); }
        finally { setLoading(false); }
    };

    useEffect(() => { fetchData(); }, []);

    const openCreate = () => { setEditing(null); setForm(EMPTY); setModalOpen(true); };
    const openEdit = (i) => {
        setEditing(i);
        setForm({ name: i.name, unit: i.unit, quantity: i.quantity, minQuantity: i.minQuantity, costPerUnit: i.costPerUnit, expiryDate: i.expiryDate ? i.expiryDate.slice(0, 10) : '', category: i.category, description: i.description || '' });
        setModalOpen(true);
    };

    const handleSave = async () => {
        if (!form.name.trim()) return showToast('Vui lòng nhập tên', 'error');
        setSaving(true);
        try {
            const payload = { ...form, quantity: Number(form.quantity), minQuantity: Number(form.minQuantity), costPerUnit: Number(form.costPerUnit), expiryDate: form.expiryDate || null };
            if (editing) { await axiosInstance.put(`/inventory/ingredients/${editing._id}`, payload); showToast('Cập nhật thành công!'); }
            else { await axiosInstance.post('/inventory/ingredients', payload); showToast('Thêm thành công!'); }
            setModalOpen(false); fetchData();
        } catch (e) { showToast(e.response?.data?.message || 'Lỗi', 'error'); }
        finally { setSaving(false); }
    };

    const handleDelete = async () => {
        setDeleting(true);
        try { await axiosInstance.delete(`/inventory/ingredients/${confirmDelete._id}`); showToast('Đã xóa'); setConfirmDelete(null); fetchData(); }
        catch { showToast('Lỗi xóa', 'error'); }
        finally { setDeleting(false); }
    };

    const totalAlerts = alerts.lowStock.length + alerts.expiringSoon.length + alerts.expired.length;

    const columns = [
        { key: 'name', label: 'Tên nguyên liệu', render: (v, row) => (
            <div><p style={{ fontWeight: 600, fontSize: 13 }}>{v}</p><p style={{ fontSize: 11, color: 'var(--text-3)' }}>{CATEGORIES.find(c => c.value === row.category)?.label}</p></div>
        )},
        { key: 'quantity', label: 'Tồn kho', render: (v, row) => <span style={{ fontWeight: 700, color: v <= row.minQuantity && row.minQuantity > 0 ? '#f59e0b' : '#16a34a' }}>{v} {row.unit}</span> },
        { key: 'minQuantity', label: 'Mức cảnh báo', render: (v, row) => `${v} ${row.unit}` },
        { key: 'costPerUnit', label: 'Giá nhập/đvt', render: (v, row) => `${fmtPrice(v)}/${row.unit}` },
        { key: 'expiryDate', label: 'Hạn sử dụng', render: (v) => fmtDate(v) },
        { key: 'isExpired', label: 'Trạng thái', render: (_, row) => <StockStatus ing={row} /> },
        { key: 'actions', label: 'Hành động', width: 140, render: (_, row) => (
            <div className={styles.actions}>
                <Button size="sm" variant="outline" onClick={() => openEdit(row)}>Sửa</Button>
                <Button size="sm" variant="danger" onClick={() => setConfirmDelete(row)}>Xóa</Button>
            </div>
        )},
    ];

    return (
        <div>
            <PageHeader title="Nguyên vật liệu" action={<Button onClick={openCreate}>+ Thêm nguyên liệu</Button>} />

            {totalAlerts > 0 && (
                <div className={styles.alertBox}>
                    <p className={styles.alertTitle}>⚠️ Cảnh báo ({totalAlerts})</p>
                    <div className={styles.alertList}>
                        {alerts.expired.map(i => <span key={i._id} className={styles.alertChip + ' ' + styles.alertRed}>🔴 {i.name} — Hết hạn</span>)}
                        {alerts.expiringSoon.map(i => <span key={i._id} className={styles.alertChip + ' ' + styles.alertOrange}>🟠 {i.name} — Sắp hết hạn ({fmtDate(i.expiryDate)})</span>)}
                        {alerts.lowStock.map(i => <span key={i._id} className={styles.alertChip + ' ' + styles.alertYellow}>🟡 {i.name} — Còn {i.quantity}{i.unit}</span>)}
                    </div>
                </div>
            )}

            <Table columns={columns} data={list} loading={loading} />

            <Modal title={editing ? 'Sửa nguyên liệu' : 'Thêm nguyên liệu'} open={modalOpen} onClose={() => setModalOpen(false)} width={480}>
                <Field label="Tên nguyên liệu" required><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="VD: Bột mì" /></Field>
                <div className={styles.row2}>
                    <Field label="Đơn vị" required>
                        <Select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}>
                            {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                        </Select>
                    </Field>
                    <Field label="Danh mục">
                        <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                            {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                        </Select>
                    </Field>
                </div>
                <div className={styles.row2}>
                    <Field label="Số lượng hiện tại"><Input type="number" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></Field>
                    <Field label="Mức cảnh báo sắp hết"><Input type="number" value={form.minQuantity} onChange={(e) => setForm({ ...form, minQuantity: e.target.value })} /></Field>
                </div>
                <div className={styles.row2}>
                    <Field label="Giá nhập / đvt (đ)"><Input type="number" value={form.costPerUnit} onChange={(e) => setForm({ ...form, costPerUnit: e.target.value })} /></Field>
                    <Field label="Hạn sử dụng"><Input type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} /></Field>
                </div>
                <Field label="Ghi chú"><Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Ghi chú..." /></Field>
                <div className={styles.footer}>
                    <Button variant="ghost" onClick={() => setModalOpen(false)}>Huỷ</Button>
                    <Button onClick={handleSave} disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu'}</Button>
                </div>
            </Modal>

            <ConfirmDialog open={!!confirmDelete} message={`Xóa nguyên liệu "${confirmDelete?.name}"?`} onConfirm={handleDelete} onCancel={() => setConfirmDelete(null)} loading={deleting} />
            {toast && <Toast message={toast.message} type={toast.type} onClose={() => {}} />}
        </div>
    );
}
