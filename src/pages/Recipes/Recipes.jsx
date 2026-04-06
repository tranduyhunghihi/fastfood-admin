import { useState, useEffect } from 'react';
import { PageHeader, Table, Button, Modal, Field, Input, useToast, Toast } from '../../components/Shared/Shared';
import axiosInstance from '../../axios/axiosInstance';
import styles from './Recipes.module.css';

const fmtPrice = (v) => new Intl.NumberFormat('vi-VN').format(v ?? 0) + ' đ';

export default function Recipes() {
    const [recipes, setRecipes] = useState([]);
    const [products, setProducts] = useState([]);
    const [ingredients, setIngredients] = useState([]);
    const [loading, setLoading] = useState(true);
    const [modalOpen, setModalOpen] = useState(false);
    const [selectedProduct, setSelectedProduct] = useState('');
    const [recipeItems, setRecipeItems] = useState([{ ingredient: '', quantity: '' }]);
    const [notes, setNotes] = useState('');
    const [saving, setSaving] = useState(false);
    const { toast, showToast } = useToast();

    const fetchData = async () => {
        setLoading(true);
        try {
            const [r1, r2, r3] = await Promise.all([
                axiosInstance.get('/inventory/recipes/list'),
                axiosInstance.get('/admin/products', { params: { limit: 100 } }),
                axiosInstance.get('/inventory/ingredients'),
            ]);
            setRecipes(r1.data.data || []);
            setProducts(r2.data.data || []);
            setIngredients(r3.data.data || []);
        } catch { showToast('Lỗi tải dữ liệu', 'error'); }
        finally { setLoading(false); }
    };

    useEffect(() => { fetchData(); }, []);

    const openCreate = () => {
        setSelectedProduct('');
        setRecipeItems([{ ingredient: '', quantity: '' }]);
        setNotes('');
        setModalOpen(true);
    };

    const openEdit = (recipe) => {
        setSelectedProduct(recipe.product?._id || '');
        setRecipeItems(
            (recipe.ingredients || []).length > 0
                ? (recipe.ingredients || []).map(ri => ({
                    ingredient: ri.ingredient?._id || ri.ingredient || '',
                    quantity: ri.quantity || '',
                }))
                : [{ ingredient: '', quantity: '' }]
        );
        setNotes(recipe.notes || '');
        setModalOpen(true);
    };

    const addItem = () => setRecipeItems([...recipeItems, { ingredient: '', quantity: '' }]);
    const removeItem = (i) => setRecipeItems(recipeItems.filter((_, idx) => idx !== i));
    const updateItem = (i, field, val) => {
        const updated = [...recipeItems];
        updated[i] = { ...updated[i], [field]: val };
        setRecipeItems(updated);
    };

    const handleSave = async () => {
        if (!selectedProduct) return showToast('Vui lòng chọn sản phẩm', 'error');
        const validItems = recipeItems.filter(ri => ri.ingredient && ri.quantity > 0);
        if (!validItems.length) return showToast('Vui lòng thêm ít nhất 1 nguyên liệu', 'error');
        setSaving(true);
        try {
            await axiosInstance.put(`/inventory/recipes/by-product/${selectedProduct}`, {
                ingredients: validItems.map(ri => ({ ingredient: ri.ingredient, quantity: Number(ri.quantity) })),
                notes,
            });
            showToast('Lưu công thức thành công!');
            setModalOpen(false);
            fetchData();
        } catch (e) { showToast(e.response?.data?.message || 'Lỗi', 'error'); }
        finally { setSaving(false); }
    };

    const handleDelete = async (id) => {
        console.log('DELETE RECIPE id:', id, typeof id);
        if (!window.confirm('Xóa công thức này?')) return;
        try { await axiosInstance.delete(`/inventory/recipes/remove/${id}`); showToast('Đã xóa'); fetchData(); }
        catch { showToast('Lỗi xóa', 'error'); }
    };

    // Tính chi phí nguyên liệu của công thức
    const calcCost = (recipe) => (recipe.ingredients || []).reduce((s, ri) => {
        const cost = ri?.ingredient?.costPerUnit || 0;
        return s + cost * (ri?.quantity || 0);
    }, 0);

    const columns = [
        { key: 'product', label: 'Sản phẩm', render: (v) => (
            <div className={styles.productCell}>
                {v?.images?.[0] && <img src={v.images[0]} alt={v?.name} className={styles.productImg} />}
                <div>
                    <p style={{ fontWeight: 600, fontSize: 13 }}>{v?.name || '—'}</p>
                    <p style={{ fontSize: 11, color: 'var(--text-3)' }}>Giá bán: {fmtPrice(v?.basePrice)}</p>
                </div>
            </div>
        )},
        { key: 'ingredients', label: 'Nguyên liệu', render: (v) => (
            <div className={styles.ingList}>
                {(v || []).map((ri, i) => (
                    <span key={i} className={styles.ingChip}>
                        {ri?.ingredient?.name || '?'}: {ri?.quantity}{ri?.ingredient?.unit || ''}
                    </span>
                ))}
            </div>
        )},
        { key: 'recipeCost', label: 'Chi phí NL', render: (_, row) => (
            <span style={{ color: '#c8102e', fontWeight: 700 }}>{fmtPrice(calcCost(row))}</span>
        )},
        { key: 'margin', label: 'Biên lợi nhuận', render: (_, row) => {
            const cost = calcCost(row);
            const price = row.product?.basePrice || 0;
            const margin = price > 0 ? Math.round(((price - cost) / price) * 100) : 0;
            return <span style={{ color: margin >= 0 ? '#16a34a' : '#c8102e', fontWeight: 700 }}>{margin}%</span>;
        }},
        { key: 'updatedAt', label: 'Cập nhật', render: (v) => v ? new Date(v).toLocaleDateString('vi-VN') : '—' },
        { key: 'actions', label: 'Hành động', width: 140, render: (_, row) => (
            <div className={styles.actions}>
                <Button size="sm" variant="outline" onClick={() => openEdit(row)}>Sửa</Button>
                <Button size="sm" variant="danger" onClick={() => handleDelete(row._id)}>Xóa</Button>
            </div>
        )},
    ];

    return (
        <div>
            <PageHeader title="Công thức món ăn" action={<Button onClick={openCreate}>+ Thêm công thức</Button>} />
            <Table columns={columns} data={recipes} loading={loading} />

            <Modal title="Công thức món ăn" open={modalOpen} onClose={() => setModalOpen(false)} width={560}>
                <Field label="Sản phẩm" required>
                    <select className={styles.select} value={selectedProduct} onChange={(e) => setSelectedProduct(e.target.value)}>
                        <option value="">-- Chọn sản phẩm --</option>
                        {products.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
                    </select>
                </Field>

                <Field label="Nguyên liệu cần">
                    <div className={styles.ingPicker}>
                        {recipeItems.map((item, i) => (
                            <div key={i} className={styles.ingRow}>
                                <select className={styles.ingSelect} value={item.ingredient} onChange={(e) => updateItem(i, 'ingredient', e.target.value)}>
                                    <option value="">-- Chọn nguyên liệu --</option>
                                    {ingredients.map(ing => <option key={ing._id} value={ing._id}>{ing.name} ({ing.unit})</option>)}
                                </select>
                                <input
                                    type="number" min="0"
                                    className={styles.ingQty}
                                    placeholder="Số lượng"
                                    value={item.quantity}
                                    onChange={(e) => updateItem(i, 'quantity', e.target.value)}
                                />
                                <span className={styles.ingUnit}>
                                    {ingredients.find(ing => ing._id === item.ingredient)?.unit || ''}
                                </span>
                                {recipeItems.length > 1 && (
                                    <button className={styles.ingRemove} onClick={() => removeItem(i)}>✕</button>
                                )}
                            </div>
                        ))}
                        <button className={styles.addIngBtn} onClick={addItem}>+ Thêm nguyên liệu</button>
                    </div>
                </Field>

                <Field label="Ghi chú công thức">
                    <input className={styles.notesInput} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Hướng dẫn, lưu ý..." />
                </Field>

                <div className={styles.footer}>
                    <Button variant="ghost" onClick={() => setModalOpen(false)}>Huỷ</Button>
                    <Button onClick={handleSave} disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu công thức'}</Button>
                </div>
            </Modal>

            {toast && <Toast message={toast.message} type={toast.type} onClose={() => {}} />}
        </div>
    );
}
