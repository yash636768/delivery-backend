import React, { useState } from 'react';
import { 
  ShoppingBag, 
  Package, 
  Utensils, 
  Pill, 
  Zap, 
  Clock, 
  Star, 
  Copy, 
  Check, 
  Sparkles, 
  ShieldCheck, 
  ChevronRight,
  Bike
} from 'lucide-react';
import { sounds } from '../utils/soundEffects';

const VERTICALS = [
  { id: 'food', name: 'Gourmet Food', icon: Utensils, color: '#f59e0b', tag: 'Fast Prep' },
  { id: 'grocery', name: '10-Min Grocery', icon: ShoppingBag, color: '#10b981', tag: 'Express' },
  { id: 'parcel', name: 'Express Parcel', icon: Package, color: '#00f2fe', tag: 'Fragile Proof' },
  { id: 'pharmacy', name: '24/7 Pharmacy', icon: Pill, color: '#ec4899', tag: 'Cold Chain' },
];

export default function CustomerPortal({
  city,
  orderState,
  surgeMultiplier,
  customerOtp,
  onPlaceOrder,
  onCancelOrder,
  riderInfo,
}) {
  const [selectedVertical, setSelectedVertical] = useState('food');
  const [copiedOtp, setCopiedOtp] = useState(false);
  const [rating, setRating] = useState(5);

  const baseFare = city.baseFare || 40;
  const distanceKm = city.baseKm || 5.0;
  const distanceFee = Math.round(distanceKm * 6);
  const calculatedTotal = Math.round((baseFare + distanceFee) * surgeMultiplier);

  const handleCopyOtp = () => {
    if (!customerOtp) return;
    navigator.clipboard.writeText(customerOtp);
    setCopiedOtp(true);
    sounds.playOtpClick();
    setTimeout(() => setCopiedOtp(false), 2000);
  };

  return (
    <aside style={styles.aside}>
      {/* Dynamic Status Capsule (Apple Island Inspired) */}
      <div style={styles.islandContainer}>
        <div className="glass-panel" style={styles.dynamicIsland}>
          {orderState === 'IDLE' && (
            <div style={styles.islandRow}>
              <div style={styles.dotIdle} />
              <span style={styles.islandText}>System Ready • Select Vertical</span>
            </div>
          )}

          {orderState === 'SEARCHING_RIDER' && (
            <div style={styles.islandRow}>
              <div style={styles.spinner} />
              <div style={{ flex: 1 }}>
                <div style={styles.islandHeading}>Geospatial Dispatch Engine</div>
                <div style={styles.islandSubtext}>Scoring 14 nearby couriers...</div>
              </div>
            </div>
          )}

          {orderState === 'RIDER_ACCEPTED' && (
            <div style={styles.islandRow}>
              <div style={styles.riderAvatar}>
                <Bike size={18} color="#000000" />
              </div>
              <div style={{ flex: 1 }}>
                <div style={styles.islandHeading}>{riderInfo.name} Assigned</div>
                <div style={styles.islandSubtext}>Heading to pickup merchant</div>
              </div>
              <div style={styles.etaBadge}>ETA 4m</div>
            </div>
          )}

          {(orderState === 'PICKED_UP' || orderState === 'EN_ROUTE') && (
            <div style={styles.islandRow}>
              <div style={styles.riderAvatarActive}>
                <Bike size={18} color="#ffffff" />
              </div>
              <div style={{ flex: 1 }}>
                <div style={styles.islandHeading}>Order In Transit</div>
                <div style={styles.islandSubtext}>Real-time GPS telemetry active</div>
              </div>
              <div style={styles.pulseLive}>LIVE</div>
            </div>
          )}

          {orderState === 'ARRIVED_AT_DROPOFF' && (
            <div style={styles.islandRow}>
              <Sparkles size={20} color="#f59e0b" />
              <div style={{ flex: 1 }}>
                <div style={{ ...styles.islandHeading, color: '#f59e0b' }}>Rider At Your Door!</div>
                <div style={styles.islandSubtext}>Provide OTP below to complete delivery</div>
              </div>
            </div>
          )}

          {orderState === 'DELIVERED' && (
            <div style={styles.islandRow}>
              <div style={styles.checkCircle}>
                <Check size={18} color="#ffffff" />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ ...styles.islandHeading, color: '#10b981' }}>Delivered Successfully</div>
                <div style={styles.islandSubtext}>Cryptographic OTP verified</div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main Card Content */}
      <div style={styles.scrollContent}>
        {orderState === 'IDLE' ? (
          <>
            {/* Category Vertical Grid */}
            <div style={styles.sectionHeading}>Delivery Vertical</div>
            <div style={styles.verticalGrid}>
              {VERTICALS.map((item) => {
                const Icon = item.icon;
                const isSelected = selectedVertical === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setSelectedVertical(item.id);
                      sounds.playOtpClick();
                    }}
                    className="glass-panel"
                    style={{
                      ...styles.verticalCard,
                      ...(isSelected ? { borderColor: item.color, background: 'rgba(22, 34, 58, 0.9)' } : {}),
                    }}
                  >
                    <div style={{ ...styles.verticalIconWrap, background: `${item.color}20` }}>
                      <Icon size={20} color={item.color} />
                    </div>
                    <div style={styles.verticalName}>{item.name}</div>
                    <div style={styles.verticalTag}>{item.tag}</div>
                  </button>
                );
              })}
            </div>

            {/* Route Points */}
            <div style={styles.sectionHeading}>Active Dispatch Corridor</div>
            <div className="glass-panel" style={styles.routeCard}>
              <div style={styles.routePoint}>
                <div style={styles.pointDotCyan} />
                <div>
                  <div style={styles.pointLabel}>Merchant Pickup</div>
                  <div style={styles.pointText}>{city.pickup.name}</div>
                </div>
              </div>
              <div style={styles.routeLine} />
              <div style={styles.routePoint}>
                <div style={styles.pointDotEmerald} />
                <div>
                  <div style={styles.pointLabel}>Customer Dropoff</div>
                  <div style={styles.pointText}>{city.dropoff.name}</div>
                </div>
              </div>
            </div>

            {/* Dynamic Pricing Engine Breakdown */}
            <div style={styles.sectionHeading}>Server-Authoritative Pricing Quote</div>
            <div className="glass-panel" style={styles.pricingCard}>
              <div style={styles.pricingRow}>
                <span style={styles.pricingLabel}>Base Logistics Fare</span>
                <span style={styles.pricingVal}>₹{baseFare}.00</span>
              </div>
              <div style={styles.pricingRow}>
                <span style={styles.pricingLabel}>Distance Tier ({distanceKm} km)</span>
                <span style={styles.pricingVal}>₹{distanceFee}.00</span>
              </div>
              <div style={styles.pricingRow}>
                <span style={styles.pricingLabel}>
                  Surge Demand Factor
                  {surgeMultiplier > 1 && (
                    <span style={styles.surgeTag}>⚡ {surgeMultiplier.toFixed(1)}x Peak</span>
                  )}
                </span>
                <span style={{ ...styles.pricingVal, color: surgeMultiplier > 1 ? '#f59e0b' : 'inherit' }}>
                  {surgeMultiplier > 1 ? `+₹${Math.round((baseFare + distanceFee) * (surgeMultiplier - 1))}` : '1.0x (Normal)'}
                </span>
              </div>
              <div style={styles.pricingDivider} />
              <div style={styles.pricingTotalRow}>
                <div>
                  <div style={styles.totalLabel}>Guaranteed Quote</div>
                  <div style={styles.totalSub}>Valid for 15 minutes</div>
                </div>
                <div style={styles.totalAmount}>₹{calculatedTotal}.00</div>
              </div>
            </div>

            {/* 1-Click Dispatch Action Button */}
            <button
              onClick={() => onPlaceOrder(selectedVertical, calculatedTotal)}
              style={styles.dispatchBtn}
            >
              <Zap size={18} color="#000000" style={{ marginRight: '8px' }} />
              <span style={{ fontWeight: 800 }}>DISPATCH INSTANT ORDER</span>
              <ChevronRight size={18} color="#000000" style={{ marginLeft: 'auto' }} />
            </button>
          </>
        ) : (
          /* Active Order Progress View */
          <div style={styles.activeOrderContainer}>
            {/* Holographic OTP Card */}
            {customerOtp && (
              <div className="glass-panel glow-cyan" style={styles.otpCard}>
                <div style={styles.otpHeader}>
                  <ShieldCheck size={20} color="#00f2fe" />
                  <span style={styles.otpHeaderTitle}>CRYPTOGRAPHIC PROOF OF DELIVERY (POD)</span>
                </div>
                <div style={styles.otpCodeBox}>
                  {customerOtp.split('').map((digit, i) => (
                    <div key={i} style={styles.otpDigit}>{digit}</div>
                  ))}
                </div>
                <div style={styles.otpNote}>
                  Share this 4-digit OTP with your rider only upon physical parcel handover.
                </div>
                <button onClick={handleCopyOtp} style={styles.copyOtpBtn}>
                  {copiedOtp ? (
                    <>
                      <Check size={14} color="#10b981" style={{ marginRight: '6px' }} />
                      <span>COPIED TO CLIPBOARD</span>
                    </>
                  ) : (
                    <>
                      <Copy size={14} color="#00f2fe" style={{ marginRight: '6px' }} />
                      <span>COPY SECURE OTP</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Rider Profile Card */}
            <div className="glass-panel" style={styles.riderCard}>
              <div style={styles.riderAvatarBox}>
                <Bike size={26} color="#00f2fe" />
              </div>
              <div style={{ flex: 1 }}>
                <div style={styles.riderName}>{riderInfo.name}</div>
                <div style={styles.riderVehicle}>{riderInfo.vehicle} • {riderInfo.plate}</div>
                <div style={styles.riderRatingRow}>
                  <Star size={13} fill="#f59e0b" color="#f59e0b" />
                  <span style={styles.riderRatingText}>{riderInfo.rating} (1,420 deliveries)</span>
                </div>
              </div>
            </div>

            {/* Cancel Action (Only before pickup) */}
            {orderState === 'SEARCHING_RIDER' && (
              <button onClick={onCancelOrder} style={styles.cancelBtn}>
                Cancel Dispatch Request
              </button>
            )}

            {orderState === 'DELIVERED' && (
              <div className="glass-panel" style={styles.deliveredSummaryCard}>
                <div style={{ textAlign: 'center', marginBottom: '16px' }}>
                  <div style={styles.deliveredTitle}>How was your delivery?</div>
                  <div style={styles.deliveredSub}>Rate {riderInfo.name}'s service</div>
                </div>
                <div style={styles.starRow}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      onClick={() => {
                        setRating(star);
                        sounds.playOtpClick();
                      }}
                      style={styles.starBtn}
                    >
                      <Star
                        size={28}
                        fill={star <= rating ? '#f59e0b' : 'transparent'}
                        color={star <= rating ? '#f59e0b' : '#64748b'}
                      />
                    </button>
                  ))}
                </div>
                <button onClick={onCancelOrder} style={styles.resetBtn}>
                  Place Another Order
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}

const styles = {
  aside: {
    width: '390px',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    background: 'rgba(10, 16, 26, 0.95)',
    borderRight: '1px solid var(--border-subtle)',
    backdropFilter: 'blur(24px)',
    zIndex: 20,
  },
  islandContainer: {
    padding: '16px 20px',
    borderBottom: '1px solid var(--border-subtle)',
  },
  dynamicIsland: {
    padding: '12px 18px',
    borderRadius: '16px',
    background: 'rgba(16, 24, 40, 0.9)',
  },
  islandRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  dotIdle: {
    width: '10px',
    height: '10px',
    borderRadius: '50%',
    backgroundColor: '#10b981',
    boxShadow: '0 0 10px #10b981',
  },
  islandText: {
    fontSize: '0.85rem',
    fontWeight: 600,
    color: 'var(--text-muted)',
  },
  spinner: {
    width: '18px',
    height: '18px',
    borderRadius: '50%',
    border: '2px solid rgba(0, 242, 254, 0.2)',
    borderTopColor: '#00f2fe',
    animation: 'spin 0.8s linear infinite',
  },
  islandHeading: {
    fontSize: '0.86rem',
    fontWeight: 700,
    color: 'var(--text-main)',
  },
  islandSubtext: {
    fontSize: '0.72rem',
    color: 'var(--text-muted)',
  },
  riderAvatar: {
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    backgroundColor: '#00f2fe',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  riderAvatarActive: {
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    backgroundColor: '#10b981',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 0 10px #10b981',
  },
  etaBadge: {
    padding: '4px 8px',
    borderRadius: '8px',
    background: 'rgba(0, 242, 254, 0.15)',
    color: '#00f2fe',
    fontWeight: 700,
    fontSize: '0.78rem',
  },
  pulseLive: {
    padding: '4px 8px',
    borderRadius: '8px',
    background: 'rgba(16, 185, 129, 0.2)',
    color: '#10b981',
    fontWeight: 700,
    fontSize: '0.75rem',
    letterSpacing: '0.05em',
  },
  checkCircle: {
    width: '28px',
    height: '28px',
    borderRadius: '50%',
    backgroundColor: '#10b981',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    flex: 1,
    overflowY: 'auto',
    padding: '20px',
    display: 'flex',
    flexDirection: 'column',
    gap: '18px',
  },
  sectionHeading: {
    fontSize: '0.76rem',
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    color: 'var(--text-dim)',
    fontWeight: 700,
  },
  verticalGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: '10px',
  },
  verticalCard: {
    padding: '12px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    cursor: 'pointer',
    border: '1px solid var(--border-subtle)',
    borderRadius: '14px',
    textAlign: 'left',
  },
  verticalIconWrap: {
    width: '36px',
    height: '36px',
    borderRadius: '10px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '8px',
  },
  verticalName: {
    fontSize: '0.84rem',
    fontWeight: 700,
    color: 'var(--text-main)',
  },
  verticalTag: {
    fontSize: '0.68rem',
    color: 'var(--text-dim)',
    marginTop: '2px',
  },
  routeCard: {
    padding: '14px 16px',
    borderRadius: '14px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  routePoint: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  routeLine: {
    width: '2px',
    height: '16px',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    marginLeft: '5px',
  },
  pointDotCyan: {
    width: '12px',
    height: '12px',
    borderRadius: '50%',
    backgroundColor: '#00f2fe',
    boxShadow: '0 0 8px #00f2fe',
  },
  pointDotEmerald: {
    width: '12px',
    height: '12px',
    borderRadius: '50%',
    backgroundColor: '#10b981',
    boxShadow: '0 0 8px #10b981',
  },
  pointLabel: {
    fontSize: '0.68rem',
    color: 'var(--text-dim)',
    textTransform: 'uppercase',
  },
  pointText: {
    fontSize: '0.82rem',
    fontWeight: 600,
    color: 'var(--text-main)',
  },
  pricingCard: {
    padding: '16px',
    borderRadius: '16px',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  pricingRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: '0.84rem',
  },
  pricingLabel: {
    color: 'var(--text-muted)',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  pricingVal: {
    fontFamily: 'var(--font-mono)',
    fontWeight: 600,
    color: 'var(--text-main)',
  },
  surgeTag: {
    padding: '2px 6px',
    borderRadius: '4px',
    background: 'rgba(245, 158, 11, 0.2)',
    color: '#f59e0b',
    fontSize: '0.68rem',
    fontWeight: 700,
  },
  pricingDivider: {
    height: '1px',
    backgroundColor: 'var(--border-subtle)',
    margin: '4px 0',
  },
  pricingTotalRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: '0.9rem',
    fontWeight: 800,
    color: 'var(--text-main)',
  },
  totalSub: {
    fontSize: '0.68rem',
    color: 'var(--text-dim)',
  },
  totalAmount: {
    fontFamily: 'var(--font-mono)',
    fontSize: '1.4rem',
    fontWeight: 800,
    color: '#00f2fe',
    textShadow: '0 0 15px rgba(0, 242, 254, 0.4)',
  },
  dispatchBtn: {
    width: '100%',
    height: '52px',
    borderRadius: '16px',
    background: 'linear-gradient(135deg, #00f2fe, #4facfe)',
    border: 'none',
    color: '#000000',
    fontFamily: 'var(--font-heading)',
    fontSize: '0.95rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    boxShadow: '0 10px 25px -5px rgba(0, 242, 254, 0.4)',
    transition: 'transform 0.15s ease, box-shadow 0.15s ease',
  },
  activeOrderContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  otpCard: {
    padding: '20px',
    borderRadius: '18px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    background: 'linear-gradient(180deg, rgba(16, 24, 40, 0.95), rgba(7, 10, 18, 0.95))',
  },
  otpHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '16px',
  },
  otpHeaderTitle: {
    fontSize: '0.72rem',
    fontWeight: 800,
    letterSpacing: '0.08em',
    color: '#00f2fe',
  },
  otpCodeBox: {
    display: 'flex',
    gap: '12px',
    marginBottom: '14px',
  },
  otpDigit: {
    width: '46px',
    height: '56px',
    borderRadius: '12px',
    background: 'rgba(0, 242, 254, 0.1)',
    border: '1px solid rgba(0, 242, 254, 0.3)',
    color: '#ffffff',
    fontFamily: 'var(--font-mono)',
    fontSize: '1.8rem',
    fontWeight: 800,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: 'inset 0 0 10px rgba(0, 242, 254, 0.15)',
  },
  otpNote: {
    fontSize: '0.74rem',
    color: 'var(--text-muted)',
    lineHeight: '1.4',
    marginBottom: '14px',
  },
  copyOtpBtn: {
    padding: '8px 16px',
    borderRadius: '9999px',
    background: 'rgba(0, 242, 254, 0.12)',
    border: '1px solid rgba(0, 242, 254, 0.3)',
    color: '#00f2fe',
    fontFamily: 'var(--font-mono)',
    fontSize: '0.75rem',
    fontWeight: 700,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
  },
  riderCard: {
    padding: '16px',
    borderRadius: '16px',
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
  },
  riderAvatarBox: {
    width: '46px',
    height: '46px',
    borderRadius: '14px',
    background: 'rgba(0, 242, 254, 0.15)',
    border: '1px solid rgba(0, 242, 254, 0.3)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  riderName: {
    fontSize: '0.95rem',
    fontWeight: 700,
    color: 'var(--text-main)',
  },
  riderVehicle: {
    fontSize: '0.76rem',
    color: 'var(--text-muted)',
    marginTop: '2px',
  },
  riderRatingRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    marginTop: '4px',
  },
  riderRatingText: {
    fontSize: '0.72rem',
    color: 'var(--text-dim)',
  },
  cancelBtn: {
    padding: '12px',
    borderRadius: '12px',
    background: 'transparent',
    border: '1px solid rgba(244, 63, 94, 0.4)',
    color: '#f43f5e',
    fontSize: '0.82rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  deliveredSummaryCard: {
    padding: '20px',
    borderRadius: '18px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  deliveredTitle: {
    fontSize: '1rem',
    fontWeight: 700,
    color: 'var(--text-main)',
  },
  deliveredSub: {
    fontSize: '0.78rem',
    color: 'var(--text-muted)',
    marginTop: '4px',
  },
  starRow: {
    display: 'flex',
    gap: '8px',
    margin: '12px 0 20px',
  },
  starBtn: {
    background: 'transparent',
    border: 'none',
    cursor: 'pointer',
  },
  resetBtn: {
    width: '100%',
    padding: '12px',
    borderRadius: '12px',
    background: 'rgba(255, 255, 255, 0.1)',
    border: '1px solid var(--border-bright)',
    color: '#ffffff',
    fontWeight: 600,
    fontSize: '0.85rem',
    cursor: 'pointer',
  },
};
