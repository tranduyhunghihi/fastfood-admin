import { useState, useEffect, useRef } from 'react';
import { PageHeader, Badge } from '../../components/Shared/Shared';
import styles from './Chat.module.css';
import { io } from 'socket.io-client';

const SOCKET_URL = process.env.REACT_APP_API_URL
    ? process.env.REACT_APP_API_URL.replace(/\/api$/, '')
    : 'http://localhost:5000';

export default function Chat() {
    const [conversations, setConversations] = useState([]);
    const [activeSession, setActiveSession] = useState(null);
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [connected, setConnected] = useState(false);
    const socketRef = useRef(null);
    const bottomRef = useRef(null);
    const inputRef = useRef(null);

    useEffect(() => {
        const socket = io(SOCKET_URL, { transports: ['websocket', 'polling'] });
        socketRef.current = socket;

        socket.on('connect', () => {
            setConnected(true);
            socket.emit('admin:join');
            socket.emit('admin:get-conversations');
        });

        socket.on('disconnect', () => setConnected(false));

        // Danh sách conversations
        socket.on('admin:conversations', (convs) => setConversations(convs));

        // Cập nhật 1 conversation
        socket.on('admin:conversation-update', (conv) => {
            setConversations((prev) => {
                const idx = prev.findIndex((c) => c.sessionId === conv.sessionId);
                if (idx === -1) return [conv, ...prev];
                const updated = [...prev];
                updated[idx] = { ...updated[idx], ...conv };
                return updated.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
            });
        });

        // Tin nhắn mới trong conversation đang xem
        socket.on('chat:message', (msg) => {
            setMessages((prev) => [...prev, msg]);
        });

        // Lịch sử khi join conversation
        socket.on('chat:history', (history) => setMessages(history));

        // Reset unread khi đã đọc
        socket.on('admin:read', (sessionId) => {
            setConversations((prev) =>
                prev.map((c) => c.sessionId === sessionId ? { ...c, unreadByAdmin: 0 } : c)
            );
        });

        return () => socket.disconnect();
    }, []);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, [messages]);

    const handleSelectConversation = (conv) => {
        // Rời conversation cũ
        if (activeSession) {
            socketRef.current.emit('admin:leave-conversation', activeSession);
        }
        setActiveSession(conv.sessionId);
        setMessages([]);
        socketRef.current.emit('admin:join-conversation', conv.sessionId);
    };

    const sendMessage = () => {
        const content = input.trim();
        if (!content || !activeSession) return;
        setInput('');
        socketRef.current.emit('admin:message', { sessionId: activeSession, content });
        inputRef.current?.focus();
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    };

    const fmtTime = (date) =>
        new Date(date).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

    const fmtDate = (date) => {
        const d = new Date(date);
        const today = new Date();
        if (d.toDateString() === today.toDateString()) return fmtTime(date);
        return d.toLocaleDateString('vi-VN');
    };

    const activeConv = conversations.find((c) => c.sessionId === activeSession);

    return (
        <div>
            <PageHeader title="Hỗ trợ khách hàng" action={
                <span className={styles.status}>
                    {connected ? '🟢 Đang kết nối' : '🔴 Mất kết nối'}
                </span>
            } />

            <div className={styles.layout}>
                {/* Danh sách conversations */}
                <div className={styles.sidebar}>
                    <p className={styles.sidebarTitle}>Cuộc hội thoại ({conversations.length})</p>
                    {conversations.length === 0 && (
                        <p className={styles.empty}>Chưa có tin nhắn nào</p>
                    )}
                    {conversations.map((conv) => (
                        <div
                            key={conv.sessionId}
                            className={`${styles.convItem} ${activeSession === conv.sessionId ? styles.convActive : ''}`}
                            onClick={() => handleSelectConversation(conv)}
                        >
                            <div className={styles.convAvatar}>
                                {conv.customerName?.charAt(0).toUpperCase()}
                            </div>
                            <div className={styles.convInfo}>
                                <div className={styles.convTop}>
                                    <span className={styles.convName}>{conv.customerName}</span>
                                    <span className={styles.convTime}>{fmtDate(conv.updatedAt)}</span>
                                </div>
                                <div className={styles.convBottom}>
                                    <span className={styles.convLast}>{conv.lastMessage || 'Chưa có tin nhắn'}</span>
                                    {conv.unreadByAdmin > 0 && (
                                        <span className={styles.unreadBadge}>{conv.unreadByAdmin}</span>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Chat box */}
                <div className={styles.chatBox}>
                    {!activeSession ? (
                        <div className={styles.placeholder}>
                            <p>💬</p>
                            <p>Chọn một cuộc hội thoại để bắt đầu</p>
                        </div>
                    ) : (
                        <>
                            {/* Chat header */}
                            <div className={styles.chatHeader}>
                                <div className={styles.chatHeaderAvatar}>
                                    {activeConv?.customerName?.charAt(0).toUpperCase()}
                                </div>
                                <div>
                                    <p className={styles.chatHeaderName}>{activeConv?.customerName}</p>
                                    {activeConv?.customerEmail && (
                                        <p className={styles.chatHeaderEmail}>{activeConv.customerEmail}</p>
                                    )}
                                </div>
                            </div>

                            {/* Messages */}
                            <div className={styles.messages}>
                                {messages.map((msg, i) => (
                                    <div
                                        key={i}
                                        className={`${styles.msgWrap} ${msg.sender === 'admin' ? styles.msgRight : styles.msgLeft}`}
                                    >
                                        <div className={styles.msgBubble}>
                                            <p className={styles.msgContent}>{msg.content}</p>
                                            <p className={styles.msgTime}>{fmtTime(msg.createdAt)}</p>
                                        </div>
                                    </div>
                                ))}
                                <div ref={bottomRef} />
                            </div>

                            {/* Input */}
                            <div className={styles.inputArea}>
                                <textarea
                                    ref={inputRef}
                                    className={styles.inputBox}
                                    placeholder="Nhập tin nhắn... (Enter để gửi)"
                                    value={input}
                                    onChange={(e) => setInput(e.target.value)}
                                    onKeyDown={handleKeyDown}
                                    rows={1}
                                />
                                <button
                                    className={`${styles.sendBtn} ${input.trim() ? styles.sendActive : ''}`}
                                    onClick={sendMessage}
                                    disabled={!input.trim()}
                                >
                                    Gửi
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
