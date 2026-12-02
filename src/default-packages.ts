import type { Package, TeamPackage } from './domain';

// Captured from the user's 18-package plan. Keep names, inputs and mixed list order.
// IDs are deliberately regenerated for each new/reset plan.
export const DEFAULT_PACKAGE_TEMPLATES: ReadonlyArray<
  | { kind: 'personal'; package: Omit<Package, 'id'> }
  | { kind: 'team'; package: Omit<TeamPackage, 'id'> }
> = [
  {"kind":"personal","package":{"name":"基础套餐","billingCycle":"quarterly","listPrice":"500","discount":"0","targetMargin":"62","accountCount":"2","manualCredits":null,"note":"","discountCredits":"690"}},
  {"kind":"personal","package":{"name":"标准套餐","billingCycle":"quarterly","listPrice":"1000","discount":"0","targetMargin":"56","accountCount":"5","manualCredits":null,"note":""}},
  {"kind":"personal","package":{"name":"专业套餐","billingCycle":"quarterly","listPrice":"2000","discount":"10","targetMargin":"52","accountCount":"10","manualCredits":null,"note":"","discountCredits":"3500"}},
  {"kind":"personal","package":{"name":"旗舰套餐","billingCycle":"quarterly","listPrice":"5000","discount":"10","targetMargin":"48","accountCount":"30","manualCredits":null,"note":"","discountCredits":"9100"}},
  {"kind":"personal","package":{"name":"基础套餐 · 年付","billingCycle":"annual","listPrice":"2000","discount":"10","targetMargin":"58","accountCount":"2","manualCredits":null,"note":"","discountCredits":"3160"}},
  {"kind":"personal","package":{"name":"标准套餐 · 年付","billingCycle":"annual","listPrice":"4000","discount":"10","targetMargin":"52","accountCount":"5","manualCredits":null,"note":"","discountCredits":"7000"}},
  {"kind":"personal","package":{"name":"专业套餐 · 年付","billingCycle":"annual","listPrice":"8000","discount":"15","targetMargin":"48","accountCount":"10","manualCredits":null,"note":"","discountCredits":"15600"}},
  {"kind":"team","package":{"name":"团队套餐 1","billingCycle":"quarterly","fixedSeatCredits":"1875","seatCount":"2","seatPrice":"1000","targetMargin":"56","accountCount":"5","discount":"10"}},
  {"kind":"team","package":{"name":"团队套餐 2","billingCycle":"quarterly","fixedSeatCredits":"4150","seatCount":"2","seatPrice":"2000","targetMargin":"52","accountCount":"10","discount":"15"}},
  {"kind":"team","package":{"name":"团队套餐 3","billingCycle":"quarterly","fixedSeatCredits":"11050","seatCount":"2","seatPrice":"5000","targetMargin":"48","accountCount":"30","discount":"20"}},
  {"kind":"team","package":{"name":"团队套餐 1 · 年付","billingCycle":"annual","fixedSeatCredits":"7500","seatCount":"2","seatPrice":"4000","targetMargin":"56","accountCount":"5","discount":"19"}},
  {"kind":"team","package":{"name":"团队套餐 2 · 年付","billingCycle":"annual","fixedSeatCredits":"16600","seatCount":"2","seatPrice":"8000","targetMargin":"52","accountCount":"10","discount":"27"}},
  {"kind":"team","package":{"name":"团队套餐 3 · 年付","billingCycle":"annual","fixedSeatCredits":"44200","seatCount":"2","seatPrice":"20000","targetMargin":"48","accountCount":"30","discount":"36"}},
  {"kind":"personal","package":{"name":"旗舰套餐 · 年付","billingCycle":"annual","listPrice":"20000","discount":"20","targetMargin":"48","accountCount":"30","manualCredits":null,"note":"","discountCredits":"36400"}},
  {"kind":"personal","package":{"name":"积分充值 1","billingCycle":"quarterly","listPrice":"500","discount":"0","targetMargin":"60","accountCount":"0","manualCredits":null,"note":"","recharge":true}},
  {"kind":"personal","package":{"name":"积分充值2","billingCycle":"quarterly","listPrice":"1000","discount":"0","targetMargin":"56","accountCount":"0","manualCredits":null,"note":"","recharge":true}},
  {"kind":"personal","package":{"name":"积分充值 3","billingCycle":"quarterly","listPrice":"2000","discount":"0","targetMargin":"52","accountCount":"0","manualCredits":null,"note":"","recharge":true}},
  {"kind":"personal","package":{"name":"积分充值 4","billingCycle":"quarterly","listPrice":"5000","discount":"0","targetMargin":"48","accountCount":"0","manualCredits":null,"note":"","recharge":true}},
];
