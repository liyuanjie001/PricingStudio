import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from './App';
import { createPlan } from './domain';
import { STORAGE_KEY } from './storage';
import { VideoPriceCalculator } from './VideoPriceCalculator';
import quotePage from './video-quote.html?raw';
import { exportVideoQuotePackages } from './video-quote-export';

vi.mock('./video-quote-export', () => ({ exportVideoQuotePackages: vi.fn().mockResolvedValue(undefined) }));

beforeEach(() => localStorage.clear());
afterEach(cleanup);

it('embeds the complete supplied HTML as an isolated document', () => {
  render(<VideoPriceCalculator />);
  const frame = screen.getByTitle('Wan 3.0 视频套餐报价测算');
  expect(frame).toHaveAttribute('srcdoc', quotePage);
  expect(screen.queryByRole('button', { name: '新增视频定价' })).not.toBeInTheDocument();
});

it('opens the replacement page and returns to the unchanged package workspace', () => {
  const plan = createPlan('独立方案', true);
  const original = JSON.stringify({ version: 2, activeId: plan.id, plans: [plan] });
  localStorage.setItem(STORAGE_KEY, original);
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: '视频价格计算器' }));
  expect(screen.getByTitle('Wan 3.0 视频套餐报价测算')).toBeInTheDocument();
  expect(screen.queryByLabelText('全部套餐对比')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '套餐定价' }));
  expect(screen.getByLabelText('全部套餐对比')).toBeInTheDocument();
  expect(screen.queryByTitle('Wan 3.0 视频套餐报价测算')).not.toBeInTheDocument();
  expect(localStorage.getItem(STORAGE_KEY)).toBe(original);
});

it('handles export requests only from its own iframe and reports the download result', async () => {
  vi.mocked(exportVideoQuotePackages).mockClear();
  render(<VideoPriceCalculator />);
  const frame = screen.getByTitle('Wan 3.0 视频套餐报价测算') as HTMLIFrameElement;
  const post = vi.spyOn(frame.contentWindow!, 'postMessage').mockImplementation(() => {});
  const rows = [['test']];
  fireEvent(window, new MessageEvent('message', { origin: window.location.origin, source: window, data: { type: 'video-quote:export', rows } }));
  expect(exportVideoQuotePackages).not.toHaveBeenCalled();
  fireEvent(window, new MessageEvent('message', { origin: window.location.origin, source: frame.contentWindow, data: { type: 'video-quote:export', rows } }));
  await waitFor(() => expect(post).toHaveBeenCalledWith({ type: 'video-quote:export-result', ok: true }, window.location.origin));
  expect(exportVideoQuotePackages).toHaveBeenCalledWith(rows);
  vi.mocked(exportVideoQuotePackages).mockRejectedValueOnce(new Error('download failed'));
  fireEvent(window, new MessageEvent('message', { origin: window.location.origin, source: frame.contentWindow, data: { type: 'video-quote:export', rows } }));
  await waitFor(() => expect(post).toHaveBeenCalledWith({ type: 'video-quote:export-result', ok: false }, window.location.origin));
});
