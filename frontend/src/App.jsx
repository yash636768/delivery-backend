import React, { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import NavigationHeader from './components/NavigationHeader';
import CustomerPortal from './components/CustomerPortal';
import GeospatialMap from './components/GeospatialMap';
import RiderPhoneSimulator from './components/RiderPhoneSimulator';
import MissionControlDock from './components/MissionControlDock';
import { CITY_PRESETS, interpolateRoute, getDistanceKm } from './utils/cityPresets';
import { sounds } from './utils/soundEffects';

export default function App() {
  const [activeCity, setActiveCity] = useState(CITY_PRESETS[0]);
  const [viewMode, setViewMode] = useState('split'); // 'split' | 'customer' | 'rider' | 'map'
  const [soundMuted, setSoundMuted] = useState(false);
  const [isSurgeActive, setIsSurgeActive] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);

  // Order State Machine
  // 'IDLE' -> 'SEARCHING_RIDER' -> 'RIDER_ACCEPTED' -> 'PICKED_UP' -> 'EN_ROUTE' -> 'ARRIVED_AT_DROPOFF' -> 'DELIVERED'
  const [orderState, setOrderState] = useState('IDLE');
  const [customerOtp, setCustomerOtp] = useState('');
  const [payoutAmount, setPayoutAmount] = useState(185);

  // Rider & GPS Telemetry State
  const [routeProgress, setRouteProgress] = useState(0); // 0.0 -> 1.0
  const [riderPosition, setRiderPosition] = useState({
    lat: CITY_PRESETS[0].pickup.lat,
    lng: CITY_PRESETS[0].pickup.lng,
    bearing: 45,
  });
  const [speedKmH, setSpeedKmH] = useState(0);
  const [isSimulating, setIsSimulating] = useState(false);
  const [simSpeed, setSimSpeed] = useState(1);

  // Rider Profile Info
  const [riderInfo] = useState({
    name: 'Vikramaditya S.',
    vehicle: 'Ather 450X Electric',
    plate: 'DL 01 AB 4921',
    rating: '4.94',
  });

  // Event Logs for Mission Control Drawer
  const [eventLogs, setEventLogs] = useState([
    {
      time: '00:00:01',
      type: 'SYSTEM',
      message: 'UDMS Logistics Dispatch Gateway initialized on port 5000',
    },
    {
      time: '00:00:02',
      type: 'GEOSPATIAL',
      message: 'Subscribed to 5km geospatial polygon index for rider telemetry',
    },
  ]);

  const addLog = (type, message) => {
    const now = new Date();
    const time = now.toTimeString().split(' ')[0];
    setEventLogs((prev) => [{ time, type, message }, ...prev.slice(0, 49)]);
  };

  // Socket.IO Connection to backend
  const socketRef = useRef(null);

  useEffect(() => {
    try {
      const socket = io('http://localhost:5000/tracking', {
        transports: ['websocket', 'polling'],
        timeout: 3000,
        reconnectionAttempts: 3,
      });

      socket.on('connect', () => {
        setSocketConnected(true);
        addLog('SOCKET', `Connected to backend tracking socket (ID: ${socket.id})`);
      });

      socket.on('disconnect', () => {
        setSocketConnected(false);
        addLog('SOCKET', 'Backend socket disconnected, switching to client telemetry fallback');
      });

      socketRef.current = socket;

      return () => {
        socket.disconnect();
      };
    } catch {
      setSocketConnected(false);
    }
  }, []);

  // Update Rider position when city changes
  useEffect(() => {
    setRouteProgress(0);
    setRiderPosition({
      lat: activeCity.pickup.lat,
      lng: activeCity.pickup.lng,
      bearing: 45,
    });
    setOrderState('IDLE');
    setCustomerOtp('');
    setIsSimulating(false);
  }, [activeCity]);

  // Telemetry Simulation Loop
  useEffect(() => {
    let animId = null;
    let lastTime = performance.now();

    const loop = (currentTime) => {
      const dt = (currentTime - lastTime) / 1000;
      lastTime = currentTime;

      if (isSimulating && orderState === 'EN_ROUTE') {
        setRouteProgress((prev) => {
          // Increment progress based on simSpeed
          const next = prev + 0.02 * simSpeed * dt;
          if (next >= 1) {
            setOrderState('ARRIVED_AT_DROPOFF');
            setIsSimulating(false);
            sounds.playOfferAlert();
            addLog('FSM', 'Order FSM: Arrived at dropoff destination! Awaiting OTP handover');
            return 1;
          }
          return next;
        });
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [isSimulating, orderState, simSpeed]);

  // Interpolate Position along Waypoints when routeProgress changes
  useEffect(() => {
    if (activeCity.waypoints && activeCity.waypoints.length > 0) {
      const pos = interpolateRoute(activeCity.waypoints, routeProgress);
      setRiderPosition(pos);

      if (isSimulating && orderState === 'EN_ROUTE') {
        const baseSpeed = 38;
        const randomVariation = Math.sin(routeProgress * 20) * 8;
        setSpeedKmH(Math.max(20, Math.round(baseSpeed + randomVariation)));
      } else {
        setSpeedKmH(0);
      }
    }
  }, [routeProgress, activeCity, isSimulating, orderState]);

  // Calculate remaining distance in KM
  const distanceRemainingKm = parseFloat(
    (activeCity.baseKm * (1 - routeProgress)).toFixed(1)
  );

  // Customer places order
  const handlePlaceOrder = (vertical, totalAmount) => {
    // Generate secure random 4-digit OTP
    const generatedOtp = Math.floor(1000 + Math.random() * 9000).toString();
    setCustomerOtp(generatedOtp);
    setPayoutAmount(totalAmount);
    setOrderState('SEARCHING_RIDER');
    setRouteProgress(0);

    sounds.playRadarPing();
    addLog('DISPATCH', `Order created for [${vertical.toUpperCase()}]. Generated Proof of Delivery OTP: ${generatedOtp}`);
    addLog('MATCHING', `Geospatial index matched rider: ${riderInfo.name} (Score: 98.2%)`);
  };

  // Customer cancels order
  const handleCancelOrder = () => {
    setOrderState('IDLE');
    setCustomerOtp('');
    setRouteProgress(0);
    setIsSimulating(false);
    addLog('ORDER', 'Customer cancelled order dispatch');
  };

  // Rider accepts offer (Slide-to-Accept)
  const handleRiderAccept = () => {
    setOrderState('RIDER_ACCEPTED');
    sounds.playAcceptSuccess();
    addLog('DISPATCH', `Rider ${riderInfo.name} accepted offer via slide-to-accept`);
  };

  // Rider confirms pickup
  const handleRiderPickup = () => {
    setOrderState('EN_ROUTE');
    setIsSimulating(true);
    sounds.playOtpClick();
    addLog('FSM', 'FSM Transition: Merchant pickup confirmed -> EN_ROUTE with live GPS telemetry');
  };

  // Rider clicks arrived at dropoff manually or when route ends
  const handleRiderArrivedDropoff = () => {
    setOrderState('ARRIVED_AT_DROPOFF');
    setIsSimulating(false);
    setRouteProgress(1);
    sounds.playOfferAlert();
    addLog('FSM', 'Rider arrived at customer door. Prompting for cryptographic OTP');
  };

  // OTP verified successfully
  const handleVerifyOtpSuccess = () => {
    setOrderState('DELIVERED');
    setIsSimulating(false);
    addLog('POD', `OTP verified successfully! Order closed with verified POD`);
  };

  // Reset entire simulator
  const handleResetSimulation = () => {
    setOrderState('IDLE');
    setCustomerOtp('');
    setRouteProgress(0);
    setIsSimulating(false);
    setSpeedKmH(0);
    addLog('RESET', 'Simulation studio reset to initial idle state');
  };

  return (
    <div style={styles.appRoot}>
      {/* Top Studio Navigation */}
      <NavigationHeader
        activeCity={activeCity}
        onCityChange={setActiveCity}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        soundMuted={soundMuted}
        onToggleSound={() => setSoundMuted(sounds.toggleMute())}
        socketConnected={socketConnected}
        isSurgeActive={isSurgeActive}
      />

      {/* Main Studio Viewport */}
      <main style={styles.mainContent}>
        {/* Left Side: Customer Web App */}
        {(viewMode === 'split' || viewMode === 'customer') && (
          <CustomerPortal
            city={activeCity}
            orderState={orderState}
            surgeMultiplier={isSurgeActive ? 1.6 : 1.0}
            customerOtp={customerOtp}
            onPlaceOrder={handlePlaceOrder}
            onCancelOrder={handleCancelOrder}
            riderInfo={riderInfo}
          />
        )}

        {/* Center: Geospatial Dark Matter Map */}
        <div style={styles.mapWrapper}>
          <GeospatialMap
            city={activeCity}
            riderPosition={riderPosition}
            orderState={orderState}
            speedKmH={speedKmH}
            distanceRemainingKm={distanceRemainingKm}
          />

          {/* Floating Mission Control Dock */}
          <MissionControlDock
            isSimulating={isSimulating}
            onToggleSimulate={() => setIsSimulating(!isSimulating)}
            simSpeed={simSpeed}
            onChangeSimSpeed={setSimSpeed}
            isSurgeActive={isSurgeActive}
            onToggleSurge={() => setIsSurgeActive(!isSurgeActive)}
            onResetSimulation={handleResetSimulation}
            eventLogs={eventLogs}
          />
        </div>

        {/* Right Side: Rider iPhone Simulator */}
        {(viewMode === 'split' || viewMode === 'rider') && (
          <RiderPhoneSimulator
            orderState={orderState}
            city={activeCity}
            customerOtp={customerOtp}
            onAcceptOffer={handleRiderAccept}
            onPickupOrder={handleRiderPickup}
            onArrivedDropoff={handleRiderArrivedDropoff}
            onVerifyOtpSuccess={handleVerifyOtpSuccess}
            payoutAmount={payoutAmount}
          />
        )}
      </main>
    </div>
  );
}

const styles = {
  appRoot: {
    width: '100vw',
    height: '100vh',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    backgroundColor: '#070a12',
  },
  mainContent: {
    flex: 1,
    display: 'flex',
    overflow: 'hidden',
    position: 'relative',
  },
  mapWrapper: {
    flex: 1,
    height: '100%',
    position: 'relative',
    overflow: 'hidden',
  },
};
