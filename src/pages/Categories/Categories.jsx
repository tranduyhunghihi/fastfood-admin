import { useState, useEffect, useRef } from 'react';
import {
    PageHeader, Table, Button, Badge, Modal, Field,
    Input, Select, Pagination, ConfirmDialog,
    useToast, Toast,
} from '../../components/Shared/Shared';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faPizzaSlice, faDrumstickBite, faCheese, faGlassWater,
    faBoxOpen, faBurger, faIceCream, faBreadSlice,
    faCookieBite, faFire, faUtensils, faStar,
    faLeaf, faFish, faBacon, faEgg, faCakeCandles,
    faMugHot, faBowlFood, faShrimp, faCarrot,
    faAppleWhole, faLemon, faBowlRice, faHotdog,
    faSeedling, faGift,
} from '@fortawesome/free-solid-svg-icons';
import axiosInstance from '../../axios/axiosInstance';
import styles from './Categories.module.css';

const ICON_MAP = {
    faPizzaSlice, faDrumstickBite, faCheese, faGlassWater,
    faBoxOpen, faBurger, faIceCream, faBreadSlice,
    faCookieBite, faFire, faUtensils, faStar,
    faLeaf, faFish, faBacon, faEgg, faCakeCandles,
    faMugHot, faBowlFood, faShrimp, faCarrot,
    faAppleWhole, faLemon, faBowlRice, faHotdog,
    faSeedling, faGift,
};

// ── Icon Picker ───────────────────────────────────────────
function IconPicker({ value, onChange }) {
    return (
        <div className={styles.iconGrid}>
            {Object.entries(ICON_MAP).map(([name, icon]) => (
                <button
                    key={name}
                    type="button"
                    title={name}
                    className={`${styles.iconGridItem} ${value === name ? styles.iconGridActive : ''}`}
                    onClick={() => onChange(name)}
                >
                    <FontAwesomeIcon icon={icon} />
                </button>
            ))}
        </div>
    );
}

const TOPPING_TYPES = [
    { value: 'meat',      label: 'Thịt' },
    { value: 'vegetable', label: 'Rau củ' },
    { value: 'cheese',    label: 'Phô mai' },
    { value: 'sauce',     label: 'Nước sốt' },
];

// ── Image picker cho category ─────────────────────────────
function CategoryImagePicker({ existingUrl, onFileChange }) {
    const [preview, setPreview] = useState(existingUrl || null);
    const inputRef = useRef();

    const handlePick = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setPreview(URL.createObjectURL(file));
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
                    <img src={preview} alt="banner" className={styles.singleImg} />
                    <button className={styles.imgRemoveBtn} onClick={handleRemove}>✕</button>
                </div>
            ) : (
                <label className={styles.imgAddBtn}>
                    <span>+</span>
                    <p>Chọn ảnh</p>
                    <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handlePick} />
                </label>
            )}
        </div>
    );
}

// ── CATEGORIES ────────────────────────────────────────────
function CategoriesTab() {
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState({ name: '', description: '', icon: 'faUtensils', order: 0 });
    const [saving, setSaving] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [uploadingId, setUploadingId] = useState(null);
    const [imageFile, setImageFile] = useState(null);
    const { toast, showToast } = useToast();

    const fetch = async () => {
        setLoading(true);
        try {
            const res = await axiosInstance.get('/admin/categories');
            setCategories(res.data.data || []);
        } catch { showToast('Lỗi tải danh mục', 'error'); }
        finally { setLoading(false); }
    };

    useEffect(() => { fetch(); }, []);

    const openCreate = () => {
        setEditing(null);
        setForm({ name: '', description: '', icon: 'faUtensils', order: 0 });
        setImageFile(null);
        setModalOpen(true);
    };

    const openEdit = (cat) => {
        setEditing(cat);
        setForm({ name: cat.name, description: cat.description || '', icon: cat.icon || 'faUtensils', order: cat.order ?? 0 });
        setImageFile(null);
        setModalOpen(true);
    };

    const handleSave = async () => {
        if (!form.name) return showToast('Vui lòng nhập tên danh mục', 'error');
        setSaving(true);
        try {
            let catId;
            if (editing) {
                await axiosInstance.put(`/admin/categories/${editing._id}`, form);
                catId = editing._id;
                showToast('Cập nhật danh mục thành công!');
            } else {
                const res = await axiosInstance.post('/admin/categories', form);
                catId = res.data.data?._id;
                showToast('Tạo danh mục thành công!');
            }
            // Upload ảnh nếu có chọn
            if (imageFile && catId) {
                const fd = new FormData();
                fd.append('image', imageFile);
                await axiosInstance.post(`/admin/categories/${catId}/image`, fd, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                });
            }
            setModalOpen(false);
            fetch();
        } catch (err) {
            showToast(err.response?.data?.message || 'Lỗi lưu danh mục', 'error');
        } finally { setSaving(false); }
    };

    const handleDelete = async () => {
        setDeleting(true);
        try {
            await axiosInstance.delete(`/admin/categories/${confirmDelete._id}`);
            showToast('Đã xoá danh mục');
            setConfirmDelete(null);
            fetch();
        } catch { showToast('Lỗi xoá', 'error'); }
        finally { setDeleting(false); }
    };

    const handleUploadImage = async (catId, file) => {
        if (!file) return;
        setUploadingId(catId);
        try {
            const fd = new FormData();
            fd.append('image', file);
            await axiosInstance.post(`/admin/categories/${catId}/image`, fd, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            showToast('Upload ảnh thành công!');
            fetch();
        } catch { showToast('Lỗi upload ảnh', 'error'); }
        finally { setUploadingId(null); }
    };

    const columns = [
        { key: 'image', label: 'Ảnh', width: 64, render: (v, row) => (
            <div className={styles.imgCell}>
                {v ? <img src={v} alt={row.name} className={styles.thumb} /> : <div className={styles.noImg}>🗂</div>}
            </div>
        )},
        { key: 'name', label: 'Tên danh mục' },
        { key: 'slug', label: 'Slug', render: (v) => <code className={styles.slug}>{v}</code> },
        { key: 'icon', label: 'Icon', width: 60, render: (v) => (
            <span className={styles.iconPreview}>
                {ICON_MAP[v] ? <FontAwesomeIcon icon={ICON_MAP[v]} /> : v}
            </span>
        )},
        { key: 'order', label: 'Thứ tự', width: 80 },
        { key: 'isActive', label: 'Trạng thái', render: (v) => <Badge value={v} label={v ? 'Hoạt động' : 'Ẩn'} /> },
        { key: '_id', label: 'Hành động', width: 200, render: (id, row) => (
            <div className={styles.actions}>
                <Button size="sm" variant="outline" onClick={() => openEdit(row)}>Sửa</Button>
                <Button size="sm" variant="danger" onClick={() => setConfirmDelete(row)}>Xoá</Button>
            </div>
        )},
    ];

    return (
        <div>
            <div className={styles.tabHeader}>
                <h2 className={styles.tabTitle}>Danh mục sản phẩm</h2>
                <Button onClick={openCreate}>+ Thêm danh mục</Button>
            </div>

            <Table columns={columns} data={categories} loading={loading} />

            <Modal title={editing ? 'Sửa danh mục' : 'Thêm danh mục'} open={modalOpen} onClose={() => setModalOpen(false)} width={480}>
                <Field label="Ảnh banner danh mục">
                    <CategoryImagePicker
                        existingUrl={editing?.image || null}
                        onFileChange={setImageFile}
                    />
                    <p className={styles.imgHint}>Hiển thị làm banner phía trên danh sách sản phẩm</p>
                </Field>
                <Field label="Tên danh mục" required>
                    <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="VD: Pizza" />
                </Field>
                <Field label="Mô tả">
                    <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Mô tả ngắn..." />
                </Field>
                <Field label="Icon" required>
                    <IconPicker value={form.icon} onChange={(name) => setForm({ ...form, icon: name })} />
                </Field>
                <Field label="Thứ tự hiển thị">
                    <Input type="number" value={form.order} onChange={(e) => setForm({ ...form, order: Number(e.target.value) })} />
                </Field>
                <div className={styles.modalFooter}>
                    <Button variant="ghost" onClick={() => setModalOpen(false)}>Huỷ</Button>
                    <Button onClick={handleSave} disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu'}</Button>
                </div>
            </Modal>

            <ConfirmDialog open={!!confirmDelete} message={`Xoá danh mục "${confirmDelete?.name}"?`}
                onConfirm={handleDelete} onCancel={() => setConfirmDelete(null)} loading={deleting} />
            {toast && <Toast message={toast.message} type={toast.type} onClose={() => {}} />}
        </div>
    );
}

// ── TOPPINGS ──────────────────────────────────────────────
function ToppingsTab() {
    const [toppings, setToppings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState({ name: '', price: '', category: 'meat', isAvailable: true });
    const [saving, setSaving] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const { toast, showToast } = useToast();

    const fetch = async () => {
        setLoading(true);
        try {
            const res = await axiosInstance.get('/admin/toppings');
            setToppings(res.data.data || []);
        } catch { showToast('Lỗi tải topping', 'error'); }
        finally { setLoading(false); }
    };

    useEffect(() => { fetch(); }, []);

    const openCreate = () => {
        setEditing(null);
        setForm({ name: '', price: '', category: 'meat', isAvailable: true });
        setModalOpen(true);
    };

    const openEdit = (t) => {
        setEditing(t);
        setForm({ name: t.name, price: t.price, category: t.category, isAvailable: t.isAvailable });
        setModalOpen(true);
    };

    const handleSave = async () => {
        if (!form.name || !form.price) return showToast('Vui lòng nhập tên và giá', 'error');
        setSaving(true);
        try {
            const payload = { ...form, price: Number(form.price) };
            if (editing) {
                await axiosInstance.put(`/admin/toppings/${editing._id}`, payload);
                showToast('Cập nhật topping thành công!');
            } else {
                await axiosInstance.post('/admin/toppings', payload);
                showToast('Tạo topping thành công!');
            }
            setModalOpen(false);
            fetch();
        } catch (err) {
            showToast(err.response?.data?.message || 'Lỗi lưu topping', 'error');
        } finally { setSaving(false); }
    };

    const handleDelete = async () => {
        setDeleting(true);
        try {
            await axiosInstance.delete(`/admin/toppings/${confirmDelete._id}`);
            showToast('Đã xoá topping');
            setConfirmDelete(null);
            fetch();
        } catch { showToast('Lỗi xoá', 'error'); }
        finally { setDeleting(false); }
    };

    const columns = [
        { key: 'name', label: 'Tên topping' },
        { key: 'price', label: 'Giá thêm', render: (v) => `${new Intl.NumberFormat('vi-VN').format(v)} đ` },
        { key: 'category', label: 'Loại', render: (v) => TOPPING_TYPES.find((t) => t.value === v)?.label || v },
        { key: 'isAvailable', label: 'Trạng thái', render: (v) => <Badge value={v} label={v ? 'Có sẵn' : 'Hết'} /> },
        { key: '_id', label: 'Hành động', width: 160, render: (id, row) => (
            <div className={styles.actions}>
                <Button size="sm" variant="outline" onClick={() => openEdit(row)}>Sửa</Button>
                <Button size="sm" variant="danger" onClick={() => setConfirmDelete(row)}>Xoá</Button>
            </div>
        )},
    ];

    return (
        <div>
            <div className={styles.tabHeader}>
                <h2 className={styles.tabTitle}>Toppings</h2>
                <Button onClick={openCreate}>+ Thêm topping</Button>
            </div>

            <Table columns={columns} data={toppings} loading={loading} />

            <Modal title={editing ? 'Sửa topping' : 'Thêm topping'} open={modalOpen} onClose={() => setModalOpen(false)} width={400}>
                <Field label="Tên topping" required>
                    <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="VD: Phô mai Mozzarella" />
                </Field>
                <Field label="Giá thêm (đ)" required>
                    <Input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="15000" />
                </Field>
                <Field label="Loại">
                    <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                        {TOPPING_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </Select>
                </Field>
                <Field label="Trạng thái">
                    <Select value={form.isAvailable} onChange={(e) => setForm({ ...form, isAvailable: e.target.value === 'true' })}>
                        <option value="true">Có sẵn</option>
                        <option value="false">Hết</option>
                    </Select>
                </Field>
                <div className={styles.modalFooter}>
                    <Button variant="ghost" onClick={() => setModalOpen(false)}>Huỷ</Button>
                    <Button onClick={handleSave} disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu'}</Button>
                </div>
            </Modal>

            <ConfirmDialog open={!!confirmDelete} message={`Xoá topping "${confirmDelete?.name}"?`}
                onConfirm={handleDelete} onCancel={() => setConfirmDelete(null)} loading={deleting} />
            {toast && <Toast message={toast.message} type={toast.type} onClose={() => {}} />}
        </div>
    );
}

// ── Main page with tabs ───────────────────────────────────
export default function Categories() {
    const [tab, setTab] = useState('categories');

    return (
        <div>
            <PageHeader title="Danh mục & Toppings" />
            <div className={styles.tabs}>
                <button className={`${styles.tab} ${tab === 'categories' ? styles.tabActive : ''}`}
                    onClick={() => setTab('categories')}>Danh mục</button>
                <button className={`${styles.tab} ${tab === 'toppings' ? styles.tabActive : ''}`}
                    onClick={() => setTab('toppings')}>Toppings</button>
            </div>
            {tab === 'categories' ? <CategoriesTab /> : <ToppingsTab />}
        </div>
    );
}
