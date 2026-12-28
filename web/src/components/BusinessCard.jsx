import { toman } from '../format.js';
import { SectionVisual } from './SectionVisual.jsx';

export default function BusinessCard({ business, typeLabel }) {
  return (
    <a className="card" href={`#/business/${business.id}`}>
      <SectionVisual type={business.type} compact />
      <span className="type">{typeLabel[business.type]}</span>
      <h3>{business.name}</h3>
      <div className="spec">{business.spec} — {business.addr}</div>
      <div className="meta">
        <span className="price">از <b>{toman(business.price)}</b> تومان</span>
        <span><span className="star">★</span> {business.rating.toLocaleString('fa-IR')}</span>
      </div>
    </a>
  );
}
