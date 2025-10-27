import React from 'react';
import { createRoot } from 'react-dom/client';
import { MapPin, Phone, Clock, Navigation } from 'lucide-react';
import './index.css';

interface Store {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  phone: string;
  hours: string;
  distance?: number;
  services: string[];
}

interface VerizonStoresProps {
  stores: Store[];
  userLocation?: string;
}

const VerizonStores: React.FC<VerizonStoresProps> = ({ stores, userLocation }) => {
  return (
    <div className="verizon-stores-container">
      <div className="stores-header">
        <h2>Verizon Store Locations</h2>
        {userLocation && (
          <p className="user-location">
            <MapPin size={16} /> Near {userLocation}
          </p>
        )}
      </div>
      
      <div className="stores-list">
        {stores.map((store) => (
          <div key={store.id} className="store-card">
            <div className="store-main">
              <h3>{store.name}</h3>
              {store.distance && (
                <span className="distance">{store.distance.toFixed(1)} mi</span>
              )}
            </div>
            
            <div className="store-details">
              <div className="detail-item">
                <MapPin size={18} />
                <div>
                  <p>{store.address}</p>
                  <p>{store.city}, {store.state} {store.zip}</p>
                </div>
              </div>
              
              <div className="detail-item">
                <Phone size={18} />
                <p>{store.phone}</p>
              </div>
              
              <div className="detail-item">
                <Clock size={18} />
                <p>{store.hours}</p>
              </div>
            </div>
            
            <div className="store-services">
              <strong>Services:</strong>
              <div className="services-tags">
                {store.services.map((service, idx) => (
                  <span key={idx} className="service-tag">{service}</span>
                ))}
              </div>
            </div>
            
            <div className="store-actions">
              <button className="directions-btn">
                <Navigation size={16} />
                Get Directions
              </button>
              <button className="call-btn">
                <Phone size={16} />
                Call Store
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  const data = (window as any).__VERIZON_STORES_DATA__;
  root.render(<VerizonStores {...data} />);
}

export default VerizonStores;
