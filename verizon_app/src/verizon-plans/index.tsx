import React from 'react';
import { createRoot } from 'react-dom/client';
import { Smartphone, Wifi, Users } from 'lucide-react';
import './index.css';

interface Plan {
  id: string;
  name: string;
  price: number;
  data: string;
  features: string[];
  popular?: boolean;
}

interface VerizonPlansProps {
  plans: Plan[];
  userLocation?: string;
}

const VerizonPlans: React.FC<VerizonPlansProps> = ({ plans, userLocation }) => {
  return (
    <div className="verizon-plans-container">
      <div className="plans-header">
        <h2>Verizon Mobile Plans</h2>
        {userLocation && <p className="location">Available in {userLocation}</p>}
      </div>
      
      <div className="plans-grid">
        {plans.map((plan) => (
          <div key={plan.id} className={`plan-card ${plan.popular ? 'popular' : ''}`}>
            {plan.popular && <div className="popular-badge">Most Popular</div>}
            
            <div className="plan-icon">
              <Smartphone size={32} />
            </div>
            
            <h3>{plan.name}</h3>
            <div className="plan-price">
              <span className="price">${plan.price}</span>
              <span className="period">/month</span>
            </div>
            
            <div className="plan-data">
              <Wifi size={20} />
              <span>{plan.data}</span>
            </div>
            
            <ul className="plan-features">
              {plan.features.map((feature, idx) => (
                <li key={idx}>✓ {feature}</li>
              ))}
            </ul>
            
            <button className="select-plan-btn">Select Plan</button>
          </div>
        ))}
      </div>
    </div>
  );
};

// Mount component
const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  const data = (window as any).__VERIZON_PLANS_DATA__;
  root.render(<VerizonPlans {...data} />);
}

export default VerizonPlans;
