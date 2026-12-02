import { expect, it } from 'vitest';
import { analyze, analyzeTeam, createPlan, initialState, orderedPackages, restoreState, studioReducer } from './domain';
import { loadState, STORAGE_KEY } from './storage';
import { buildWorkbook } from './export';

const expectedInputs = [
  [
    "基础套餐",
    "personal",
    "quarterly",
    "500",
    "0",
    "62",
    "2",
    null,
    "690",
    false
  ],
  [
    "标准套餐",
    "personal",
    "quarterly",
    "1000",
    "0",
    "56",
    "5",
    null,
    null,
    false
  ],
  [
    "专业套餐",
    "personal",
    "quarterly",
    "2000",
    "10",
    "52",
    "10",
    null,
    "3500",
    false
  ],
  [
    "旗舰套餐",
    "personal",
    "quarterly",
    "5000",
    "10",
    "48",
    "30",
    null,
    "9100",
    false
  ],
  [
    "基础套餐 · 年付",
    "personal",
    "annual",
    "2000",
    "10",
    "58",
    "2",
    null,
    "3160",
    false
  ],
  [
    "标准套餐 · 年付",
    "personal",
    "annual",
    "4000",
    "10",
    "52",
    "5",
    null,
    "7000",
    false
  ],
  [
    "专业套餐 · 年付",
    "personal",
    "annual",
    "8000",
    "15",
    "48",
    "10",
    null,
    "15600",
    false
  ],
  [
    "团队套餐 1",
    "team",
    "quarterly",
    "1000",
    "10",
    "56",
    "5",
    "2",
    "1875",
    false
  ],
  [
    "团队套餐 2",
    "team",
    "quarterly",
    "2000",
    "15",
    "52",
    "10",
    "2",
    "4150",
    false
  ],
  [
    "团队套餐 3",
    "team",
    "quarterly",
    "5000",
    "20",
    "48",
    "30",
    "2",
    "11050",
    false
  ],
  [
    "团队套餐 1 · 年付",
    "team",
    "annual",
    "4000",
    "19",
    "56",
    "5",
    "2",
    "7500",
    false
  ],
  [
    "团队套餐 2 · 年付",
    "team",
    "annual",
    "8000",
    "27",
    "52",
    "10",
    "2",
    "16600",
    false
  ],
  [
    "团队套餐 3 · 年付",
    "team",
    "annual",
    "20000",
    "36",
    "48",
    "30",
    "2",
    "44200",
    false
  ],
  [
    "旗舰套餐 · 年付",
    "personal",
    "annual",
    "20000",
    "20",
    "48",
    "30",
    null,
    "36400",
    false
  ],
  [
    "积分充值 1",
    "personal",
    "quarterly",
    "500",
    "0",
    "60",
    "0",
    null,
    null,
    true
  ],
  [
    "积分充值2",
    "personal",
    "quarterly",
    "1000",
    "0",
    "56",
    "0",
    null,
    null,
    true
  ],
  [
    "积分充值 3",
    "personal",
    "quarterly",
    "2000",
    "0",
    "52",
    "0",
    null,
    null,
    true
  ],
  [
    "积分充值 4",
    "personal",
    "quarterly",
    "5000",
    "0",
    "48",
    "0",
    null,
    null,
    true
  ]
];
const expectedCredits = [690, 1550, 3500, 9100, 3160, 7000, 15600, 3750, 8300, 22100, 15000, 33200, 88400, 36400, 1000, 2200, 4800, 13000];

it('reproduces all 18 captured package inputs and allocations in their original order', () => {
  const plan = createPlan();
  const entries = orderedPackages(plan);
  expect(plan.packages.filter(p => !p.recharge)).toHaveLength(8);
  expect(plan.packages.filter(p => p.recharge)).toHaveLength(4);
  expect(plan.team.packages).toHaveLength(6);
  expect(entries.map(({ kind, p }) => [p.name, kind, p.billingCycle, 'seatPrice' in p ? p.seatPrice : p.listPrice,
    p.discount, p.targetMargin, p.accountCount, 'seatCount' in p ? p.seatCount : null,
    'fixedSeatCredits' in p ? p.fixedSeatCredits : p.discountCredits ?? p.manualCredits, 'recharge' in p && !!p.recharge])).toEqual(expectedInputs);
  expect(entries.map(({ p }) => ('seatCount' in p ? analyzeTeam(p) : analyze(p)).credits)).toEqual(expectedCredits);
  expect(restoreState(JSON.stringify({ version: 2, activeId: plan.id, plans: [plan] })).plans[0]).toEqual(plan);
});

it('generates independent IDs and restores the same mixed default order on reset', () => {
  const first = createPlan(), second = createPlan();
  const firstEntries = orderedPackages(first), secondEntries = orderedPackages(second);
  expect(secondEntries.some(entry => firstEntries.some(other => other.p.id === entry.p.id))).toBe(false);
  first.packages[0].discount = '25';
  expect(second.packages[0].discount).toBe('0');
  const reset = studioReducer({ version: 2, activeId: first.id, plans: [first] }, { type: 'reset' }).plans[0];
  expect(orderedPackages(reset).map(({p}) => p.name)).toEqual(expectedInputs.map(row => row[0]));
  expect(reset.packages[0].discount).toBe('0');
  expect(createPlan('Empty', true).packages).toHaveLength(0);
});

it('does not overwrite an existing saved plan when defaults change', () => {
  const saved = initialState();
  saved.plans[0].packages = saved.plans[0].packages.slice(0, 1);
  saved.plans[0].packages[0].listPrice = '123';
  const storage = { getItem: (key: string) => key === STORAGE_KEY ? JSON.stringify(saved) : null } as Storage;
  const restored = loadState(storage).state.plans[0];
  expect(restored.packages).toHaveLength(1);
  expect(restored.packages[0].listPrice).toBe('123');
});

it('exports all 18 default packages with the captured order and credits', async () => {
  const sheet = (await buildWorkbook(createPlan())).getWorksheet('全部套餐对比')!;
  expect(sheet.rowCount).toBe(19);
  expect(Array.from({ length: 18 }, (_, i) => sheet.getCell(i + 2, 1).value)).toEqual(expectedInputs.map(row => row[0]));
  expect(Array.from({ length: 18 }, (_, i) => sheet.getCell(i + 2, 8).value)).toEqual(expectedCredits);
  expect(sheet.getCell('C16').value).toBe('单次充值');
});
