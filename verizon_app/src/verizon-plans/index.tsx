import React from 'react';
import { createRoot } from 'react-dom/client';
import { Smartphone, Wifi } from 'lucide-react';
import './index.css';

interface OpenAiGlobals {
  toolOutput?: unknown;
}

type OpenAiWindow = typeof window & {
  openai?: OpenAiGlobals;
  addEventListener: (
    type: string,
    listener: (event: CustomEvent<{ globals: OpenAiGlobals }>) => void,
    options?: boolean | AddEventListenerOptions,
  ) => void;
};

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
const container = document.getElementById('verizon-plans-root') ?? document.getElementById('root');
const root = container ? createRoot(container) : null;

function coerceProps(raw: unknown): VerizonPlansProps | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const candidate = raw as Record<string, unknown>;
  const plans = candidate.plans as Plan[] | undefined;
  if (!Array.isArray(plans) || plans.length === 0) {
    return null;
  }

  return {
    plans,
    userLocation: (candidate.userLocation as string | undefined) ?? (candidate.location as string | undefined),
  };
}

function renderApp(raw: unknown) {
  if (!root) {
    return;
  }

  const props = coerceProps(raw);

  if (props) {
    root.render(<VerizonPlans {...props} />);
  } else {
    root.render(<div className="verizon-plans-container">Loading Verizon plans…</div>);
  }
}

if (root) {
  const win = window as OpenAiWindow;
  const injectedPayload = (win as any).__VERIZON_PLANS_DATA__;
  const initialPayload = win.openai?.toolOutput ?? injectedPayload;
  renderApp(initialPayload);

  win.addEventListener(
    'openai:set_globals',
    (event) => {
      const customEvent = event as CustomEvent<{ globals: OpenAiGlobals }>;
      const nextPayload = customEvent.detail?.globals?.toolOutput;
      if (nextPayload) {
        renderApp(nextPayload);
      }
    },
    { passive: true },
  );
}

export default VerizonPlans;
