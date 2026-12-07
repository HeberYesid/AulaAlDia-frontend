import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import AdminDashboard from '../AdminDashboard';
import { api } from '../../api/axios';

vi.mock('../../api/axios', () => ({
  api: {
    get: vi.fn(),
  },
  AUTH_INVALIDATED_EVENT: 'aulaaldia:auth-invalidated',
  setApiActiveTenantId: vi.fn()
}));

const renderComponent = () => render(
  <MemoryRouter>
    <AdminDashboard />
  </MemoryRouter>
);

const addDays = (baseDate, days) => {
  const nextDate = new Date(baseDate);
  nextDate.setDate(nextDate.getDate() + days);
  return nextDate;
};

const asDateOnly = (value) => value.toISOString().split('T')[0];

describe('AdminDashboard page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading state initially', () => {
    api.get.mockImplementation(() => new Promise(() => {}));
    
    renderComponent();
    
    expect(screen.getByText('Cargando panel de administrador...')).toBeInTheDocument();
  });

  it('shows operational shortcuts while keeping academic indicators on demand', async () => {
    api.get.mockImplementation((url) => {
      if (url.includes('/dashboard-batch/')) {
        return Promise.resolve({ data: [{ subject_id: 1, aggregates: { avg_grade: 4.5 } }] });
      }
      if (url.includes('/subjects/')) return Promise.resolve({ data: { results: [{ id: 1, name: 'Math', enrollments_count: 10 }] } });
      if (url.includes('/absences/')) return Promise.resolve({ data: [] });
      if (url.includes('/observations/')) return Promise.resolve({ data: [] });
      if (url.includes('/notifications/')) return Promise.resolve({ data: [] });
      if (url.includes('/calendar/all_events/')) return Promise.resolve({ data: [] });
      if (url.includes('/announcements/')) return Promise.resolve({ data: [] });
      if (url.includes('/academic-periods/')) return Promise.resolve({ data: [] });
      if (url.includes('/academic-settings/')) return Promise.resolve({ data: { period_scheme: 'SEMESTER', min_grade: '1.0', max_grade: '5.0' } });
      return Promise.reject(new Error('not mocked: ' + url));
    });

    renderComponent();

    expect(await screen.findByRole('link', { name: 'Gestionar materias' })).toHaveAttribute('href', '/subjects');
    expect(screen.getByText('Math · 4.50')).not.toBeVisible();
    await userEvent.setup().click(screen.getByText('Indicadores académicos'));
    expect(screen.getByText('Math · 4.50')).toBeVisible();
  });

  it('renders blocks with partial errors gracefully', async () => {
    api.get.mockImplementation((url) => {
      if (url.includes('/subjects/')) return Promise.reject(new Error('Failed subjects'));
      if (url.includes('/absences/')) return Promise.resolve({ data: [] });
      if (url.includes('/observations/')) return Promise.resolve({ data: [] });
      if (url.includes('/notifications/')) return Promise.resolve({ data: [] });
      if (url.includes('/calendar/all_events/')) return Promise.resolve({ data: [] });
      if (url.includes('/announcements/')) return Promise.resolve({ data: [] });
      if (url.includes('/academic-periods/')) return Promise.resolve({ data: [] });
      if (url.includes('/academic-settings/')) return Promise.resolve({ data: null });
      return Promise.reject(new Error('not mocked'));
    });

    renderComponent();

    expect(await screen.findByText('Algunas secciones no se pudieron actualizar.')).toBeVisible();
    const error = screen.getByText(/cargar las materias/i);
    expect(error).not.toBeVisible();
    await userEvent.setup().click(screen.getByText('Indicadores académicos'));
    expect(error).toBeVisible();
  });

  it('shows absences and observer totals for active period', async () => {
    const now = new Date();
    const activeStart = addDays(now, -2);
    const activeEnd = addDays(now, 10);
    const inactiveStart = addDays(now, -20);
    const inactiveEnd = addDays(now, -5);

    api.get.mockImplementation((url) => {
      if (url.includes('/subjects/')) return Promise.resolve({ data: [] });
      if (url.includes('/absences/')) {
        return Promise.resolve({
          data: [
            {
              id: 1,
              date: asDateOnly(addDays(now, -1)),
              justified: false,
              student_name: 'Ana Activa',
              student_email_display: 'ana@example.com',
            },
            {
              id: 2,
              date: asDateOnly(addDays(now, -6)),
              justified: false,
              student_name: 'Luis Fuera',
              student_email_display: 'luis@example.com',
            },
          ],
        });
      }
      if (url.includes('/observations/')) {
        return Promise.resolve({
          data: [
            {
              id: 101,
              occurred_on: asDateOnly(addDays(now, -1)),
              created_at: addDays(now, -1).toISOString(),
              title: 'Observación vigente',
              category: 'OTHER',
              student_name: 'Ana Activa',
            },
            {
              id: 102,
              occurred_on: asDateOnly(addDays(now, -4)),
              created_at: addDays(now, -4).toISOString(),
              title: 'Observación fuera de periodo',
              category: 'OTHER',
              student_name: 'Luis Fuera',
            },
          ],
        });
      }
      if (url.includes('/notifications/')) return Promise.resolve({ data: [] });
      if (url.includes('/calendar/all_events/')) return Promise.resolve({ data: [] });
      if (url.includes('/announcements/')) return Promise.resolve({ data: [] });
      if (url.includes('/academic-periods/')) {
        return Promise.resolve({
          data: [
            {
              id: 1,
              year: now.getFullYear(),
              sequence: 1,
              start_date: asDateOnly(inactiveStart),
              end_date: asDateOnly(inactiveEnd),
              is_closed: false,
              label: 'Periodo anterior',
              is_grade_locked: false,
            },
            {
              id: 2,
              year: now.getFullYear(),
              sequence: 2,
              start_date: asDateOnly(activeStart),
              end_date: asDateOnly(activeEnd),
              is_closed: false,
              label: 'Periodo activo',
              is_grade_locked: false,
            },
          ],
        });
      }
      if (url.includes('/academic-settings/')) {
        return Promise.resolve({
          data: {
            period_scheme: 'SEMESTER',
            min_grade: '1.0',
            max_grade: '5.0',
          },
        });
      }
      return Promise.reject(new Error('not mocked: ' + url));
    });

    renderComponent();

    const absences = await screen.findByRole('link', { name: 'Faltas de asistencia' });
    const observer = screen.getByRole('link', { name: 'Observador' });
    expect(within(absences.closest('li')).getByText('1 en este período')).toBeVisible();
    expect(within(observer.closest('li')).getByText('1 en este período')).toBeVisible();
  });
});
