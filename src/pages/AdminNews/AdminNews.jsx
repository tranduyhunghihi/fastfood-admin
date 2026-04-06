import { useState, useEffect, useRef } from 'react';
import {
    PageHeader, Table, Button, Badge, Modal, Field, Input, Textarea,
    Select, ConfirmDialog, useToast, Toast, fmtDateTime,
} from '../../components/Shared/Shared';
import axiosInstance from '../../axios/axiosInstance';
import styles from './AdminNews.module.css';

const EMPTY_FORM = { title: '', summary: '', content: '', image: '', tags: '', isPublished: true, author: 'FastFoot' };

export default function AdminNews() {
    const [newsList, setNewsList] = useState([]);
    const [loading, setLoading] = useState(true);
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [saving, setSaving] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [imageFile, setImageFile] = useState(null);      // file chọn mới
    const [imagePreview, setImagePreview] = useState('');  // URL preview
    const [uploading, setUploading] = useState(false);
    const fileInputRef = useRef();
    const { toast, showToast } = useToast();

    const fetchNews = async () => {
        setLoading(true);
        try {
            const res = await axiosInstance.get('/news/admin/all');
            setNewsList(res.data.data || []);
        } catch { showToast('Lỗi tải tin tức', 'error'); }
        finally { setLoading(false); }
    };

    useEffect(() => { fetchNews(); }, []);

    const openCreate = () => {
        setEditing(null);
        setForm(EMPTY_FORM);
        setImageFile(null);
        setImagePreview('');
        setModalOpen(true);
    };

    const openEdit = (n) => {
        setEditing(n);
        setForm({ title: n.title, summary: n.summary || '', content: n.content, image: n.image || '', tags: (n.tags || []).join(', '), isPublished: n.isPublished, author: n.author || 'FastFoot' });
        setImageFile(null);
        setImagePreview(n.image || '');
        setModalOpen(true);
    };

    const handlePickImage = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setImageFile(file);
        setImagePreview(URL.createObjectURL(file));
        e.target.value = '';
    };

    const handleRemoveImage = () => {
        setImageFile(null);
        setImagePreview('');
        setForm({ ...form, image: '' });
    };

    const handleSave = async () => {
        if (!form.title.trim()) return showToast('Vui lòng nhập tiêu đề', 'error');
        if (!form.content.trim()) return showToast('Vui lòng nhập nội dung', 'error');
        setSaving(true);
        try {
            const payload = {
                ...form,
                tags: form.tags ? form.tags.split(',').map((t) => t.trim()).filter(Boolean) : [],
            };

            let newsId;
            if (editing) {
                await axiosInstance.put(`/news/admin/${editing._id}`, payload);
                newsId = editing._id;
                showToast('Cập nhật thành công!');
            } else {
                const res = await axiosInstance.post('/news/admin', payload);
                newsId = res.data.data?._id;
                showToast('Tạo tin tức thành công!');
            }

            // Upload ảnh mới nếu có chọn file
            if (imageFile && newsId) {
                setUploading(true);
                const fd = new FormData();
                fd.append('image', imageFile);
                await axiosInstance.post(`/news/admin/${newsId}/image`, fd, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                });
                setUploading(false);
            }

            setModalOpen(false);
            fetchNews();
        } catch (err) {
            showToast(err.response?.data?.message || 'Lỗi lưu', 'error');
            setUploading(false);
        } finally { setSaving(false); }
    };

    const handleDelete = async () => {
        setDeleting(true);
        try {
            await axiosInstance.delete(`/news/admin/${confirmDelete._id}`);
            showToast('Đã xóa tin tức');
            setConfirmDelete(null);
            fetchNews();
        } catch { showToast('Lỗi xóa', 'error'); }
        finally { setDeleting(false); }
    };

    const handleToggle = async (n) => {
        try {
            await axiosInstance.put(`/news/admin/${n._id}`, { isPublished: !n.isPublished });
            showToast(n.isPublished ? 'Đã ẩn tin tức' : 'Đã xuất bản');
            fetchNews();
        } catch { showToast('Lỗi cập nhật', 'error'); }
    };

    const columns = [
        { key: 'image', label: 'Ảnh', width: 70, render: (v) => v
            ? <img src={v} alt="" style={{ width: 50, height: 50, objectFit: 'cover', borderRadius: 6 }} />
            : <div style={{ width: 50, height: 50, background: '#f3f4f6', borderRadius: 6 }} />
        },
        { key: 'title', label: 'Tiêu đề', render: (v) => <span className={styles.titleCell}>{v}</span> },
        { key: 'author', label: 'Tác giả', render: (v) => v || 'FastFoot' },
        { key: 'likeCount', label: '❤️', width: 60, render: (v) => v || 0 },
        { key: 'isPublished', label: 'Trạng thái', render: (v) => <Badge value={v ? 'active' : 'inactive'} label={v ? 'Đã xuất bản' : 'Nháp'} /> },
        { key: 'createdAt', label: 'Ngày tạo', render: (v) => fmtDateTime(v) },
        { key: '_id', label: 'Hành động', width: 220, render: (id, row) => (
            <div className={styles.actions}>
                <Button size="sm" variant="outline" onClick={() => openEdit(row)}>Sửa</Button>
                <Button size="sm" variant="ghost" onClick={() => handleToggle(row)}>
                    {row.isPublished ? 'Ẩn' : 'Xuất bản'}
                </Button>
                <Button size="sm" variant="danger" onClick={() => setConfirmDelete(row)}>Xóa</Button>
            </div>
        )},
    ];

    return (
        <div>
            <PageHeader title="Quản lý tin tức" action={<Button onClick={openCreate}>+ Thêm tin tức</Button>} />
            <Table columns={columns} data={newsList} loading={loading} />

            <Modal title={editing ? 'Sửa tin tức' : 'Thêm tin tức'} open={modalOpen} onClose={() => setModalOpen(false)} width={640}>
                <Field label="Tiêu đề" required>
                    <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Tiêu đề tin tức..." />
                </Field>
                <Field label="Tóm tắt">
                    <Textarea value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} placeholder="Mô tả ngắn hiển thị ở danh sách..." rows={2} />
                </Field>
                <Field label="Nội dung" required>
                    <textarea
                        className={styles.contentArea}
                        value={form.content}
                        onChange={(e) => setForm({ ...form, content: e.target.value })}
                        placeholder="Nội dung bài viết..."
                        rows={10}
                    />
                </Field>

                {/* Ảnh đại diện — upload file */}
                <Field label="Ảnh đại diện">
                    <div className={styles.imgUploadWrap}>
                        {imagePreview ? (
                            <div className={styles.imgPreviewWrap}>
                                <img src={imagePreview} alt="preview" className={styles.imgPreview} />
                                <button className={styles.imgRemoveBtn} onClick={handleRemoveImage}>✕</button>
                            </div>
                        ) : (
                            <label className={styles.imgPickLabel}>
                                <span className={styles.imgPickIcon}>🖼</span>
                                <span>Chọn ảnh</span>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/*"
                                    style={{ display: 'none' }}
                                    onChange={handlePickImage}
                                />
                            </label>
                        )}
                    </div>
                    {uploading && <p className={styles.uploadingText}>Đang upload ảnh...</p>}
                </Field>

                <Field label="Tags (phân cách bằng dấu phẩy)">
                    <Input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="khuyến mãi, pizza, mới" />
                </Field>
                <div className={styles.row2}>
                    <Field label="Tác giả">
                        <Input value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} placeholder="FastFoot" />
                    </Field>
                    <Field label="Trạng thái">
                        <Select value={form.isPublished} onChange={(e) => setForm({ ...form, isPublished: e.target.value === 'true' })}>
                            <option value="true">Xuất bản</option>
                            <option value="false">Nháp</option>
                        </Select>
                    </Field>
                </div>
                <div className={styles.footer}>
                    <Button variant="ghost" onClick={() => setModalOpen(false)}>Huỷ</Button>
                    <Button onClick={handleSave} disabled={saving || uploading}>
                        {saving ? 'Đang lưu...' : uploading ? 'Đang upload ảnh...' : 'Lưu'}
                    </Button>
                </div>
            </Modal>

            <ConfirmDialog open={!!confirmDelete} message={`Xóa tin tức "${confirmDelete?.title}"?`}
                onConfirm={handleDelete} onCancel={() => setConfirmDelete(null)} loading={deleting} />
            {toast && <Toast message={toast.message} type={toast.type} onClose={() => {}} />}
        </div>
    );
}