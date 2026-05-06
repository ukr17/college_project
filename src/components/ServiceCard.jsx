import { Sparkles, Bath, CookingPot, Shirt, Home, ChevronRight } from 'lucide-react';

const iconMap = { Sparkles, Bath, CookingPot, Shirt, Home };

export function ServiceCard({ service, onBook }) {
  const Icon = iconMap[service.icon] || Sparkles;
  return (
    <article className="serviceCard">
      <div className="serviceIcon"><Icon size={25} /></div>
      <h3>{service.name}</h3>
      <p>{service.description}</p>
      <div className="cardMeta">
        <span>{service.price_per_hour ? `Rs. ${Number(service.price_per_hour).toLocaleString('en-IN')}/hr` : 'Pricing available'}</span>
        <span>{service.duration_suggestion} hr suggested</span>
      </div>
      <button className="textBtn" type="button" onClick={onBook}>
        Book this service <ChevronRight size={16} />
      </button>
    </article>
  );
}
