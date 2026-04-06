import { useState, useEffect, useRef } from 'react';
import {
    PageHeader, Table, Button, Badge, Modal, Field,
    Input, Select, Textarea, Pagination, ConfirmDialog,
    useToast, Toast, fmtPrice,
} from '../../components/Shared/Shared';
import axiosInstance from '../../axios/axiosInstance';
import styles from './Products.module.css';

const SIZE_OPTIONS = ['small', 'medium', 'large', 'family'];

const EMPTY_FORM = {
    name: '', description: '', category: '',
    basePrice: '', isAvailable: true, isPromotion: false, promotionPrice: '',
    tags: '',
    availableToppings: [], // [{ topping: id, additionalPrice: '' }]
    sizes: SIZE_OPTIONS.map((s) => ({ size: s, price: '', additionalPrice: '' })),
};

// ── Image uploader component dùng trong modal ──
function ImageUploader({ existingImages = [], onFilesChange, onDeleteExisting }) {
    const [previews, setPreviews] = useState([]); // { url, file }
    const inputRef = useRef();

    const handlePick = (e) => {
        const files = Array.from(e.target.files);
        const newPreviews = files.map((file) => ({
            url: URL.createObjectURL(file),
            file,
        }));
        const merged = [...previews, ...newPreviews];
        setPreviews(merged);
        onFilesChange(merged.map((p) => p.file));
        e.target.value = '';
    };

    const removePreview = (index) => {
        const updated = previews.filter((_, i) => i !== index);
        setPreviews(updated);
        onFilesChange(updated.map((p) => p.file));
    };

    return (
        <div className={styles.imgUploader}>
            {/* Ảnh đã có (khi edit) */}
            {existingImages.map((url, i) => (
                <div key={url} className={styles.imgThumbWrap}>
                    <img src={url} alt={`img-${i}`} className={styles.imgThumb} />
                    <button className={styles.imgRemove} onClick={() => onDeleteExisting(url)}>✕</button>
                    {i === 0 && <span className={styles.imgPrimary}>Chính</span>}
                </div>
            ))}

            {/* Preview ảnh mới chọn */}
            {previews.map((p, i) => (
                <div key={p.url} className={styles.imgThumbWrap}>
                    <img src={p.url} alt={`preview-${i}`} className={styles.imgThumb} />
                    <button className={styles.imgRemove} onClick={() => removePreview(i)}>✕</button>
                    <span className={styles.imgNew}>Mới</span>
                </div>
            ))}

            {/* Nút thêm ảnh */}
            <label className={styles.imgAdd}>
                <span>+</span>
                <p>Thêm ảnh</p>
                <input
                    type="file"
                    accept="image/*"
                    multiple
                    style={{ display: 'none' }}
                    onChange={handlePick}
                />
            </label>
        </div>
    );
}

export default function Products() {
    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [toppings, setToppings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [search, setSearch] = useState('');

    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [newImageFiles, setNewImageFiles] = useState([]);
    const [existingImages, setExistingImages] = useState([]);
    const [saving, setSaving] = useState(false);

    const [confirmDelete, setConfirmDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [uploadingId, setUploadingId] = useState(null);

    const { toast, showToast } = useToast();

    const fetchProducts = async (p = page, q = search) => {
        setLoading(true);
        try {
            const res = await axiosInstance.get('/admin/products', {
                params: { page: p, limit: 10, search: q || undefined },
            });
            setProducts(res.data.data || []);
            setTotalPages(res.data.totalPages || 1);
        } catch { showToast('Lỗi tải sản phẩm', 'error'); }
        finally { setLoading(false); }
    };

    useEffect(() => {
        axiosInstance.get('/admin/categories').then((r) => setCategories(r.data.data || []));
        axiosInstance.get('/admin/toppings').then((r) => setToppings(r.data.data || []));
        fetchProducts();
    }, []);

    const openCreate = () => {
        setEditing(null);
        setForm(EMPTY_FORM);
        setNewImageFiles([]);
        setExistingImages([]);
        setModalOpen(true);
    };

    const openEdit = (product) => {
        setEditing(product);
        setForm({
            name: product.name,
            description: product.description || '',
            category: product.category?._id || product.category || '',
            basePrice: product.basePrice,
            isAvailable: product.isAvailable,
            isPromotion: product.isPromotion,
            promotionPrice: product.promotionPrice || '',
            tags: (product.tags || []).join(', '),
            availableToppings: (product.availableToppings || []).map((at) => ({
                topping: at.topping?._id || at.topping,
                additionalPrice: at.additionalPrice || 0,
            })),
            sizes: SIZE_OPTIONS.map((s) => {
                const found = product.sizes?.find((x) => x.size === s);
                return { size: s, price: found?.price || '', additionalPrice: found?.additionalPrice || '' };
            }),
        });
        setExistingImages(product.images || []);
        setNewImageFiles([]);
        setModalOpen(true);
    };

    const handleSave = async () => {
        if (!form.name || !form.category || !form.basePrice) {
            return showToast('Vui lòng điền tên, danh mục và giá cơ bản', 'error');
        }
        setSaving(true);
        try {
            const payload = {
                ...form,
                basePrice: Number(form.basePrice),
                promotionPrice: form.promotionPrice ? Number(form.promotionPrice) : undefined,
                tags: form.tags ? form.tags.split(',').map((t) => t.trim()).filter(Boolean) : [],
                availableToppings: form.availableToppings
                    .filter((at) => at.topping)
                    .map((at) => ({ topping: at.topping, additionalPrice: Number(at.additionalPrice) || 0 })),
                sizes: form.sizes.filter((s) => s.price || s.additionalPrice).map((s) => ({
                    size: s.size,
                    price: s.price ? Number(s.price) : undefined,
                    additionalPrice: s.additionalPrice ? Number(s.additionalPrice) : 0,
                })),
            };

            let productId;

            if (editing) {
                // Cập nhật info
                await axiosInstance.put(`/admin/products/${editing._id}`, payload);
                productId = editing._id;
                showToast('Cập nhật sản phẩm thành công!');
            } else {
                // Tạo mới
                const res = await axiosInstance.post('/admin/products', payload);
                console.log('createProduct response:', JSON.stringify(res.data));
                productId = res.data?.data?._id
                    || res.data?.data?.id
                    || res.data?._id
                    || res.data?.id;
                console.log('productId:', productId);
                showToast('Tạo sản phẩm thành công!');
            }

            // Upload ảnh mới nếu có
            if (newImageFiles.length > 0) {
                if (!productId) {
                    console.error('productId undefined, bỏ qua upload ảnh');
                    showToast('Sản phẩm đã lưu nhưng không upload được ảnh (thiếu ID)', 'error');
                } else {
                    const fd = new FormData();
                    newImageFiles.forEach((f) => fd.append('images', f));
                    await axiosInstance.post(`/admin/products/${productId}/images`, fd, {
                        headers: { 'Content-Type': 'multipart/form-data' },
                    });
                }
            }

            setModalOpen(false);
            fetchProducts();
        } catch (err) {
            showToast(err.response?.data?.message || 'Lỗi lưu sản phẩm', 'error');
        } finally { setSaving(false); }
    };

    const handleDeleteExistingImage = async (imageUrl) => {
        if (!editing) return;
        try {
            await axiosInstance.delete(`/admin/products/${editing._id}/images`, {
                data: { imageUrl },
            });
            setExistingImages((prev) => prev.filter((u) => u !== imageUrl));
            showToast('Đã xoá ảnh');
        } catch { showToast('Lỗi xoá ảnh', 'error'); }
    };

    const handleToggle = async (product) => {
        try {
            await axiosInstance.patch(`/admin/products/${product._id}/toggle`);
            showToast(`Đã ${product.isAvailable ? 'ẩn' : 'hiện'} sản phẩm`);
            fetchProducts();
        } catch { showToast('Lỗi', 'error'); }
    };

    const handleDelete = async () => {
        setDeleting(true);
        try {
            await axiosInstance.delete(`/admin/products/${confirmDelete._id}`);
            showToast('Đã xoá sản phẩm');
            setConfirmDelete(null);
            fetchProducts();
        } catch { showToast('Lỗi xoá', 'error'); }
        finally { setDeleting(false); }
    };

    const columns = [
        {
            key: 'images', label: 'Ảnh', width: 64,
            render: (v, row) => (
                <div className={styles.imgCell}>
                    {v?.[0]
                        ? <img src={v[0]} alt={row.name} className={styles.thumb} />
                        : <div className={styles.noImg}>?</div>}
                </div>
            ),
        },
        { key: 'name', label: 'Tên sản phẩm' },
        { key: 'category', label: 'Danh mục', render: (v) => v?.name || '—' },
        { key: 'basePrice', label: 'Giá', render: (v) => fmtPrice(v) },
        { key: 'isAvailable', label: 'Trạng thái', render: (v) => <Badge value={v} label={v ? 'Hiển thị' : 'Ẩn'} /> },
        {
            key: '_id', label: 'Hành động', width: 180,
            render: (id, row) => (
                <div className={styles.actions}>
                    <Button size="sm" variant="outline" onClick={() => openEdit(row)}>Sửa</Button>
                    <Button size="sm" variant="ghost" onClick={() => handleToggle(row)}>
                        {row.isAvailable ? 'Ẩn' : 'Hiện'}
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => setConfirmDelete(row)}>Xoá</Button>
                </div>
            ),
        },
    ];

    return (
        <div>
            <PageHeader
                title="Quản lý sản phẩm"
                action={<Button onClick={openCreate}>+ Thêm sản phẩm</Button>}
            />

            <div className={styles.toolbar}>
                <input
                    className={styles.search}
                    placeholder="Tìm theo tên..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { setPage(1); fetchProducts(1, search); } }}
                />
                <Button variant="ghost" onClick={() => { setPage(1); fetchProducts(1, search); }}>Tìm</Button>
            </div>

            <Table columns={columns} data={products} loading={loading} />
            <Pagination page={page} totalPages={totalPages} onChange={(p) => { setPage(p); fetchProducts(p); }} />

            {/* Modal thêm / sửa */}
            <Modal title={editing ? 'Sửa sản phẩm' : 'Thêm sản phẩm'} open={modalOpen} onClose={() => setModalOpen(false)} width={620}>

                {/* ── Ảnh sản phẩm ── */}
                <Field label="Ảnh sản phẩm">
                    <ImageUploader
                        existingImages={existingImages}
                        onFilesChange={setNewImageFiles}
                        onDeleteExisting={handleDeleteExistingImage}
                    />
                    <p className={styles.imgHint}>Ảnh đầu tiên sẽ là ảnh đại diện. Tối đa 5 ảnh.</p>
                </Field>

                <Field label="Tên sản phẩm" required>
                    <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="VD: Pizza Hải Sản" />
                </Field>
                <Field label="Danh mục" required>
                    <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                        <option value="">-- Chọn danh mục --</option>
                        {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                    </Select>
                </Field>
                <div className={styles.row2}>
                    <Field label="Giá cơ bản (đ)" required>
                        <Input type="number" value={form.basePrice} onChange={(e) => setForm({ ...form, basePrice: e.target.value })} placeholder="99000" />
                    </Field>
                    <Field label="Giá khuyến mãi (đ)">
                        <Input type="number" value={form.promotionPrice} onChange={(e) => setForm({ ...form, promotionPrice: e.target.value })} placeholder="Để trống nếu không KM" />
                    </Field>
                </div>
                <Field label="Mô tả">
                    <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Mô tả sản phẩm..." />
                </Field>
                <Field label="Tags (phân cách bằng dấu phẩy)">
                    <Input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="mới, hot, bestseller" />
                </Field>

                {/* Size pricing */}
                <div className={styles.sizeSection}>
                    <p className={styles.sizeTitle}>Giá theo size (để trống nếu không áp dụng)</p>
                    {form.sizes.map((s, i) => (
                        <div key={s.size} className={styles.sizeRow}>
                            <span className={styles.sizeLabel}>{s.size}</span>
                            <Input type="number" placeholder="Giá cố định" value={s.price}
                                onChange={(e) => {
                                    const sizes = [...form.sizes];
                                    sizes[i] = { ...sizes[i], price: e.target.value };
                                    setForm({ ...form, sizes });
                                }} />
                            <Input type="number" placeholder="Giá thêm" value={s.additionalPrice}
                                onChange={(e) => {
                                    const sizes = [...form.sizes];
                                    sizes[i] = { ...sizes[i], additionalPrice: e.target.value };
                                    setForm({ ...form, sizes });
                                }} />
                        </div>
                    ))}
                </div>

                <div className={styles.row2}>
                    <Field label="Hiển thị">
                        <Select value={form.isAvailable} onChange={(e) => setForm({ ...form, isAvailable: e.target.value === 'true' })}>
                            <option value="true">Hiển thị</option>
                            <option value="false">Ẩn</option>
                        </Select>
                    </Field>
                    <Field label="Khuyến mãi">
                        <Select value={form.isPromotion} onChange={(e) => setForm({ ...form, isPromotion: e.target.value === 'true' })}>
                            <option value="false">Không</option>
                            <option value="true">Có</option>
                        </Select>
                    </Field>
                </div>

                {/* Toppings */}
                <Field label="Toppings có thể thêm">
                    <div className={styles.toppingPicker}>
                        {toppings.filter((t) => t.isAvailable).map((t) => {
                            const selected = form.availableToppings.find((at) => at.topping === t._id);
                            return (
                                <div key={t._id} className={`${styles.toppingItem} ${selected ? styles.toppingSelected : ''}`}>
                                    <label className={styles.toppingCheck}>
                                        <input
                                            type="checkbox"
                                            checked={!!selected}
                                            onChange={(e) => {
                                                if (e.target.checked) {
                                                    setForm({ ...form, availableToppings: [...form.availableToppings, { topping: t._id, additionalPrice: t.price }] });
                                                } else {
                                                    setForm({ ...form, availableToppings: form.availableToppings.filter((at) => at.topping !== t._id) });
                                                }
                                            }}
                                        />
                                        <span className={styles.toppingName}>{t.name}</span>
                                    </label>
                                    {selected && (
                                        <div className={styles.toppingPrice}>
                                            <span>+</span>
                                            <input
                                                type="number"
                                                className={styles.toppingPriceInput}
                                                value={selected.additionalPrice}
                                                onChange={(e) => {
                                                    setForm({
                                                        ...form,
                                                        availableToppings: form.availableToppings.map((at) =>
                                                            at.topping === t._id ? { ...at, additionalPrice: e.target.value } : at
                                                        ),
                                                    });
                                                }}
                                                placeholder="Giá thêm"
                                            />
                                            <span>đ</span>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                        {toppings.filter((t) => t.isAvailable).length === 0 && (
                            <p className={styles.toppingEmpty}>Chưa có topping nào. Tạo topping trong mục Danh mục &amp; Toppings.</p>
                        )}
                    </div>
                </Field>

                <div className={styles.modalFooter}>
                    <Button variant="ghost" onClick={() => setModalOpen(false)}>Huỷ</Button>
                    <Button onClick={handleSave} disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu'}</Button>
                </div>
            </Modal>

            <ConfirmDialog
                open={!!confirmDelete}
                message={`Xoá sản phẩm "${confirmDelete?.name}"? Hành động này không thể hoàn tác.`}
                onConfirm={handleDelete}
                onCancel={() => setConfirmDelete(null)}
                loading={deleting}
            />

            {toast && <Toast message={toast.message} type={toast.type} onClose={() => {}} />}
        </div>
    );
}
