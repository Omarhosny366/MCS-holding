import React from 'react';
import './RoomSelector.css';

const RoomSelector = ({ selectedRoom, availableRooms, onRoomSelect, disabled }) => {
  
  if (disabled || availableRooms.length === 0) {
    return (
      <div className="room-selector-container">
        <div className="room-selector-placeholder">
          <div className="placeholder-icon">
            <i className="fas fa-door-closed"></i>
          </div>
          <p className="placeholder-text">
            {disabled 
              ? 'Please select a date and time first' 
              : 'No rooms available for this time slot'
            }
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="room-selector-container">
      <div className="room-grid">
        {availableRooms.map((room) => (
          <button
            key={room.id}
            className={`room-card ${selectedRoom?.id === room.id ? 'selected' : ''}`}
            onClick={() => onRoomSelect(room)}
          >
            <div className="room-header">
              <h3 className="room-name">{room.name}</h3>
              <div className="room-capacity">
                <i className="fas fa-users"></i>
                <span>{room.capacity} people</span>
              </div>
            </div>
            
            <div className="room-location">
              <i className="fas fa-map-marker-alt"></i>
              <span>{room.location?.fullAddress || room.location}</span>
            </div>
            
            <div className="room-amenities">
              {room.amenities.slice(0, 3).map((amenity, index) => (
                <span key={index} className="amenity-tag">
                  {typeof amenity === 'object' ? amenity.name : amenity}
                </span>
              ))}
              {room.amenities.length > 3 && (
                <span className="amenity-more">
                  +{room.amenities.length - 3} more
                </span>
              )}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};

export default RoomSelector;
