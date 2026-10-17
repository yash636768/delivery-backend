import React, { useState, useRef, useEffect } from 'react';
import confetti from 'canvas-confetti';
import { 
  Wifi, 
  Battery, 
  MapPin, 
  Navigation, 
  CheckCircle2, 
  ChevronRight, 
  Clock, 
  DollarSign, 
  AlertCircle,
  Delete,
  Store,
  UserCheck
} from 'lucide-react';
import { sounds } from '../utils/soundEffects';

export default function RiderPhoneSimulator({
  orderState,
  city,
  customerOtp,
  onAcceptOffer,
  onPickupOrder,
  onArrivedDropoff,
  onVerifyOtpSuccess,
  payoutAmount,
}) {
  const [sliderPos, setSliderPos] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [enteredOtp, setEnteredOtp] = useState('');
  const [otpError, setOtpError] = useState(false);
  const [offerTimer, setOfferTimer] = useState(30);

  const sliderTrackRef = useRef(null);

  // Offer countdown timer
  useEffect(() => {
    let interval = null;
    if (orderState === 'SEARCHING_RIDER') {
      setOfferTimer(30);
      sounds.playOfferAlert();
      interval = setInterval(() => {
        setOfferTimer((prev) => {
          if (prev <= 1) {
            clearInterval(interval);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      setOfferTimer(30);
    }
    return () => clearInterval(interval);
  }, [orderState]);

  // Handle Drag / Slide-to-Accept gesture
  const handleSliderMove = (clientX) => {
    if (!isDragging || !sliderTrackRef.current) return;
    const rect = sliderTrackRef.current.getBoundingClientRect();
    const maxOffset = rect.width - 56;
    const currentOffset = Math.max(0, Math.min(clientX - rect.left - 28, maxOffset));
    setSliderPos(currentOffset);

    // If dragged >= 85%, accept!
    if (currentOffset >= maxOffset * 0.85) {
      setIsDragging(false);
      setSliderPos(maxOffset);
      sounds.playAcceptSuccess();
      onAcceptOffer();
    }
  };

  const handlePointerDown = () => {
    setIsDragging(true);
  };

  const handlePointerUp = () => {
    if (!isDragging) return;
    setIsDragging(false);
    if (sliderPos < 150) {
      setSliderPos(0); // Snap back if incomplete
    }
  };

  // Numpad input handler
  const handleNumClick = (digit) => {
    if (enteredOtp.length >= 4) return;
    sounds.playOtpClick();
    setEnteredOtp((prev) => prev + digit);
    setOtpError(false);
  };

  const handleBackspace = () => {
    sounds.playOtpClick();
    setEnteredOtp((prev) => prev.slice(0, -1));
    setOtpError(false);
  };

  const handleVerifyOtp = () => {
    if (enteredOtp === customerOtp) {
      sounds.playDeliveryVictory();
      confetti({
        particleCount: 80,
        spread: 60,
        origin: { y: 0.6 },
      });
      onVerifyOtpSuccess();
      setEnteredOtp('');
    } else {
      sounds.playErrorBuzz();
      setOtpError(true);
    }
  };

  return (
    <div
      style={styles.wrapper}
      onPointerMove={(e) => handleSliderMove(e.clientX)}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      {/* iPhone Titanium Device Chassis */}
      <div style={styles.phoneChassis}>
        {/* Dynamic Island Pill */}
        <div style={styles.islandPill}>
          <div style={styles.islandCamera} />
          <div style={styles.islandSensor} />
        </div>

        {/* Status Bar */}
        <div style={styles.statusBar}>
          <span style={styles.statusTime}>09:41</span>
          <div style={styles.statusIcons}>
            <Wifi size={13} color="#ffffff" />
            <Battery size={15} color="#ffffff" />
          </div>
        </div>

        {/* Phone App Content */}
        <div style={styles.appScreen}>
          {/* Header */}
          <div style={styles.appHeader}>
            <div>
              <div style={styles.riderAppTitle}>UDMS Rider PWA</div>
              <div style={styles.onlineBadge}>
                <div style={styles.greenDot} />
                <span>ONLINE & ACTIVE</span>
              </div>
            </div>
            <div style={styles.earningsPill}>
              <span style={styles.earningsLabel}>TODAY</span>
              <span style={styles.earningsVal}>₹1,480</span>
            </div>
          </div>

          {/* SCREEN CONTENT BASED ON ORDER STATE */}
          {orderState === 'IDLE' && (
            <div style={styles.idleState}>
              <div style={styles.idleRadarWrap}>
                <div style={styles.radarWave} className="animate-radar" />
                <Navigation size={32} color="#00f2fe" style={{ transform: 'rotate(45deg)' }} />
              </div>
              <div style={styles.idleText}>Searching for high-payout orders in your sector...</div>
              <div className="glass-panel" style={styles.incentiveCard}>
                <div style={styles.incentiveTitle}>⚡ Rain Surge Incentive Active</div>
                <div style={styles.incentiveDesc}>Earn an extra ₹35 on every parcel delivered within 4km radius.</div>
              </div>
            </div>
          )}

          {/* INCOMING OFFER SCREEN */}
          {orderState === 'SEARCHING_RIDER' && (
            <div style={styles.offerCard} className="glass-panel glow-amber">
              <div style={styles.offerHeader}>
                <span style={styles.offerBadge}>NEW DISPATCH OFFER</span>
                <div style={styles.timerCircle}>{offerTimer}s</div>
              </div>

              <div style={styles.payoutHighlight}>
                <div style={styles.payoutAmount}>₹{payoutAmount || 185}</div>
                <div style={styles.payoutNote}>Guaranteed Payout (incl. Surge Bonus)</div>
              </div>

              <div style={styles.locationsBox}>
                <div style={styles.locItem}>
                  <Store size={15} color="#00f2fe" style={{ marginTop: '2px' }} />
                  <div>
                    <div style={styles.locLabel}>PICKUP FROM</div>
                    <div style={styles.locName}>{city.pickup.name}</div>
                  </div>
                </div>
                <div style={styles.locDivider} />
                <div style={styles.locItem}>
                  <MapPin size={15} color="#10b981" style={{ marginTop: '2px' }} />
                  <div>
                    <div style={styles.locLabel}>DELIVER TO</div>
                    <div style={styles.locName}>{city.dropoff.name}</div>
                  </div>
                </div>
              </div>

              {/* SLIDE TO ACCEPT GESTURE SLIDER */}
              <div style={styles.sliderContainer} ref={sliderTrackRef}>
                <div
                  style={{
                    ...styles.sliderThumb,
                    transform: `translateX(${sliderPos}px)`,
                  }}
                  onPointerDown={handlePointerDown}
                >
                  <ChevronRight size={22} color="#000000" />
                </div>
                <div style={styles.sliderLabel}>
                  {sliderPos > 50 ? 'Release to Accept' : 'Slide to Accept >>>'}
                </div>
              </div>
            </div>
          )}

          {/* ACTIVE DISPATCH WORKFLOW */}
          {orderState === 'RIDER_ACCEPTED' && (
            <div style={styles.activeStepCard}>
              <div style={styles.stepHeader}>
                <Store size={22} color="#00f2fe" />
                <div>
                  <div style={styles.stepTitle}>Step 1: Merchant Pickup</div>
                  <div style={styles.stepSub}>{city.pickup.name}</div>
                </div>
              </div>
              <div style={styles.orderManifest}>
                <div style={styles.manifestTitle}>Order Manifest #UDMS-7291</div>
                <div style={styles.manifestItems}>• 1x Priority Parcel (Sealed Bag)</div>
                <div style={styles.manifestItems}>• Safe Handling Required</div>
              </div>
              <button onClick={onPickupOrder} style={styles.actionBtn}>
                <CheckCircle2 size={18} color="#000000" style={{ marginRight: '8px' }} />
                <span>CONFIRM ORDER PICKED UP</span>
              </button>
            </div>
          )}

          {(orderState === 'PICKED_UP' || orderState === 'EN_ROUTE') && (
            <div style={styles.activeStepCard}>
              <div style={styles.stepHeader}>
                <Navigation size={22} color="#10b981" />
                <div>
                  <div style={styles.stepTitle}>Step 2: En Route to Customer</div>
                  <div style={styles.stepSub}>{city.dropoff.name}</div>
                </div>
              </div>
              <div style={styles.navInstructionBox}>
                <div style={styles.navTurn}>In 250m turn right onto Main Boulevard</div>
                <div style={styles.navSpeed}>Streaming live GPS telemetry to customer...</div>
              </div>
              <button onClick={onArrivedDropoff} style={styles.actionBtnEmerald}>
                <MapPin size={18} color="#ffffff" style={{ marginRight: '8px' }} />
                <span>ARRIVED AT CUSTOMER DOOR</span>
              </button>
            </div>
          )}

          {/* OTP VERIFICATION / PROOF OF DELIVERY */}
          {orderState === 'ARRIVED_AT_DROPOFF' && (
            <div style={styles.otpVerifyContainer}>
              <div style={styles.otpHeaderRider}>
                <UserCheck size={24} color="#f59e0b" />
                <div style={styles.otpTitleRider}>Customer Handover</div>
                <div style={styles.otpSubRider}>Ask customer for their 4-digit Delivery OTP</div>
              </div>

              {/* Display Digits */}
              <div style={{ ...styles.otpInputBox, ...(otpError ? styles.otpInputError : {}) }}>
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} style={styles.riderOtpDigit}>
                    {enteredOtp[i] || '•'}
                  </div>
                ))}
              </div>

              {otpError && (
                <div style={styles.otpErrorMsg}>
                  <AlertCircle size={14} color="#f43f5e" style={{ marginRight: '4px' }} />
                  <span>Invalid OTP. Please check customer screen.</span>
                </div>
              )}

              {/* Interactive Numpad */}
              <div style={styles.numpad}>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                  <button key={num} onClick={() => handleNumClick(num.toString())} style={styles.numBtn}>
                    {num}
                  </button>
                ))}
                <button onClick={handleBackspace} style={styles.numBtn}>
                  <Delete size={20} color="#94a3b8" />
                </button>
                <button onClick={() => handleNumClick('0')} style={styles.numBtn}>
                  0
                </button>
                <button onClick={handleVerifyOtp} style={styles.numBtnSubmit}>
                  OK
                </button>
              </div>
            </div>
          )}

          {/* DELIVERED STATE */}
          {orderState === 'DELIVERED' && (
            <div style={styles.deliveredRiderBox}>
              <CheckCircle2 size={54} color="#10b981" />
              <div style={styles.deliveredPayout}>+₹{payoutAmount || 185}.00</div>
              <div style={styles.deliveredNote}>Payment Credited to UDMS Rider Wallet</div>
              <div style={styles.deliveredRating}>Customer Tip: ₹30.00 • 5.0 ⭐</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const styles = {
  wrapper: {
    width: '390px',
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '16px',
    background: 'rgba(10, 16, 26, 0.95)',
    borderLeft: '1px solid var(--border-subtle)',
    zIndex: 20,
    userSelect: 'none',
  },
  phoneChassis: {
    width: '340px',
    height: '670px',
    borderRadius: '46px',
    backgroundColor: '#000000',
    border: '4px solid #2a3447',
    boxShadow: '0 25px 60px -10px rgba(0, 0, 0, 0.9), inset 0 0 10px rgba(255, 255, 255, 0.1)',
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  islandPill: {
    position: 'absolute',
    top: '12px',
    left: '50%',
    transform: 'translateX(-50%)',
    width: '94px',
    height: '24px',
    borderRadius: '20px',
    backgroundColor: '#000000',
    zIndex: 50,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 10px',
  },
  islandCamera: {
    width: '9px',
    height: '9px',
    borderRadius: '50%',
    backgroundColor: '#111827',
    border: '1px solid #1f2937',
  },
  islandSensor: {
    width: '7px',
    height: '7px',
    borderRadius: '50%',
    backgroundColor: '#111827',
  },
  statusBar: {
    height: '42px',
    padding: '12px 24px 0',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 40,
  },
  statusTime: {
    fontSize: '0.78rem',
    fontWeight: 700,
    color: '#ffffff',
  },
  statusIcons: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  appScreen: {
    flex: 1,
    padding: '14px 18px',
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: '#080d1a',
    overflowY: 'auto',
  },
  appHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: '14px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
  },
  riderAppTitle: {
    fontSize: '0.86rem',
    fontWeight: 800,
    color: '#ffffff',
  },
  onlineBadge: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '0.65rem',
    fontWeight: 700,
    color: '#10b981',
    marginTop: '2px',
  },
  greenDot: {
    width: '6px',
    height: '6px',
    borderRadius: '50%',
    backgroundColor: '#10b981',
    boxShadow: '0 0 6px #10b981',
  },
  earningsPill: {
    textAlign: 'right',
  },
  earningsLabel: {
    fontSize: '0.62rem',
    color: 'var(--text-dim)',
    display: 'block',
  },
  earningsVal: {
    fontFamily: 'var(--font-mono)',
    fontSize: '0.95rem',
    fontWeight: 700,
    color: '#00f2fe',
  },
  idleState: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center',
    gap: '16px',
  },
  idleRadarWrap: {
    position: 'relative',
    width: '90px',
    height: '90px',
    borderRadius: '50%',
    backgroundColor: 'rgba(0, 242, 254, 0.1)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radarWave: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    borderRadius: '50%',
    border: '2px solid #00f2fe',
  },
  idleText: {
    fontSize: '0.8rem',
    color: 'var(--text-muted)',
    maxWidth: '220px',
  },
  incentiveCard: {
    padding: '12px',
    borderRadius: '12px',
    textAlign: 'left',
    marginTop: '10px',
  },
  incentiveTitle: {
    fontSize: '0.78rem',
    fontWeight: 700,
    color: '#f59e0b',
  },
  incentiveDesc: {
    fontSize: '0.7rem',
    color: 'var(--text-muted)',
    marginTop: '4px',
  },
  offerCard: {
    marginTop: '14px',
    padding: '16px',
    borderRadius: '18px',
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
  },
  offerHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  offerBadge: {
    fontSize: '0.72rem',
    fontWeight: 800,
    color: '#f59e0b',
    letterSpacing: '0.05em',
  },
  timerCircle: {
    width: '28px',
    height: '28px',
    borderRadius: '50%',
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    color: '#f59e0b',
    fontSize: '0.75rem',
    fontWeight: 800,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  payoutHighlight: {
    textAlign: 'center',
  },
  payoutAmount: {
    fontFamily: 'var(--font-mono)',
    fontSize: '2rem',
    fontWeight: 800,
    color: '#ffffff',
  },
  payoutNote: {
    fontSize: '0.7rem',
    color: 'var(--text-muted)',
  },
  locationsBox: {
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    padding: '12px',
    borderRadius: '12px',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  locItem: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '8px',
  },
  locLabel: {
    fontSize: '0.62rem',
    color: 'var(--text-dim)',
    fontWeight: 700,
  },
  locName: {
    fontSize: '0.76rem',
    fontWeight: 600,
    color: '#ffffff',
  },
  locDivider: {
    height: '1px',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  sliderContainer: {
    position: 'relative',
    height: '54px',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: '28px',
    border: '1px solid rgba(245, 158, 11, 0.4)',
    display: 'flex',
    alignItems: 'center',
    padding: '4px',
    overflow: 'hidden',
  },
  sliderThumb: {
    position: 'absolute',
    left: '4px',
    width: '46px',
    height: '46px',
    borderRadius: '50%',
    backgroundColor: '#f59e0b',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'grab',
    boxShadow: '0 0 15px rgba(245, 158, 11, 0.6)',
    zIndex: 10,
    touchAction: 'none',
  },
  sliderLabel: {
    width: '100%',
    textAlign: 'center',
    fontSize: '0.78rem',
    fontWeight: 700,
    color: '#f59e0b',
    letterSpacing: '0.04em',
    paddingLeft: '32px',
  },
  activeStepCard: {
    marginTop: '16px',
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
  },
  stepHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '12px',
    borderRadius: '14px',
    background: 'rgba(255, 255, 255, 0.05)',
  },
  stepTitle: {
    fontSize: '0.85rem',
    fontWeight: 700,
    color: '#ffffff',
  },
  stepSub: {
    fontSize: '0.72rem',
    color: 'var(--text-muted)',
  },
  orderManifest: {
    padding: '12px',
    borderRadius: '12px',
    background: 'rgba(0, 0, 0, 0.3)',
  },
  manifestTitle: {
    fontSize: '0.74rem',
    fontWeight: 700,
    color: 'var(--neon-cyan)',
    marginBottom: '6px',
  },
  manifestItems: {
    fontSize: '0.72rem',
    color: 'var(--text-muted)',
    lineHeight: '1.5',
  },
  actionBtn: {
    height: '48px',
    borderRadius: '14px',
    background: 'linear-gradient(135deg, #00f2fe, #4facfe)',
    border: 'none',
    color: '#000000',
    fontWeight: 800,
    fontSize: '0.84rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
  },
  actionBtnEmerald: {
    height: '48px',
    borderRadius: '14px',
    background: 'linear-gradient(135deg, #10b981, #059669)',
    border: 'none',
    color: '#ffffff',
    fontWeight: 800,
    fontSize: '0.84rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
  },
  navInstructionBox: {
    padding: '14px',
    borderRadius: '14px',
    background: 'rgba(16, 185, 129, 0.1)',
    border: '1px solid rgba(16, 185, 129, 0.3)',
  },
  navTurn: {
    fontSize: '0.85rem',
    fontWeight: 700,
    color: '#10b981',
  },
  navSpeed: {
    fontSize: '0.72rem',
    color: 'var(--text-muted)',
    marginTop: '4px',
  },
  otpVerifyContainer: {
    marginTop: '10px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  otpHeaderRider: {
    textAlign: 'center',
    marginBottom: '12px',
  },
  otpTitleRider: {
    fontSize: '0.9rem',
    fontWeight: 800,
    color: '#ffffff',
    marginTop: '6px',
  },
  otpSubRider: {
    fontSize: '0.7rem',
    color: 'var(--text-muted)',
    marginTop: '2px',
  },
  otpInputBox: {
    display: 'flex',
    gap: '8px',
    marginBottom: '10px',
  },
  otpInputError: {
    animation: 'shake 0.3s ease',
  },
  riderOtpDigit: {
    width: '38px',
    height: '46px',
    borderRadius: '10px',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    border: '1px solid rgba(255, 255, 255, 0.2)',
    color: '#ffffff',
    fontFamily: 'var(--font-mono)',
    fontSize: '1.4rem',
    fontWeight: 700,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpErrorMsg: {
    display: 'flex',
    alignItems: 'center',
    color: '#f43f5e',
    fontSize: '0.7rem',
    marginBottom: '10px',
  },
  numpad: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '8px',
    width: '210px',
  },
  numBtn: {
    height: '44px',
    borderRadius: '12px',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    color: '#ffffff',
    fontSize: '1.15rem',
    fontFamily: 'var(--font-mono)',
    fontWeight: 600,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  numBtnSubmit: {
    height: '44px',
    borderRadius: '12px',
    backgroundColor: '#10b981',
    border: 'none',
    color: '#ffffff',
    fontSize: '0.9rem',
    fontWeight: 800,
    cursor: 'pointer',
  },
  deliveredRiderBox: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center',
    gap: '12px',
  },
  deliveredPayout: {
    fontFamily: 'var(--font-mono)',
    fontSize: '2rem',
    fontWeight: 800,
    color: '#10b981',
  },
  deliveredNote: {
    fontSize: '0.78rem',
    color: 'var(--text-main)',
    fontWeight: 600,
  },
  deliveredRating: {
    fontSize: '0.72rem',
    color: 'var(--text-dim)',
  },
};
