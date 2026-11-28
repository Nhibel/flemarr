import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppVersion } from '../AppVersion.js';
import * as api from '@/lib/api.js';

vi.mock('@/lib/api.js');

function renderVersion() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AppVersion />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('AppVersion', () => {
  it('shows the version the server runs', async () => {
    vi.mocked(api.fetchHealth).mockResolvedValue({ status: 'ok', version: '0.1.6' });
    renderVersion();
    expect(await screen.findByText('Flemarr 0.1.6')).toBeInTheDocument();
  });

  it('shows nothing while the server has not answered', () => {
    vi.mocked(api.fetchHealth).mockReturnValue(new Promise(() => {}));
    const { container } = renderVersion();
    expect(container).toBeEmptyDOMElement();
  });
});
