import { useState, useEffect } from 'react';
import {
    PageHeader, Table, Button, Modal,
    ConfirmDialog, useToast, Toast, fmtDateTime,
} from '../../components/Shared/Shared';
import axiosInstance from '../../axios/axiosInstance';
import styles from './Reviews.module.css';

const STARS = ['', '⭐', '⭐⭐', '⭐⭐⭐', '⭐⭐⭐⭐', '⭐⭐⭐⭐⭐'];

function StarDisplay({ rating }) {
    return (
        <div className={styles.starRow}>
            {[1, 2, 3, 4, 5].map((s) => (
                <span key={s} className={s <= rating ? styles.starOn : styles.starOff}>★</span>
            ))}
            <span className={styles.starNum}>({rating}/5)</span>
        </div>
    );
}

export default function Reviews() {
    const [reviews, setReviews] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [filterRating, setFilterRating] = useState('');
    const [detail, setDetail] = useState(null);
    const [confirmDelete, setConfirmDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const { toast, showToast } = useToast();

    // Lấy tất cả reviews — gọi từng product
    // Dùng endpoint admin riêng sẽ tốt hơn, nhưng hiện tại dùng endpoint public
    const fetchReviews = async () => {
        setLoading(true);
        try {
            // Lấy tất cả products trước
            const prodRes = await axiosInstance.get('/products', { params: { limit: 100 } });
            const products = prodRes.data.data || [];

            // Lấy reviews của từng product song song
            const reviewArrays = await Promise.all(
                products.map((p) =>
                    axiosInstance.get(`/reviews/${p._id}`)
                        .then((r) => (r.data.data || []).map((rv) => ({
                            ...rv,
                            productName: p.name,
                            productSlug: p.slug,
                            productId: p._id,
                        })))
                        .catch(() => [])
                )
            );

            const all = reviewArrays.flat().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            setReviews(all);
        } catch {
            showToast('Lỗi tải đánh giá', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchReviews(); }, []);

    const handleDelete = async () => {
        setDeleting(true);
        try {
            await axiosInstance.delete(`/reviews/${confirmDelete._id}`);
            showToast('Đã xóa đánh giá');
            setConfirmDelete(null);
            fetchReviews();
        } catch (err) {
            showToast(err.response?.data?.message || 'Lỗi xóa', 'error');
        } finally {
            setDeleting(false);
        }
    };

    // Filter
    const filtered = reviews.filter((r) => {
        const q = search.toLowerCase();
        const matchSearch =
            r.userName?.toLowerCase().includes(q) ||
            r.productName?.toLowerCase().includes(q) ||
            r.comment?.toLowerCase().includes(q);
        const matchRating = filterRating ? r.rating === Number(filterRating) : true;
        return matchSearch && matchRating;
    });

    // Thống kê nhanh
    const avgRating = reviews.length
        ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
        : 0;
    const countByStar = [5, 4, 3, 2, 1].map((s) => ({
        star: s,
        count: reviews.filter((r) => r.rating === s).length,
    }));

    const columns = [
        {
            key: 'userName', label: 'Người đánh giá', render: (v) => (
                <div className={styles.userCell}>
                    <div className={styles.avatar}>{v?.charAt(0).toUpperCase()}</div>
                    <span>{v}</span>
                </div>
            ),
        },
        { key: 'productName', label: 'Sản phẩm', render: (v) => <span className={styles.productName}>{v}</span> },
        { key: 'rating', label: 'Đánh giá', width: 160, render: (v) => <StarDisplay rating={v} /> },
        {
            key: 'comment', label: 'Bình luận', render: (v) => (
                <span className={styles.commentPreview}>{v}</span>
            ),
        },
        { key: 'createdAt', label: 'Thời gian', width: 140, render: (v) => fmtDateTime(v) },
        {
            key: '_id', label: 'Hành động', width: 140, render: (id, row) => (
                <div className={styles.actions}>
                    <Button size="sm" variant="outline" onClick={() => setDetail(row)}>Chi tiết</Button>
                    <Button size="sm" variant="danger" onClick={() => setConfirmDelete(row)}>Xóa</Button>
                </div>
            ),
        },
    ];

    return (
        <div>
            <PageHeader
                title="Quản lý đánh giá"
                action={<p className={styles.totalText}>Tổng: <strong>{reviews.length}</strong> đánh giá</p>}
            />

            {/* Thống kê nhanh */}
            {reviews.length > 0 && (
                <div className={styles.statsRow}>
                    <div className={styles.statBox}>
                        <p className={styles.statVal}>{avgRating} ★</p>
                        <p className={styles.statLbl}>Trung bình</p>
                    </div>
                    {countByStar.map(({ star, count }) => (
                        <div key={star} className={styles.statBox}>
                            <p className={styles.statVal}>{count}</p>
                            <p className={styles.statLbl}>{star} sao</p>
                        </div>
                    ))}
                </div>
            )}

            {/* Toolbar */}
            <div className={styles.toolbar}>
                <input
                    className={styles.search}
                    placeholder="Tìm theo tên, sản phẩm, nội dung..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
                <select
                    className={styles.filterSelect}
                    value={filterRating}
                    onChange={(e) => setFilterRating(e.target.value)}
                >
                    <option value="">Tất cả sao</option>
                    {[5, 4, 3, 2, 1].map((s) => (
                        <option key={s} value={s}>{s} sao</option>
                    ))}
                </select>
            </div>

            <Table columns={columns} data={filtered} loading={loading} />

            {/* Modal chi tiết */}
            <Modal title="Chi tiết đánh giá" open={!!detail} onClose={() => setDetail(null)} width={480}>
                {detail && (
                    <div className={styles.detailWrap}>
                        <div className={styles.detailRow}>
                            <span className={styles.detailLabel}>Người đánh giá</span>
                            <span>{detail.userName}</span>
                        </div>
                        <div className={styles.detailRow}>
                            <span className={styles.detailLabel}>Sản phẩm</span>
                            <span>{detail.productName}</span>
                        </div>
                        <div className={styles.detailRow}>
                            <span className={styles.detailLabel}>Đánh giá</span>
                            <StarDisplay rating={detail.rating} />
                        </div>
                        <div className={styles.detailRow}>
                            <span className={styles.detailLabel}>Thời gian</span>
                            <span>{fmtDateTime(detail.createdAt)}</span>
                        </div>
                        <div className={styles.detailComment}>
                            <span className={styles.detailLabel}>Bình luận</span>
                            <p className={styles.commentFull}>{detail.comment}</p>
                        </div>
                        <div className={styles.detailFooter}>
                            <Button variant="danger" onClick={() => { setDetail(null); setConfirmDelete(detail); }}>
                                Xóa đánh giá này
                            </Button>
                        </div>
                    </div>
                )}
            </Modal>

            <ConfirmDialog
                open={!!confirmDelete}
                message={`Xóa đánh giá của "${confirmDelete?.userName}" về "${confirmDelete?.productName}"?`}
                onConfirm={handleDelete}
                onCancel={() => setConfirmDelete(null)}
                loading={deleting}
            />

            {toast && <Toast message={toast.message} type={toast.type} onClose={() => {}} />}
        </div>
    );
}
