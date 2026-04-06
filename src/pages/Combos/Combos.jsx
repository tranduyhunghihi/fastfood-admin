import { useState, useEffect, useRef } from 'react';
import {
    PageHeader, Table, Button, Badge, Modal, Field,
    Input, Select, Textarea, Pagination, ConfirmDialog,
    useToast, Toast, fmtPrice,
} from '../../components/Shared/Shared';
import axiosInstance from '../../axios/axiosInstance';
import styles from './Combos.module.css';

const COMBO_TYPES = [
    { value: 'meal',   label: 'Bữa ăn' },
    { value: 'family', label: 'Gia đình' },
    { value: 'deal',   label: 'Deal' },
    { value: 'custom', label: 'Tuỳ chỉnh' },
];

const EMPTY_FORM = {
    name: '', description: '', price: '', originalPrice: '',
    comboType: 'meal', isAvailable: true,
    validFrom: '', validTo: '',
    items: [],
};

// ── Single image picker cho combo ──
function ComboImagePicker({ existingUrl, onFileChange }) {
    const [preview, setPreview] = useState(existingUrl || null);
    const inputRef = useRef();

    const handlePick = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const url = URL.createObjectURL(file);
        setPreview(url);
        onFileChange(file);
        e.target.value = '';
    };

    const handleRemove = () => {
        setPreview(null);
        onFileChange(null);
    };

    return (
        <div className={styles.singleImgPicker}>
            {preview ? (
                <div className={styles.singleImgWrap}>
                    <img src={preview} alt="combo" className={styles.singleImg} />
                    <button className={styles.imgRemove} onClick={handleRemove}>✕</button>
                </div>
            ) : (
                <label className={styles.imgAdd}>
                    <span>+</span>
                    <p>Chọn ảnh</p>
                    <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handlePick} />
                </label>
            )}
        </div>
    );
}

export default function Combos() {
    const [combos, setCombos] = useState([]);
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [imageFile, setImageFile] = useState(null);
    const [saving, setSaving] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const { toast, showToast } = useToast();

    const fetchCombos = async (p = page) => {
        setLoading(true);
        try {
            const res = await axiosInstance.get('/admin/combos', { params: { page: p, limit: 10 } });
            setCombos(res.data.data || []);
            setTotalPages(res.data.totalPages || 1);
        } catch { showToast('Lỗi tải combo', 'error'); }
        finally { setLoading(false); }
    };

    useEffect(() => {
        axiosInstance.get('/products?limit=100').then((r) => setProducts(r.data.data || []));
        fetchCombos();
    }, []);

    const openCreate = () => {
        setEditing(null);
        setForm({ ...EMPTY_FORM, items: [] });
        setImageFile(null);
        setModalOpen(true);
    };

    const openEdit = (combo) => {
        setEditing(combo);
        setForm({
            name: combo.name, description: combo.description || '',
            price: combo.price, originalPrice: combo.originalPrice,
            comboType: combo.comboType, isAvailable: combo.isAvailable,
            validFrom: combo.validFrom ? combo.validFrom.slice(0, 10) : '',
            validTo: combo.validTo ? combo.validTo.slice(0, 10) : '',
            items: (combo.items || []).map((item) => ({
                productId: item.product?._id || item.product,
                quantity: item.quantity || 1,
                defaultSize: item.defaultSize || 'medium',
                allowSizeChange: item.allowSizeChange ?? true,
            })),
        });
        setImageFile(null);
        setModalOpen(true);
    };

    const addItem = () =>
        setForm({ ...form, items: [...form.items, { productId: '', quantity: 1, defaultSize: 'medium', allowSizeChange: true }] });

    const removeItem = (i) =>
        setForm({ ...form, items: form.items.filter((_, idx) => idx !== i) });

    const updateItem = (i, key, value) => {
        const items = [...form.items];
        items[i] = { ...items[i], [key]: value };
        setForm({ ...form, items });
    };

    const handleSave = async () => {
        if (!form.name) return showToast('Vui lòng nhập tên combo', 'error');
        if (!form.price || !form.originalPrice) return showToast('Vui lòng nhập giá combo và giá gốc', 'error');
        if (form.items.length === 0) return showToast('Vui lòng thêm ít nhất 1 sản phẩm', 'error');
        if (form.items.some((it) => !it.productId)) return showToast('Vui lòng chọn sản phẩm cho tất cả các dòng', 'error');
        if (Number(form.price) >= Number(form.originalPrice)) return showToast('Giá combo phải nhỏ hơn giá gốc', 'error');

        setSaving(true);
        try {
            const payload = {
                name: form.name,
                description: form.description,
                price: Number(form.price),
                originalPrice: Number(form.originalPrice),
                comboType: form.comboType,
                isAvailable: form.isAvailable,
                validFrom: form.validFrom || undefined,
                validTo: form.validTo || undefined,
                items: form.items.map((it) => ({
                    product: it.productId,
                    quantity: Number(it.quantity) || 1,
                    defaultSize: it.defaultSize || 'medium',
                    allowSizeChange: it.allowSizeChange,
                })),
            };

            let comboId;
            if (editing) {
                await axiosInstance.put(`/admin/combos/${editing._id}`, payload);
                comboId = editing._id;
                showToast('Cập nhật combo thành công!');
            } else {
                const res = await axiosInstance.post('/admin/combos', payload);
                comboId = res.data.data?._id || res.data.data?.id || res.data._id;
                showToast('Tạo combo thành công!');
            }

            // Upload ảnh nếu có chọn file mới
            if (imageFile) {
                const fd = new FormData();
                fd.append('image', imageFile);
                await axiosInstance.post(`/admin/combos/${comboId}/image`, fd, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                });
            }

            setModalOpen(false);
            fetchCombos();
        } catch (err) {
            showToast(err.response?.data?.message || 'Lỗi lưu combo', 'error');
        } finally { setSaving(false); }
    };

    const handleDelete = async () => {
        setDeleting(true);
        try {
            await axiosInstance.delete(`/admin/combos/${confirmDelete._id}`);
            showToast('Đã xoá combo');
            setConfirmDelete(null);
            fetchCombos();
        } catch { showToast('Lỗi xoá', 'error'); }
        finally { setDeleting(false); }
    };

    const handleToggle = async (combo) => {
        try {
            await axiosInstance.patch(`/admin/combos/${combo._id}/toggle`);
            showToast(`Đã ${combo.isAvailable ? 'ẩn' : 'hiện'} combo`);
            fetchCombos();
        } catch { showToast('Lỗi', 'error'); }
    };

    const columns = [
        { key: 'image', label: 'Ảnh', width: 64, render: (v, row) => (
            <div className={styles.imgCell}>
                {v ? <img src={v} alt={row.name} className={styles.thumb} />
                   : <div className={styles.noImg}>📦</div>}
            </div>
        )},
        { key: 'name', label: 'Tên combo' },
        { key: 'price', label: 'Giá combo', render: (v) => fmtPrice(v) },
        { key: 'originalPrice', label: 'Giá gốc', render: (v) => <span className={styles.strikePrice}>{fmtPrice(v)}</span> },
        { key: 'discountPercent', label: 'Giảm', render: (v) => <span className={styles.discount}>-{v}%</span> },
        { key: 'isAvailable', label: 'Trạng thái', render: (v) => <Badge value={v} label={v ? 'Hiển thị' : 'Ẩn'} /> },
        { key: '_id', label: 'Hành động', width: 180, render: (id, row) => (
            <div className={styles.actions}>
                <Button size="sm" variant="outline" onClick={() => openEdit(row)}>Sửa</Button>
                <Button size="sm" variant="ghost" onClick={() => handleToggle(row)}>{row.isAvailable ? 'Ẩn' : 'Hiện'}</Button>
                <Button size="sm" variant="danger" onClick={() => setConfirmDelete(row)}>Xoá</Button>
            </div>
        )},
    ];

    return (
        <div>
            <PageHeader title="Quản lý Combo" action={<Button onClick={openCreate}>+ Thêm combo</Button>} />
            <Table columns={columns} data={combos} loading={loading} />
            <Pagination page={page} totalPages={totalPages} onChange={(p) => { setPage(p); fetchCombos(p); }} />

            <Modal title={editing ? 'Sửa combo' : 'Thêm combo'} open={modalOpen} onClose={() => setModalOpen(false)} width={640}>

                {/* ── Ảnh combo ── */}
                <Field label="Ảnh combo">
                    <ComboImagePicker
                        existingUrl={editing?.image || null}
                        onFileChange={setImageFile}
                    />
                    <p className={styles.imgHint}>Ảnh banner hiển thị trên trang chủ</p>
                </Field>

                <Field label="Tên combo" required>
                    <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="VD: Combo Gia Đình Vui Vẻ" />
                </Field>
                <div className={styles.row2}>
                    <Field label="Giá combo (đ)" required>
                        <Input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="329000" />
                    </Field>
                    <Field label="Giá gốc (đ)" required>
                        <Input type="number" value={form.originalPrice} onChange={(e) => setForm({ ...form, originalPrice: e.target.value })} placeholder="450000" />
                    </Field>
                </div>
                <div className={styles.row2}>
                    <Field label="Loại combo">
                        <Select value={form.comboType} onChange={(e) => setForm({ ...form, comboType: e.target.value })}>
                            {COMBO_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                        </Select>
                    </Field>
                    <Field label="Hiển thị">
                        <Select value={form.isAvailable} onChange={(e) => setForm({ ...form, isAvailable: e.target.value === 'true' })}>
                            <option value="true">Hiển thị</option>
                            <option value="false">Ẩn</option>
                        </Select>
                    </Field>
                </div>
                <Field label="Mô tả">
                    <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </Field>
                <div className={styles.row2}>
                    <Field label="Hiệu lực từ">
                        <Input type="date" value={form.validFrom} onChange={(e) => setForm({ ...form, validFrom: e.target.value })} />
                    </Field>
                    <Field label="Hiệu lực đến">
                        <Input type="date" value={form.validTo} onChange={(e) => setForm({ ...form, validTo: e.target.value })} />
                    </Field>
                </div>

                {/* Items */}
                <div className={styles.itemsSection}>
                    <div className={styles.itemsHeader}>
                        <p className={styles.itemsTitle}>Sản phẩm trong combo</p>
                        <Button size="sm" variant="ghost" onClick={addItem}>+ Thêm</Button>
                    </div>
                    {form.items.map((item, i) => (
                        <div key={i} className={styles.itemRow}>
                            <Select value={item.productId} onChange={(e) => updateItem(i, 'productId', e.target.value)} style={{ flex: 2 }}>
                                <option value="">-- Chọn sản phẩm --</option>
                                {products.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
                            </Select>
                            <Input type="number" value={item.quantity} onChange={(e) => updateItem(i, 'quantity', e.target.value)} placeholder="SL" style={{ width: 60 }} />
                            <Select value={item.defaultSize} onChange={(e) => updateItem(i, 'defaultSize', e.target.value)} style={{ flex: 1 }}>
                                {['small','medium','large','family'].map((s) => <option key={s} value={s}>{s}</option>)}
                            </Select>
                            <button className={styles.removeItem} onClick={() => removeItem(i)}>✕</button>
                        </div>
                    ))}
                    {form.items.length === 0 && <p className={styles.noItems}>Chưa có sản phẩm. Bấm "+ Thêm" để thêm.</p>}
                </div>

                <div className={styles.modalFooter}>
                    <Button variant="ghost" onClick={() => setModalOpen(false)}>Huỷ</Button>
                    <Button onClick={handleSave} disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu'}</Button>
                </div>
            </Modal>

            <ConfirmDialog open={!!confirmDelete} message={`Xoá combo "${confirmDelete?.name}"?`}
                onConfirm={handleDelete} onCancel={() => setConfirmDelete(null)} loading={deleting} />
            {toast && <Toast message={toast.message} type={toast.type} onClose={() => {}} />}
        </div>
    );
}
