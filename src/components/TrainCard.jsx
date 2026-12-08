import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useJourney } from '../context/JourneyContext';
import { getClassMeta, getClassPrice, getTrainClassPrices } from '../utils/classPricing';
import {
  getTodayIsoDate,
  getTrainAvailability,
  getUpcomingAvailability,
} from '../utils/seatAvailability';

function TrainCard({
  train,
  onBook,
  selectedDate,
  isSelected = false,
  onSelect = null,
  selectLabel = '',
  isRoundTrip = false,
  returnDate = '',
  returnTrain = null,
}) {
  const navigate = useNavigate();
  const { setSelectedTrain, journey } = useJourney();
  const [showDetails, setShowDetails] = useState(false);
  const [activeClass, setActiveClass] = useState(null);
  const [showAvailability, setShowAvailability] = useState(false);

  const effectiveBaseDate = selectedDate || journey?.travelDate || getTodayIsoDate();
  const [pickedDate, setPickedDate] = useState(effectiveBaseDate);

  const classPrices = getTrainClassPrices(train);
  const displayedClass = activeClass || train.classes?.[0] || 'SL';
  const displayedPrice = activeClass ? getClassPrice(train, activeClass) : train.price;

  const upcomingAvailability = useMemo(
    () => getUpcomingAvailability(train, displayedClass, effectiveBaseDate, 4),
    [train, displayedClass, effectiveBaseDate]
  );

  const currentAvailability = useMemo(
    () => getTrainAvailability(train, displayedClass, pickedDate || effectiveBaseDate),
    [train, displayedClass, pickedDate, effectiveBaseDate]
  );

  const handleBook = () => {
    if (onSelect) {
      onSelect(train);
      return;
    }

    if (onBook) {
      onBook(train);
    } else {
      setSelectedTrain(train);
      const effectiveDate = pickedDate || selectedDate || journey?.travelDate || '';
      navigate('/booking', {
        state: {
          train,
          selectedClass: activeClass || '',
          returnTrain: returnTrain || null,
          tripType: isRoundTrip ? 'roundTrip' : 'oneWay',
          date: effectiveDate,
          returnDate: returnDate || journey?.returnDate || '',
        },
      });
    }
  };

  const handleExplore = () => {
    setSelectedTrain(train);
    navigate(`/destination/${encodeURIComponent(train.destination)}`);
  };

  const getTrainImage = (t) => {
    if (t.image) return t.image;
    const name = (t.name || '').toLowerCase();
    if (name.includes('vande bharat')) return '/images/trains/vande-bharat.jpg';
    if (name.includes('rajdhani')) return '/images/trains/rajdhani.jpg';
    if (name.includes('shatabdi')) return '/images/trains/shatabdi.jpg';
    if (name.includes('punjab mail')) return '/images/trains/punjab-mail.jpg';
    if (name.includes('golden temple')) return '/images/trains/golden-temple-mail.jpg';
    if (name.includes('duronto')) return '/images/trains/duronto.jpg';
    if (name.includes('garib rath')) return '/images/trains/garib-rath.jpg';
    if (name.includes('tejas')) return '/images/trains/tejas.jpg';
    return '/images/trains/express.jpg';
  };

  const platformNum = train.departurePlatform || '1';

  return (
    <div className={`train-card card ${isSelected ? 'selected-train-card' : ''}`}>
      {isSelected && (
        <div className="card-selected-banner">
          ✓ Selected {selectLabel ? selectLabel.replace('Select ', '') : 'Train'}
        </div>
      )}

      <div className="train-card-main">
        <div className="train-card-media">
          <img
            src={getTrainImage(train)}
            alt={train.name}
            className="train-card-thumb"
            loading="lazy"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        </div>

        <div className="train-card-info">
          <div className="train-name">{train.name}</div>
          <div className="train-number">#{train.number}</div>

          <div className="train-route">
            <div className="route-stop">
              <div className="time">{train.departure}</div>
              <div className="station">{train.source}</div>
              {/* Departure Platform on Search Results */}
              <div className="platform-tag" title="Expected departure platform (sample timetable data)">
                <span className="pf-badge">PF {platformNum}</span>
                <span className="sample-label">Sample Data</span>
              </div>
            </div>

            <div style={{ textAlign: 'center', flex: 1, maxWidth: 160 }}>
              <div className="train-duration">{train.duration}</div>
              <div className="route-line"></div>
            </div>

            <div className="route-stop">
              <div className="time">{train.arrival}</div>
              <div className="station">{train.destination}</div>
            </div>
          </div>

          <div className="train-card-classes" aria-label="Available travel classes">
            {train.classes.map((cls) => {
              const clsMeta = getClassMeta(cls);
              const clsPrice = getClassPrice(train, cls);
              const isActive = activeClass === cls;

              return (
                <div key={cls} className={`train-class-pill-wrap ${isActive ? 'is-active' : ''}`}>
                  <button
                    type="button"
                    className={`badge badge-primary train-class-btn ${isActive ? 'active' : ''}`}
                    onClick={() => {
                      const next = activeClass === cls ? null : cls;
                      setActiveClass(next);
                      setShowAvailability(true);
                    }}
                    aria-pressed={isActive}
                    aria-label={`${clsMeta.name} (${cls}): ₹${clsPrice}`}
                  >
                    {cls}
                  </button>
                  <div className="class-price-tooltip" role="tooltip">
                    <span className="tooltip-name">{clsMeta.name}</span>
                    <strong className="tooltip-fare">₹{clsPrice.toLocaleString('en-IN')}</strong>
                  </div>
                </div>
              );
            })}
            <span className="class-hint-text">Click class to check seats & WL</span>
          </div>

          {/* Live Availability / Waiting List Badge + Toggle */}
          <div className="availability-quick-bar">
            <span
              className={`avail-status-pill ${
                currentAvailability.canBookNow ? 'avail-green' : 'avail-wl'
              }`}
            >
              {currentAvailability.canBookNow
                ? `✓ ${displayedClass}: ${currentAvailability.shortLabel} (Book Now)`
                : `⏳ ${displayedClass}: ${currentAvailability.shortLabel} (Waiting List)`}
            </span>
            <button
              type="button"
              className="avail-toggle-link"
              onClick={() => setShowAvailability((prev) => !prev)}
            >
              {showAvailability ? 'Hide Dates ▲' : 'Check 4-Day Availability / WL ▼'}
            </button>
          </div>

          {showAvailability && (
            <div className="irctc-avail-strip" aria-label="Date-wise seat availability and waiting list">
              {upcomingAvailability.map((slot) => {
                const isPicked = (pickedDate || effectiveBaseDate) === slot.date;
                return (
                  <button
                    key={slot.date}
                    type="button"
                    className={`irctc-date-box ${isPicked ? 'picked' : ''} ${
                      slot.canBookNow ? 'is-avl' : 'is-wl'
                    }`}
                    onClick={() => {
                      setPickedDate(slot.date);
                      if (!activeClass) setActiveClass(displayedClass);
                    }}
                  >
                    <span className="irctc-date-label">{slot.formattedDate}</span>
                    <span className={`irctc-status-text ${slot.canBookNow ? 'avl' : 'wl'}`}>
                      {slot.canBookNow ? slot.label : slot.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="train-card-price">
          <div className="price-label">
            {activeClass ? `${activeClass} (${getClassMeta(activeClass).name})` : 'Starting From'}
          </div>
          <div className="price">₹{displayedPrice.toLocaleString('en-IN')}</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
            <button
              className={`btn btn-sm ${
                isSelected
                  ? 'btn-success'
                  : currentAvailability.isWaitlist && activeClass
                  ? 'btn-waitlist'
                  : 'btn-accent'
              }`}
              onClick={handleBook}
            >
              {isSelected
                ? '✓ Selected'
                : selectLabel ||
                  (currentAvailability.isWaitlist && activeClass
                    ? `Join Waitlist (${currentAvailability.shortLabel})`
                    : 'Book Now')}
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setShowDetails((prev) => !prev)}
              aria-expanded={showDetails}
            >
              {showDetails ? 'Hide Details' : 'ℹ️ Train Details'}
            </button>
            <button className="btn btn-outline btn-sm" onClick={handleExplore}>
              🗺️ Explore Destination
            </button>
          </div>
        </div>
      </div>

      {/* Expandable Train Details Section */}
      {showDetails && (
        <div className="train-card-details-panel">
          <div className="details-header">
            <h4>🚆 Train & Platform Schedule Details</h4>
            <span className="details-train-code">Train #{train.number}</span>
          </div>

          <div className="details-grid">
            <div className="detail-col">
              <span className="detail-label">Departure Platform</span>
              <span className="detail-value platform-highlight">
                🚉 Platform {platformNum}
                <span className="sample-pill">Sample Data</span>
              </span>
              <small className="detail-hint">Expected at {train.source}</small>
            </div>

            <div className="detail-col">
              <span className="detail-label">Schedule & Timings</span>
              <span className="detail-value">
                {train.departure} → {train.arrival}
              </span>
              <small className="detail-hint">Total Journey: {train.duration}</small>
            </div>

            <div className="detail-col">
              <span className="detail-label">Travel Classes & Fares</span>
              <span className="detail-value" style={{ fontSize: '0.88rem' }}>
                {classPrices.map((c) => `${c.code}: ₹${c.price}`).join(' • ')}
              </span>
              <small className="detail-hint">Click any class pill above to select</small>
            </div>

            <div className="detail-col">
              <span className="detail-label">Starting Fare</span>
              <span className="detail-value">₹{train.price}</span>
              <small className="detail-hint">Per passenger</small>
            </div>
          </div>

          <div className="platform-disclaimer">
            ℹ️ <strong>Platform Information Note:</strong> Real-time platform tracking API is currently simulated with sample data. Platform {platformNum} is the standard scheduled platform for {train.name} (#{train.number}) at {train.source}. Please check station electronic displays or listen for platform announcements upon arrival.
          </div>
        </div>
      )}
    </div>
  );
}

export default TrainCard;
