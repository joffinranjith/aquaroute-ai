import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { clearTelemetryCache } from '../engine/telemetryService';
import { stubOpenMeteoFetch } from './helpers';

describe('App — AquaRoute AI command center', () => {
  let fetchMock: ReturnType<typeof stubOpenMeteoFetch>;

  beforeEach(() => {
    clearTelemetryCache();
    fetchMock = stubOpenMeteoFetch(4.2);
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('renders the initial command center with live telemetry', async () => {
    render(<App />);
    expect(screen.getByText('AquaRoute')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText('LIVE OPEN-METEO TELEMETRY')).toBeInTheDocument();
    });
    expect(screen.getByText('Route Intelligence & Comparison')).toBeInTheDocument();
    expect(screen.getByText('Load Winning Demo Scenario')).toBeInTheDocument();
    expect(screen.getByText('6-Hour Precipitation & Hydro-Risk Forecast')).toBeInTheDocument();
    // Open-Meteo was contacted for both weather and air quality.
    expect(fetchMock).toHaveBeenCalled();
  });

  it('switches cities and loads the corresponding network', async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText('LIVE OPEN-METEO TELEMETRY')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Chennai' }));
    const madleyLabels = await screen.findAllByText('Madley Subway');
    expect(madleyLabels.length).toBeGreaterThan(0);
    // Origin/destination dropdowns repopulate with Chennai nodes.
    const originSelect = screen.getByLabelText('Origin') as HTMLSelectElement;
    const originOptions = Array.from(originSelect.options).map((o) => o.text);
    expect(originOptions).toContain('Velachery MRTS Junction');
  });

  it('loads the winning demo scenario: ambulance, Bengaluru, 68 mm/hr cloudburst', async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText('LIVE OPEN-METEO TELEMETRY')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Load Winning Demo Scenario/i }));
    expect(await screen.findByText('CLOUDBURST SIMULATION ACTIVE')).toBeInTheDocument();
    const vehicleSelect = screen.getByLabelText('Vehicle Profile') as HTMLSelectElement;
    expect(vehicleSelect.value).toBe('AMBULANCE_108');
    const originSelect = screen.getByLabelText('Origin') as HTMLSelectElement;
    expect(originSelect.value).toBe('koramangala');
    const destinationSelect = screen.getByLabelText('Destination') as HTMLSelectElement;
    expect(destinationSelect.value).toBe('marathahalli');
    // Safe corridor badge appears once routes recompute.
    await waitFor(() => {
      expect(screen.getByText(/Flood Risk/i)).toBeInTheDocument();
    });
  });

  it('drives the whole dashboard from the cloudburst surge slider', async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText('LIVE OPEN-METEO TELEMETRY')).toBeInTheDocument();
    });
    const slider = screen.getByLabelText('Cloudburst Surge Simulator') as HTMLInputElement;
    fireEvent.change(slider, { target: { value: '95' } });
    expect(await screen.findByText('CLOUDBURST SIMULATION ACTIVE')).toBeInTheDocument();
    expect(screen.getByText('95 mm/hr')).toBeInTheDocument();
    // Reset returns to live telemetry.
    fireEvent.click(screen.getByRole('button', { name: /Reset to Live Weather/i }));
    await waitFor(() => {
      expect(screen.getByText('LIVE OPEN-METEO TELEMETRY')).toBeInTheDocument();
    });
  });

  it('toggles municipal crew dispatch states PENDING → DISPATCHED → ACTIVE', async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText('LIVE OPEN-METEO TELEMETRY')).toBeInTheDocument();
    });
    // Force a cloudburst so the pump dispatch queue is populated.
    const slider = screen.getByLabelText('Cloudburst Surge Simulator') as HTMLInputElement;
    fireEvent.change(slider, { target: { value: '90' } });
    // Buttons carry aria-labels describing their current crew status.
    const pendingButton = (await screen.findAllByRole('button', { name: /currently PENDING/i }))[0]!;
    fireEvent.click(pendingButton);
    const dispatchedButton = await screen.findByRole('button', { name: /currently DISPATCHED/i });
    expect(dispatchedButton.textContent).toContain('Mark Active');
    fireEvent.click(dispatchedButton);
    const activeButton = await screen.findByRole('button', { name: /currently ACTIVE/i });
    expect(activeButton.textContent).toContain('Deactivate');
    fireEvent.click(activeButton);
    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: /currently PENDING/i }).length).toBeGreaterThan(0);
    });
  });

  it('falls back to calibrated telemetry when the network is offline', async () => {
    clearTelemetryCache();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      })
    );
    render(<App />);
    expect(await screen.findByText('CALIBRATED FALLBACK TELEMETRY')).toBeInTheDocument();
  });
});
