import type { BillingCycle } from './domain';

export function PackageBilling({ cycle, onChange, onDuplicate }: {
  cycle: BillingCycle; onChange: (cycle: BillingCycle) => void; onDuplicate?: (cycle: BillingCycle) => void;
}) {
  const other = cycle === 'annual' ? 'quarterly' : 'annual';
  return <div className="package-billing">
    <label className="annual-toggle"><input type="checkbox" checked={cycle === 'annual'} onChange={event => onChange(event.target.checked ? 'annual' : 'quarterly')} />按360天购买</label>
    <span className="field-hint">{cycle === 'annual' ? '本套餐为360天，直接编辑360天配置' : '本套餐为90天，直接编辑90天配置'}</span>
    {onDuplicate && <button className="text-button" onClick={() => onDuplicate(other)}>另建{other === 'annual' ? '360天' : '90天'}套餐</button>}
  </div>;
}
