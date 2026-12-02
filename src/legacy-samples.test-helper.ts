import { createPackage, createTeam, initialState } from './domain';
import { STORAGE_KEY } from './storage';

// Exercise editing and migration against a previously saved five-row scheme.
// Fresh installs use the current eighteen-package defaults instead.
export function seedLegacySample() {
  const state = initialState();
  const plan = state.plans[0];
  plan.packages = [
    createPackage('基础套餐', '100', '0', '30'),
    createPackage('标准套餐', '200', '5', '35'),
    createPackage('专业套餐', '500', '10', '40'),
    createPackage('旗舰套餐', '1000', '15', '45'),
  ];
  plan.team = createTeam();
  plan.packageOrder = [...plan.packages.map(p => `personal:${p.id}`), `team:${plan.team.packages[0].id}`];
  plan.selectedId = plan.packages[0].id;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  return state;
}
