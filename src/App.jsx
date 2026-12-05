import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Coffee,
  Edit3,
  ImageOff,
  Loader2,
  Lock,
  MailOpen,
  MapPin,
  RefreshCw,
  Send,
  Sparkles,
} from 'lucide-react';
import { CAFES } from './data/cafes';
import { getCafeChoices, saveCafeChoice } from './firebase';

const ADMIN_PASSWORD = 'khanh123';

const PARTICLES = [
  { top: '12%', left: '14%', size: 10, color: '#ff5e7e', delay: '0s' },
  { top: '22%', left: '84%', size: 14, color: '#ff9a44', delay: '1.2s' },
  { top: '68%', left: '10%', size: 12, color: '#00c9a7', delay: '2.1s' },
  { top: '76%', left: '88%', size: 9, color: '#ffd166', delay: '0.8s' },
  { top: '42%', left: '6%', size: 8, color: '#a29bfe', delay: '3s' },
  { top: '15%', left: '52%', size: 11, color: '#00c9a7', delay: '1.7s' },
  { top: '85%', left: '46%', size: 13, color: '#ff5e7e', delay: '2.6s' },
];

function formatDateTime(isoString) {
  if (!isoString) return 'Không rõ thời gian';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Không rõ thời gian';
  return date.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function BackgroundEffects() {
  return (
    <>
      <div className="bg-orbs" aria-hidden="true">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="orb orb-3" />
        <div className="orb orb-4" />
      </div>
      <div className="floating-particles" aria-hidden="true">
        {PARTICLES.map((p, idx) => (
          <span
            key={idx}
            className="particle"
            style={{
              top: p.top,
              left: p.left,
              width: p.size,
              height: p.size,
              backgroundColor: p.color,
              animationDelay: p.delay,
              boxShadow: `0 0 12px ${p.color}`,
            }}
          />
        ))}
      </div>
    </>
  );
}

function CafeCard({ cafe, isSelected, onSelect }) {
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [brokenImages, setBrokenImages] = useState({});

  const currentSrc = cafe.images[activeImgIdx];
  const isCurrentBroken = brokenImages[activeImgIdx];

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(cafe.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(cafe.id);
        }
      }}
      className={`cafe-card ${isSelected ? 'cafe-card--selected' : ''}`}
    >
      <div className="cafe-gallery">
        {isCurrentBroken ? (
          <div className="cafe-img-fallback">
            <ImageOff size={24} />
            <span>Không tải được ảnh</span>
          </div>
        ) : (
          <img
            src={currentSrc}
            alt={`${cafe.name} - ảnh ${activeImgIdx + 1}`}
            className="cafe-main-img"
            referrerPolicy="no-referrer"
            onError={() =>
              setBrokenImages((prev) => ({ ...prev, [activeImgIdx]: true }))
            }
          />
        )}

        {isSelected && (
          <span className="cafe-selected-pill">
            <Check size={14} /> Đã chọn
          </span>
        )}

        <span className="cafe-travel-pill">
          <Clock size={13} /> {cafe.travelTime}
        </span>
      </div>

      <div className="cafe-thumbs">
        {cafe.images.map((imgUrl, idx) => (
          <button
            key={imgUrl}
            type="button"
            className={`cafe-thumb-btn ${
              idx === activeImgIdx ? 'cafe-thumb-btn--active' : ''
            }`}
            onClick={(e) => {
              e.stopPropagation();
              setActiveImgIdx(idx);
            }}
            aria-label={`Xem ảnh ${idx + 1} của ${cafe.name}`}
          >
            <img
              src={imgUrl}
              alt=""
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.style.opacity = '0.25';
              }}
            />
          </button>
        ))}
      </div>

      <div className="cafe-body">
        <h3 className="cafe-name">{cafe.name}</h3>
        <div className="cafe-subtitle">{cafe.subtitle}</div>
        <p className="cafe-desc">{cafe.description}</p>
        <div className="cafe-tags">
          {cafe.highlights.map((item) => (
            <span key={item} className="cafe-tag">
              {item}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [step, setStep] = useState('envelope'); // 'envelope' | 'letter' | 'choose' | 'done' | 'history'
  const [isOpeningEnvelope, setIsOpeningEnvelope] = useState(false);
  const [selectedCafeId, setSelectedCafeId] = useState(null); // cafe.id | 'custom'
  const [customName, setCustomName] = useState('');
  const [note, setNote] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [syncStatus, setSyncStatus] = useState('synced'); // 'syncing' | 'synced' | 'error'

  // Password gate & history state
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [choicesHistory, setChoicesHistory] = useState([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  const selectedCafe = CAFES.find((c) => c.id === selectedCafeId) || null;
  const isCustom = selectedCafeId === 'custom';

  const handleOpenEnvelope = () => {
    if (isOpeningEnvelope) return;
    setIsOpeningEnvelope(true);
    setTimeout(() => {
      setStep('letter');
      setIsOpeningEnvelope(false);
    }, 550);
  };

  const loadHistory = async () => {
    setIsLoadingHistory(true);
    try {
      const list = await getCafeChoices();
      setChoicesHistory(list);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (passwordInput.trim() !== ADMIN_PASSWORD) {
      setPasswordError('Sai mật khẩu rồi!');
      return;
    }
    setPasswordError('');
    setPasswordInput('');
    setStep('history');
    await loadHistory();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!selectedCafeId) {
      setErrorMsg('Onnnn chọn 1 trong 3 quán hoặc tự nhập quán muốn đi nhé!');
      return;
    }

    if (isCustom && !customName.trim()) {
      setErrorMsg('Điền tên quán bạn muốn đi vào ô bên trên nha!');
      return;
    }

    const payload = isCustom
      ? {
          selectionType: 'custom',
          cafeId: 'custom',
          cafeName: customName.trim(),
          travelTime: 'Theo quán bạn chọn',
          note: note.trim(),
        }
      : {
          selectionType: 'preset',
          cafeId: selectedCafe.id,
          cafeName: selectedCafe.name,
          travelTime: selectedCafe.travelTime,
          note: note.trim(),
        };

    setErrorMsg('');
    setSyncStatus('syncing');
    setStep('done');

    // Gửi lên Firestore chạy ngầm để người dùng chuyển màn hình ngay lập tức (0ms)
    saveCafeChoice(payload)
      .then(() => {
        setSyncStatus('synced');
      })
      .catch((err) => {
        console.error('Firestore save error:', err);
        setSyncStatus('error');
      });
  };

  if (step === 'envelope') {
    return (
      <main className="app-shell">
        <BackgroundEffects />
        <div className="container container--narrow fade-up">
          <div className="envelope-stage">
            <div className="envelope-kicker">
              <Sparkles size={15} />
              <span>Bạn có một bức thư mới • 13/05/2026</span>
            </div>

            <div
              role="button"
              tabIndex={0}
              onClick={handleOpenEnvelope}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleOpenEnvelope();
                }
              }}
              className={`envelope-wrapper ${
                isOpeningEnvelope ? 'envelope-wrapper--opening' : ''
              }`}
              aria-label="Mở bức thư gửi Trần Ngọc Oanh"
            >
              <div className="envelope-wings" />
              <div className="envelope-body">
                <div className="envelope-flap" />
                <div className="envelope-seal">
                  <MailOpen size={24} />
                </div>
                <div className="envelope-label">Gửi Trần Ngọc Oanh</div>
                <div className="envelope-sub">Từ: Khanh Ng</div>
              </div>
            </div>

            <p className="envelope-hint">
              Bấm vào phong thư đang bay để mở ra xem nha!
            </p>

            <button
              type="button"
              className="btn-primary"
              onClick={handleOpenEnvelope}
            >
              <MailOpen size={18} />
              <span>Mở thư ngay</span>
            </button>

            <form onSubmit={handlePasswordSubmit} className="admin-gate">
              <div className="admin-gate-label">
                <Lock size={13} />
                <span>Dành cho Khanh Ng xem quán đã chọn</span>
              </div>
              <div className="admin-gate-row">
                <input
                  type="password"
                  className="admin-gate-input"
                  placeholder="Nhập mật khẩu..."
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    setPasswordError('');
                  }}
                />
                <button type="submit" className="admin-gate-btn">
                  Xem
                </button>
              </div>
              {passwordError && (
                <div className="admin-gate-error">{passwordError}</div>
              )}
            </form>
          </div>
        </div>
      </main>
    );
  }

  if (step === 'history') {
    return (
      <main className="app-shell">
        <BackgroundEffects />
        <div className="container container--narrow fade-up">
          <section className="history-card">
            <div className="page-header-top" style={{ marginBottom: 14 }}>
              <button
                type="button"
                className="btn-ghost btn-ghost--dark"
                onClick={() => setStep('envelope')}
              >
                <ArrowLeft size={16} />
                <span>Về trang chủ</span>
              </button>

              <button
                type="button"
                className="btn-ghost btn-ghost--dark"
                onClick={loadHistory}
                disabled={isLoadingHistory}
              >
                <RefreshCw
                  size={15}
                  className={isLoadingHistory ? 'spin' : ''}
                />
                <span>Làm mới</span>
              </button>
            </div>

            <h1 className="done-title" style={{ textAlign: 'left', marginBottom: 6 }}>
              Lịch sử Onnnn đã chọn quán
            </h1>
            <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: '0.95rem' }}>
              Tổng cộng có <strong>{choicesHistory.length}</strong> lần gửi (xếp từ mới nhất đến cũ nhất).
            </p>

            {isLoadingHistory ? (
              <div style={{ padding: '32px 0', textAlign: 'center', color: 'var(--ink-secondary)' }}>
                <Loader2 size={24} className="spin" />
              </div>
            ) : choicesHistory.length === 0 ? (
              <div
                style={{
                  marginTop: 18,
                  padding: 20,
                  borderRadius: 14,
                  background: '#f8f6ff',
                  color: 'var(--ink-secondary)',
                  textAlign: 'center',
                }}
              >
                Chưa có lượt chọn nào được gửi.
              </div>
            ) : (
              <div className="history-list">
                {choicesHistory.map((item, idx) => (
                  <div
                    key={item.id || item.localId || `${item.clientCreatedAt}-${idx}`}
                    className="history-item"
                  >
                    <div className="history-item-top">
                      <span className="history-cafe">
                        #{choicesHistory.length - idx} • {item.cafeName}
                      </span>
                      <span className="history-time">
                        <Clock size={13} />
                        {formatDateTime(item.clientCreatedAt)}
                      </span>
                    </div>

                    <div className="history-meta">
                      Loại:{' '}
                      <strong>
                        {item.selectionType === 'custom'
                          ? 'Tự chọn quán khác'
                          : 'Chọn trong 3 quán gợi ý'}
                      </strong>
                      {item.travelTime ? ` • ${item.travelTime}` : ''}
                    </div>

                    {item.note && (
                      <div className="history-note">
                        <strong>Note:</strong> {item.note}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    );
  }

  if (step === 'letter') {
    return (
      <main className="app-shell">
        <BackgroundEffects />
        <div className="container container--narrow fade-up">
          <article className="letter-card">
            <div className="letter-badge">
              <Coffee size={15} />
              <span>Kèo học bài • 10:00 sáng 13/05/2026</span>
            </div>

            <h1 className="letter-title">
              Ê m eyyy, lựa quán đêe!
            </h1>

            <div className="letter-body">
              <p>Chào Trần Ngọc Oanh,</p>
              <p>
                Tình hình là lịch hẹn{' '}
                <strong>10h00 sáng ngày mai (13/05/2026)</strong> đi cà phê học
                bài đã chốt, giờ m phải lựa quán🗿🗿🗿🗿.
              </p>

              <div className="letter-highlight">
                <Calendar
                  size={16}
                  style={{ display: 'inline', verticalAlign: '-3px', marginRight: 8 }}
                />
                Nhờ Onnnn chọn giúp một quán cho đúng gu!
              </div>

            </div>

            <div className="letter-sign">
              <div className="sign-text">— Khanh Ng</div>

              <button
                type="button"
                className="btn-primary"
                onClick={() => setStep('choose')}
              >
                <span>Vào chọn quán ngay</span>
                <ArrowRight size={18} />
              </button>
            </div>
          </article>
        </div>
      </main>
    );
  }

  if (step === 'done') {
    return (
      <main className="app-shell">
        <BackgroundEffects />
        <div className="container container--narrow fade-up">
          <section className="done-card">
            <div className="done-icon">
              <CheckCircle2 size={34} />
            </div>

            <h1 className="done-title">Cảm ơn Trần Ngọc Oanh đã lựa chọn!</h1>

            <p className="done-message">
              Đã nhận được lựa chọn của bạn rồi nhé🗿🗿🗿🗿🗿🗿. Đúng{' '}
              <strong>10h00 sáng ngày 13/05/2026</strong>,{' '}
              <strong>Khanh Ng</strong> sẽ có mặt ở nhà bạn!
            </p>

            <div>
              {syncStatus === 'syncing' && (
                <div className="sync-note">
                  <Loader2 size={15} className="spin" />
                  <span>Đang đồng bộ lên hệ thống...</span>
                </div>
              )}
              {syncStatus === 'synced' && (
                <div className="sync-note">
                  <Sparkles size={15} />
                  <span>Đã gửi lựa chọn thành công!</span>
                </div>
              )}
              {syncStatus === 'error' && (
                <div className="sync-note sync-note--warn">
                  <span>
                    Lưu ý: Chưa đồng bộ được lên Firestore (kiểm tra Rules/kết nối), nhưng đã lưu tạm trên máy.
                  </span>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-ghost btn-ghost--dark"
                onClick={() => setStep('choose')}
              >
                <ArrowLeft size={16} />
                <span>Gửi lại lựa chọn khác</span>
              </button>

              <button
                type="button"
                className="btn-ghost btn-ghost--dark"
                onClick={() => setStep('envelope')}
              >
                <span>Về trang chủ</span>
              </button>
            </div>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <BackgroundEffects />
      <div className="container fade-up">
        <header className="page-header">
          <div className="page-header-top">
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setStep('letter')}
            >
              <ArrowLeft size={16} />
              <span>Xem lại thư</span>
            </button>
            <div className="envelope-kicker">
              <Calendar size={14} />
              <span>Hẹn 10:00 sáng • 13/05/2026</span>
            </div>
          </div>

          <h1 className="page-title">Onnnn chọn quán nào cho ngày mai?</h1>
         
        </header>

        <form onSubmit={handleSubmit}>
          <div className="cafe-grid">
            {CAFES.map((cafe) => (
              <CafeCard
                key={cafe.id}
                cafe={cafe}
                isSelected={selectedCafeId === cafe.id}
                onSelect={(id) => {
                  setSelectedCafeId(id);
                  setErrorMsg('');
                }}
              />
            ))}
          </div>

          <section
            className={`custom-card ${isCustom ? 'custom-card--selected' : ''}`}
          >
            <div
              role="button"
              tabIndex={0}
              className="custom-header"
              onClick={() => {
                setSelectedCafeId('custom');
                setErrorMsg('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedCafeId('custom');
                  setErrorMsg('');
                }
              }}
            >
              <div className="custom-header-left">
                <div className="custom-icon-box">
                  <Edit3 size={20} />
                </div>
                <div>
                  <h3 className="custom-title">
                    Tự chọn quán khác (nếu không đi 3 quán trên)
                  </h3>
                  <p className="custom-hint">
                    Bấm vào đây để nhập tên quán bạn muốn đi và ghi note cho
                    Khanh Ng
                  </p>
                </div>
              </div>

              {isCustom && (
                <span
                  className="cafe-tag"
                  style={{
                    background: 'linear-gradient(135deg, #ff5e7e, #ff9a44)',
                    color: '#fff',
                  }}
                >
                  Đang chọn
                </span>
              )}
            </div>

            <div className="custom-fields">
              {isCustom && (
                <div>
                  <label htmlFor="custom-cafe-name" className="field-label">
                    <MapPin
                      size={14}
                      style={{ display: 'inline', verticalAlign: '-2px', marginRight: 6 }}
                    />
                    Tên quán muốn đi *
                  </label>
                  <input
                    id="custom-cafe-name"
                    type="text"
                    className="field-input"
                    placeholder="Ví dụ: Highlands, Katinat, Cheese Coffee hoặc địa chỉ..."
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                  />
                </div>
              )}

              <div>
                <label htmlFor="cafe-note" className="field-label">
                  Note / Dặn dò thêm{' '}
                  {isCustom ? '(thoải mái ghi chi tiết nhé)' : '(không bắt buộc)'}
                </label>
                <textarea
                  id="cafe-note"
                  className="field-textarea"
                  placeholder="Ghi chú thêm nếu có (ví dụ: mai qua đón lúc mấy giờ, ngồi tầng nào, dặn dò gì...)"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
            </div>
          </section>

          <div className="submit-bar">
            {errorMsg && <div className="error-banner">{errorMsg}</div>}

            <button
              type="submit"
              className="btn-primary"
              style={{ minWidth: 260 }}
            >
              <Send size={18} />
              <span>Gửi lựa chọn cho Khanh Ng</span>
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
