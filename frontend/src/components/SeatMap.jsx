import React from 'react';

const SeatMap = ({
  seats = [],
  selectedSeatIds = [],
  onToggleSeat,
  premiumPrice = 0,
  standardPrice = 0,
}) => {
  // Group seats by row
  const rowsMap = {};
  seats.forEach((seat) => {
    if (!rowsMap[seat.row]) {
      rowsMap[seat.row] = [];
    }
    rowsMap[seat.row].push(seat);
  });

  // Sort rows alphabetically and seats within rows by number
  const sortedRows = Object.keys(rowsMap).sort();
  sortedRows.forEach((rowKey) => {
    rowsMap[rowKey].sort((a, b) => a.number - b.number);
  });

  const getSeatClass = (seat) => {
    const isSelected = selectedSeatIds.includes(seat._id);
    if (isSelected) return 'seat selected';
    if (seat.isHeldByMe) return 'seat held-by-me';
    if (seat.status === 'BOOKED') return 'seat booked';
    if (seat.status === 'HELD') return 'seat held-by-other';
    return `seat available category-${seat.category}`;
  };

  const isClickable = (seat) => {
    if (seat.status === 'BOOKED') return false;
    if (seat.status === 'HELD' && !seat.isHeldByMe) return false;
    return true;
  };

  const getSeatTooltip = (seat) => {
    const price = seat.category === 'PREMIUM' ? premiumPrice : standardPrice;
    if (seat.status === 'BOOKED') return `Row ${seat.row} Seat ${seat.number} - Booked`;
    if (seat.status === 'HELD' && !seat.isHeldByMe) return `Row ${seat.row} Seat ${seat.number} - Held by another user`;
    if (seat.isHeldByMe) return `Row ${seat.row} Seat ${seat.number} - Held by You ($${price})`;
    return `Row ${seat.row} Seat ${seat.number} (${seat.category} - $${price})`;
  };

  return (
    <div className="seat-map-container">
      {/* Curved Screen / Stage Indicator */}
      <div className="screen-indicator">
        <div className="screen-label">STAGE / SCREEN THIS WAY</div>
      </div>

      {/* Seat Rows Grid */}
      <div className="seat-grid">
        {sortedRows.map((rowLetter) => (
          <div key={rowLetter} className="seat-row">
            <span className="row-label">{rowLetter}</span>
            <div className="seat-row-seats">
              {rowsMap[rowLetter].map((seat) => {
                const clickable = isClickable(seat);
                return (
                  <button
                    key={seat._id}
                    className={getSeatClass(seat)}
                    onClick={() => clickable && onToggleSeat(seat)}
                    disabled={!clickable}
                    title={getSeatTooltip(seat)}
                    type="button"
                  >
                    {seat.number}
                  </button>
                );
              })}
            </div>
            <span className="row-label">{rowLetter}</span>
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="seat-legend">
        <div className="legend-item">
          <div className="legend-dot" style={{ background: '#1e293b', border: '1px solid #6366f1' }}></div>
          <span>Premium (${premiumPrice})</span>
        </div>
        <div className="legend-item">
          <div className="legend-dot" style={{ background: '#1e293b', border: '1px solid #334155' }}></div>
          <span>Standard (${standardPrice})</span>
        </div>
        <div className="legend-item">
          <div className="legend-dot" style={{ background: '#6366f1' }}></div>
          <span>Selected</span>
        </div>
        <div className="legend-item">
          <div className="legend-dot" style={{ background: '#f59e0b' }}></div>
          <span>Held by You</span>
        </div>
        <div className="legend-item">
          <div className="legend-dot" style={{ background: '#232018', border: '1px dashed #78350f' }}></div>
          <span>Held (Others)</span>
        </div>
        <div className="legend-item">
          <div className="legend-dot" style={{ background: '#1e1e24', border: '1px solid #2d2d38' }}></div>
          <span>Booked</span>
        </div>
      </div>
    </div>
  );
};

export default SeatMap;
