import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import App from './App';
import { analyze, changePackageBilling, createPackage, createPlan, editPackage, initialState, restoreState, studioReducer } from './domain';
import { buildWorkbook } from './export';
import { STORAGE_KEY } from './storage';

beforeEach(() => localStorage.clear());
afterEach(cleanup);
const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

it('calculates one-time recharge without account charges or billing conversion', () => {
  const p = { ...createPackage('积分充值', '100'), recharge: true };
  expect(analyze(p)).toMatchObject({ accountCost: 0, credits: 300, videoCount: 54, actualCost: 60, profit: 40 });
  expect(changePackageBilling(p, 'annual')).toBe(p);
  expect(() => editPackage(p, 'accountCount', '1')).toThrow('充值套餐不能包含账号成本');
  const discounted = editPackage(p, 'discount', '10');
  expect(analyze(discounted)).toMatchObject({ credits: 300, salePrice: 90, actualCost: 60, profit: 30 });
});

it('saves recharge drafts, filters, copies, deletes and restores the mode independently', () => {
  // Keep one saved package per mode; the full default catalog has separate tests.
  const state = initialState(), plan = state.plans[0];
  plan.packages = [plan.packages[0], plan.packages.find(p => p.recharge)!];
  plan.team.packages = plan.team.packages.slice(0, 1);
  plan.packageOrder = [...plan.packages.map(p => `personal:${p.id}`), `team:${plan.team.packages[0].id}`];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  const view = render(<App />);
  fireEvent.click(screen.getByRole('button', { name: '新增充值套餐' }));
  change('套餐名称', '测试充值');
  change('充值金额', '100');
  change('发放积分', '101');
  expect(screen.queryByLabelText('账号数量')).not.toBeInTheDocument();
  expect(screen.queryByRole('checkbox', { name: /按360天购买/ })).not.toBeInTheDocument();
  expect(screen.getByTestId('actual-videos')).toHaveTextContent('18 个视频');
  expect(screen.queryByLabelText('测试充值对比')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '个人版' }));
  expect(screen.getByLabelText('套餐原价')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '仅积分充值' }));
  expect(screen.getByLabelText('充值金额')).toHaveValue('100');
  fireEvent.click(screen.getByRole('button', { name: '保存套餐' }));
  const row = screen.getByLabelText('测试充值对比');
  expect(within(row).getByText('单次充值')).toBeInTheDocument();
  expect(within(row).getByText('仅积分充值')).toBeInTheDocument();
  expect(within(row).queryByLabelText('测试充值账号数量')).not.toBeInTheDocument();
  change('筛选版本', 'recharge');
  expect(within(screen.getByLabelText('套餐对比数据')).getAllByRole('row')).toHaveLength(3);
  fireEvent.click(screen.getByLabelText('复制测试充值'));
  const copy = screen.getByLabelText('测试充值 · 副本对比');
  expect(copy).toHaveAttribute('aria-current', 'true');
  fireEvent.click(within(copy).getByLabelText('删除测试充值 · 副本'));
  fireEvent.click(within(copy).getByLabelText('确认删除测试充值 · 副本'));
  fireEvent.click(screen.getByLabelText('测试充值'));
  fireEvent(window, new Event('pagehide'));
  expect(restoreState(localStorage.getItem(STORAGE_KEY)!).plans[0].packages.at(-1))
    .toMatchObject({ recharge: true, manualCredits: '101', accountCount: '0' });
  view.unmount(); render(<App />);
  expect(screen.getByRole('button', { name: '仅积分充值' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByLabelText('充值金额')).toHaveValue('100');
});

it('exports recharge with its mode, one-time cycle, credits and zero account cost', async () => {
  const plan = createPlan('充值导出', true);
  const p = { ...createPackage('充值100', '100'), recharge: true, manualCredits: '101' };
  plan.packages = [p]; plan.selectedId = p.id; plan.edition = 'recharge';
  plan.packageOrder = [`personal:${p.id}`];
  const workbook = await buildWorkbook(plan);
  const row = workbook.getWorksheet('全部套餐对比')!.getRow(2);
  expect(row.getCell(2).value).toBe('仅积分充值');
  expect(row.getCell(3).value).toBe('单次充值');
  expect(row.getCell(8).value).toBe(101);
  expect(row.getCell(9).value).toBe(18);
  expect(workbook.getWorksheet('套餐对比')!.getCell('Q2').value).toBe(0);
  const state = { version: 2 as const, activeId: plan.id, plans: [plan] };
  expect(restoreState(JSON.stringify(studioReducer(state, { type: 'save', name: '副本', asNew: true }))).plans[1].edition).toBe('recharge');
});
